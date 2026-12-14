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
 * seguinte o que o log girado já não tem. O VIceStation também grava o próprio achievements.txt
 * (superset mesclado pelo máximo, no formato do LARP) nos três ports: o arquivo passa a existir
 * ao lado do settings.ini mesmo onde o motor não o escreve.
 */
import fs from 'node:fs';
import { applyDetected, readAchievements, unlockAchievement, type DetectedEvent, type DetectResult } from './achievements';
import { extractRuns, inferAchievements } from './achievement-infer';
import path from 'node:path';
import { larpPaths } from './larp';
import { TITLE_ID, titleDir, treeStats } from './saves';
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

/** O achievements.txt do save (ao lado do settings.ini), no formato que o LARP grava (#3313). */
export function achievementsFile(larpDir: string): string {
  return path.join(larpDir, 'data', TITLE_ID, 'achievements.txt');
}

/**
 * O VIceStation grava o achievements.txt dele mesmo, nos três ports: une (máximo por id) o que
 * já está no arquivo com tudo o que a varredura já viu, e regrava o arquivo inteiro quando muda —
 * o mesmo formato e cabeçalho do LARP. No VODKA (que não tem esse arquivo) ele nasce do diário;
 * no LARP atual, cada escrita nossa é superset do que o motor gravou, então nada se perde.
 */
export function syncAchievementsFile(larpDir: string, seen: Map<string, number>): void {
  try {
    const file = achievementsFile(larpDir);
    const current = new Map<string, number>();
    const existing = readText(file);
    if (existing) for (const p of parseProgressText(existing)) current.set(p.id, Math.max(current.get(p.id) ?? 0, p.percent));
    let changed = current.size !== seen.size;
    const merged = new Map<string, number>();
    for (const id of new Set([...current.keys(), ...seen.keys()])) {
      const v = Math.max(current.get(id) ?? 0, seen.get(id) ?? 0);
      merged.set(id, v);
      if (current.get(id) !== v) changed = true;
    }
    if (!changed) {
      // Arquivo ainda não existe mas já há histórico: cria mesmo sem diferença de conteúdo.
      if (existing !== null || !merged.size) return;
    }
    if (!merged.size) return;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const lines = [...merged.entries()].sort(([a], [b]) => Number(a) - Number(b)).map(([id, percent]) => `${id}\t${percent}`);
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, `# larp achievement progress: <id>\t<percent>, the highest the title reported\n${lines.join('\n')}\n`, 'utf8');
    fs.renameSync(tmp, file);
  } catch (error) {
    log('warn', 'Não foi possível gravar o achievements.txt:', error);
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

/** Pasta dos logs arquivados (logs\archive): uma cópia do play.log de cada sessão, para sempre. */
export function archiveDirOf(larpDir: string): string {
  return path.join(larpPaths(larpDir).logsDir, 'archive');
}

const ARCHIVE_KEEP = 30;
const archiveSigs = new Map<string, string>();

/**
 * Arquiva o play.log corrente antes de ele girar/truncar (chamado antes de abrir o jogo):
 * sessão jogada por fora, com o VIceStation fechado, fica salva para a revisão seguinte —
 * mesmo se o log girar várias vezes depois. Mantém os 30 mais recentes.
 */
export function archivePlayLog(larpDir: string, now = new Date()): void {
  try {
    const logFile = larpPaths(larpDir).playLog;
    if (!fs.existsSync(logFile) || fs.statSync(logFile).size === 0) return;
    const dir = archiveDirOf(larpDir);
    fs.mkdirSync(dir, { recursive: true });
    const stamp = now.toISOString().replace(/[:.]/g, '-');
    let target = path.join(dir, `play-${stamp}.log`);
    for (let i = 2; fs.existsSync(target); i++) target = path.join(dir, `play-${stamp}-${i}.log`);
    fs.copyFileSync(logFile, target);
    const files = fs.readdirSync(dir)
      .filter(f => /^play-.*\.log$/i.test(f))
      .map(f => ({ f, m: fs.statSync(path.join(dir, f)).mtimeMs }))
      .sort((a, b) => b.m - a.m);
    for (const old of files.slice(ARCHIVE_KEEP)) {
      try {
        fs.unlinkSync(path.join(dir, old.f));
        archiveSigs.delete(old.f);
      } catch {
        /* travado: fica para a próxima */
      }
    }
  } catch {
    /* arquivar é melhor-esforço */
  }
}

/** Linhas de conquista dos logs arquivados que ainda não foram revisados (assinatura por arquivo). */
function archivedEvents(larpDir: string): DetectedEvent[] {
  const out: DetectedEvent[] = [];
  let names: string[] = [];
  try {
    names = fs.readdirSync(archiveDirOf(larpDir)).filter(f => /^play-.*\.log$/i.test(f));
  } catch {
    return out;
  }
  for (const name of names) {
    const file = path.join(archiveDirOf(larpDir), name);
    let sig: string;
    try {
      const st = fs.statSync(file);
      sig = `${st.size}:${Math.round(st.mtimeMs)}`;
    } catch {
      continue;
    }
    if (archiveSigs.get(name) === sig) continue;
    archiveSigs.set(name, sig);
    const text = readText(file);
    if (text && LINE.test(text)) out.push(...parseAchievementLines(text));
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
  for (const e of archivedEvents(larpDir)) {
    events.push(e);
    note(e.xboxId, e.percent);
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
  // E o achievements.txt em si, nos três ports: é ele que fica ao lado do settings.ini.
  syncAchievementsFile(larpDir, journal);
  const detected = applyDetected(userData, events);
  // Inferência pelo save: o que o progresso no save já garante (capítulo alcançado, missão
  // nomeada, gasto alto...) desbloqueia mesmo sem evento do log — marcado como inferido.
  const inferredNewly: string[] = [];
  const saveText = readSaveText(larpDir);
  if (saveText) {
    const already = new Set(Object.keys(detected.state.unlocked));
    for (const id of inferAchievements(saveText, already)) {
      try {
        inferredNewly.push(...unlockAchievement(userData, id, 'inferred', now).newly);
      } catch {
        /* id inválido não deveria acontecer; segue */
      }
    }
  }
  if (!events.length && inferredNewly.length === 0 && detected.pendingAdded.length === 0) return null;
  const result: DetectResult = inferredNewly.length
    ? { state: readAchievements(userData), newly: [...detected.newly, ...inferredNewly], pendingAdded: detected.pendingAdded }
    : detected;
  if (result.newly.length || result.pendingAdded.length) {
    log('info', `Conquistas detectadas no play.log: ${result.newly.join(', ') || '—'}; novas a identificar: ${result.pendingAdded.join(', ') || '—'}${inferredNewly.length ? `; inferidas do save: ${inferredNewly.join(', ')}` : ''}`);
  }
  return result;
}

let lastInferSig = '';
let lastInferText = '';

/** Texto legível dos blobs do save (saves\ + storage\), com cache pela assinatura da árvore. */
export function readSaveText(larpDir: string): string {
  const tdir = titleDir(larpDir);
  let sig = '';
  try {
    const s = treeStats(tdir);
    sig = `${larpDir}|${s.files}:${s.bytes}:${Math.round(s.newest)}`;
  } catch {
    return '';
  }
  if (sig && sig === lastInferSig) return lastInferText;
  const parts: string[] = [];
  let budget = 16 * 1024 * 1024;
  const walk = (d: string) => {
    if (budget <= 0) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(d, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (budget <= 0) return;
      const full = path.join(d, e.name);
      if (e.isDirectory()) walk(full);
      else if (e.isFile()) {
        try {
          const st = fs.statSync(full);
          if (st.size > 8 * 1024 * 1024) continue;
          budget -= st.size;
          parts.push(extractRuns(fs.readFileSync(full)));
        } catch {
          /* arquivo travado: segue */
        }
      }
    }
  };
  walk(path.join(tdir, 'saves'));
  walk(path.join(tdir, 'storage'));
  lastInferSig = sig;
  lastInferText = parts.join('\n');
  return lastInferText;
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
