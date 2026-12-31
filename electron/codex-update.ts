/**
 * Versões novas do VIce Codex, do GitHub dele (github.com/Nicknrss/vice-codex), sem esperar uma versão nova do VIceStation.
 *
 * O pacote VIce-Codex-VIceStation.zip traz a tela e o motor. É baixado para a pasta de dados, conferido pela soma SHA-256
 * publicada, e vale a versão mais nova entre a baixada e a que vem com o VIceStation. Uma versão publicada sem o pacote
 * ainda é avisada, com o endereço da página dela.
 */
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { CODEX_API, codexNewer } from '../shared/codex';
import { T } from './i18n';
import { parseExpandedAssets, USER_AGENT } from './larp-releases';
import { log } from './logger';
import { fetchToFile } from './net-download';

const run = promisify(execFile);
const REPO = 'Nicknrss/vice-codex';
const base = () => process.env.VICE_STATION_MODS_GITHUB || 'https://github.com';
const PACKAGE = 'VIce-Codex-VIceStation.zip';
const MAX_BYTES = 250 * 1024 * 1024;
const VERSION = /^\d+\.\d+\.\d+(-beta\.\d+)?$/;
const EXES = ['engine/vicecodex-engine.exe', 'engine/consoles/ViceCodexConsoles.exe'];

const root = (userData: string) => path.join(userData, 'vicecodex', 'app');
const hash = (file: string) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

export function packageVersion(dir: string): string | null {
  try {
    const c = JSON.parse(fs.readFileSync(path.join(dir, 'codex.json'), 'utf8')) as { version?: unknown; api?: unknown };
    return typeof c.version === 'string' && VERSION.test(c.version) && c.api === CODEX_API ? c.version : null;
  } catch {
    return null;
  }
}

/** O pacote em uso: o baixado, se estiver inteiro e for mais novo que o do VIceStation. Os programas são conferidos aqui. */
export function codexSource(userData: string, bundled: string): { version: string; dir: string } {
  const own = packageVersion(bundled) ?? '0.0.0';
  try {
    const k = JSON.parse(fs.readFileSync(path.join(root(userData), 'current.json'), 'utf8')) as { version: string; exes: Record<string, string> };
    const dir = path.join(root(userData), k.version);
    if (VERSION.test(k.version) && codexNewer(k.version, own) && packageVersion(dir) === k.version && EXES.every(f => (fs.existsSync(path.join(dir, f)) ? hash(path.join(dir, f)) === k.exes[f] : f !== EXES[0] && !k.exes[f]))) {
      return { version: k.version, dir };
    }
  } catch {
    /* nada baixado */
  }
  return { version: own, dir: bundled };
}

export interface CodexUpdate {
  version: string;
  notes: string;
  url: string;
  size: number;
  sha256: string;
  /** Falso: a versão saiu sem o pacote para o VIceStation. */
  auto: boolean;
}

const plain = (html: string) =>
  html
    .replace(/<li[^>]*>/g, '- ').replace(/<h[1-6][^>]*>/g, '\n## ').replace(/<\/?strong>/g, '**').replace(/<\/(p|li|h[1-6]|ul)>|<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/\n\s*\n\s*(\n\s*)+/g, '\n\n').trim();

/** As versões do releases.atom, da mais nova para a mais antiga, com as notas em texto. */
export function codexReleases(xml: string): { version: string; tag: string; notes: string }[] {
  const out = new Map<string, { version: string; tag: string; notes: string }>();
  for (const e of xml.split(/<entry>/).slice(1)) {
    const tag = decodeURIComponent(/\/releases\/tag\/([^"<?#\s]+)"/.exec(e)?.[1] ?? '');
    const version = tag.replace(/^v/i, '');
    // O conteúdo vem com o HTML escapado uma vez.
    const html = (/<content[^>]*>([\s\S]*?)<\/content>/.exec(e)?.[1] ?? '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
    if (VERSION.test(version)) out.set(version, { version, tag, notes: plain(html).slice(0, 20_000) });
  }
  return [...out.values()].sort((a, b) => (codexNewer(a.version, b.version) ? -1 : 1));
}

let found: CodexUpdate | null = null;
let checkedAt = 0;
let checkedBase = '';

const get = async (url: string) => {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(T('O GitHub não respondeu à consulta do mod ({v0}).', { v0: res.status }));
  return res.text();
};

/** Procura uma versão mais nova que a em uso. Lança se o GitHub não responder. */
export async function checkCodex(have: string, force: boolean): Promise<CodexUpdate | null> {
  if (force || checkedBase !== base() || Date.now() - checkedAt > 10 * 60_000) {
    let next: CodexUpdate | null = null;
    const newer = codexReleases(await get(`${base()}/${REPO}/releases.atom`)).filter(r => codexNewer(r.version, have));
    for (const r of newer.slice(0, 3)) {
      const assets = parseExpandedAssets(await get(`${base()}/${REPO}/releases/expanded_assets/${encodeURIComponent(r.tag)}`), base());
      const asset = assets.find(a => a.name === PACKAGE && a.digest && a.size <= MAX_BYTES);
      if (asset) {
        next = { version: r.version, notes: r.notes, url: asset.browser_download_url, size: asset.size, sha256: asset.digest!.replace(/^sha256:/i, '').toLowerCase(), auto: true };
        break;
      }
      // Uma tag aparece na lista antes de os arquivos existirem: só avisa a que já tem o que baixar.
      if (!next && assets.some(a => /setup\.exe$/i.test(a.name))) next = { version: r.version, notes: r.notes, url: `https://github.com/${REPO}/releases/tag/${r.tag}`, size: 0, sha256: '', auto: false };
    }
    found = next;
    checkedAt = Date.now();
    checkedBase = base();
  }
  return codexUpdate(have);
}

/** A versão nova já encontrada, sem consultar a internet. */
export const codexUpdate = (have: string): CodexUpdate | null => (found && codexNewer(found.version, have) ? found : null);

function files(dir: string, rel = ''): string[] {
  return fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).flatMap(e => {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isSymbolicLink()) throw new Error(T('O pacote do mod tem atalhos para fora dele e foi recusado.'));
    return e.isDirectory() ? files(dir, r) : [r];
  });
}

/** Baixa, confere e deixa pronta a versão encontrada. `stop` fecha o motor antes da troca. */
export async function downloadCodex(userData: string, have: string, stop: () => Promise<void>): Promise<string> {
  const want = await checkCodex(have, true);
  if (!want?.auto) throw new Error(T('O VIce Codex já está na versão mais nova.'));
  await fsp.mkdir(root(userData), { recursive: true });
  const temp = await fsp.mkdtemp(path.join(root(userData), 'baixando-'));
  try {
    const zip = path.join(temp, 'pacote.zip');
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 20 * 60_000);
    try {
      await fetchToFile(want.url, zip, { signal: abort.signal, onProgress: n => n > MAX_BYTES && abort.abort() });
    } finally {
      clearTimeout(timer);
    }
    if (hash(zip) !== want.sha256) throw new Error(T('O arquivo baixado não confere com o publicado (SHA-256). Nada foi instalado.'));
    const x = path.join(temp, 'x');
    await fsp.mkdir(x);
    await run(path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe'), ['-xf', zip, '-C', x], { windowsHide: true, timeout: 180_000 });
    const list = files(x);
    const bad = list.some(f => !/^(codex\.json|web\/.+|engine\/.+)$/.test(f) || (/\.(exe|dll|bat|cmd|ps1|vbs|com|scr|msi)$/i.test(f) && !EXES.includes(f)));
    if (bad || !list.includes('web/index.html') || !list.includes(EXES[0])) throw new Error(T('O pacote do VIce Codex não está no formato esperado. Nada foi instalado.'));
    if (packageVersion(x) !== want.version) throw new Error(T('Esta versão do VIce Codex pede um VIceStation mais novo.'));
    await stop();
    const dir = path.join(root(userData), want.version);
    await fsp.rm(dir, { recursive: true, force: true });
    await fsp.rename(x, dir);
    const exes = Object.fromEntries(EXES.filter(f => fs.existsSync(path.join(dir, f))).map(f => [f, hash(path.join(dir, f))]));
    const file = path.join(root(userData), 'current.json');
    await fsp.writeFile(`${file}.tmp`, JSON.stringify({ version: want.version, exes }), 'utf8');
    await fsp.rename(`${file}.tmp`, file);
    for (const e of await fsp.readdir(root(userData), { withFileTypes: true })) {
      if (e.isDirectory() && VERSION.test(e.name) && e.name !== want.version) await fsp.rm(path.join(root(userData), e.name), { recursive: true, force: true }).catch(() => undefined);
    }
    log('info', `VIce Codex ${want.version} baixado.`);
    return want.version;
  } finally {
    await fsp.rm(temp, { recursive: true, force: true }).catch(() => undefined);
  }
}
