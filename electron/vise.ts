/**
 * VISE (github.com/letilav0/VISE, licença MIT): o carregador que muitos mods exigem, para scripts .luau e plugins .asi próprios.
 * Entra pelo xinput1_4.dll ao lado do executável do port. Se já houver um ali (o desbloqueio de edições usa o mesmo nome), ele
 * vira xinput1_4_orig.dll e o VISE o carrega em seguida. Versão e SHA-256 fixados. Ficam de fora o instalador (nada é executado),
 * o menu do VISE (o VIceStation tem o VIceMenu) e o ViceHook.dll dele (o port já usa o da pasta de mods).
 */
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type { ViseState } from '../shared/mods';
import { PROXY, PROXY_ORIG, viseBeside } from './editions';
import { T } from './i18n';
import { larpPaths } from './larp';
import { log } from './logger';
import { fetchToFile } from './net-download';
import { currentMode } from './render-modes';

const run = promisify(execFile);
export const VISE_VERSION = '1.2.2';
const URL = `https://github.com/letilav0/VISE/releases/download/v${VISE_VERSION}/VISE-Runner-Bundle-${VISE_VERSION}-windows-x64.zip`;
const SHA256 = '06f92c6684e45f3eb51930889db33a2e8033fbecb0dd18bd5c2ab4086c249cdd';
const RECORD = '.vicestation-vise.json';
const WANTED = /^(xinput1_4\.dll|vise_core\.dll|vise\.ini|profiles\/[^/]+\.json|plugins\/vise-(luau|vfs|textures)\.asi|licenses\/(VISE|Luau)\.txt)$/i;

interface ViseRecord {
  version: string;
  files: { rel: string; sha256: string }[];
}

const hash = (file: string) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
/** A pasta do executável que abre o jogo: é dela que o Windows carrega o xinput1_4.dll. */
export const viseDir = (larpDir: string): string => path.dirname(larpPaths(larpDir).larpExe);

function readRecord(dir: string): ViseRecord | null {
  try {
    const r = JSON.parse(fs.readFileSync(path.join(dir, RECORD), 'utf8')) as ViseRecord;
    return Array.isArray(r.files) ? r : null;
  } catch {
    return null;
  }
}

/** Por que o VISE não entra neste port; null quando entra. */
export function viseBlock(larpDir: string): string | null {
  const p = larpPaths(larpDir);
  // Nestes, o motor nativo desenha num programa à parte, em outra pasta.
  if (p.port !== 'bogdy' && p.port !== 'lmb' && p.port !== 'larpcity' && p.port !== 'cnf' && currentMode(larpDir) === 'native') return T('O VISE não funciona com o motor Nativo deste port. Para usar mods que precisam dele, troque para o Legacy em Meu jogo.');
  try {
    if (fs.readFileSync(p.larpExe).includes(PROXY)) return null;
  } catch {
    /* sem o executável, não há onde instalar */
  }
  return T('O VISE não funciona neste port, nem os mods que precisam dele.');
}

export function viseState(larpDir: string): ViseState {
  const dir = viseDir(larpDir);
  const record = readRecord(dir);
  const here = viseBeside(dir);
  return { state: !here ? 'none' : record ? 'ours' : 'other', version: here ? (record?.version ?? null) : VISE_VERSION, update: here && record && record.version !== VISE_VERSION ? VISE_VERSION : null, blocked: here ? null : viseBlock(larpDir) };
}

/** Instala o VISE se faltar. Devolve true se instalou agora. */
export async function ensureVise(larpDir: string): Promise<boolean> {
  const dir = viseDir(larpDir);
  const old = readRecord(dir);
  if (viseBeside(dir) && (!old || old.version === VISE_VERSION)) return false;
  const blocked = viseBlock(larpDir);
  if (blocked) throw new Error(blocked);
  const temp = await fsp.mkdtemp(path.join(os.tmpdir(), 'vicestation-vise-'));
  try {
    const zip = path.join(temp, 'vise.zip');
    const test = process.env.VICE_STATION_TEST_VISE_ZIP;
    if (test) await fsp.copyFile(test, zip);
    else {
      await fetchToFile(URL, zip, { signal: AbortSignal.timeout(10 * 60_000) });
      if (hash(zip) !== SHA256) throw new Error(T('O arquivo baixado não confere com o publicado (SHA-256). Nada foi instalado.'));
    }
    const out = path.join(temp, 'x');
    await fsp.mkdir(out);
    await run(path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe'), ['-xf', zip, '-C', out, '--strip-components', '1'], { windowsHide: true, timeout: 5 * 60_000 });
    const files = fs.readdirSync(out, { recursive: true }).map(f => String(f).replace(/\\/g, '/')).filter(f => WANTED.test(f));
    const mine = new Set(old?.files.map(f => f.rel));
    const clash = files.find(f => f !== PROXY && f !== 'vise.ini' && !f.startsWith('licenses/') && !mine.has(f) && fs.existsSync(path.join(dir, f)));
    const proxy = path.join(dir, PROXY);
    const orig = path.join(dir, PROXY_ORIG);
    const foreign = !old && fs.existsSync(proxy);
    if (clash || (foreign && fs.existsSync(orig))) throw new Error(T('Já existe um arquivo com este nome na pasta de mods: {v0}. Nada foi trocado.', { v0: clash ?? PROXY_ORIG }));
    const record: ViseRecord = { version: VISE_VERSION, files: files.map(rel => ({ rel, sha256: hash(path.join(out, rel)) })) };
    try {
      await fsp.writeFile(path.join(dir, RECORD), JSON.stringify(record, null, 2), 'utf8');
      if (foreign) await fsp.rename(proxy, orig);
      // O xinput1_4.dll por último: sem ele, uma cópia interrompida não muda a abertura do jogo.
      for (const f of [...files.filter(f => f !== PROXY), PROXY]) {
        const to = path.join(dir, f);
        if (f === 'vise.ini' && fs.existsSync(to)) continue;
        await fsp.mkdir(path.dirname(to), { recursive: true });
        await fsp.copyFile(path.join(out, f), to);
      }
    } catch (error) {
      removeVise(larpDir);
      throw error;
    }
    await fsp.mkdir(path.join(dir, 'scripts'), { recursive: true });
    log('info', `VISE ${VISE_VERSION} instalado em ${dir}${foreign ? ' (o xinput1_4.dll que já estava continua valendo, atrás dele)' : ''}.`);
    return true;
  } finally {
    await fsp.rm(temp, { recursive: true, force: true }).catch(() => undefined);
  }
}

/** Tira só o que o VIceStation colocou e devolve o xinput1_4.dll que estava antes. Os scripts dos mods ficam. */
export function removeVise(larpDir: string): void {
  const dir = viseDir(larpDir);
  const record = readRecord(dir);
  if (!record) return;
  for (const f of record.files) {
    const full = path.resolve(dir, f.rel);
    if (!WANTED.test(f.rel) || !full.startsWith(path.resolve(dir) + path.sep) || !fs.existsSync(full)) continue;
    // Um arquivo que alguém trocou depois não é mais o do VIceStation.
    if (hash(full) === f.sha256) fs.rmSync(full, { force: true });
  }
  const orig = path.join(dir, PROXY_ORIG);
  const proxy = path.join(dir, PROXY);
  if (fs.existsSync(orig) && !fs.existsSync(proxy)) fs.renameSync(orig, proxy);
  for (const d of ['profiles', 'plugins', 'scripts', 'licenses']) if (fs.existsSync(path.join(dir, d)) && !fs.readdirSync(path.join(dir, d)).length) fs.rmdirSync(path.join(dir, d));
  fs.rmSync(path.join(dir, RECORD), { force: true });
  log('info', `VISE removido de ${dir}.`);
}

/** Ao atualizar o port: leva o VISE e as pastas de scripts e plugins para a pasta nova, sem trocar o que ela já traz. */
export async function carryVise(from: string, to: string): Promise<boolean> {
  const src = viseDir(from);
  const dst = viseDir(to);
  const record = readRecord(src);
  if (!record || !viseBeside(src) || viseBlock(to)) return false;
  const copy = async (rel: string) => {
    if (!fs.existsSync(path.join(src, rel)) || fs.existsSync(path.join(dst, rel))) return;
    await fsp.mkdir(path.dirname(path.join(dst, rel)), { recursive: true });
    await fsp.copyFile(path.join(src, rel), path.join(dst, rel));
  };
  if (fs.existsSync(path.join(dst, PROXY))) return false;
  for (const d of ['plugins', 'scripts'])
    if (fs.existsSync(path.join(src, d))) await fsp.cp(path.join(src, d), path.join(dst, d), { recursive: true, force: false, errorOnExist: false, filter: f => !/\.(ps1|cmd|bat|exe)$/i.test(f) });
  await copy(PROXY_ORIG);
  await copy(RECORD);
  for (const f of record.files) if (WANTED.test(f.rel)) await copy(f.rel);
  return true;
}
