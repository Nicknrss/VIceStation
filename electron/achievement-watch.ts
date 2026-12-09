/**
 * Detecção automática de conquistas: lê o play.log do LARP atrás das linhas
 * "achievement: progress reported id=<n> percent=<p>". O jogo manda cada conquista para o Xbox Network;
 * o LARP não envia nada (fica offline), mas, a partir de uma versão que registre essas chamadas, o
 * VIceStation desbloqueia sozinho. Só lê arquivos: não altera o jogo nem o LARP.
 */
import fs from 'node:fs';
import { applyDetected, type DetectedEvent, type DetectResult } from './achievements';
import { larpPaths } from './larp';
import { log } from './logger';

const ANSI = /\x1b\[[0-9;]*m/g;
const LINE = /achievement: progress reported/;

/** Extrai os eventos de conquista de um texto de play.log (cores ANSI e CRLF são aceitos). */
export function parseAchievementLines(text: string): DetectedEvent[] {
  const out: DetectedEvent[] = [];
  for (const raw of text.split(/\r?\n/)) {
    if (!LINE.test(raw)) continue;
    const line = raw.replace(ANSI, '');
    const at = /^\s*(\d{4}-\d\d-\d\dT[\d:.]+Z)/.exec(line)?.[1];
    const id = /\bid=("?)([\w.-]{1,40})\1(?:\s|$)/.exec(line)?.[2];
    const percent = /\bpercent=(\d{1,3})\b/.exec(line)?.[1];
    if (!at || !id || !percent || Number.isNaN(Date.parse(at))) continue;
    out.push({ xboxId: id, percent: Math.min(100, Number(percent)), at: new Date(at).toISOString() });
  }
  return out;
}

/** Lê o play.log da pasta do LARP e aplica o que achar. Sem play.log ou sem linhas: nada muda. */
export function scanPlayLog(larpDir: string, userData: string): DetectResult | null {
  let text: string;
  try {
    const buf = fs.readFileSync(larpPaths(larpDir).playLog);
    text = buf[0] === 0xff && buf[1] === 0xfe ? buf.subarray(2).toString('utf16le') : buf.toString('utf8');
  } catch {
    return null;
  }
  if (!LINE.test(text)) return null;
  const events = parseAchievementLines(text);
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
