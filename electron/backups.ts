/**
 * Backups dos saves do LARP City.
 *
 * Um backup é um .zip da pasta data\7952987A inteira (saves\ + storage\ + settings.ini/controls.ini),
 * porque o LARP só reconhece o perfil com saves e storage juntos. Ao lado fica um .json com os dados
 * do backup (data, motivo, port, versão do port, SHA-256 do zip).
 *
 * Cada port tem a sua subpasta na pasta de backups ("LARP City", "Vodka Continued AMD", "Clancy"...; as dos nomes antigos, "Vodka Nvidia" e "Vodka AMD", continuam lidas) e o nome
 * do backup traz o port e a versão: VIceStation-saves-Clancy-v1.9.0-20261214-101500-manual.zip. Os backups de antes
 * da 3.1.0 (na raiz, sem port e versão no nome) continuam listados e restauráveis.
 *
 * Regras:
 *  - Nunca com o jogo aberto (os arquivos podem estar sendo gravados).
 *  - Restaurar: confere o SHA-256, faz um backup de segurança do estado atual, extrai numa pasta
 *    temporária, valida o conteúdo e só então troca as pastas (com volta atrás se a troca falhar).
 *  - Só backups automáticos "antes de jogar" são apagados sozinhos, além do limite escolhido.
 *    Backups manuais e de segurança só saem quando o usuário pede.
 */
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { PORT_NAMES, PORT_OLD_NAMES, PORTS, type BackupEntry, type BackupReason, type BackupsInfo, type LarpPort } from '../shared/types';
import { freeBytes } from './larp-install';
import { larpPaths } from './larp';
import { log } from './logger';
import { savePartsOf, titleDir, treeStats, userParts, userStats } from './saves';

import { T } from './i18n';
import { renameLarpDir } from './larp-locks';
const execFileAsync = promisify(execFile);
/** Nome do backup: com port e versão (3.1.0+) ou só data (antes). Só letras, números, ponto e hífen. */
const ID_RE = /^VIceStation-saves-(?:[A-Za-z][A-Za-z0-9-]*?-(?:v[0-9a-f][0-9A-Za-z.-]*?-)?)?\d{8}-\d{6}(?:-\d+)?-(manual|before-launch|before-restore)$/;

/** Parte do nome com o port e a versão: "Clancy-v1.9.0", "LARP-City-v1.3.1", "Vodka-AMD" (versão desconhecida). */
export function portTag(port: LarpPort, version: string | null): string {
  const name = PORT_NAMES[port].replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const v = (version ?? '').replace(/^v/i, '').replace(/[^0-9A-Za-z.-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return /^[0-9]/.test(v) || port === 'cnf' && v ? `${name}-v${v}` : name;
}

/** Subpasta dos backups de cada port, dentro da pasta de backups. */
export const portBackupDir = (dir: string, port: LarpPort) => path.join(dir, PORT_NAMES[port]);

interface Sidecar extends Omit<BackupEntry, 'ok' | 'file'> {
  /** `larpVersion` é a versão que fez os saves (4.0.0). Antes, era a instalada na hora do backup. */
  fromSaves?: true;
  fingerprint: string;
  schema: 1;
}

function tarExe(): string {
  return path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe');
}

async function sha256File(file: string): Promise<string> {
  const hash = createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk as Buffer);
  return hash.digest('hex');
}

/** Identifica o estado atual dos saves para não repetir backup automático sem mudanças. */
export function fingerprint(larpDir: string): string {
  const s = userStats(larpDir);
  return `${s.files}:${s.bytes}:${Math.round(s.newest)}`;
}

function stamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

type Located = Sidecar & { folder: string };

function readFolder(folder: string): Located[] {
  let files: string[] = [];
  try {
    files = fs.readdirSync(folder).filter(f => f.endsWith('.json'));
  } catch {
    return [];
  }
  const out: Located[] = [];
  for (const f of files) {
    const id = f.slice(0, -5);
    if (!ID_RE.test(id)) continue;
    try {
      const j = JSON.parse(fs.readFileSync(path.join(folder, f), 'utf8')) as Sidecar;
      if (j.id === id) out.push({ ...j, folder });
    } catch {
      /* .json corrompido: ignorado na lista, o .zip continua no disco */
    }
  }
  return out;
}

/** Todas as pastas em que pode haver backup: a raiz, a de cada port e as dos nomes antigos. */
const backupFolders = (dir: string) => [dir, ...PORTS.map(p => portBackupDir(dir, p)), ...Object.values(PORT_OLD_NAMES).map(name => path.join(dir, name))];

/** A versão que jogou por último com estes saves, ao lado deles: segue com a data\ nas atualizações. */
const playedFile = (larpDir: string) => (userParts(larpDir) ? path.join(titleDir(larpDir), 'vicestation-saves.json') : path.join(larpDir, 'data', 'vicestation-saves.json'));
const savesNewest = (larpDir: string) => treeStats(path.join(titleDir(larpDir), savePartsOf(larpDir)[0])).newest;

export function markSavesVersion(larpDir: string, version: string | null): void {
  try {
    if (version && fs.existsSync(path.dirname(playedFile(larpDir)))) fs.writeFileSync(playedFile(larpDir), JSON.stringify({ version, port: larpPaths(larpDir).port }), 'utf8');
  } catch (error) {
    log('warn', 'Versão dos saves não anotada:', error);
  }
}

/**
 * A versão do port em que os saves foram feitos. Depois de uma atualização ela não é a instalada: vale a anotada na última vez que
 * o jogo abriu; sem anotação, a do último backup, se os saves não mudaram depois dele.
 */
export function savesVersion(larpDir: string, installed: string | null, backupsDir: string): string | null {
  try {
    const j = JSON.parse(fs.readFileSync(playedFile(larpDir), 'utf8')) as { version?: unknown; port?: unknown };
    // Saves trazidos de outro port: a versão dele não diz nada aqui.
    if (typeof j.version === 'string' && j.version) return j.port === larpPaths(larpDir).port ? j.version : installed;
  } catch {
    /* ainda sem anotação */
  }
  const last = readSidecars(backupsDir).find(s => s.larpDir === larpDir);
  return last?.larpVersion && savesNewest(larpDir) <= Date.parse(last.createdAt) ? last.larpVersion : installed;
}

/**
 * Backups de antes da 4.0.0 levam a versão instalada, não a que fez os saves: ao atualizar e jogar, o primeiro backup saía com a
 * versão nova. Os saves são da sessão anterior, e a versão dela é a do backup automático anterior do mesmo port. Corrigido uma vez.
 */
export function fixVersions(dir: string): void {
  const last = new Map<string, string | null>();
  for (const s of readSidecars(dir).reverse()) {
    const key = s.port ?? s.larpDir;
    const launched = s.larpVersion;
    if (!s.fromSaves) {
      const { folder, ...rest } = s;
      try {
        fs.writeFileSync(path.join(folder, `${s.id}.json`), JSON.stringify({ ...rest, larpVersion: last.get(key) ?? launched, fromSaves: true }, null, 2), 'utf8');
      } catch (error) {
        log('warn', `Versão do backup ${s.id} não corrigida:`, error);
      }
    }
    if (s.reason === 'before-launch') last.set(key, launched);
  }
}

/** Backups da raiz (antes da 3.1.0) e das subpastas de cada port, do mais novo para o mais antigo. */
function readSidecars(dir: string): Located[] {
  return backupFolders(dir).flatMap(readFolder).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function toEntry(s: Located): BackupEntry {
  const file = path.join(s.folder, `${s.id}.zip`);
  let ok = false;
  try {
    ok = fs.statSync(file).size === s.zipBytes;
  } catch {
    ok = false;
  }
  const { fingerprint: _f, schema: _s, folder: _d, fromSaves: _v, ...rest } = s;
  void _v;
  void _f;
  void _s;
  void _d;
  return { ...rest, file, ok };
}

export async function listBackups(dir: string, isDefaultDir: boolean, port?: LarpPort): Promise<BackupsInfo> {
  fixVersions(dir);
  // Separação por port (como as cópias de versão do LARP): com o port atual, só os backups dele
  // (legados sem port registrado aparecem em qualquer um).
  const backups = readSidecars(dir).filter(s => !port || !s.port || s.port === port).map(toEntry);
  return { dir, isDefaultDir, freeBytes: fs.existsSync(dir) ? await freeBytes(dir) : null, backups };
}

/** O que há no zip. */
async function zipEntries(zip: string): Promise<string[]> {
  const { stdout } = await execFileAsync(tarExe(), ['-tf', zip], { windowsHide: true, maxBuffer: 64 * 1024 * 1024, timeout: 120000 });
  return stdout.split(/\r?\n/).filter(Boolean);
}

/** Tudo dentro da pasta do título (7952987A\\, ou cnf\\ no CNF), sem caminhos absolutos nem "..". */
function entriesValid(entries: string[], root: string): boolean {
  return (
    entries.length > 0 &&
    entries.every(e => {
      const n = e.replace(/\\/g, '/');
      return (n === `${root}/` || n.startsWith(`${root}/`)) && !n.split('/').includes('..') && !/^[a-z]:/i.test(n);
    })
  );
}

export interface CreateOptions {
  dir: string;
  larpDir: string;
  larpVersion: string | null;
  reason: BackupReason;
  note?: string;
  containers: number;
}

export async function createBackup(o: CreateOptions): Promise<BackupEntry> {
  const tdir = titleDir(o.larpDir);
  const stats = userStats(o.larpDir);
  const root = path.basename(tdir);
  const parts = userParts(o.larpDir)?.filter(p => fs.existsSync(path.join(tdir, p))).map(p => `${root}/${p}`) ?? [root];
  if (!fs.existsSync(tdir) || stats.files === 0) throw new Error(T('Não há saves nesta instalação do {port} para copiar.'));
  const port = larpPaths(o.larpDir).port;
  const folder = portBackupDir(o.dir, port);
  await fsp.mkdir(folder, { recursive: true });
  const free = await freeBytes(folder);
  if (free !== null && free < stats.bytes + 64 * 1024 * 1024) throw new Error(T('Espaço insuficiente na pasta de backups ({v0}).', { v0: o.dir }));

  const version = savesVersion(o.larpDir, o.larpVersion, o.dir);
  const tag = portTag(port, version);
  let id = `VIceStation-saves-${tag}-${stamp()}-${o.reason}`;
  for (let i = 2; fs.existsSync(path.join(folder, `${id}.zip`)); i++) id = `VIceStation-saves-${tag}-${stamp()}-${i}-${o.reason}`;
  const zip = path.join(folder, `${id}.zip`);
  const partial = path.join(folder, `${id}.partial.zip`);
  try {
    await execFileAsync(tarExe(), ['-a', '-c', '-f', partial, '-C', path.dirname(tdir), ...parts], { windowsHide: true, timeout: 10 * 60000, maxBuffer: 16 * 1024 * 1024 });
    // Conferência: o zip abre, contém só a pasta do título e o mesmo número de arquivos.
    const entries = await zipEntries(partial);
    const fileCount = entries.filter(e => !e.endsWith('/')).length;
    if (!entriesValid(entries, root) || fileCount !== stats.files) throw new Error(T('Backup incompleto: {v0} de {v1} arquivos.', { v0: fileCount, v1: stats.files }));
    const sha256 = await sha256File(partial);
    const zipBytes = (await fsp.stat(partial)).size;
    await fsp.rename(partial, zip);
    const sidecar: Sidecar = {
      schema: 1,
      id,
      createdAt: new Date().toISOString(),
      reason: o.reason,
      port,
      note: (o.note ?? '').slice(0, 200),
      larpDir: o.larpDir,
      larpVersion: version,
      fromSaves: true,
      containers: o.containers,
      dataBytes: stats.bytes,
      zipBytes,
      sha256,
      fingerprint: fingerprint(o.larpDir),
    };
    await fsp.writeFile(path.join(folder, `${id}.json`), JSON.stringify(sidecar, null, 2), 'utf8');
    log('info', `Backup de saves criado: ${zip} (${PORT_NAMES[port]} ${version ?? '?'}, ${o.reason}, ${stats.files} arquivos).`);
    return toEntry({ ...sidecar, folder });
  } finally {
    await fsp.rm(partial, { force: true }).catch(() => {});
  }
}

/** Backup automático antes de jogar: só se os saves mudaram desde o último backup; aplica o limite. */
export async function autoBackupBeforeLaunch(o: Omit<CreateOptions, 'reason' | 'note'> & { keep: number }): Promise<BackupEntry | null> {
  if (userStats(o.larpDir).files === 0) return null;
  fixVersions(o.dir);
  const current = fingerprint(o.larpDir);
  const last = readSidecars(o.dir).find(s => s.larpDir === o.larpDir);
  if (last && last.fingerprint === current) return null;
  const entry = await createBackup({ ...o, reason: 'before-launch' });
  const autos = readSidecars(o.dir).filter(s => s.reason === 'before-launch' && s.larpDir === o.larpDir);
  for (const old of autos.slice(o.keep)) {
    await removeFiles(old.folder, old.id);
    log('info', `Backup automático antigo removido (limite de ${o.keep}): ${old.id}`);
  }
  return entry;
}

async function removeFiles(dir: string, id: string): Promise<void> {
  await fsp.rm(path.join(dir, `${id}.zip`), { force: true });
  await fsp.rm(path.join(dir, `${id}.json`), { force: true });
}

/** Pasta onde está o backup `id` (raiz ou subpasta de um port). */
function folderOf(dir: string, id: string): string | null {
  for (const folder of backupFolders(dir)) {
    if (fs.existsSync(path.join(folder, `${id}.json`)) || fs.existsSync(path.join(folder, `${id}.zip`))) return folder;
  }
  return null;
}

export async function deleteBackup(dir: string, id: string): Promise<void> {
  if (!ID_RE.test(id)) throw new Error(T('Backup inválido.'));
  const folder = folderOf(dir, id);
  if (!folder) throw new Error(T('Backup não encontrado.'));
  await removeFiles(folder, id);
  log('info', `Backup apagado pelo usuário: ${id}`);
}

export interface RestoreOptions {
  dir: string;
  id: string;
  larpDir: string;
  larpVersion: string | null;
  containers: number;
}

/** Troca só estas partes de `to` pelas de `from`; as de agora vão para `old`. Se uma falhar, todas voltam. */
async function swapParts(from: string, to: string, old: string, parts: string[]): Promise<void> {
  await fsp.mkdir(old, { recursive: true });
  const done: string[] = [];
  try {
    for (const p of parts) {
      if (fs.existsSync(path.join(to, p))) await fsp.rename(path.join(to, p), path.join(old, p));
      done.push(p);
      if (fs.existsSync(path.join(from, p))) await fsp.rename(path.join(from, p), path.join(to, p));
    }
  } catch (error) {
    for (const p of done) {
      await fsp.rm(path.join(to, p), { recursive: true, force: true });
      if (fs.existsSync(path.join(old, p))) await fsp.rename(path.join(old, p), path.join(to, p));
    }
    throw error;
  }
}

export async function restoreBackup(o: RestoreOptions): Promise<{ safetyBackup: BackupEntry | null }> {
  if (!ID_RE.test(o.id)) throw new Error(T('Backup inválido.'));
  const sidecar = readSidecars(o.dir).find(s => s.id === o.id);
  const zip = path.join(sidecar?.folder ?? o.dir, `${o.id}.zip`);
  if (!sidecar || !fs.existsSync(zip)) throw new Error(T('Backup não encontrado.'));
  if (sidecar.port && sidecar.port !== larpPaths(o.larpDir).port) {
    throw new Error(T('Este backup é de outro port ({v0}) e não pode ser restaurado aqui.', { v0: PORT_NAMES[sidecar.port] }));
  }
  if ((await sha256File(zip)) !== sidecar.sha256) throw new Error(T('O arquivo do backup foi alterado ou está corrompido (SHA-256 não confere). Nada foi restaurado.'));
  const entries = await zipEntries(zip);
  const tdir = titleDir(o.larpDir);
  const root = path.basename(tdir);
  const parts = userParts(o.larpDir);
  if (!entriesValid(entries, root)) throw new Error(T('O backup não tem a estrutura esperada ({v0}\\). Nada foi restaurado.', { v0: root }));

  // Onde trocar as pastas: no mesmo disco dos saves.
  const dataDir = parts ? tdir : path.dirname(tdir);
  await fsp.mkdir(dataDir, { recursive: true });

  // 1. Backup de segurança do estado atual (se houver algo).
  let safetyBackup: BackupEntry | null = null;
  if (userStats(o.larpDir).files > 0) {
    safetyBackup = await createBackup({ dir: o.dir, larpDir: o.larpDir, larpVersion: o.larpVersion, reason: 'before-restore', note: T('Antes de restaurar {v0}', { v0: o.id }), containers: o.containers });
  }

  // 2. Extrai numa pasta temporária no mesmo disco e valida.
  const ts = Date.now();
  const staging = path.join(dataDir, `.vicestation-restore-${ts}`);
  const replaced = path.join(dataDir, `.vicestation-replaced-${ts}`);
  await fsp.mkdir(staging, { recursive: true });
  try {
    await execFileAsync(tarExe(), ['-xf', zip, '-C', staging], { windowsHide: true, timeout: 10 * 60000, maxBuffer: 16 * 1024 * 1024 });
    const restored = path.join(staging, root);
    const count = treeStats(restored).files;
    if (count !== entries.filter(e => !e.endsWith('/')).length) throw new Error(T('A extração do backup ficou incompleta. Nada foi restaurado.'));

    // 3. Troca: atual → replaced, restaurado → atual; se falhar, desfaz.
    const hadCurrent = parts ? true : fs.existsSync(tdir);
    if (parts) await swapParts(restored, tdir, replaced, parts);
    else if (hadCurrent) await renameLarpDir(tdir, replaced); // a pasta é vigiada pelo VIceStation (F10)
    try {
      if (!parts) await fsp.rename(restored, tdir);
    } catch (error) {
      if (hadCurrent) await fsp.rename(replaced, tdir);
      throw error;
    }
    // O estado anterior está no backup de segurança; a cópia temporária pode sair.
    if (hadCurrent) await fsp.rm(replaced, { recursive: true, force: true });
    markSavesVersion(o.larpDir, sidecar.larpVersion);
    log('info', `Backup restaurado: ${o.id} → ${tdir}. Backup de segurança: ${safetyBackup?.id ?? 'nenhum (não havia saves)'}.`);
    return { safetyBackup };
  } finally {
    await fsp.rm(staging, { recursive: true, force: true }).catch(() => {});
  }
}
