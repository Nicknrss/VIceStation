/**
 * Mandy (github.com/MandyFR/mandy, 2.2.6): derivado do LARP, um pacote para qualquer placa, com dois motores na mesma pasta.
 *
 *   leonida.exe run "<jogo>\game_scarlett_master.exe" --execute --console series-x|series-s
 *               [--stream-budget MB] [--card-budget MB] -- [-skipToIIS]
 *   leonida.exe first-start "<jogo>\game_scarlett_master.exe"     prepara os shaders antes de abrir
 *
 * O motor de sempre ("Stable", o Legacy do VIceStation) e o Nativo abrem pelo mesmo programa: LEONIDA_NATIVE=1 pede o Nativo.
 * O leonida.exe fica aberto até o jogo fechar, nos dois. Ambiente como o process.rs do launcher dele (env_for), que tira todas
 * as LEONIDA_* herdadas. O pacote traz o Nativo em scripts\native\; o launcher o leva para native\ (settle), e a instalação aqui
 * faz o mesmo: todos os arquivos ou nenhum.
 *
 * Componentes de terceiros: dos fabricantes, nas versões e com os SHA-256 que o runtimes.rs do Mandy fixa.
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type { RenderMode } from '../shared/render-mode';
import type { BogdyLaunchOptions, PortComponent, Profile } from '../shared/types';
import { DLSS_BASE, DLSS_FILES, download, FSR_BASE, FSR_FILES, installSignedFiles, requireSigned, sha256Of, tarExe } from './clancy';
import { T } from './i18n';
import { larpPaths, MANDY_NATIVE_FILES } from './larp';
import { log } from './logger';

const execFileAsync = promisify(execFile);
const GAME_EXE = 'game_scarlett_master.exe';

// ---------------- componentes ----------------

interface Archive {
  url: string;
  folder: string;
  /** Arquivo → caminho no pacote e SHA-256. */
  files: Record<string, [inside: string, sha: string]>;
  who: string | null;
}
const ARCHIVES: Record<'D3D12' | 'SDL3' | 'Streamline', Archive> = {
  D3D12: {
    url: 'https://api.nuget.org/v3-flatcontainer/microsoft.direct3d.d3d12/1.620.2/microsoft.direct3d.d3d12.1.620.2.nupkg',
    folder: 'D3D12',
    files: { 'D3D12Core.dll': ['build/native/bin/x64/D3D12Core.dll', '70A6D47D335B4A15180544C01A35B84474522A369DC582D85FE057313A3AEAA0'] },
    who: 'Microsoft Corporation',
  },
  SDL3: {
    url: 'https://github.com/libsdl-org/SDL/releases/download/release-3.4.20/SDL3-3.4.20-win32-x64.zip',
    folder: '',
    files: { 'SDL3.dll': ['SDL3.dll', '66844F10251CC1C10619ED5D8E4E3224F564900EE6D69BA87D63DE782ADDAE40'] },
    who: null,
  },
  Streamline: {
    url: 'https://github.com/NVIDIA-RTX/Streamline/releases/download/v2.14.16/streamline-sdk-v2.14.16.zip',
    folder: 'streamline',
    files: {
      'sl.interposer.dll': ['bin/x64/sl.interposer.dll', 'B1D7395AEBD7B9722841D64DCF7433680020B6A8E421F851C16D5BA0C2182EDF'],
      'sl.common.dll': ['bin/x64/sl.common.dll', '38EEA3B4209AFC455636EA372B5933D65FCC13BECEC6C84D101DCFC4D8648F75'],
      'sl.dlss_g.dll': ['bin/x64/sl.dlss_g.dll', '3ED9538DF724993BEA8A050195A6A78B9C8C8A566D5B05ADE477AAB3C390E90F'],
      'sl.reflex.dll': ['bin/x64/sl.reflex.dll', '443577E869352436FF7EC8F4D9C90418D3E95368436CE219261E0F4F07A38122'],
      'sl.pcl.dll': ['bin/x64/sl.pcl.dll', '5698C38E722318681F215C9FE68E45B9BEDD51378ACC699D8EEE26E961E57770'],
      'nvngx_dlssg.dll': ['bin/x64/nvngx_dlssg.dll', '8D59D49B36410DD6B62FEF2503A5871D347415BD85D943FA0848563A95DD50C7'],
    },
    who: 'NVIDIA Corporation',
  },
};
/** Componente → arquivo que mostra que ele está na pasta. */
const MARKERS: Record<string, string> = {
  D3D12: 'D3D12\\D3D12Core.dll',
  SDL3: 'SDL3.dll',
  FSR: 'fsr\\amd_fidelityfx_loader_dx12.dll',
  DLSS: 'dlss\\nvngx_dlssd.dll',
  Streamline: 'streamline\\nvngx_dlssg.dll',
};
/** Sem eles o jogo não abre em nenhuma placa. */
const REQUIRED = ['D3D12', 'SDL3', 'FSR'];

export function mandyComponents(dir: string, nvidia: boolean): PortComponent[] {
  return [...REQUIRED, ...(nvidia ? ['DLSS', 'Streamline'] : [])].map(id => ({ id, ok: fs.existsSync(path.join(dir, MARKERS[id])), optional: !REQUIRED.includes(id) }));
}

const corrupt = () => new Error(T('O arquivo baixado está corrompido: o SHA-256 não confere com o publicado. Nada foi instalado.'));

/** Baixa o pacote do fabricante e tira dele só os arquivos da lista, cada um com o SHA-256 conferido. */
async function installArchive(dir: string, a: Archive, signal?: AbortSignal): Promise<void> {
  const temp = await fsp.mkdtemp(path.join(os.tmpdir(), 'vicestation-mandy-'));
  try {
    const pkg = path.join(temp, 'package.zip');
    await download(a.url, pkg, signal);
    const out = path.join(temp, 'x');
    await fsp.mkdir(out);
    await execFileAsync(tarExe(), ['-xf', pkg, '-C', out, ...Object.values(a.files).map(f => f[0])], { windowsHide: true, timeout: 120000 });
    const files = Object.entries(a.files).map(([name, [inside, sha]]) => ({ name, from: path.join(out, ...inside.split('/')), sha }));
    for (const f of files) if (!fs.existsSync(f.from) || (await sha256Of(f.from)) !== f.sha) throw corrupt();
    if (a.who) await requireSigned(files.map(f => f.from), a.who);
    const target = path.join(dir, a.folder);
    await fsp.mkdir(target, { recursive: true });
    for (const f of files) await fsp.copyFile(f.from, path.join(target, f.name));
  } finally {
    await fsp.rm(temp, { recursive: true, force: true }).catch(() => undefined);
  }
}

/** Baixa o que falta. Um obrigatório que falhe é erro; um opcional vira aviso. */
export async function installMandyRuntimes(dir: string, nvidia: boolean, signal?: AbortSignal): Promise<string[]> {
  if (process.env.VICE_STATION_TEST_MANDY_RUNTIMES === 'skip') return [];
  const notes: string[] = [];
  for (const { id, optional } of mandyComponents(dir, nvidia).filter(c => !c.ok)) {
    log('info', `Mandy: baixando ${id}.`);
    try {
      if (id === 'FSR') await installSignedFiles(path.join(dir, 'fsr'), FSR_BASE, FSR_FILES, 'Advanced Micro Devices', 'Mandy', signal);
      else if (id === 'DLSS') await installSignedFiles(path.join(dir, 'dlss'), DLSS_BASE, DLSS_FILES, 'NVIDIA Corporation', 'Mandy', signal);
      else await installArchive(dir, ARCHIVES[id as keyof typeof ARCHIVES], signal);
    } catch (error) {
      if (signal?.aborted) throw error;
      if (!optional) throw new Error(T('Não foi possível baixar os componentes do {port}: {v0}', { port: 'Mandy', v0: error instanceof Error ? error.message : String(error) }));
      log('warn', `Mandy: o componente ${id} não foi baixado:`, error);
      notes.push(T('O componente {v0} do {port} não foi baixado; o jogo abre sem ele.', { v0: id, port: 'Mandy' }));
    }
  }
  return notes;
}

// ---------------- o motor nativo no pacote ----------------

/** Leva o motor nativo de scripts\native\ para native\, com todos os arquivos ou sem nenhum. */
export async function settleMandyNative(dir: string): Promise<void> {
  const shipped = path.join(dir, 'scripts');
  if (!MANDY_NATIVE_FILES.every(f => fs.existsSync(path.join(shipped, f)))) return;
  await fsp.rm(path.join(dir, 'native'), { recursive: true, force: true });
  await fsp.rename(path.join(shipped, 'native'), path.join(dir, 'native'));
}
/** O motor nativo está inteiro na pasta. */
export const mandyNativeThere = (dir: string): boolean => MANDY_NATIVE_FILES.every(f => fs.existsSync(path.join(dir, f)));

// ---------------- escolhas (vicestation-mandy.json) ----------------

export const MANDY_LAUNCH_FILE = 'vicestation-mandy.json';
/** O que passa de uma versão para a seguinte, além de data\ e game-dir.txt. */
export const MANDY_KEEP = [MANDY_LAUNCH_FILE, 'mods', 'D3D12', 'SDL3.dll', 'fsr', 'dlss', 'streamline', 'xess', 'mfg'];

interface Saved {
  engine?: string;
  streamBudget?: number | null;
  mods?: boolean;
}
function readSaved(dir: string): Saved {
  try {
    const v = JSON.parse(fs.readFileSync(path.join(dir, MANDY_LAUNCH_FILE), 'utf8')) as unknown;
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Saved) : {};
  } catch {
    return {};
  }
}
const save = (dir: string, patch: Saved) => fs.writeFileSync(path.join(dir, MANDY_LAUNCH_FILE), JSON.stringify({ ...readSaved(dir), ...patch }, null, 1), 'utf8');

export const mandyMode = (dir: string): RenderMode => (readSaved(dir).engine === 'native' ? 'native' : 'legacy');
export function setMandyMode(dir: string, mode: RenderMode): void {
  if (mode === 'native' && !mandyNativeThere(dir)) throw new Error(T('O motor nativo do {port} não está inteiro na pasta. O antivírus pode ter removido um arquivo. Reinstale pela página Atualizações ou use o Legacy.', { port: 'Mandy' }));
  save(dir, { engine: mode });
}

export function readMandyLaunch(dir: string): BogdyLaunchOptions {
  const s = readSaved(dir);
  const mb = s.streamBudget;
  return { streamBudget: typeof mb === 'number' && mb >= 2000 && mb <= 16000 ? mb : null, mods: s.mods !== false, amdTuning: false, extra: '' };
}
export function writeMandyLaunch(dir: string, patch: unknown): BogdyLaunchOptions {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw new Error(T('Ajustes inválidos.'));
  for (const [k, v] of Object.entries(patch)) {
    if (k === 'streamBudget' && (v === null || (Number.isInteger(v) && (v as number) >= 2000 && (v as number) <= 16000))) save(dir, { streamBudget: v as number | null });
    else if (k === 'mods' && typeof v === 'boolean') save(dir, { mods: v });
    else throw new Error(T('Valor inválido para {v0}.', { v0: k }));
  }
  return readMandyLaunch(dir);
}

// ---------------- abertura ----------------

export interface MandyLaunch {
  profile: Profile;
  skipIntro: boolean;
  ownedIds: string[];
  language?: string;
}
const LANGUAGES = ['en', 'de', 'fr', 'es', 'it', 'pl', 'pt-BR', 'ru', 'tr', 'zh-CN', 'zh-TW'];

/** O log do jogo nativo, que o leonida.exe grava no cache. */
export const mandyNativeLog = (dir: string) => path.join(dir, 'cache', 'native', 'logs', 'native.log');

export function mandyCommand(dir: string, gameDir: string, o: MandyLaunch, env: NodeJS.ProcessEnv = process.env): { exe: string; args: string[]; env: NodeJS.ProcessEnv } {
  const launch = readMandyLaunch(dir);
  const out: NodeJS.ProcessEnv = Object.fromEntries(Object.entries(env).filter(([k]) => !/^(LEONIDA_|MANDY_)/i.test(k)));
  const data = path.join(dir, 'data');
  const cache = path.join(dir, 'cache');
  fs.mkdirSync(path.join(data, '7952987A'), { recursive: true });
  fs.mkdirSync(cache, { recursive: true });
  const there = (sub: string, marker: string) => [path.join(dir, sub), path.join(gameDir, 'bin', sub)].find(d => fs.existsSync(path.join(d, marker)));
  Object.assign(out, {
    NO_COLOR: '1',
    // Com ela o motor escreve o andamento do preparo em linhas "@progress".
    MANDY_LAUNCHER: '1',
    LEONIDA_LOG: 'info',
    LEONIDA_GAME_DIR: gameDir,
    LEONIDA_DATA_DIR: data,
    LEONIDA_CACHE_DIR: cache,
    LEONIDA_DLSS_PATH: there('dlss', 'nvngx_dlss.dll') ?? path.join(dir, 'dlss'),
    LEONIDA_FSR_PATH: there('fsr', 'amd_fidelityfx_loader_dx12.dll') ?? path.join(dir, 'fsr'),
    LEONIDA_ONLINE_READS: '1',
  });
  const streamline = there('streamline', 'sl.interposer.dll');
  if (streamline) out.LEONIDA_STREAMLINE_DIR = streamline;
  const xess = there('xess', 'libxess_fg.dll') ?? there('xess', 'libxess.dll');
  if (xess) out.LEONIDA_XESS_PATH = xess;
  if (o.language && LANGUAGES.includes(o.language)) out.LEONIDA_LANGUAGE = o.language;
  // Uma chave só para os dois pacotes (Ultimate e Vintage Vice City).
  if (o.ownedIds.length) out.LEONIDA_ULTIMATE_EDITION = '1';
  if (o.skipIntro) out.LEONIDA_SKIP_INTRO = '1';
  if (!launch.mods) out.LEONIDA_NO_MODS = '1';
  if (mandyMode(dir) === 'native') out.LEONIDA_NATIVE = '1';
  const args = ['run', path.join(gameDir, GAME_EXE), '--execute', '--console', o.profile === 'series-s' ? 'series-s' : 'series-x'];
  if (launch.streamBudget) args.push('--stream-budget', String(launch.streamBudget));
  args.push('--', ...(o.skipIntro ? ['-skipToIIS'] : []));
  return { exe: larpPaths(dir).larpExe, args, env: out };
}
export const mandyPrepareArgs = (gameDir: string): string[] => ['first-start', path.join(gameDir, GAME_EXE)];

/** "@progress shaders|pipelines <feito> <total> <segundos>": traduzir é a etapa 1, montar os pipelines a 2. */
export function mandyProgress(line: string): { step: number; steps: number; done: number } | null {
  const m = /^\s*@progress (shaders|pipelines) (\d+) (\d+)\b/.exec(line);
  if (!m || !Number(m[3])) return null;
  return { step: m[1] === 'shaders' ? 1 : 2, steps: 2, done: Math.min(1, Number(m[2]) / Number(m[3])) };
}
/** Por que o motor de sempre abriu no lugar do Nativo, quando foi o caso. */
export const mandyFallback = (line: string): string | null => /native engine\s+not used: (.+?)\. The usual engine starts/.exec(line)?.[1] ?? null;
