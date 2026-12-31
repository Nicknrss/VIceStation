/**
 * Suspect (github.com/DKSus17/Suspect): dois motores, cada um com o seu pacote e a sua pasta.
 *
 * Classic (o "Legacy" do VIceStation), só NVIDIA. Família do LARP More Better: os ajustes ficam num .toml com o mesmo
 * esquema (suspect.toml). Aberto como o launcher dele faz (launcher/src-tauri/src/toml_start.rs, v3.2.0):
 *   suspect-classic.exe run "<jogo>\game_scarlett_master.exe" --execute --console series-x|series-s --config <toml>
 *                       --progress-file <json> [--stream-budget MB] [--card-budget MB] --
 *
 * Native, qualquer placa com DirectX 12 Ultimate. Um .exe só, que cria o jogo em native\ na primeira abertura:
 *   suspect-native.exe run "<jogo>\game_scarlett_master.exe" --console series-x|series-s
 *   SUSPECT_NATIVE_HOME = pasta do port; o jogo é native\suspect-native.exe (native-game.ts)
 *   Bibliotecas da NVIDIA, AMD e Intel: "suspect-native.exe get-dlss|get-fsr|get-xess", que as baixa e confere.
 *
 * As variáveis SUSPECT_* herdadas do sistema são tiradas.
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type { BogdyLaunchOptions, PortComponent, Profile } from '../shared/types';
import { readMenu } from './controls';
import { T } from './i18n';
import { larpPaths, SUSPECT_CLASSIC_EXES } from './larp';
import { ensureLmbToml, readLmbLaunch, STORE_ULTIMATE, STORE_VICE_CITY, syncLmbToasts, writeLmbLaunch, writeToml } from './lmb';
import { parseToml } from './lmb-toml';
import { log } from './logger';

const execFileAsync = promisify(execFile);
const GAME_EXE = 'game_scarlett_master.exe';

export const isSuspectNative = (dir: string): boolean => larpPaths(dir).port === 'suspect' && larpPaths(dir).mode === 'native';
export const suspectToml = (dir: string) => path.join(dir, 'suspect.toml');
export const SUSPECT_LAUNCH_FILE = 'vicestation-suspect.json';

// ---------------- componentes do Native ----------------

/** Comando que baixa → pasta em que ele guarda (native_home do launcher). */
const PARTS = {
  DLSS: { command: 'get-dlss', dir: 'nvidia-sdk' },
  FSR: { command: 'get-fsr', dir: 'amd-fidelityfx' },
  XeSS: { command: 'get-xess', dir: 'intel-xess' },
} as const;
type Part = keyof typeof PARTS;

/** O FSR serve a qualquer placa; DLSS e XeSS, às da marca. */
const partsFor = (vendor: string | null | undefined): Part[] => [...(vendor === 'NVIDIA' ? (['DLSS'] as const) : []), 'FSR', ...(vendor === 'Intel' ? (['XeSS'] as const) : [])];
const hasPart = (dir: string, id: Part): boolean => {
  try {
    return fs.readdirSync(path.join(dir, PARTS[id].dir)).length > 0;
  } catch {
    return false;
  }
};

/** Todos opcionais: sem eles o jogo abre, só sem aquele upscaler. No Classic, tudo vem no pacote. */
export function suspectComponents(dir: string, vendor: string | null | undefined): PortComponent[] {
  if (!isSuspectNative(dir)) return [];
  return partsFor(vendor).map(id => ({ id, ok: hasPart(dir, id), optional: true }));
}

/** Ambiente sem nada do Suspect que tenha vindo do sistema. */
function cleanEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return Object.fromEntries(Object.entries(env).filter(([k]) => !/^(SUSPECT_|VICTORY_|VISE_)/i.test(k)));
}

const nativeFolders = (dir: string) => ({
  SUSPECT_NATIVE_HOME: dir,
  SUSPECT_NATIVE_DATA_DIR: path.join(dir, 'data'),
  SUSPECT_NATIVE_CACHE_DIR: path.join(dir, 'cache'),
  SUSPECT_NATIVE_UPDATE_CHECK: '0',
});

/** Baixa o que falta, pelo próprio Suspect. Devolve o aviso de cada um que não veio. */
export async function installSuspectParts(dir: string, vendor: string | null | undefined, signal?: AbortSignal): Promise<string[]> {
  if (!isSuspectNative(dir) || process.env.VICE_STATION_TEST_SUSPECT_RUNTIMES === 'skip') return [];
  const notes: string[] = [];
  for (const id of partsFor(vendor)) {
    if (hasPart(dir, id)) continue;
    try {
      log('info', `Suspect: baixando ${id} (${PARTS[id].command}).`);
      await execFileAsync(larpPaths(dir).larpExe, [PARTS[id].command], { cwd: dir, windowsHide: true, timeout: 15 * 60000, maxBuffer: 8 * 1024 * 1024, signal, env: { ...cleanEnv(process.env), ...nativeFolders(dir) } });
    } catch (error) {
      if (signal?.aborted) throw error;
      log('warn', `Suspect: ${PARTS[id].command} falhou:`, error);
      notes.push(T('O componente {v0} do {port} não foi baixado; o jogo abre sem ele.', { v0: id, port: 'Suspect' }));
    }
  }
  return notes;
}

// ---------------- opções de abertura ----------------

/** Orçamento de streaming e mods, num arquivo do VIceStation; no Classic, o orçamento fica no suspect.toml, onde o F10 o lê. */
export function readSuspectLaunch(dir: string): BogdyLaunchOptions {
  let saved: Partial<BogdyLaunchOptions> = {};
  try {
    saved = JSON.parse(fs.readFileSync(path.join(dir, SUSPECT_LAUNCH_FILE), 'utf8')) as Partial<BogdyLaunchOptions>;
  } catch {
    /* sem escolhas: os padrões */
  }
  const mb = isSuspectNative(dir) ? saved.streamBudget : readLmbLaunch(dir).streamBudget;
  return { streamBudget: typeof mb === 'number' && mb >= 2000 && mb <= 16000 ? mb : null, mods: saved.mods !== false, amdTuning: false, extra: '' };
}

export function writeSuspectLaunch(dir: string, patch: unknown): BogdyLaunchOptions {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw new Error(T('Ajustes inválidos.'));
  const next = readSuspectLaunch(dir);
  for (const [k, v] of Object.entries(patch)) {
    if (k === 'streamBudget' && (v === null || (Number.isInteger(v) && (v as number) >= 2000 && (v as number) <= 16000))) next.streamBudget = v as number | null;
    else if (k === 'mods' && typeof v === 'boolean') next.mods = v;
    else throw new Error(T('Valor inválido para {v0}.', { v0: k }));
  }
  if (!isSuspectNative(dir) && 'streamBudget' in patch) writeLmbLaunch(dir, { streamBudget: next.streamBudget });
  fs.writeFileSync(path.join(dir, SUSPECT_LAUNCH_FILE), JSON.stringify({ streamBudget: next.streamBudget, mods: next.mods }, null, 1), 'utf8');
  return next;
}

// ---------------- abertura ----------------

export interface SuspectLaunch {
  profile: Profile;
  skipIntro: boolean;
  ownedIds: string[];
  gpu: { vendor?: string | null; name?: string | null };
  /** Outra placa NVIDIA no PC: o Classic precisa saber qual usar. */
  severalNvidia?: boolean;
  /** Idioma dos menus do Suspect (o do VIceStation, quando ele o tem). */
  language?: string;
  /** O aviso de conquista do VIceStation vai aparecer: o do Classic fica escondido. */
  ownToast?: boolean;
}
export interface SuspectCommand {
  exe: string;
  args: string[];
  env: NodeJS.ProcessEnv;
}

export function suspectNativeCommand(dir: string, gameDir: string, o: SuspectLaunch, env: NodeJS.ProcessEnv = process.env): SuspectCommand {
  const launch = readSuspectLaunch(dir);
  const out: NodeJS.ProcessEnv = {
    ...cleanEnv(env),
    ...nativeFolders(dir),
    SUSPECT_NATIVE_GAME_DIR: gameDir,
    // O preparo aparece no VIceStation (as linhas "step"), sem a janela própria dele.
    SUSPECT_NATIVE_PRELOAD_WINDOW: '0',
    SUSPECT_NATIVE_MODS_DIR: path.join(dir, 'mods'),
  };
  // Teclado e mouse vêm desligados nele: a escolha de Controles vale aqui (automático = os dois).
  const input = readMenu(dir).get('controls') ?? 'auto';
  out.SUSPECT_NATIVE_MNK = input === 'pad' ? '0' : '1';
  out.SUSPECT_NATIVE_NO_PADS = input === 'mnk' ? '1' : '0';
  if (!launch.mods) out.SUSPECT_NATIVE_NO_MODS = '1';
  if (launch.streamBudget) out.SUSPECT_NATIVE_STREAM_BUDGET_MB = String(launch.streamBudget);
  if (o.skipIntro) out.SUSPECT_NATIVE_SKIP_INTRO = '1';
  if (o.language) out.SUSPECT_NATIVE_LANGUAGE = o.language;
  if (o.ownedIds.length) out.SUSPECT_NATIVE_OWNED = o.ownedIds.join(',');
  return { exe: larpPaths(dir).larpExe, args: ['run', path.join(gameDir, GAME_EXE), '--console', o.profile === 'series-s' ? 'series-s' : 'series-x'], env: out };
}

/** O programa que este processador deve abrir: o próprio motor responde (AMD Zen 5 tem um só para ele). */
async function classicExe(dir: string): Promise<string> {
  const exe = larpPaths(dir).larpExe;
  const zen5 = path.join(dir, 'suspect-classic-znver5.exe');
  if (path.basename(exe) !== SUSPECT_CLASSIC_EXES[0] || !fs.existsSync(zen5)) return exe;
  try {
    const { stdout } = await execFileAsync(exe, ['cpu-variant'], { cwd: dir, windowsHide: true, timeout: 5000 });
    return stdout.trim().toLowerCase() === 'znver5' ? zen5 : exe;
  } catch {
    return exe;
  }
}

export async function suspectClassicCommand(dir: string, gameDir: string, o: SuspectLaunch, env: NodeJS.ProcessEnv = process.env): Promise<SuspectCommand> {
  ensureLmbToml(dir, o.gpu);
  writeToml(dir, [
    ['meta', 'game_dir', gameDir],
    ['meta', 'console', o.profile],
    ['graphics', 'movies', o.skipIntro ? 'intro' : 'all'],
    ['addons', 'ultimate_edition', o.ownedIds.includes(STORE_ULTIMATE)],
    ['addons', 'vice_city_pack', o.ownedIds.includes(STORE_VICE_CITY)],
  ]);
  syncLmbToasts(dir, !!o.ownToast);
  const cur = parseToml(fs.readFileSync(suspectToml(dir), 'utf8'));
  const p = larpPaths(dir);
  const out: NodeJS.ProcessEnv = {
    ...cleanEnv(env),
    SUSPECT_CACHE_DIR: path.join(dir, 'cache'),
    SUSPECT_DATA_DIR: path.join(dir, 'data'),
    SUSPECT_SCREENSHOTS: path.join(dir, 'screenshots'),
    SUSPECT_BUG_REPORTS: path.join(dir, 'reports'),
  };
  // Páginas grandes de memória, menos com pouca RAM, como o launcher dele.
  if (!out.MIMALLOC_ALLOW_LARGE_OS_PAGES && cur['graphics.low_memory'] !== 'on' && os.totalmem() > 16.5 * 1024 ** 3) out.MIMALLOC_ALLOW_LARGE_OS_PAGES = '1';
  if (/^(true|on|1)$/i.test(cur['graphics.rr_raw'] ?? '')) out.SUSPECT_RR_RT_BLEND = 'off';
  if (o.severalNvidia && o.gpu.name) out.SUSPECT_ADAPTER = o.gpu.name;
  if (!readSuspectLaunch(dir).mods) Object.assign(out, { SUSPECT_NO_MODS: '1', VISE_XINPUT_NO_BOOTSTRAP: '1', VISE_DISABLE_BOOTSTRAP: '1' });
  else out.SUSPECT_MODS_DIR = path.join(dir, 'mods');
  const args = ['run', path.join(gameDir, GAME_EXE), '--execute', '--console', o.profile === 'series-s' ? 'series-s' : 'series-x', '--config', suspectToml(dir), '--progress-file', path.join(p.logsDir, 'first-build.json')];
  for (const [flag, key] of [['--stream-budget', 'graphics.stream_budget'], ['--card-budget', 'graphics.card_budget']]) if (Number(cur[key]) > 0) args.push(flag, String(Number(cur[key])));
  args.push('--');
  return { exe: await classicExe(dir), args, env: out };
}

/** Grava a pasta do jogo onde cada motor a procura. */
export function configureSuspectGameDir(dir: string, gameDir: string): void {
  fs.writeFileSync(larpPaths(dir).gameDirTxt, gameDir, 'utf8');
  if (!isSuspectNative(dir)) writeToml(dir, [['meta', 'game_dir', gameDir]]);
}

/** Uma linha "step <n> <total> <nome> <feito> <de>" do preparo do Native, para o log e a tela. */
export function suspectStep(line: string): { step: number; steps: number; done: number; of: number } | null {
  const m = /^step\s+(\d+)\s+(\d+)\s+.*?(\d+)\s+(\d+)\s*$/.exec(line.trim());
  return m ? { step: Number(m[1]), steps: Number(m[2]), done: Number(m[3]), of: Number(m[4]) } : null;
}
