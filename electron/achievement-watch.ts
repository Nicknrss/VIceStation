/**
 * Detecção automática de conquistas. O jogo manda cada conquista para o Xbox Network; o LARP fica
 * offline, mas a proposta larpcity/larp#3313 (issue #3188) passa a guardar o que o jogo reporta:
 * - data\<TITLE ID>\achievements.txt: uma linha "<id>\t<percent>" por conquista, o maior valor reportado;
 * - play.log: "achievement unlocked id=<n>" quando uma chega a 100%.
 * Também aceita "achievement: progress reported id=<n> percent=<p>" (formato de um patch anterior).
 * Só lê arquivos: não altera o jogo nem o LARP.
 */
import fs from 'node:fs';
import { applyDetected, type DetectedEvent, type DetectResult } from './achievements';
import path from 'node:path';
import { larpPaths } from './larp';
import { TITLE_ID } from './saves';
import { log } from './logger';

const ANSI = /\x1b\[[0-9;]*m/g;
const LINE = /achievement: progress reported|achievement unlocked/;

/** Extrai os eventos de conquista de um texto de play.log (cores ANSI e CRLF são aceitos). */
export function parseAchievementLines(text: string): DetectedEvent[] {
  const out: DetectedEvent[] = [];
  for (const raw of text.split(/\r?\n/)) {
    if (!LINE.test(raw)) continue;
    const line = raw.replace(ANSI, '');
    const at = /^\s*(\d{4}-\d\d-\d\dT[\d:.]+Z)/.exec(line)?.[1];
    const id = /\bid=("?)([\w.-]{1,40})\1(?:\s|$)/.exec(line)?.[2];
    const percent = /achievement unlocked/.test(line) ? '100' : /\bpercent=(\d{1,3})\b/.exec(line)?.[1];
    if (!at || !id || !percent || Number.isNaN(Date.parse(at))) continue;
    out.push({ xboxId: id, percent: Math.min(100, Number(percent)), at: new Date(at).toISOString() });
  }
  return out;
}

/** Lê o achievements.txt do LARP: ids com 100% (linhas "<id> <percent>", comentários com #). */
export function parseAchievementsFile(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const m = /^(\d{1,10})\s+(\d{1,3})$/.exec(line);
    if (m && Number(m[2]) >= 100) out.push(m[1]);
  }
  return out;
}

function readText(file: string): string | null {
  try {
    const buf = fs.readFileSync(file);
    return buf[0] === 0xff && buf[1] === 0xfe ? buf.subarray(2).toString('utf16le') : buf.toString('utf8');
  } catch {
    return null;
  }
}

/**
 * Lê o play.log e o achievements.txt da pasta do LARP e aplica o que achar. Sem nenhum dos dois, nada
 * muda. As linhas do log trazem a data; o arquivo não, então cada id dele conta uma vez só
 * (evento "file|<id>"), com a data da leitura.
 */
export function scanPlayLog(larpDir: string, userData: string, now = new Date()): DetectResult | null {
  const events: DetectedEvent[] = [];
  // Todos os ports gravam logs\play.log (o VIceStation junta a saída do vodka.exe ali também);
  // o log de erros do motor (play.log.err) entra junto para o VODKA não ficar de fora.
  for (const name of ['play.log', 'play.log.err']) {
    const text = readText(path.join(larpPaths(larpDir).logsDir, name));
    if (text && LINE.test(text)) events.push(...parseAchievementLines(text));
  }
  // O arquivo do save: data\<TITLE>\achievements.txt (proposta #3313); sem ele, data\achievements.txt.
  let file = readText(path.join(larpDir, 'data', TITLE_ID, 'achievements.txt'));
  if (!file) file = readText(path.join(larpDir, 'data', 'achievements.txt'));
  if (file) for (const id of parseAchievementsFile(file)) events.push({ xboxId: id, percent: 100, at: now.toISOString(), once: true });
  if (!events.length) return null;
  const result = applyDetected(userData, events);
  if (result.newly.length || result.pendingAdded.length) {
    log('info', `Conquistas detectadas no play.log: ${result.newly.join(', ') || '—'}; novas a identificar: ${result.pendingAdded.join(', ') || '—'}`);
  }
  return result;
}

/**
 * Vigia o play.log: a cada `intervalMs` enquanto o jogo roda, uma vez ao fechar o jogo e uma vez ao
 * iniciar. `emit` recebe só resultados com novidade.
 */
export function startAchievementWatch(opts: {
  larpDir: () => string | null;
  userData: string;
  gameRunning: () => boolean;
  emit: (r: DetectResult) => void;
  intervalMs?: number;
}): { scanNow: () => void; stop: () => void } {
  const scanNow = () => {
    const dir = opts.larpDir();
    if (!dir) return;
    try {
      const r = scanPlayLog(dir, opts.userData);
      if (r && (r.newly.length || r.pendingAdded.length)) opts.emit(r);
    } catch (error) {
      log('warn', 'Falha ao ler conquistas do play.log:', error);
    }
  };
  const timer = setInterval(() => {
    if (opts.gameRunning()) scanNow();
  }, opts.intervalMs ?? 4000);
  return { scanNow, stop: () => clearInterval(timer) };
}
