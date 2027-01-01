/**
 * Importar uma build que o usuário já tem, num arquivo (.zip, .7z, .rar…) ou numa pasta: serve para os ports que não publicam em
 * lugar nenhum (o CNF) e para builds próprias dos outros.
 *
 * Primeiro só se olha: a lista do arquivo vira um esqueleto de arquivos vazios numa pasta temporária, e as mesmas regras de
 * larp.ts dizem que port é. Depois, com o sim do usuário, o conteúdo vai para uma pasta temporária ao lado dos outros ports e o
 * resto (validação, saves, troca da versão anterior) é o de uma instalação comum (larp-install.ts). O original não é alterado.
 *
 * O Windows 11 abre .7z e .rar com o tar.exe dele. Onde ele não abre, vale o 7-Zip, se estiver instalado.
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type { RenderMode } from '../shared/render-mode';
import { portBuildName, type LarpPort, type LarpVariant } from '../shared/types';
import { T } from './i18n';
import { clancyVersionOf, cnfCommit, cnfCommitIn, folderMode, hasPortExe, inspectLarp, parseBuildTxt, portOf, vodkaChangelogVersion } from './larp';
import { log } from './logger';

const execFileAsync = promisify(execFile);
const MB = 1024 * 1024;
export const ARCHIVE_TYPES = ['zip', '7z', 'rar', 'tar', 'gz', 'xz', 'zst'];
const MAX_ENTRIES = 200_000;
const QUIET = { windowsHide: true, maxBuffer: 64 * MB } as const;

const tarExe = () => path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe');
/** O 7-Zip instalado neste PC, ou null. */
function sevenZip(): string | null {
  const roots = [process.env.ProgramW6432, process.env.ProgramFiles, process.env['ProgramFiles(x86)']];
  return roots.flatMap(r => (r ? [path.join(r, '7-Zip', '7z.exe')] : [])).find(f => fs.existsSync(f)) ?? null;
}
const cannotOpen = () => new Error(T('O Windows deste PC não conseguiu abrir o arquivo. Ele pode estar incompleto ou ter senha. Você também pode extraí-lo (com o 7-Zip, por exemplo) e importar a pasta.'));

interface Listing {
  entries: { name: string; dir: boolean }[];
  bytes: number | null;
  tool: 'tar' | '7z';
}

async function listArchive(file: string): Promise<Listing> {
  try {
    const [names, long] = await Promise.all([execFileAsync(tarExe(), ['-tf', file], { ...QUIET, timeout: 120000 }), execFileAsync(tarExe(), ['-tvf', file], { ...QUIET, timeout: 120000 })]);
    const entries = names.stdout.split(/\r?\n/).filter(Boolean).map(n => ({ name: n.replace(/\/$/, ''), dir: n.endsWith('/') }));
    const bytes = long.stdout.split(/\r?\n/).reduce((n, l) => n + (Number(l.trim().split(/\s+/)[4]) || 0), 0);
    if (entries.length) return { entries, bytes: bytes || null, tool: 'tar' };
  } catch (error) {
    log('info', `O tar.exe não abriu ${path.basename(file)}:`, error instanceof Error ? error.message.split('\n')[0] : error);
  }
  const exe = sevenZip();
  if (!exe) throw cannotOpen();
  try {
    // -p vazia: um arquivo com senha falha em vez de esperar que alguém a digite.
    const { stdout } = await execFileAsync(exe, ['l', '-slt', '-ba', '-sccUTF-8', '-p', file], { ...QUIET, timeout: 120000 });
    const entries: Listing['entries'] = [];
    let bytes = 0;
    for (const block of stdout.split(/\r?\n\r?\n/)) {
      const field = (k: string) => new RegExp(`^${k} = (.*)$`, 'm').exec(block)?.[1].trim();
      const name = field('Path');
      if (!name) continue;
      entries.push({ name, dir: field('Folder') === '+' || /^D/.test(field('Attributes') ?? '') });
      bytes += Number(field('Size')) || 0;
    }
    if (entries.length) return { entries, bytes: bytes || null, tool: '7z' };
  } catch (error) {
    log('info', `O 7-Zip não abriu ${path.basename(file)}:`, error instanceof Error ? error.message.split('\n')[0] : error);
  }
  throw cannotOpen();
}

/** Extrai tudo ou só `only`. Os nomes em `only` valem ao pé da letra. */
async function extract(file: string, to: string, tool: Listing['tool'], only: string[] = [], signal?: AbortSignal): Promise<void> {
  const o = { ...QUIET, timeout: 30 * 60000, signal };
  if (tool === 'tar') await execFileAsync(tarExe(), ['-xf', file, '-C', to, ...only.map(n => n.replace(/[[\]*?\\]/g, '\\$&'))], o);
  else await execFileAsync(sevenZip()!, ['x', '-y', '-p', '-spd', `-o${to}`, file, ...only], o);
}

/** O que larp.ts olha para dizer que port é: programas, marcas de cada um e a pasta shader-replace. */
const TELLS = /\.exe$|^(BUILD\.txt|VERSION|CHANGELOG\.md|version\.json|release-manifest\.json|deluxe\.json|nativa\.json|shader-pack\.sha256)$/i;
/** Os que são lidos, na raiz do port. */
const READ = ['BUILD.txt', 'VERSION', 'CHANGELOG.md'];

function makeSkeleton(entries: Listing['entries'], to: string): void {
  if (entries.length > MAX_ENTRIES) throw new Error(T('O arquivo tem itens demais para ser um port.'));
  for (const e of entries) {
    const parts = e.name.replace(/\\/g, '/').replace(/^(\.\/)+/, '').split('/');
    if (parts.includes('..') || /^[a-z]:/i.test(e.name) || /^[\\/]/.test(e.name)) throw new Error(T('O arquivo tem caminhos inválidos. Nada foi importado.'));
    const at = parts.findIndex(p => p.toLowerCase() === 'shader-replace');
    try {
      if (at >= 0) fs.mkdirSync(path.join(to, ...parts.slice(0, at + 1)), { recursive: true });
      else if (!e.dir && parts.length <= 7 && TELLS.test(parts[parts.length - 1])) {
        fs.mkdirSync(path.join(to, ...parts.slice(0, -1)), { recursive: true });
        fs.writeFileSync(path.join(to, ...parts), '');
      }
    } catch {
      /* nome que o Windows não aceita: não é de um port */
    }
  }
}

const isPort = (d: string) => path.basename(d).toLowerCase() !== 'native' && (hasPortExe(d) || fs.existsSync(path.join(d, 'bin', 'larp.exe')));

/** A pasta do port: a própria `root` ou a primeira abaixo dela, nível a nível. */
export async function findPortRoot(root: string, depth = 3): Promise<string> {
  // Escolheu a bin\ do port: vale a de cima.
  if (path.basename(root).toLowerCase() === 'bin' && isPort(path.dirname(root))) return path.dirname(root);
  let level = [root];
  for (let i = 0; i <= depth && level.length; i++) {
    const hits = level.filter(isPort);
    if (hits.length === 1) return hits[0];
    if (hits.length) throw new Error(T('Há mais de um port aqui ({v0}). Escolha a pasta de um só.', { v0: hits.map(h => path.basename(h)).slice(0, 4).join(', ') }));
    const below = await Promise.all(level.map(d => fsp.readdir(d, { withFileTypes: true }).then(es => es.filter(e => e.isDirectory() && !e.name.startsWith('.') && !e.name.startsWith('$')).map(e => path.join(d, e.name)), () => [])));
    level = below.flat().slice(0, 5000);
  }
  throw new Error(T('Não há aqui um port que o VIceStation conheça. Confira se o pacote está completo; se o antivírus removeu o programa do port, restaure-o e tente de novo.'));
}

const textOf = (f: string) => fsp.readFile(f, 'utf8').then(t => t.replace(/^\uFEFF/, ''), () => '');
/** "Mandy-1.2.zip" → "1.2.0": o BUILD.txt pede três números. */
export function versionInName(name: string): string | null {
  const m = /(?:^|[^\d.])(\d+(?:\.\d+){1,3})(-(?:rc|beta|alpha|pre)[.\d]*)?(?![\d])/i.exec(name.replace(/\.(zip|7z|rar|tar|gz|xz|zst)$/i, ''));
  return m ? `${m[1].split('.').length === 2 ? `${m[1]}.0` : m[1]}${m[2] ?? ''}` : null;
}

export interface FoundBuild {
  port: LarpPort;
  vendor: LarpVariant;
  name: string;
  version: string | null;
  mode: RenderMode | null;
}

/** O port de uma pasta (ou do esqueleto de um arquivo, `real` falso). `names`: nomes que podem trazer a versão. */
async function identify(dir: string, names: string[], card: LarpVariant | null, real: boolean): Promise<FoundBuild> {
  let port = portOf(dir);
  const text = await textOf(path.join(dir, 'BUILD.txt'));
  const build = text ? parseBuildTxt(text) : null;
  // O Vodka Continued é um pacote só para as duas marcas: sem a linha Port, vale a placa.
  if (port === 'vodka' && card === 'AMD' && !/^Port:/im.test(text)) port = 'vodka-rdna';
  const vendor: LarpVariant = port === 'larpcity' ? (build?.vendor ?? card ?? 'NVIDIA') : port === 'vodka' ? 'NVIDIA' : port === 'vodka-rdna' ? 'AMD' : (card ?? 'NVIDIA');
  let version: string | null = null;
  if (port === 'cnf') version = [path.basename(dir), ...names].map(cnfCommitIn).find(Boolean) ?? build?.version ?? (real ? await cnfCommit(dir) : null);
  else {
    version = real ? ((await inspectLarp(dir, card)).build?.version ?? null) : null;
    version ??= build?.version ?? clancyVersionOf(await textOf(path.join(dir, 'VERSION'))) ?? vodkaChangelogVersion(await textOf(path.join(dir, 'CHANGELOG.md'))) ?? [...names, path.basename(dir)].map(versionInName).find(Boolean) ?? null;
  }
  return { port, vendor, name: portBuildName(port, vendor), version, mode: folderMode(dir) ?? null };
}

/** Os arquivos de uma pasta. Atalhos (links) ficam de fora: podem apontar para qualquer lugar do disco. */
async function filesOf(root: string): Promise<{ rel: string; size: number }[]> {
  const out: { rel: string; size: number }[] = [];
  const walk = async (rel: string): Promise<void> => {
    for (const e of await fsp.readdir(path.join(root, rel), { withFileTypes: true })) {
      const r = path.join(rel, e.name);
      if (e.isSymbolicLink()) log('warn', `Importação: o atalho ${r} não é copiado.`);
      else if (e.isDirectory()) {
        // Os logs são da instalação de onde a pasta veio.
        if (rel || e.name.toLowerCase() !== 'logs') await walk(r);
      } else if (e.isFile()) out.push({ rel: r, size: (await fsp.stat(path.join(root, r))).size });
      if (out.length > MAX_ENTRIES) throw new Error(T('O arquivo tem itens demais para ser um port.'));
    }
  };
  await walk('');
  return out;
}

export interface BuildSource extends FoundBuild {
  path: string;
  kind: 'archive' | 'folder';
  /** A pasta do port, quando o usuário escolheu uma pasta. */
  root: string | null;
  bytes: number | null;
  tool: Listing['tool'];
}

/** Só olha: nada é extraído para a pasta dos ports nem copiado. */
export async function inspectSource(file: string, kind: BuildSource['kind'], card: LarpVariant | null): Promise<BuildSource> {
  if (kind === 'folder') {
    const root = await findPortRoot(file);
    const files = await filesOf(root);
    return { ...(await identify(root, [path.basename(file)], card, true)), path: file, kind, root, bytes: files.reduce((n, f) => n + f.size, 0), tool: 'tar' };
  }
  const list = await listArchive(file);
  const tmp = await fsp.mkdtemp(path.join(os.tmpdir(), 'vicestation-import-'));
  try {
    makeSkeleton(list.entries, tmp);
    const root = await findPortRoot(tmp);
    const rel = path.relative(tmp, root).replace(/\\/g, '/');
    const wanted = list.entries.filter(e => !e.dir && READ.some(n => e.name.replace(/\\/g, '/').replace(/^\.\//, '') === (rel ? `${rel}/${n}` : n))).map(e => e.name);
    if (wanted.length) await extract(file, tmp, list.tool, wanted).catch(error => log('warn', 'Importação: a versão não foi lida do arquivo:', error));
    return { ...(await identify(root, [path.basename(file)], card, false)), path: file, kind, root: null, bytes: list.bytes, tool: list.tool };
  } finally {
    await fsp.rm(tmp, { recursive: true, force: true }).catch(() => {});
  }
}

/** Põe o conteúdo em `to` (vazia, no disco de destino) e devolve a pasta do port dentro dela, com o que só se sabe com os arquivos em mãos. */
export async function unpackSource(src: BuildSource, to: string, card: LarpVariant | null, signal: AbortSignal, onCopy: (done: number, total: number) => void): Promise<{ dir: string; found: FoundBuild }> {
  if (src.kind === 'folder') {
    const files = await filesOf(src.root!);
    const total = files.reduce((n, f) => n + f.size, 0);
    // O nome da pasta pode trazer a versão.
    const dir = path.join(to, path.basename(src.root!) || 'port');
    let done = 0;
    let told = 0;
    await fsp.mkdir(dir, { recursive: true });
    for (const f of files) {
      signal.throwIfAborted();
      await fsp.mkdir(path.dirname(path.join(dir, f.rel)), { recursive: true });
      await fsp.copyFile(path.join(src.root!, f.rel), path.join(dir, f.rel));
      // As datas contam: é por elas que se sabe qual save é o mais novo.
      const st = await fsp.stat(path.join(src.root!, f.rel));
      await fsp.utimes(path.join(dir, f.rel), st.atime, st.mtime).catch(() => {});
      done += f.size;
      if (Date.now() - told > 200) {
        told = Date.now();
        onCopy(done, total);
      }
    }
    return { dir, found: await identify(dir, [path.basename(src.path)], card, true) };
  }
  await extract(src.path, to, src.tool, [], signal);
  const dir = await findPortRoot(to);
  return { dir, found: await identify(dir, [path.basename(src.path)], card, true) };
}
