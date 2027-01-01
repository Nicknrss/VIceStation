/**
 * Cópias de segurança das versões anteriores (1.5.0; VODKA distinguido do LARP City na 2.6.1).
 *
 * Ao atualizar, a versão que estava instalada vira uma cópia leve em "<pasta-mãe>\Larp backups\" (LARP
 * City) ou "<pasta-mãe>\VODKA backups\" (VODKA): só a pasta bin\ e os arquivos da raiz (BUILD.txt, .cmd,
 * options.ini...). Ficam de fora o cache de shaders (cache\, vários GB, que o LARP refaz), os saves
 * (data\) e os logs. Cada cópia guarda o port no marcador, e a lista de uma instalação só mostra as
 * cópias daquele port (as cópias antigas, sem port no marcador, têm o port lido do BUILD.txt da cópia).
 *
 * - No máximo 2 cópias por pasta do LARP, e cada uma vence em 30 dias.
 * - Só são apagadas pastas com o marcador vicestation-backup.json que o próprio VIceStation grava.
 *   Uma cópia que contenha data\ nunca é apagada sozinha (saves).
 * - Saves: a data\ da versão anterior só é apagada se todos os arquivos dela já estiverem, com o mesmo
 *   tamanho, na instalação nova. Senão a pasta antiga fica como "<pasta> (vX anterior)" só com data\.
 * - Restaurar troca bin\ e os arquivos da raiz pelos da cópia; antes, a versão atual vira uma cópia.
 *   cache\, data\ e logs\ da instalação ficam onde estão.
 */
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { PORT_BACKUP_DIRS, PORT_NAMES, PORTS, type LarpBackup, type LarpPort, type LarpVariant } from '../shared/types';
import { versionLabel } from '../shared/versions';
import { applyOptions, BOGDY_EXE, cnfCommitIn, inspectLarp, isDeluxeDir, larpPaths, parseOptions } from './larp';
import { stopPreparing } from './native-game';
import { coreVersion } from './larp-releases';
import { log } from './logger';

import { T } from './i18n';
export const BACKUPS_DIR = 'Larp backups';
/** Pasta das cópias de cada port: "Larp backups" (LARP City), "VODKA backups", "Vodka AMD backups" ou "Clancy backups". */
export const backupsDirName = (port: LarpPort): string => PORT_BACKUP_DIRS[port] ?? BACKUPS_DIR;
export const MARKER = 'vicestation-backup.json';
export const KEEP = 2;
export const MAX_AGE_DAYS = 30;
/** O que não entra na cópia: shaders, saves e logs. */
export const EXCLUDED = new Set(['cache', 'cache-deluxe', 'data', 'logs']);
/**
 * LARP More Better 0.9 ou mais novo: o que o "Native Setup" do launcher dele criou a partir do jogo (a lista do
 * is_protected_user_path do atualizador dele). São uns 65 GB: nunca entram numa cópia nem são apagados; numa
 * atualização, mudam de pasta junto com a instalação.
 */
export const LMB_CONVERTED = ['packs', 'shaders', 'larp.exe', 'larp-game-dir.txt', 'larp-manifest.json', 'larp-manifest.json.sha256', 'larp-manifest.sha256', 'native-vi.exe', 'native-vi-game-dir.txt', 'native-vi-manifest.json', 'native-vi-manifest.json.sha256', 'native-vi-manifest.sha256', 'larp-hosted-legacy.json', 'native-vi-hosted-legacy.json', 'moonshot-setup.json'];
const isConverted = (dir: string) => {
  const p = larpPaths(dir);
  return p.port === 'lmb' && p.mode === 'native' ? (name: string) => LMB_CONVERTED.includes(name.toLowerCase()) : () => false;
};
/** O que o motor nativo do Tequila cria em native\\ (o resto da pasta vem no pacote). */
const TEQUILA_MADE = /^(render\.p(ack|ipelines).*|tequila\.exe|prepared\.txt|making|preparing\..*)$/i;

/** Tira o que os motores nativos geram e refazem sozinhos ao abrir: são gigabytes que não servem numa cópia. */
async function dropGenerated(dir: string): Promise<void> {
  const native = path.join(dir, 'native');
  const p = larpPaths(dir);
  if (isDeluxeDir(dir) || p.port === 'darner' || (p.port === 'suspect' && p.mode === 'native')) return fsp.rm(native, { recursive: true, force: true });
  if (p.port !== 'tequila') return;
  for (const name of await fsp.readdir(native).catch(() => [])) if (TEQUILA_MADE.test(name)) await fsp.rm(path.join(native, name), { recursive: true, force: true });
}

/** Leva o motor nativo já preparado do LARP More Better de uma pasta para a outra (mesmo disco: só muda de lugar). */
export async function moveConverted(from: string, to: string): Promise<void> {
  if (!fs.existsSync(from) || larpPaths(to).port !== 'lmb' || larpPaths(to).mode !== 'native') return;
  const names = (await fsp.readdir(from)).filter(n => LMB_CONVERTED.includes(n.toLowerCase()) && !fs.existsSync(path.join(to, n)));
  if (!names.some(n => n.toLowerCase() === 'packs')) return;
  const moved: string[] = [];
  try {
    for (const name of names) {
      await fsp.rename(path.join(from, name), path.join(to, name));
      moved.push(name);
    }
  } catch (error) {
    // Metade em cada pasta não serve a nenhuma: volta tudo.
    for (const name of moved) await fsp.rename(path.join(to, name), path.join(from, name)).catch(() => {});
    throw error;
  }
  log('info', `LARP More Better: motor nativo já preparado levado para ${to} (${names.length} itens).`);
}
/** Arquivos do usuário que seguem com a instalação ao restaurar (launcher.ini: escolhas do Clancy). */
const USER_FILES = ['controls.ini', 'game-dir.txt', 'launcher.ini', 'lmb.toml', 'suspect.toml', 'vicestation-suspect.json', 'vicestation-mandy.json', 'vicestation-darner.json'];
const DAY = 24 * 60 * 60 * 1000;

interface Marker {
  kind: 'vicestation-larp-backup';
  version: string | null;
  vendor: LarpVariant | null;
  /** Port de onde veio a cópia. Ausente nas cópias de antes da 2.6.1: vale o lido do BUILD.txt da cópia. */
  port?: LarpPort;
  /** Nome da pasta do LARP de onde veio ("Larp AMD"). */
  folder: string;
  createdAt: string;
}

export const backupsRoot = (larpDir: string, port: LarpPort = 'larpcity') => path.join(path.dirname(larpDir), backupsDirName(port));

/** Port de uma pasta de jogo: o do BUILD.txt (VODKA traz "Port: vodka") ou, sem ele, o nome da pasta. */
async function portOf(dir: string): Promise<LarpPort> {
  try {
    const p = (await inspectLarp(dir, null)).build?.port;
    if (p) return p;
  } catch {
    /* sem BUILD.txt legível: vale o nome da pasta */
  }
  const base = path.basename(dir);
  if (fs.existsSync(path.join(dir, 'bin', 'clancy.exe')) || /clancy/i.test(base)) return 'clancy';
  if (fs.existsSync(path.join(dir, BOGDY_EXE)) || /bogdy/i.test(base)) return 'bogdy';
  if (/more[\s-]*better/i.test(base)) return 'lmb';
  if (/^suspect/i.test(base)) return 'suspect';
  if (/^tequila/i.test(base)) return 'tequila';
  if (/^mandy/i.test(base)) return 'mandy';
  if (/^darner/i.test(base)) return 'darner';
  if (/^cnf/i.test(base)) return 'cnf';
  return /vodka[\s-]*(continued[\s-]*)?(rdna|amd)/i.test(base) ? 'vodka-rdna' : /vodka/i.test(base) ? 'vodka' : 'larpcity';
}

async function readVersion(dir: string): Promise<string | null> {
  try {
    const first = (await fsp.readFile(path.join(dir, 'BUILD.txt'), 'utf8')).replace(/^﻿/, '').split(/\r?\n/)[0];
    const raw = /\bv(\d+\.\d+\.\d+[^\s]*)/.exec(first)?.[1];
    return raw ? coreVersion(raw) : cnfCommitIn(first.replace(/^CNF /, 'cnf-'));
  } catch {
    return null;
  }
}

async function readVendor(dir: string): Promise<LarpVariant | null> {
  try {
    return (await inspectLarp(dir, null)).build?.vendor ?? null;
  } catch {
    return null;
  }
}

async function dirSize(dir: string): Promise<number> {
  let total = 0;
  for (const e of await fsp.readdir(dir, { withFileTypes: true }).catch(() => [])) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) total += await dirSize(p);
    else if (e.isFile()) total += (await fsp.stat(p).catch(() => ({ size: 0 }))).size;
  }
  return total;
}

async function readMarker(dir: string): Promise<Marker | null> {
  try {
    const m = JSON.parse(await fsp.readFile(path.join(dir, MARKER), 'utf8')) as Marker;
    return m && m.kind === 'vicestation-larp-backup' && typeof m.folder === 'string' && !Number.isNaN(Date.parse(m.createdAt)) ? m : null;
  } catch {
    return null;
  }
}

function backupName(folder: string, version: string | null, at: Date, root: string): string {
  const day = at.toISOString().slice(0, 10);
  const base = `${folder} ${version ? versionLabel(version) : T('versão desconhecida')} (${day})`;
  let candidate = path.join(root, base);
  for (let i = 2; fs.existsSync(candidate); i++) candidate = path.join(root, `${base} ${i}`);
  return candidate;
}

/**
 * Move para uma cópia nova tudo o que não é cache\, data\ nem logs\ de `sourceDir`.
 * `folder` é o nome da pasta do LARP (a cópia de "Larp AMD (v1.3.0 anterior)" é de "Larp AMD").
 * Devolve a pasta da cópia, ou null se não havia nada para guardar.
 */
export async function moveIntoBackup(sourceDir: string, root: string, folder: string, now = new Date()): Promise<string | null> {
  const converted = isConverted(sourceDir);
  await dropGenerated(sourceDir);
  const entries = (await fsp.readdir(sourceDir)).filter(n => !EXCLUDED.has(n.toLowerCase()) && !converted(n));
  if (!entries.length) return null;
  const version = await readVersion(sourceDir);
  const vendor = await readVendor(sourceDir);
  const port = await portOf(sourceDir);
  await fsp.mkdir(root, { recursive: true });
  const dest = backupName(folder, version, now, root);
  await fsp.mkdir(dest);
  const moved: string[] = [];
  try {
    for (const name of entries) {
      await fsp.rename(path.join(sourceDir, name), path.join(dest, name));
      moved.push(name);
    }
    const marker: Marker = { kind: 'vicestation-larp-backup', version, vendor, port, folder, createdAt: now.toISOString() };
    await fsp.writeFile(path.join(dest, MARKER), JSON.stringify(marker, null, 1), 'utf8');
  } catch (error) {
    // Devolve o que já tinha sido movido.
    for (const name of moved) await fsp.rename(path.join(dest, name), path.join(sourceDir, name)).catch(() => {});
    await fsp.rm(dest, { recursive: true, force: true }).catch(() => {});
    throw error;
  }
  return dest;
}

/** Todos os arquivos de `from` existem em `to` com o mesmo tamanho? */
async function containedIn(from: string, to: string): Promise<boolean> {
  for (const e of await fsp.readdir(from, { withFileTypes: true })) {
    const a = path.join(from, e.name);
    const b = path.join(to, e.name);
    if (e.isDirectory()) {
      if (!(await containedIn(a, b))) return false;
    } else if (e.isFile()) {
      const [sa, sb] = await Promise.all([fsp.stat(a), fsp.stat(b).catch(() => null)]);
      if (!sb || sb.size !== sa.size) return false;
    }
  }
  return true;
}

export interface SlimResult {
  backup: string | null;
  /** Pasta antiga mantida só com data\ (saves que não estavam na instalação nova). */
  keptData: string | null;
}

/**
 * Depois de uma atualização: `oldDir` é a instalação anterior já renomeada e `newDir` a nova, no lugar.
 * Guarda bin\ e arquivos numa cópia, apaga cache\ e logs\ da anterior e, se os saves já estão todos na
 * nova, apaga a anterior; senão ela fica só com data\.
 */
export async function slimPrevious(oldDir: string, newDir: string, folder: string, now = new Date()): Promise<SlimResult> {
  const backup = await moveIntoBackup(oldDir, backupsRoot(oldDir, await portOf(oldDir)), folder, now);
  await fsp.rm(path.join(oldDir, 'cache'), { recursive: true, force: true });
  await fsp.rm(path.join(oldDir, 'cache-deluxe'), { recursive: true, force: true });
  await fsp.rm(path.join(oldDir, 'logs'), { recursive: true, force: true });
  if (fs.existsSync(path.join(oldDir, 'packs'))) {
    log('warn', `O motor nativo preparado continua em ${oldDir}: a pasta não foi apagada.`);
    return { backup, keptData: oldDir };
  }
  const oldData = path.join(oldDir, 'data');
  if (fs.existsSync(oldData) && !(await containedIn(oldData, path.join(newDir, 'data')))) {
    log('warn', `Saves da versão anterior não estão todos em ${newDir}; mantidos em ${oldDir}.`);
    return { backup, keptData: oldDir };
  }
  await fsp.rm(oldDir, { recursive: true, force: true });
  return { backup, keptData: null };
}

export async function listBackups(larpDir: string | null, now = Date.now()): Promise<LarpBackup[]> {
  if (!larpDir) return [];
  const folder = path.basename(larpDir);
  const port = await portOf(larpDir);
  const out: LarpBackup[] = [];
  // As duas pastas de cópias são lidas (as do VODKA ficaram em "Larp backups" até a 2.6.1) e só entram
  // as cópias desta pasta e deste port: cópia de VODKA nunca aparece como cópia do LARP City nem vice-versa.
  for (const root of PORTS.map(p => backupsRoot(larpDir, p))) {
    for (const e of await fsp.readdir(root, { withFileTypes: true }).catch(() => [])) {
      if (!e.isDirectory()) continue;
      const dir = path.join(root, e.name);
      const m = await readMarker(dir);
      if (!m || m.folder.toLowerCase() !== folder.toLowerCase()) continue;
      const backupPort = m.port ?? (await portOf(dir));
      if (backupPort !== port) continue;
      const created = Date.parse(m.createdAt);
      out.push({
        id: e.name,
        version: m.version,
        vendor: m.vendor,
        port: backupPort,
        createdAt: m.createdAt,
        expiresAt: new Date(created + MAX_AGE_DAYS * DAY).toISOString(),
        sizeBytes: await dirSize(dir),
        path: dir,
        expired: now - created > MAX_AGE_DAYS * DAY,
        hasSaves: fs.existsSync(path.join(dir, 'data')),
      });
    }
  }
  return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Apaga as vencidas e as que passam de 2 (as mais antigas). Nunca apaga uma cópia com data\. */
export async function pruneBackups(larpDir: string | null, now = Date.now()): Promise<string[]> {
  const removed: string[] = [];
  const list = await listBackups(larpDir, now);
  for (const [i, b] of list.entries()) {
    if (b.hasSaves || (!b.expired && i < KEEP)) continue;
    await fsp.rm(b.path, { recursive: true, force: true });
    removed.push(b.id);
    log('info', `Cópia do ${PORT_NAMES[b.port]} apagada (${b.expired ? `mais de ${MAX_AGE_DAYS} dias` : `mais de ${KEEP} cópias`}): ${b.path}`);
  }
  return removed;
}

function findBackup(list: LarpBackup[], id: unknown): LarpBackup {
  const b = typeof id === 'string' ? list.find(x => x.id === id) : undefined;
  if (!b) throw new Error(T('Cópia do {port} não encontrada.'));
  return b;
}

export async function deleteBackup(larpDir: string | null, id: unknown): Promise<void> {
  const b = findBackup(await listBackups(larpDir), id);
  if (b.hasSaves) throw new Error(T('Esta cópia contém saves (data\\) e não é apagada pelo VIceStation.'));
  await fsp.rm(b.path, { recursive: true, force: true });
  log('info', `Cópia do ${PORT_NAMES[b.port]} apagada pelo usuário: ${b.path}`);
}

/** controls.ini e game-dir.txt da instalação seguem; options.ini recebe os valores atuais das chaves que ele conhece. */
async function carryUserFiles(from: string, to: string): Promise<void> {
  for (const name of USER_FILES) {
    const f = path.join(from, name);
    if (fs.existsSync(f)) await fsp.copyFile(f, path.join(to, name));
  }
  const oldOpt = path.join(from, 'options.ini');
  const newOpt = path.join(to, 'options.ini');
  if (fs.existsSync(oldOpt) && fs.existsSync(newOpt)) {
    const values = parseOptions(await fsp.readFile(oldOpt, 'utf8'));
    const text = await fsp.readFile(newOpt, 'utf8');
    const known = parseOptions(text);
    const patch = Object.fromEntries(Object.entries(values).filter(([k]) => k in known));
    if (Object.keys(patch).length) await fsp.writeFile(newOpt, applyOptions(text, patch), 'utf8');
  }
}

/**
 * Volta a instalação para a versão da cópia `id`. A versão atual vira uma cópia antes (dá para voltar).
 * Devolve a versão restaurada.
 */
export async function restoreBackup(larpDir: string, id: unknown, now = new Date()): Promise<{ version: string | null; savedCurrent: string | null }> {
  const b = findBackup(await listBackups(larpDir), id);
  const folder = path.basename(larpDir);
  await stopPreparing(larpDir);
  const savedCurrent = await moveIntoBackup(larpDir, backupsRoot(larpDir, b.port), folder, now);
  const entries = (await fsp.readdir(b.path)).filter(n => n !== MARKER && !EXCLUDED.has(n.toLowerCase()));
  const moved: string[] = [];
  try {
    for (const name of entries) {
      await fsp.rename(path.join(b.path, name), path.join(larpDir, name));
      moved.push(name);
    }
    if (savedCurrent) await carryUserFiles(savedCurrent, larpDir);
    if (!fs.existsSync(path.join(larpDir, 'BUILD.txt'))) throw new Error(T('A cópia não tem BUILD.txt.'));
  } catch (error) {
    // Desfaz: devolve a cópia e a versão atual aos seus lugares.
    for (const name of moved) await fsp.rename(path.join(larpDir, name), path.join(b.path, name)).catch(() => {});
    if (savedCurrent) {
      for (const name of await fsp.readdir(savedCurrent)) {
        if (name !== MARKER) await fsp.rename(path.join(savedCurrent, name), path.join(larpDir, name)).catch(() => {});
      }
      await fsp.rm(savedCurrent, { recursive: true, force: true }).catch(() => {});
    }
    throw error;
  }
  await fsp.rm(b.path, { recursive: true, force: true });
  log('info', `${PORT_NAMES[b.port]} restaurado para v${b.version ?? '?'} a partir de ${b.path}; versão anterior guardada em ${savedCurrent ?? '(nada)'}.`);
  await pruneBackups(larpDir, now.getTime());
  return { version: b.version, savedCurrent };
}
