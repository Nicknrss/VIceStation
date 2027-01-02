/**
 * Aba Mods: o catálogo do PortWatch e a instalação de um mod na pasta de mods do port.
 *
 * Os mods são feitos por outras pessoas e baixados da release deles no GitHub: plugins do ViceHook (.asi) e módulos (.dll) vão para
 * a pasta de mods; scripts (.luau) e plugins do VISE, para scripts e plugins ao lado do executável (vise.ts). Aqui só se
 * copia arquivo: nada do pacote é executado, programas e scripts do Windows ficam de fora, e nenhum arquivo que já
 * estava na pasta é trocado. Cada mod instalado fica anotado com os arquivos dele, para sair sem deixar sobras.
 */
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { GITHUB_REPO, modNewer, modVerdict, parseMods, RADIO, type InstalledMod, type ModEntry, type ModsInfo } from '../shared/mods';
import { T } from './i18n';
import { nativeImage } from 'electron';
import { larpPaths } from './larp';
import { parseExpandedAssets, USER_AGENT } from './larp-releases';
import { log } from './logger';
import { fetchToFile } from './net-download';
import { viceMenuModsDir } from './vicemenu';
import { ensureVise, viseBlock, viseDir, viseState } from './vise';

const run = promisify(execFile);
const catalogUrl = () => process.env.VICE_STATION_MODS_URL || 'https://portwatch-vi.xyz/data/mods.json';
const githubBase = () => process.env.VICE_STATION_MODS_GITHUB || 'https://github.com';
const FRESH_MS = 60 * 60_000;
const MAX_BYTES = 400 * 1024 * 1024;
const MAX_FILES = 3000;
const RECORD = '.vicestation-mods.json';
/** Os que o jogador tirou deste port: a troca de port não os traz de volta. */
const REMOVED = '.vicestation-mods-removed.json';
/** Arquivos do próprio VIceStation e do port: um mod nunca os troca nem os apaga. */
const RESERVED = /^(vicehook\.(dll|log|ini)|vicemenu\.asi|viceexit\.(asi|ini)|bogdymenu\.asi(\.off)?|\.vicestation.*|vicemenu[\\/].*|bogdymenu[\\/].*)$/i;
/** Os plugins do próprio VISE, que alguns pacotes repetem. */
const VISE_OWN = /^plugins[\\/](vise-[^\\/]*\.asi|locales[\\/].*)$/i;
/** Nada que o Windows execute sozinho entra na pasta. */
const PROGRAM = /\.(exe|com|scr|msi|msix|bat|cmd|ps1|psm1|vbs|vbe|js|jse|wsf|hta|lnk|url|reg|sys)$/i;
const SKIP_ASSET = /source|\bsrc\b|linux|macos|darwin|symbols|\bpdb\b|\bsdk\b|\.so\b/i;

interface Recorded extends Omit<InstalledMod, 'update'> {
  files: { rel: string; sha256: string }[];
}

const cacheFile = (userData: string) => path.join(userData, 'mods-catalog.json');
let memory: { at: number; updated: string | null; mods: ModEntry[] } | null = null;

async function catalog(userData: string, force: boolean): Promise<{ updated: string | null; mods: ModEntry[]; offline: boolean }> {
  if (!force && memory && Date.now() - memory.at < FRESH_MS) return { ...memory, offline: false };
  try {
    const res = await fetch(catalogUrl(), { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    if (text.length > 30e6) throw new Error('catálogo grande demais');
    const parsed = parseMods(JSON.parse(text));
    if (!parsed.mods.length) throw new Error('catálogo vazio');
    memory = { at: Date.now(), ...parsed };
    await fsp.writeFile(cacheFile(userData), text, 'utf8').catch(() => undefined);
    return { ...parsed, offline: false };
  } catch (error) {
    log('warn', `Catálogo de mods indisponível: ${error instanceof Error ? error.message : String(error)}`);
    try {
      return { ...parseMods(JSON.parse(await fsp.readFile(cacheFile(userData), 'utf8'))), offline: true };
    } catch {
      throw new Error(T('Não foi possível carregar a lista de mods. Confira a internet e tente de novo.'));
    }
  }
}

/** Só os sites onde os projetos moram: o endereço vem de um catálogo de terceiros. */
const IMAGE_HOST = /^((.+\.)?githubusercontent\.com|(.+\.)?githubassets\.com|github\.com|(.+\.)?codeberg\.org|(.+\.)?codefloe\.com|(.+\.)?gitlab\.com|(.+\.)?gravatar\.com)$/i;
const IMAGE_MAX = 15 * 1024 * 1024;
const imageType = (b: Buffer): string | null =>
  b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ? 'image/png'
  : b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg'
  : b.toString('latin1', 0, 4) === 'GIF8' ? 'image/gif'
  : b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' ? 'image/webp'
  : /<svg[\s>]/i.test(b.toString('utf8', 0, 2000)) ? 'image/svg+xml'
  : null;

/** Imagem de um mod: do disco, ou da internet na primeira vez. As grandes são reduzidas antes de guardar. */
export async function modImage(userData: string, kind: 'image' | 'avatar', id: string, radioLogo: string): Promise<{ body: Buffer; type: string } | null> {
  try {
    if (id === RADIO.id) return { body: await fsp.readFile(radioLogo), type: 'image/png' };
    const mod = (await catalog(userData, false)).mods.find(m => m.id === id);
    const url = mod?.[kind];
    if (!url || !IMAGE_HOST.test(new URL(url).hostname)) return null;
    const dir = path.join(userData, 'mods-images');
    const file = path.join(dir, crypto.createHash('sha256').update(url).digest('hex'));
    const cached = await fsp.readFile(file).catch(() => null);
    const old = cached && imageType(cached);
    if (cached && old) return { body: cached, type: old };
    const res = await fetch(process.env.VICE_STATION_MODS_IMAGE || url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(25000) });
    if (!res.ok || Number(res.headers.get('content-length') ?? 0) > IMAGE_MAX) return null;
    let body: Buffer = Buffer.from(await res.arrayBuffer());
    let type = imageType(body);
    if (!type || body.length > IMAGE_MAX) return null;
    if ((type === 'image/png' || type === 'image/jpeg') && body.length > 250_000) {
      const img = nativeImage.createFromBuffer(body);
      if (img.getSize().width > 900) {
        body = img.resize({ width: 900, quality: 'good' }).toJPEG(86);
        type = 'image/jpeg';
      }
    }
    await fsp.mkdir(dir, { recursive: true });
    await fsp.writeFile(file, body);
    return { body, type };
  } catch {
    return null;
  }
}

function readRecord(mods: string): Recorded[] {
  try {
    const v = JSON.parse(fs.readFileSync(path.join(mods, RECORD), 'utf8')) as Recorded[];
    return Array.isArray(v) ? v.filter(m => typeof m?.id === 'string' && Array.isArray(m.files)) : [];
  } catch {
    return [];
  }
}

function writeRecord(mods: string, list: Recorded[]): void {
  const file = path.join(mods, RECORD);
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(list, null, 2), 'utf8');
  fs.renameSync(`${file}.tmp`, file);
}

function readRemoved(mods: string): string[] {
  try {
    const v = JSON.parse(fs.readFileSync(path.join(mods, REMOVED), 'utf8')) as unknown;
    return Array.isArray(v) ? v.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}
function noteRemoved(mods: string, id: string, gone: boolean): void {
  const list = readRemoved(mods);
  if (list.includes(id) === gone) return;
  fs.writeFileSync(path.join(mods, REMOVED), JSON.stringify(gone ? [...list, id] : list.filter(x => x !== id)), 'utf8');
}

const hash = (file: string) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const inside = (dir: string, rel: string) => {
  const full = path.resolve(dir, rel);
  return full.startsWith(path.resolve(dir) + path.sep) ? full : null;
};

/** Onde há mods anotados: a pasta de mods e a do executável (os do VISE). */
const modDirs = (larpDir: string) => [viceMenuModsDir(larpDir), viseDir(larpDir)];

const latest = new Map<string, { at: number; tag: string | null }>();
/** A versão publicada na página do projeto; null sem release (o GitHub leva então à lista, e não a uma tag) ou sem resposta. */
async function latestTag(repo: string, force: boolean): Promise<string | null> {
  const known = latest.get(repo);
  if (!force && known && Date.now() - known.at < 60_000) return known.tag;
  let tag = known?.tag ?? null;
  try {
    const res = await fetch(`${githubBase()}/${repo}/releases/latest`, { headers: { 'User-Agent': USER_AGENT }, redirect: 'manual', signal: AbortSignal.timeout(6000) });
    const hit = /\/releases\/tag\/([^/?#]+)$/.exec(res.headers.get('location') ?? '')?.[1];
    if (hit || res.status < 400) tag = hit ? decodeURIComponent(hit) : null;
  } catch {
    /* sem resposta, vale o que já se sabia */
  }
  latest.set(repo, { at: Date.now(), tag });
  return tag;
}

/** A versão a instalar: a da página do projeto ou a do catálogo, a mais nova das duas (ele também lista pré-lançamentos). */
async function newestTag(mod: ModEntry, force: boolean): Promise<string | null> {
  const page = mod.repo && GITHUB_REPO.test(mod.repo) ? await latestTag(mod.repo, force) : null;
  return page && mod.tag ? (modNewer(mod.tag, page) ? mod.tag : page) : (page ?? mod.tag);
}

export async function modsInfo(userData: string, larpDir: string | null, force = false): Promise<ModsInfo> {
  const ok = !!larpDir && fs.existsSync(larpDir);
  const records = ok ? modDirs(larpDir!).flatMap(readRecord) : [];
  const [base, tag] = await Promise.all([catalog(userData, force), latestTag(RADIO.repo!, force)]);
  const have = new Set(records.map(m => m.id));
  // Só dos instalados: uma consulta por mod da lista inteira seria demais.
  const own = await Promise.all([{ ...RADIO, tag }, ...base.mods.filter(m => m.repo?.toLowerCase() !== RADIO.repo!.toLowerCase())].map(async m => (have.has(m.id) && m.id !== RADIO.id ? { ...m, tag: await newestTag(m, force) } : m)));
  const known = new Map(own.map(m => [m.id, m]));
  const extra = records.filter(m => !known.has(m.id));
  const list = { ...base, mods: [...own, ...extra.map((m): ModEntry => ({ ...RADIO, id: m.id, name: m.name, author: '', repo: null, url: '', category: 'other', image: null, listedAt: m.at, tag: null, licence: null, local: true }))] };
  return {
    ...list,
    port: ok ? larpPaths(larpDir!).port : null,
    installed: records.map(({ id, name, tag: mine, at, from }) => {
      const next = known.get(id)?.tag;
      return { id, name, tag: mine, at, ...(from ? { from } : {}), update: next && modNewer(next, mine) ? next : null };
    }),
    vise: ok ? viseState(larpDir!) : null,
  };
}

/** Para o ponto na aba: sem mods instalados, nem consulta a internet. */
export async function countUpdates(userData: string, larpDir: string | null): Promise<number> {
  if (!larpDir || !fs.existsSync(larpDir)) return 0;
  const vise = viseState(larpDir).update ? 1 : 0;
  if (!modDirs(larpDir).some(d => readRecord(d).length)) return vise;
  return (await modsInfo(userData, larpDir)).installed.filter(m => m.update).length + vise;
}

function walk(dir: string, rel = '', out: string[] = []): string[] {
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const r = path.join(rel, e.name);
    if (e.isSymbolicLink()) throw new Error(T('O pacote do mod tem atalhos para fora dele e foi recusado.'));
    if (e.isDirectory()) walk(dir, r, out);
    else if (e.isFile()) out.push(r);
    if (out.length > MAX_FILES) throw new Error(T('O pacote do mod tem arquivos demais.'));
  }
  return out;
}

export interface ModPlan {
  /** Precisa do VISE: os destinos partem da pasta do executável, e não da pasta de mods. */
  vise: boolean;
  files: { from: string; to: string }[];
  /** Programas do pacote que ficaram de fora. */
  skipped: number;
}

/**
 * Para onde vai cada arquivo do pacote. `isVise` diz se um .asi solto foi feito para o VISE.
 * Pastas plugins/ e scripts/ mandam; sem elas, vale a pasta do .asi, .luau ou .dll mais raso.
 */
export function modPlan(files: string[], isVise: (file: string) => boolean = () => false): ModPlan {
  const parts = (f: string) => f.split(/[\\/]/);
  const shallow = (re: RegExp) => files.filter(f => re.test(f) && !RESERVED.test(path.basename(f))).sort((a, b) => parts(a).length - parts(b).length)[0];
  const pick = (root: string, prefix: string) => files.filter(f => root === '.' || f.startsWith(root + path.sep)).map(f => ({ from: f, to: path.join(prefix, root === '.' ? f : path.relative(root, f)) }));
  const done = (vise: boolean, all: ModPlan['files']): ModPlan => ({
    vise,
    files: all.filter(f => !PROGRAM.test(f.to) && !RESERVED.test(f.to) && !(vise && (VISE_OWN.test(f.to) || RESERVED.test(path.basename(f.to)))) && !/^(readme|licen[cs]e|changelog|notice)[^\\/]*$/i.test(path.basename(f.to))),
    skipped: all.filter(f => /\.(exe|com|scr)$/i.test(f.to)).length,
  });
  // O pacote já vem no formato do VISE.
  const own = files
    .map(f => ({ f, i: parts(f).findIndex(p => /^(plugins|scripts)$/i.test(p)) }))
    .filter(x => x.i >= 0 && (/\.luau$/i.test(x.f) || (/^plugins$/i.test(parts(x.f)[x.i]) && /\.asi$/i.test(x.f) && !VISE_OWN.test(parts(x.f).slice(x.i).join(path.sep)))))
    .sort((a, b) => a.i - b.i)[0];
  if (own) {
    const base = parts(own.f).slice(0, own.i).join(path.sep) || '.';
    return done(true, pick(base, '').filter(x => /^(plugins|scripts|mods)[\\/]/i.test(x.to)));
  }
  const asi = shallow(/\.asi$/i);
  if (asi) return isVise(asi) ? done(true, pick(path.dirname(asi), 'plugins')) : done(false, pick(path.dirname(asi), ''));
  const luau = shallow(/\.luau$/i);
  if (luau) return done(true, pick(path.dirname(luau), 'scripts'));
  const dll = shallow(/\.dll$/i);
  return dll ? done(false, pick(path.dirname(dll), '')) : { vise: false, files: [], skipped: files.filter(f => /\.exe$/i.test(f)).length };
}

/** O pacote certo da release: compactado antes de arquivo solto, e nunca o da outra marca de placa. */
export function pickAsset<A extends { name: string }>(assets: A[], vendor: string | null): A | undefined {
  const other = vendor === 'AMD' ? /nvidia|geforce|\brtx/i : vendor === 'NVIDIA' ? /\bamd\b|radeon|rdna/i : null;
  const rank = (n: string) => ['zip', '7z', 'rar', 'asi', 'luau', 'dll'].indexOf(n.split('.').pop()!.toLowerCase()) + (other?.test(n.replace(/_/g, ' ')) ? 10 : 0);
  return assets.filter(a => /\.(zip|7z|rar|asi|luau|dll)$/i.test(a.name) && !SKIP_ASSET.test(a.name) && !RESERVED.test(a.name)).sort((a, b) => rank(a.name) - rank(b.name))[0];
}

interface Target {
  larpDir: string;
  hook: string;
}
const unpack = async (file: string, to: string): Promise<void> => {
  await run(path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe'), ['-xf', file, '-C', to], { windowsHide: true, timeout: 5 * 60_000 });
};

/** O pacote da VIceTubeRadio (docs/INTEGRACAO.md dela): o plugin e o programa dela, os dois na pasta de mods. */
function radioPlan(mods: string, extracted: string): ModPlan {
  const files = walk(extracted).filter(f => /^VIceTubeRadio\.(asi|exe)$/i.test(f));
  if (files.length !== 2) throw new Error(T('O pacote deste mod não traz nada que o jogo carregue (.asi, .dll ou .luau). Nada foi instalado.'));
  if (fs.existsSync(path.join(mods, 'vi_radio.asi'))) throw new Error(T('A GTA VI Spotify Radio (vi_radio.asi) está neste port e não funciona junto com a VIceTubeRadio. Remova-a antes.'));
  // Quem cuida da versão é o VIceStation; o ajuste que o jogador já tiver fica.
  const toml = 'VIceTubeRadio.toml';
  if (!fs.existsSync(path.join(mods, toml)) || readRecord(mods).some(m => m.id === RADIO.id)) {
    fs.writeFileSync(path.join(extracted, toml), 'auto_update = off\n', 'utf8');
    files.push(toml);
  }
  return { vise: false, files: files.map(f => ({ from: f, to: f })), skipped: 0 };
}

/** Com o programa da VIceTubeRadio aberto, o Windows não deixa trocar nem apagar o arquivo. */
function radioFree(larpDir: string): void {
  const exe = path.join(viceMenuModsDir(larpDir), 'VIceTubeRadio.exe');
  if (!fs.existsSync(exe)) return;
  try {
    fs.closeSync(fs.openSync(exe, 'r+'));
  } catch {
    throw new Error(T('Feche a VIceTubeRadio e tente de novo.'));
  }
}

/** Abre a janela da VIceTubeRadio que o VIceStation instalou: é nela que se entra no YouTube. */
export function radioApp(larpDir: string): string {
  const dir = viceMenuModsDir(larpDir);
  const exe = path.join(dir, 'VIceTubeRadio.exe');
  if (!readRecord(dir).some(m => m.id === RADIO.id) || !fs.existsSync(exe)) throw new Error(T('Este mod não está mais na lista.'));
  return exe;
}

export async function installMod(opts: Target & { userData: string; id: string; vendor: string | null }): Promise<{ viseAdded: boolean; skipped: number }> {
  const isRadio = opts.id === RADIO.id;
  const found = isRadio ? RADIO : (await catalog(opts.userData, false)).mods.find(m => m.id === opts.id);
  const mod = found && { ...found, tag: await newestTag(found, true) };
  if (!mod) throw new Error(T('Este mod não está mais na lista.'));
  if (!mod.repo || !GITHUB_REPO.test(mod.repo) || !mod.tag) throw new Error(T('Este mod não tem um pacote pronto. Abra a página dele para instalar à mão.'));
  const page = await fetch(`${githubBase()}/${mod.repo}/releases/expanded_assets/${encodeURIComponent(mod.tag)}`, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(20000) });
  if (!page.ok) throw new Error(T('O GitHub não respondeu à consulta do mod ({v0}).', { v0: page.status }));
  const assets = parseExpandedAssets(await page.text(), githubBase());
  const asset = isRadio ? assets.find(a => a.name === 'VIceTubeRadio.zip') : pickAsset(assets, opts.vendor);
  if (!asset) throw new Error(T('Este mod não tem um pacote pronto. Abra a página dele para instalar à mão.'));
  if (asset.size > MAX_BYTES) throw new Error(T('O pacote do mod é grande demais para instalar por aqui.'));

  const temp = await fsp.mkdtemp(path.join(os.tmpdir(), 'vicestation-mod-'));
  try {
    const file = path.join(temp, 'pacote');
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 10 * 60_000);
    try {
      await fetchToFile(asset.browser_download_url, file, { signal: stop.signal, onProgress: n => n > MAX_BYTES && stop.abort() });
    } finally {
      clearTimeout(timer);
    }
    const want = asset.digest?.replace(/^sha256:/i, '').toLowerCase();
    // Num pacote que traz programa, a soma publicada é obrigatória.
    if (want ? hash(file) !== want : isRadio) throw new Error(T('O arquivo baixado não confere com o publicado (SHA-256). Nada foi instalado.'));
    const extracted = path.join(temp, 'x');
    await fsp.mkdir(extracted);
    if (/\.(asi|luau|dll)$/i.test(asset.name)) await fsp.rename(file, path.join(extracted, path.basename(asset.name)));
    else await unpack(file, extracted);
    if (isRadio) radioFree(opts.larpDir);
    return await place(opts, { id: mod.id, name: mod.name, tag: mod.tag }, extracted, isRadio ? radioPlan(viceMenuModsDir(opts.larpDir), extracted) : undefined);
  } finally {
    await fsp.rm(temp, { recursive: true, force: true }).catch(() => undefined);
  }
}

const ARCHIVE = /\.(zip|7z|rar)$/i;
/**
 * Mods do próprio jogador: cada pacote ou pasta é um mod; arquivos soltos escolhidos juntos são um só. Com `replace`, o arquivo
 * é a versão nova desse mod importado, seja qual for o nome dele.
 */
export async function importMods(opts: Target & { paths: string[]; replace?: string }): Promise<{ viseAdded: boolean; skipped: number; imported: string[] }> {
  const loose: string[] = [];
  const groups: { name: string; paths: string[] }[] = [];
  for (const p of opts.paths) {
    const st = await fsp.stat(p);
    if (st.isDirectory()) groups.push({ name: path.basename(p), paths: [p] });
    else if (ARCHIVE.test(p)) groups.push({ name: path.basename(p).replace(ARCHIVE, ''), paths: [p] });
    else loose.push(p);
  }
  if (loose.length) {
    const main = loose.find(f => /\.asi$/i.test(f)) ?? loose.find(f => /\.(luau|dll)$/i.test(f));
    if (!main) throw new Error(T('Formato não aceito: {v0}. Use .zip, .7z, .rar, .asi, .luau ou .dll.', { v0: path.basename(loose[0]) }));
    groups.push({ name: path.basename(main).replace(/\.\w+$/, ''), paths: loose });
  }
  const target = opts.replace ? modDirs(opts.larpDir).flatMap(readRecord).find(m => m.id === opts.replace && m.id.startsWith('own:')) : undefined;
  if (opts.replace && (!target || groups.length !== 1)) throw new Error(T('Este mod não está mais na lista.'));
  const done = { viseAdded: false, skipped: 0, imported: [] as string[] };
  for (const g of groups) {
    const temp = await fsp.mkdtemp(path.join(os.tmpdir(), 'vicestation-mod-'));
    try {
      const x = path.join(temp, 'x');
      await fsp.mkdir(x);
      if (ARCHIVE.test(g.paths[0]) && g.paths !== loose) {
        await unpack(g.paths[0], x).catch(() => {
          throw new Error(T('Não foi possível abrir o pacote: {v0}.', { v0: path.basename(g.paths[0]) }));
        });
      } else
        for (const p of g.paths) {
          // Antes de copiar: nem atalhos, nem uma pasta com o disco inteiro dentro.
          if ((await fsp.stat(p)).isDirectory()) {
            walk(p);
            await fsp.cp(p, x, { recursive: true });
          } else await fsp.copyFile(p, path.join(x, path.basename(p)));
        }
      const name = target?.name ?? (g.name.trim().slice(0, 90) || 'mod');
      // Com dois-pontos: nenhum id do catálogo os aceita.
      const id = target?.id ?? `own:${crypto.createHash('sha256').update(name.toLowerCase()).digest('hex').slice(0, 12)}`;
      const r = await place(opts, { id, name, tag: '' }, x, undefined, g.paths === loose);
      done.viseAdded ||= r.viseAdded;
      done.skipped += r.skipped;
      done.imported.push(name);
    } finally {
      await fsp.rm(temp, { recursive: true, force: true }).catch(() => undefined);
    }
  }
  return done;
}

/** Copia um pacote já aberto para o port e anota os arquivos dele. */
async function place(opts: Target, mod: { id: string; name: string; tag: string }, extracted: string, plan?: ModPlan, loose = false): Promise<{ viseAdded: boolean; skipped: number }> {
  const { vise, files, skipped } = plan ?? modPlan(walk(extracted), f => {
    const code = fs.readFileSync(path.join(extracted, f));
    return code.includes('vise_plugin_') && !code.includes('ViceHook.dll');
  });
  if (!files.length) throw new Error(skipped ? T('Este mod só funciona com um programa próprio, e o VIceStation não executa programas de outras pessoas. Nada foi instalado.') : T('O pacote deste mod não traz nada que o jogo carregue (.asi, .dll ou .luau). Nada foi instalado.'));

  const mods = vise ? viseDir(opts.larpDir) : viceMenuModsDir(opts.larpDir);
  // Antes de copiar qualquer coisa: sem o VISE, o mod não funcionaria.
  if (vise && viseState(opts.larpDir).state === 'none') {
    const blocked = viseBlock(opts.larpDir);
    if (blocked) throw new Error(blocked);
  }
  await fsp.mkdir(mods, { recursive: true });
  const record = readRecord(mods);
  const old = record.find(m => m.id === mod.id);
  const mine = new Set(old?.files.map(f => f.rel.toLowerCase()));
  for (const f of files) {
    const to = inside(mods, f.to);
    if (!to) throw new Error(T('O pacote do mod tem atalhos para fora dele e foi recusado.'));
    if (fs.existsSync(to) && !mine.has(f.to.toLowerCase())) throw new Error(T('Já existe um arquivo com este nome na pasta de mods: {v0}. Nada foi trocado.', { v0: f.to }));
  }
  const viseAdded = vise && (await ensureVise(opts.larpDir));
  // Uma versão nova pode ter mudado de formato: a antiga sai da outra pasta.
  for (const d of modDirs(opts.larpDir)) if (path.resolve(d) !== path.resolve(mods) && readRecord(d).some(m => m.id === mod.id)) removeFrom(d, mod.id);
  const entry: Recorded = { id: mod.id, name: mod.name, tag: mod.tag, at: new Date().toISOString(), ...(old?.from ? { from: old.from } : {}), files: [] };
  // Anotado antes de copiar: se a cópia parar no meio, "Remover" ainda sabe o que tirar.
  const kept = old?.files ?? [];
  for (const f of files) {
    const to = inside(mods, f.to)!;
    const from = path.join(extracted, f.from);
    const before = kept.find(k => k.rel.toLowerCase() === f.to.toLowerCase());
    // Numa atualização, o ajuste que o jogador mudou fica como está.
    const edited = before && /\.(ini|json|txt|cfg|toml)$/i.test(f.to) && fs.existsSync(to) && hash(to) !== before.sha256;
    entry.files.push({ rel: f.to, sha256: hash(from) });
    writeRecord(mods, [...record.filter(m => m.id !== mod.id), { ...entry, files: [...entry.files, ...kept.filter(k => !entry.files.some(e => e.rel.toLowerCase() === k.rel.toLowerCase()))] }]);
    if (edited) continue;
    await fsp.mkdir(path.dirname(to), { recursive: true });
    await fsp.copyFile(from, to);
  }
  // O que a versão nova não traz mais sai da pasta: com o arquivo renomeado, o jogo carregaria as duas. Um ajuste mudado pelo
  // jogador fica. Num arquivo solto, só sai o que ele substitui: o único do mesmo tipo.
  const stay: Recorded['files'] = [];
  for (const k of kept) {
    if (entry.files.some(e => e.rel.toLowerCase() === k.rel.toLowerCase())) continue;
    const full = inside(mods, k.rel);
    if (!full || !fs.existsSync(full)) continue;
    const ext = path.extname(k.rel).toLowerCase();
    const same = (l: Recorded['files']) => l.filter(f => path.extname(f.rel).toLowerCase() === ext).length;
    const gone = !RESERVED.test(k.rel) && (/^\.(asi|dll|luau)$/.test(ext) || hash(full) === k.sha256) && (!loose || (same(kept) === 1 && same(entry.files) === 1));
    if (gone) fs.rmSync(full, { force: true });
    else stay.push(k);
  }
  writeRecord(mods, [...record.filter(m => m.id !== mod.id), { ...entry, files: [...entry.files, ...stay] }]);
  const hook = path.join(mods, 'ViceHook.dll');
  if (!vise && !fs.existsSync(hook)) await fsp.copyFile(opts.hook, hook);
  for (const d of modDirs(opts.larpDir)) if (fs.existsSync(d)) noteRemoved(d, mod.id, false);
  log('info', `Mod instalado: ${mod.name} ${mod.tag} (${entry.files.length} arquivos).`);
  return { viseAdded, skipped };
}

/** Tira só os arquivos que o mod trouxe; um ajuste que o jogador mudou fica na pasta. */
export function removeMod(larpDir: string, id: string): void {
  if (id === RADIO.id) radioFree(larpDir);
  for (const dir of modDirs(larpDir)) {
    if (readRecord(dir).some(m => m.id === id)) noteRemoved(dir, id, true);
    removeFrom(dir, id);
  }
}

/** A pasta já teve mods pelo VIceStation (mesmo que todos tenham saído)? */
export const hasModRecord = (larpDir: string): boolean => modDirs(larpDir).some(d => fs.existsSync(path.join(d, RECORD)));
export const hasMods = (larpDir: string): boolean => modDirs(larpDir).some(d => readRecord(d).length > 0);

/** O catálogo que já está guardado, sem ir à internet. */
function knownMods(userData: string): ModEntry[] {
  if (memory) return memory.mods;
  try {
    return parseMods(JSON.parse(fs.readFileSync(cacheFile(userData), 'utf8'))).mods;
  } catch {
    return [];
  }
}

/**
 * Troca de port: os mods do anterior vão junto, com o nome dele anotado para a tela avisar que aqui não foram testados. Ficam
 * de fora os que já estão no destino, os que o jogador tirou de lá, os que os testes dizem que não funcionam nele e os que
 * trocariam um arquivo que já existe. Devolve os nomes dos que foram sem teste neste port.
 */
export async function bringMods(from: string, to: string, o: { hook: string; userData: string; fromName: string }): Promise<string[]> {
  if (path.resolve(from) === path.resolve(to)) return [];
  const { port } = larpPaths(to);
  const catalogMods = knownMods(o.userData);
  const untested: string[] = [];
  const vise = [viseDir(from), viseDir(to)] as const;
  const pairs: (readonly [string, string, boolean])[] = [[viceMenuModsDir(from), viceMenuModsDir(to), false]];
  if (path.resolve(vise[0]) !== path.resolve(viceMenuModsDir(from))) pairs.push([...vise, true]);
  for (const [src, dst, needsVise] of pairs) {
    const all = readRecord(src);
    if (!all.length) continue;
    if (needsVise && viseState(to).state === 'none') {
      if (viseBlock(to)) continue;
      try {
        await ensureVise(to);
      } catch (error) {
        log('warn', `Mods do VISE não levados para ${to}:`, error instanceof Error ? error.message : error);
        continue;
      }
    }
    const have = readRecord(dst);
    const removed = new Set(readRemoved(dst));
    for (const mod of all) {
      if (have.some(h => h.id === mod.id) || removed.has(mod.id)) continue;
      const known = catalogMods.find(m => m.id === mod.id);
      const verdict = known ? modVerdict(known, port) : 'unknown';
      if (verdict === 'no') continue;
      if (mod.id === RADIO.id && fs.existsSync(path.join(dst, 'vi_radio.asi'))) continue;
      const files = mod.files.filter(f => !RESERVED.test(f.rel)).map(f => ({ ...f, a: inside(src, f.rel), b: inside(dst, f.rel) })).filter((f): f is typeof f & { a: string; b: string } => !!f.a && !!f.b && fs.existsSync(f.a));
      if (!files.some(f => /\.(asi|dll|luau)$/i.test(f.rel)) || files.some(f => fs.existsSync(f.b))) continue;
      await fsp.mkdir(dst, { recursive: true });
      // Anotado antes de copiar, como numa instalação: "Remover" sabe o que tirar mesmo se a cópia parar.
      have.push({ ...mod, files: files.map(({ rel, sha256 }) => ({ rel, sha256 })), from: o.fromName });
      writeRecord(dst, have);
      for (const f of files) {
        await fsp.mkdir(path.dirname(f.b), { recursive: true });
        await fsp.copyFile(f.a, f.b);
      }
      if (verdict !== 'yes') untested.push(mod.name);
      log('info', `Mod levado de ${from} para ${to}: ${mod.name}.`);
    }
    const hook = path.join(dst, 'ViceHook.dll');
    if (!needsVise && have.length && !fs.existsSync(hook)) await fsp.copyFile(o.hook, hook);
  }
  return untested;
}

/** Ao atualizar o port: os mods anotados que a pasta nova ainda não tem (no LARP City e no Clancy ela não vem junto). */
export async function carryMods(from: string, to: string): Promise<void> {
  const src = viceMenuModsDir(from);
  const dst = viceMenuModsDir(to);
  if (path.resolve(src) !== path.resolve(dst)) await carryRecord(src, dst);
  if (viseState(to).state !== 'none') await carryRecord(viseDir(from), viseDir(to));
}
async function carryRecord(src: string, dst: string): Promise<void> {
  const list = readRecord(src);
  if (!list.length) return;
  await fsp.mkdir(dst, { recursive: true });
  for (const f of list.flatMap(m => m.files)) {
    const a = inside(src, f.rel);
    const b = inside(dst, f.rel);
    if (!a || !b || RESERVED.test(f.rel) || !fs.existsSync(a) || fs.existsSync(b)) continue;
    await fsp.mkdir(path.dirname(b), { recursive: true });
    await fsp.copyFile(a, b);
  }
  const have = readRecord(dst);
  writeRecord(dst, [...have, ...list.filter(m => !have.some(h => h.id === m.id))]);
}

function removeFrom(mods: string, id: string): void {
  const record = readRecord(mods);
  const mod = record.find(m => m.id === id);
  if (!mod) return;
  const dirs = new Set<string>();
  for (const f of mod.files) {
    const full = inside(mods, f.rel);
    if (!full || RESERVED.test(f.rel) || !fs.existsSync(full)) continue;
    if (!/\.(asi|dll|luau)$/i.test(f.rel) && hash(full) !== f.sha256) continue;
    fs.rmSync(full, { force: true });
    for (let d = path.dirname(full); d.length > path.resolve(mods).length; d = path.dirname(d)) dirs.add(d);
  }
  for (const d of [...dirs].sort((a, b) => b.length - a.length)) if (fs.existsSync(d) && !fs.readdirSync(d).length) fs.rmdirSync(d);
  writeRecord(mods, record.filter(m => m.id !== id));
  log('info', `Mod removido: ${mod.name}.`);
}
