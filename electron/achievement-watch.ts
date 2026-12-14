/**
 * Detecção automática de conquistas. O jogo manda cada conquista para o Xbox Network; o LARP fica
 * offline, mas a proposta larpcity/larp#3313 (issue #3188) passa a guardar o que o jogo reporta:
 * - data\<TITLE ID>\achievements.txt: uma linha "<id>\t<percent>" por conquista, o maior valor reportado;
 * - play.log: "achievement unlocked id=<n>" quando uma chega a 100%.
 * Também aceita "achievement: progress reported id=<n> percent=<p>" (formato de um patch anterior).
 * Só lê arquivos: não altera o jogo nem o LARP.
 *
 * O VODKA não tem o achievements.txt: lá vale o play.log (e o anterior, rotacionado) e o diário do
 * próprio VIceStation (vicestation-achievements.txt, mesmo formato), que guarda o máximo já visto
 * de cada conquista — inclusive capítulos concluídos em sessões antigas — para recuperar na leitura
 * seguinte o que o log girado já não tem.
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

/** Progresso por id de um achievements.txt (qualquer percentual): linhas "<id> <percent>". */
export function parseProgressText(text: string): { id: string; percent: number }[] {
  const out: { id: string; percent: number }[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const m = /^(\d{1,10})\s+(\d{1,3})$/.exec(line);
    if (m) out.push({ id: m[1], percent: Math.min(100, Number(m[2])) });
  }
  return out;
}

/** Lê o achievements.txt do LARP: ids com 100% (linhas "<id> <percent>", comentários com #). */
export function parseAchievementsFile(text: string): string[] {
  return parseProgressText(text).filter(p => p.percent >= 100).map(p => p.id);
}

/**
 * Diário do VIceStation (data\<TITLE>\vicestation-achievements.txt): o máximo de cada id, no
 * mesmo formato do achievements.txt do LARP. O LARP atual já grava o dele (#3313), mas o VODKA
 * não — lá a única fonte era o play.log, que gira a cada abertura. Tudo o que a varredura já viu
 * fica aqui para sempre: conquista antiga (ex.: fim do capítulo 1, já no capítulo 3) é registrada
 * na próxima leitura mesmo se o log da época já rodou.
 */
export function journalFile(larpDir: string): string {
  return path.join(larpDir, 'data', TITLE_ID, 'vicestation-achievements.txt');
}

function readJournal(larpDir: string): Map<string, number> {
  const map = new Map<string, number>();
  const text = readText(journalFile(larpDir));
  if (text) for (const p of parseProgressText(text)) map.set(p.id, Math.max(map.get(p.id) ?? 0, p.percent));
  return map;
}

function writeJournal(larpDir: string, map: Map<string, number>): void {
  try {
    const file = journalFile(larpDir);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const lines = [...map.entries()]
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([id, percent]) => `${id}\t${percent}`);
    fs.writeFileSync(file, `# vicestation achievement journal: <id>\\t<percent>, the highest seen so far\n${lines.join('\n')}\n`, 'utf8');
  } catch (error) {
    log('warn', 'Não foi possível guardar o diário de conquistas:', error);
  }
}

/** Rotaciona o play.log atual para play.log.prev (a varredura lê os dois). */
export function rotatePlayLog(larpDir: string): void {
  try {
    const logFile = larpPaths(larpDir).playLog;
    if (fs.existsSync(logFile)) fs.renameSync(logFile, path.join(larpPaths(larpDir).logsDir, 'play.log.prev'));
  } catch {
    /* sem log anterior */
  }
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
  const seenProgress = new Map<string, number>();
  const note = (id: string, percent: number) => {
    if (percent > (seenProgress.get(id) ?? 0)) seenProgress.set(id, percent);
  };
  // Todos os ports gravam logs\play.log (o VIceStation junta a saída do vodka.exe ali também);
  // o log de erros do motor (play.log.err) e o anterior rotacionado (play.log.prev) entram junto
  // para o VODKA não ficar de fora nem perder o que o log novo ainda não tem.
  for (const name of ['play.log', 'play.log.err', 'play.log.prev']) {
    const text = readText(path.join(larpPaths(larpDir).logsDir, name));
    if (text && LINE.test(text)) {
      for (const e of parseAchievementLines(text)) {
        events.push(e);
        note(e.xboxId, e.percent);
      }
    }
  }
  // O arquivo do save: data\<TITLE>\achievements.txt (proposta #3313); sem ele, data\achievements.txt.
  let file = readText(path.join(larpDir, 'data', TITLE_ID, 'achievements.txt'));
  if (!file) file = readText(path.join(larpDir, 'data', 'achievements.txt'));
  if (file) {
    for (const p of parseProgressText(file)) {
      note(p.id, p.percent);
      if (p.percent >= 100) events.push({ xboxId: p.id, percent: 100, at: now.toISOString(), once: true });
    }
  }
  // Diário do VIceStation: o histórico que os logs rotacionados já não têm (essencial no VODKA).
  const journal = readJournal(larpDir);
  for (const [id, percent] of journal) {
    note(id, percent);
    if (percent >= 100) events.push({ xboxId: id, percent: 100, at: now.toISOString(), once: true });
  }
  // Grava no diário tudo o que esta leitura viu de novo (máximo por id), para o futuro recuperar.
  let grew = false;
  for (const [id, percent] of seenProgress) {
    if (percent > (journal.get(id) ?? 0)) {
      if (journal.size >= 2048 && !journal.has(id)) continue;
      journal.set(id, percent);
      grew = true;
    }
  }
  if (grew) writeJournal(larpDir, journal);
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
