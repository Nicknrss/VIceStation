/**
 * Versões novas do VIceMenu, do GitHub dele (github.com/Nicknrss/VIceMenu), sem esperar uma versão nova do VIceStation.
 *
 * O pacote VIceMenu-<versão>-mods.zip é baixado para a pasta de dados, conferido pela soma SHA-256 publicada, e passa a ser
 * a origem do menu em todos os ports. Vale a versão mais nova entre a baixada e a que vem com o VIceStation. A lista vem do
 * releases.atom: a página "latest" não mostra os pré-lançamentos.
 */
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { modNewer } from '../shared/mods';
import { VICEMENU_VERSION } from '../shared/vicemenu';
import { T } from './i18n';
import { parseExpandedAssets, USER_AGENT } from './larp-releases';
import { log } from './logger';
import { fetchToFile } from './net-download';

const run = promisify(execFile);
const REPO = 'Nicknrss/VIceMenu';
const base = () => process.env.VICE_STATION_MODS_GITHUB || 'https://github.com';
const PACKAGE = /^VIceMenu-[\w.-]+-mods\.zip$/i;
const MAX_BYTES = 100 * 1024 * 1024;
const VERSION = /^\d+(\.\d+){1,3}(-[\w.]+)?$/;

interface Kept {
  version: string;
  asi: string;
  hook: string;
}
const root = (userData: string) => path.join(userData, 'vicemenu');
const hash = (file: string) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

/** A versão baixada, se estiver inteira e for mais nova que a do VIceStation. */
function kept(userData: string): { version: string; dir: string } | null {
  try {
    const k = JSON.parse(fs.readFileSync(path.join(root(userData), 'current.json'), 'utf8')) as Kept;
    if (!VERSION.test(k.version) || !modNewer(k.version, VICEMENU_VERSION)) return null;
    const dir = path.join(root(userData), k.version);
    return hash(path.join(dir, 'VIceMenu.asi')) === k.asi && hash(path.join(dir, 'ViceHook.dll')) === k.hook ? { version: k.version, dir } : null;
  } catch {
    return null;
  }
}

/** De onde o menu é instalado nos ports, e em que versão. */
export function viceMenuSource(userData: string, bundled: string): { version: string; dir: string } {
  return kept(userData) ?? { version: VICEMENU_VERSION, dir: bundled };
}

/** As versões da lista do GitHub, da mais nova para a mais antiga. */
export function atomVersions(xml: string): string[] {
  const tags = [...xml.matchAll(/\/releases\/tag\/([^"<?#\s]+)"/g)].map(m => decodeURIComponent(m[1])).filter(t => VERSION.test(t.replace(/^v/i, '')));
  return [...new Set(tags)].sort((a, b) => (a === b ? 0 : modNewer(a, b) ? -1 : 1));
}

interface Found {
  version: string;
  url: string;
  sha256: string;
}
let found: Found | null = null;
let checkedAt = 0;

const get = async (url: string) => {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(T('O GitHub não respondeu à consulta do mod ({v0}).', { v0: res.status }));
  return res.text();
};

/** Procura uma versão mais nova que a em uso, com o pacote já publicado. Lança se o GitHub não responder. */
export async function checkViceMenu(userData: string, force: boolean): Promise<string | null> {
  const have = kept(userData)?.version ?? VICEMENU_VERSION;
  if (force || Date.now() - checkedAt > 10 * 60_000) {
    let next: Found | null = null;
    const newer = atomVersions(await get(`${base()}/${REPO}/releases.atom`)).filter(tag => modNewer(tag, have));
    // Uma tag aparece na lista antes de o pacote existir: vale a mais nova que já dá para baixar.
    for (const tag of newer.slice(0, 3)) {
      const asset = parseExpandedAssets(await get(`${base()}/${REPO}/releases/expanded_assets/${encodeURIComponent(tag)}`), base()).find(a => PACKAGE.test(a.name) && a.digest && a.size <= MAX_BYTES);
      if (!asset) continue;
      next = { version: tag.replace(/^v/i, ''), url: asset.browser_download_url, sha256: asset.digest!.replace(/^sha256:/i, '').toLowerCase() };
      break;
    }
    found = next;
    checkedAt = Date.now();
  }
  return viceMenuUpdate(userData);
}

/** A versão nova já encontrada, sem consultar a internet. */
export function viceMenuUpdate(userData: string): string | null {
  return found && modNewer(found.version, kept(userData)?.version ?? VICEMENU_VERSION) ? found.version : null;
}

function files(dir: string, rel = ''): string[] {
  return fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).flatMap(e => {
    const r = path.join(rel, e.name);
    if (e.isSymbolicLink()) throw new Error(T('O pacote do mod tem atalhos para fora dele e foi recusado.'));
    return e.isDirectory() ? files(dir, r) : [r];
  });
}

/** Baixa e confere a versão encontrada. Ela entra nos ports na próxima vez que o menu for instalado. */
export async function downloadViceMenu(userData: string): Promise<string> {
  await checkViceMenu(userData, true);
  const want = found;
  if (!want) throw new Error(T('O VIceMenu já está na versão mais nova.'));
  await fsp.mkdir(root(userData), { recursive: true });
  const temp = await fsp.mkdtemp(path.join(root(userData), 'baixando-'));
  try {
    const zip = path.join(temp, 'pacote.zip');
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 5 * 60_000);
    try {
      await fetchToFile(want.url, zip, { signal: stop.signal, onProgress: n => n > MAX_BYTES && stop.abort() });
    } finally {
      clearTimeout(timer);
    }
    if (hash(zip) !== want.sha256) throw new Error(T('O arquivo baixado não confere com o publicado (SHA-256). Nada foi instalado.'));
    const x = path.join(temp, 'x');
    await fsp.mkdir(x);
    await run(path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe'), ['-xf', zip, '-C', x], { windowsHide: true, timeout: 60_000 });
    const list = files(x).map(f => f.replace(/\\/g, '/'));
    // Só o menu, o ViceHook e a pasta de dados dele.
    if (!list.includes('VIceMenu.asi') || !list.includes('ViceHook.dll') || !list.some(f => f.startsWith('VIceMenu/')) || list.some(f => f.startsWith('VIceMenu/') && /\.(exe|dll|asi|bat|cmd|ps1|vbs|js)$/i.test(f))) {
      throw new Error(T('O pacote do VIceMenu não está no formato esperado. Nada foi instalado.'));
    }
    const dir = path.join(root(userData), want.version);
    await fsp.rm(dir, { recursive: true, force: true });
    await fsp.mkdir(dir);
    for (const name of ['VIceMenu.asi', 'ViceHook.dll', 'VIceMenu']) await fsp.cp(path.join(x, name), path.join(dir, name), { recursive: true });
    const now: Kept = { version: want.version, asi: hash(path.join(dir, 'VIceMenu.asi')), hook: hash(path.join(dir, 'ViceHook.dll')) };
    const file = path.join(root(userData), 'current.json');
    await fsp.writeFile(`${file}.tmp`, JSON.stringify(now), 'utf8');
    await fsp.rename(`${file}.tmp`, file);
    for (const e of await fsp.readdir(root(userData), { withFileTypes: true })) {
      if (e.isDirectory() && VERSION.test(e.name) && e.name !== want.version) await fsp.rm(path.join(root(userData), e.name), { recursive: true, force: true }).catch(() => undefined);
    }
    log('info', `VIceMenu ${want.version} baixado.`);
    return want.version;
  } finally {
    await fsp.rm(temp, { recursive: true, force: true }).catch(() => undefined);
  }
}
