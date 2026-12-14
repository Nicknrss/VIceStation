/**
 * Backups dos saves do LARP City.
 *
 * Um backup é um .zip da pasta data\7952987A inteira (saves\ + storage\ + settings.ini/controls.ini),
 * porque o LARP só reconhece o perfil com saves e storage juntos. Ao lado fica um .json com os dados
 * do backup (data, motivo, versão do LARP, SHA-256 do zip).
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
import { PORT_NAMES, type BackupEntry, type BackupReason, type BackupsInfo, type LarpPort } from '../shared/types';
import { freeBytes } from './larp-install';
import { larpPaths } from './larp';
import { log } from './logger';
import { TITLE_ID, titleDir, treeStats } from './saves';

import { T } from './i18n';
import { renameLarpDir } from './larp-locks';
const execFileAsync = promisify(execFile);
const ID_RE = /^VIceStation-saves-\d{8}-\d{6}(?:-\d+)?-(manual|before-launch|before-restore)$/;

interface Sidecar extends Omit<BackupEntry, 'ok' | 'file'> {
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
  const s = treeStats(titleDir(larpDir));
  return `${s.files}:${s.bytes}:${Math.round(s.newest)}`;
}

function stamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function readSidecars(dir: string): Sidecar[] {
  let files: string[] = [];
  try {
    files = fs.readdirSync(dir).filter(f => f.endsWith('.json'));
  } catch {
    return [];
  }
  const out: Sidecar[] = [];
  for (const f of files) {
    const id = f.slice(0, -5);
    if (!ID_RE.test(id)) continue;
    try {
      const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as Sidecar;
      if (j.id === id) out.push(j);
    } catch {
      /* .json corrompido: ignorado na lista, o .zip continua no disco */
    }
  }
  return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function toEntry(dir: string, s: Sidecar): BackupEntry {
  const file = path.join(dir, `${s.id}.zip`);
  let ok = false;
  try {
    ok = fs.statSync(file).size === s.zipBytes;
  } catch {
    ok = false;
  }
  const { fingerprint: _f, schema: _s, ...rest } = s;
  void _f;
  void _s;
  return { ...rest, file, ok };
}

export async function listBackups(dir: string, isDefaultDir: boolean, port?: LarpPort): Promise<BackupsInfo> {
  // Separação por port (como as cópias de versão do LARP): com o port atual, só os backups dele
  // (legados sem port registrado aparecem em qualquer um).
  const backups = readSidecars(dir).filter(s => !port || !s.port || s.port === port).map(s => toEntry(dir, s));
  return { dir, isDefaultDir, freeBytes: fs.existsSync(dir) ? await freeBytes(dir) : null, backups };
}

/** Lista o zip e confirma que tudo está dentro de 7952987A\ (sem caminhos absolutos nem ".."). */
async function zipEntries(zip: string): Promise<string[]> {
  const { stdout } = await execFileAsync(tarExe(), ['-tf', zip], { windowsHide: true, maxBuffer: 64 * 1024 * 1024, timeout: 120000 });
  return stdout.split(/\r?\n/).filter(Boolean);
}

function entriesValid(entries: string[]): boolean {
  return (
    entries.length > 0 &&
    entries.every(e => {
      const n = e.replace(/\\/g, '/');
      return (n === `${TITLE_ID}/` || n.startsWith(`${TITLE_ID}/`)) && !n.split('/').includes('..') && !/^[a-z]:/i.test(n);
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
  const stats = treeStats(tdir);
  if (!fs.existsSync(tdir) || stats.files === 0) throw new Error(T('Não há saves nesta instalação do LARP City para copiar.'));
  await fsp.mkdir(o.dir, { recursive: true });
  const free = await freeBytes(o.dir);
  if (free !== null && free < stats.bytes + 64 * 1024 * 1024) throw new Error(T('Espaço insuficiente na pasta de backups ({v0}).', { v0: o.dir }));

  let id = `VIceStation-saves-${stamp()}-${o.reason}`;
  for (let i = 2; fs.existsSync(path.join(o.dir, `${id}.zip`)); i++) id = `VIceStation-saves-${stamp()}-${i}-${o.reason}`;
  const zip = path.join(o.dir, `${id}.zip`);
  const partial = path.join(o.dir, `${id}.partial.zip`);
  try {
    await execFileAsync(tarExe(), ['-a', '-c', '-f', partial, '-C', path.join(o.larpDir, 'data'), TITLE_ID], { windowsHide: true, timeout: 10 * 60000, maxBuffer: 16 * 1024 * 1024 });
    // Conferência: o zip abre, contém só a pasta do título e o mesmo número de arquivos.
    const entries = await zipEntries(partial);
    const fileCount = entries.filter(e => !e.endsWith('/')).length;
    if (!entriesValid(entries) || fileCount !== stats.files) throw new Error(T('Backup incompleto: {v0} de {v1} arquivos.', { v0: fileCount, v1: stats.files }));
    const sha256 = await sha256File(partial);
    const zipBytes = (await fsp.stat(partial)).size;
    await fsp.rename(partial, zip);
    const sidecar: Sidecar = {
      schema: 1,
      id,
      createdAt: new Date().toISOString(),
      reason: o.reason,
      port: larpPaths(o.larpDir).port,
      note: (o.note ?? '').slice(0, 200),
      larpDir: o.larpDir,
      larpVersion: o.larpVersion,
      containers: o.containers,
      dataBytes: stats.bytes,
      zipBytes,
      sha256,
      fingerprint: fingerprint(o.larpDir),
    };
    await fsp.writeFile(path.join(o.dir, `${id}.json`), JSON.stringify(sidecar, null, 2), 'utf8');
    log('info', `Backup de saves criado: ${zip} (${o.reason}, ${stats.files} arquivos).`);
    return toEntry(o.dir, sidecar);
  } finally {
    await fsp.rm(partial, { force: true }).catch(() => {});
  }
}

/** Backup automático antes de jogar: só se os saves mudaram desde o último backup; aplica o limite. */
export async function autoBackupBeforeLaunch(o: Omit<CreateOptions, 'reason' | 'note'> & { keep: number }): Promise<BackupEntry | null> {
  const tdir = titleDir(o.larpDir);
  if (!fs.existsSync(tdir) || treeStats(tdir).files === 0) return null;
  const current = fingerprint(o.larpDir);
  const last = readSidecars(o.dir).find(s => s.larpDir === o.larpDir);
  if (last && last.fingerprint === current) return null;
  const entry = await createBackup({ ...o, reason: 'before-launch' });
  const autos = readSidecars(o.dir).filter(s => s.reason === 'before-launch' && s.larpDir === o.larpDir);
  for (const old of autos.slice(o.keep)) {
    await removeFiles(o.dir, old.id);
    log('info', `Backup automático antigo removido (limite de ${o.keep}): ${old.id}`);
  }
  return entry;
}

async function removeFiles(dir: string, id: string): Promise<void> {
  await fsp.rm(path.join(dir, `${id}.zip`), { force: true });
  await fsp.rm(path.join(dir, `${id}.json`), { force: true });
}

export async function deleteBackup(dir: string, id: string): Promise<void> {
  if (!ID_RE.test(id)) throw new Error(T('Backup inválido.'));
  if (!fs.existsSync(path.join(dir, `${id}.json`)) && !fs.existsSync(path.join(dir, `${id}.zip`))) throw new Error(T('Backup não encontrado.'));
  await removeFiles(dir, id);
  log('info', `Backup apagado pelo usuário: ${id}`);
}

export interface RestoreOptions {
  dir: string;
  id: string;
  larpDir: string;
  larpVersion: string | null;
  containers: number;
}

export async function restoreBackup(o: RestoreOptions): Promise<{ safetyBackup: BackupEntry | null }> {
  if (!ID_RE.test(o.id)) throw new Error(T('Backup inválido.'));
  const sidecar = readSidecars(o.dir).find(s => s.id === o.id);
  const zip = path.join(o.dir, `${o.id}.zip`);
  if (!sidecar || !fs.existsSync(zip)) throw new Error(T('Backup não encontrado.'));
  if (sidecar.port && sidecar.port !== larpPaths(o.larpDir).port) {
    throw new Error(T('Este backup é de outro port ({v0}) e não pode ser restaurado aqui.', { v0: PORT_NAMES[sidecar.port] }));
  }
  if ((await sha256File(zip)) !== sidecar.sha256) throw new Error(T('O arquivo do backup foi alterado ou está corrompido (SHA-256 não confere). Nada foi restaurado.'));
  const entries = await zipEntries(zip);
  if (!entriesValid(entries)) throw new Error(T('O backup não tem a estrutura esperada ({v0}\\). Nada foi restaurado.', { v0: TITLE_ID }));

  const dataDir = path.join(o.larpDir, 'data');
  const tdir = titleDir(o.larpDir);
  await fsp.mkdir(dataDir, { recursive: true });

  // 1. Backup de segurança do estado atual (se houver algo).
  let safetyBackup: BackupEntry | null = null;
  if (fs.existsSync(tdir) && treeStats(tdir).files > 0) {
    safetyBackup = await createBackup({ dir: o.dir, larpDir: o.larpDir, larpVersion: o.larpVersion, reason: 'before-restore', note: T('Antes de restaurar {v0}', { v0: o.id }), containers: o.containers });
  }

  // 2. Extrai numa pasta temporária no mesmo disco e valida.
  const ts = Date.now();
  const staging = path.join(dataDir, `.vicestation-restore-${ts}`);
  const replaced = path.join(dataDir, `.vicestation-replaced-${ts}`);
  await fsp.mkdir(staging, { recursive: true });
  try {
    await execFileAsync(tarExe(), ['-xf', zip, '-C', staging], { windowsHide: true, timeout: 10 * 60000, maxBuffer: 16 * 1024 * 1024 });
    const restored = path.join(staging, TITLE_ID);
    const count = treeStats(restored).files;
    if (count !== entries.filter(e => !e.endsWith('/')).length) throw new Error(T('A extração do backup ficou incompleta. Nada foi restaurado.'));

    // 3. Troca: atual → replaced, restaurado → atual; se falhar, desfaz.
    const hadCurrent = fs.existsSync(tdir);
    if (hadCurrent) await renameLarpDir(tdir, replaced); // a pasta é vigiada pelo VIceStation (F10)
    try {
      await fsp.rename(restored, tdir);
    } catch (error) {
      if (hadCurrent) await fsp.rename(replaced, tdir);
      throw error;
    }
    // O estado anterior está no backup de segurança; a cópia temporária pode sair.
    if (hadCurrent) await fsp.rm(replaced, { recursive: true, force: true });
    log('info', `Backup restaurado: ${o.id} → ${tdir}. Backup de segurança: ${safetyBackup?.id ?? 'nenhum (não havia saves)'}.`);
    return { safetyBackup };
  } finally {
    await fsp.rm(staging, { recursive: true, force: true }).catch(() => {});
  }
}
