/**
 * VODKA (git.vodka.build/skuza/vodka): fork do LARP para NVIDIA RTX (Vodka Nvidia) e, experimental, AMD Radeon
 * RDNA 2+ (Vodka AMD). Um só pacote para os dois; fora da NVIDIA não há DLSS, MFG Unlocker nem INT8 (como o
 * configure_for_vendor do launcher 0.9.1).
 *
 * O pacote oficial (vodka-win64.zip) não tem launch.ps1, configure.ps1 nem BUILD.txt. O próprio launcher
 * do VODKA (vodka-launcher.exe) abre o jogo assim, e o VIceStation faz igual (launcher/src-tauri/src/process.rs, v0.5.5):
 *
 *   vodka.exe run "<jogo>\game_scarlett_master.exe" --execute --console series-x|series-s [--stream-budget N] -- -skipToIIS
 *   LARP_GAME_DIR, LARP_DATA_DIR (<pasta>\data), LARP_CACHE_DIR (<pasta>\cache), LARP_SHADER_REPLACE,
 *   LARP_DLSS_PATH, LARP_FSR_PATH, LARP_XESS_PATH, LARP_STREAMLINE_DIR, LARP_MFG_UNLOCKER, LARP_LOG=info
 *
 * Os componentes de terceiros (Direct3D 12 Agility SDK, DLSS, Streamline, MFG-Unlocker, FSR, SDL3) não vêm
 * no zip: o scripts\get-runtimes.ps1 do próprio pacote baixa cada um do fabricante e confere o SHA-256
 * fixo e a assinatura digital. O VIceStation só roda esse script, sem baixar nada por conta própria.
 *
 * Para o launcher do VODKA, aberto à parte, usar as mesmas pastas (saves, cache), o VIceStation grava um
 * launcher-config.json ao lado dele: com esse arquivo o launcher fica "portátil" e lê a config dali.
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import type { PortComponent, Profile } from '../shared/types';
import { settingsFor } from '../shared/larp/port-settings';
import { larpPaths, parseOptions } from './larp';
import { readGameSettings } from './game-settings';
import { launchOptionPresent, readLaunchOptions, readVodkaBindings } from './vodka-bindings';
import { log } from './logger';

import { T } from './i18n';
const execFileAsync = promisify(execFile);

/** Componentes que o VIceStation pede ao get-runtimes.ps1 (os mesmos do exemplo do README do VODKA). */
export const VODKA_RUNTIMES = ['D3D12', 'DLSS', 'Streamline', 'MFG', 'FSR', 'SDL3'] as const;

/**
 * Componentes do Vodka AMD: D3D12, FSR e SDL3 (DLSS/Streamline/MFG são do lado NVIDIA). O fork antigo
 * (VGLALALA/vodka-rdna) também baixava os shaders de substituição ("Shaders"); o pacote oficial do VODKA já
 * traz a pasta shader-replace e o script dele não tem esse componente.
 */
export const VODKA_RDNA_RUNTIMES = ['D3D12', 'FSR', 'SDL3'] as const;
const VODKA_RDNA_FORK_RUNTIMES = ['Shaders', ...VODKA_RDNA_RUNTIMES] as const;

/** Arquivos que mostram que cada componente está na pasta (o script confere hash e assinatura de novo). */
const RUNTIME_MARKERS: Record<string, string> = {
  Shaders: 'shader-replace',
  D3D12: 'D3D12\\D3D12Core.dll',
  DLSS: 'dlss\\nvngx_dlss.dll',
  Streamline: 'streamline\\sl.interposer.dll',
  MFG: 'mfg\\MFGUnlocker.dll',
  FSR: 'fsr\\amd_fidelityfx_loader_dx12.dll',
  SDL3: 'SDL3.dll',
  XeSS: 'xess\\libxess.dll',
};

/** Pastas e arquivos que pertencem à instalação e passam para a versão nova numa atualização do VODKA/RDNA. */
export const VODKA_KEEP = ['shader-replace', 'D3D12', 'dlss', 'dlss-int8', 'streamline', 'mfg', 'fsr', 'xess', 'SDL3.dll', 'sdl3-license.txt', 'mods', 'ultrawide', 'launcher-config.json', 'RTX40MFG-UI.ini', 'bindings.ini'];

/** O get-runtimes.ps1 da pasta tem o componente? (O ValidateSet do script recusa um nome que não conhece.) */
function scriptOffers(dir: string | undefined, component: string): boolean {
  if (!dir) return false;
  try {
    return new RegExp(`'${component}'`).test(fs.readFileSync(larpPaths(dir).runtimesScript, 'utf8'));
  } catch {
    return false;
  }
}

export function vodkaRuntimeList(port: string, dir?: string): readonly string[] {
  if (port !== 'vodka-rdna') return VODKA_RUNTIMES;
  return scriptOffers(dir, 'Shaders') ? VODKA_RDNA_FORK_RUNTIMES : VODKA_RDNA_RUNTIMES;
}

export function missingRuntimes(dir: string, port = larpPaths(dir).port): string[] {
  return vodkaRuntimeList(port, dir).filter(c => !fs.existsSync(path.join(dir, RUNTIME_MARKERS[c])));
}

/** O get-runtimes.ps1 deste pacote sabe baixar o XeSS? (Pacotes antigos não têm o componente e o recusariam.) */
function offersXess(dir: string): boolean {
  return scriptOffers(dir, 'XeSS');
}

/** Falta a biblioteca do XeSS, e o pacote sabe baixá-la? Sem ela, escolher XeSS no jogo não tem efeito. */
export function missingXess(dir: string): boolean {
  return !fs.existsSync(path.join(dir, RUNTIME_MARKERS.XeSS)) && offersXess(dir);
}

/** Componentes do VODKA/RDNA para a tela Meu jogo: todos são pedidos pelo launcher do port. */
export function vodkaComponents(dir: string): PortComponent[] {
  const missing = new Set(missingRuntimes(dir));
  const out: PortComponent[] = vodkaRuntimeList(larpPaths(dir).port, dir).map(id => ({ id, ok: !missing.has(id), optional: false }));
  const xess = fs.existsSync(path.join(dir, RUNTIME_MARKERS.XeSS));
  if (xess || offersXess(dir)) out.push({ id: 'XeSS', ok: xess, optional: true });
  return out;
}

/**
 * Roda o scripts\get-runtimes.ps1 do pacote. Componentes já presentes e conferidos são pulados pelo
 * próprio script. `signal` cancela (a instalação pode ser cancelada no meio).
 */
export async function installRuntimes(dir: string, signal?: AbortSignal): Promise<void> {
  const script = larpPaths(dir).runtimesScript;
  if (!fs.existsSync(script)) throw new Error(T('O scripts\\get-runtimes.ps1 do VODKA não está na pasta. Reinstale o VODKA pela página Atualizações.'));
  if (process.env.VICE_STATION_TEST_VODKA_RUNTIMES === 'skip') return;
  await runRuntimesScript(dir, script, vodkaRuntimeList(larpPaths(dir).port, dir), signal);
  const still = missingRuntimes(dir, larpPaths(dir).port);
  if (still.length) throw new Error(T('Os componentes do VODKA não ficaram completos (faltam: {v0}).', { v0: still.join(', ') }));
  await installXess(dir, signal);
}

/** O XeSS está escolhido nos ajustes do jogo (upscaler ou geração de quadros)? */
export function usesXess(dir: string): boolean {
  const v = readGameSettings(dir, null).values;
  return v.upscaler === 'xess' || v.frame_generator === 'xess';
}

/** XeSS (upscaler e geração de quadros da Intel): opcional. Se não baixar, o resto do jogo funciona igual. */
export async function installXess(dir: string, signal?: AbortSignal): Promise<void> {
  if (!missingXess(dir) || process.env.VICE_STATION_TEST_VODKA_RUNTIMES === 'skip') return;
  try {
    await runRuntimesScript(dir, larpPaths(dir).runtimesScript, ['XeSS'], signal);
  } catch (error) {
    if (signal?.aborted) throw error;
    log('warn', 'VODKA: o XeSS não foi baixado; o jogo abre sem ele.', error);
  }
}

async function runRuntimesScript(dir: string, script: string, components: readonly string[], signal?: AbortSignal): Promise<void> {
  log('info', `VODKA: baixando componentes (${components.join(', ')}) com scripts\\get-runtimes.ps1 em ${dir}`);
  try {
    // -Command, e não -File: com -File a lista "D3D12,DLSS,..." chega como um texto só e o ValidateSet do
    // script recusa. Caminhos entre aspas simples (aspas internas dobradas), como o PowerShell pede.
    const q = (v: string) => `'${v.replace(/'/g, "''")}'`;
    const command = `$ErrorActionPreference = 'Stop'; & ${q(script)} -Destination ${q(dir)} -Components ${components.join(',')}`;
    const { stdout } = await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', command], {
      cwd: dir,
      windowsHide: true,
      timeout: 20 * 60000,
      maxBuffer: 8 * 1024 * 1024,
      signal,
    });
    for (const line of stdout.split(/\r?\n/).filter(Boolean)) log('info', `[get-runtimes.ps1] ${line}`);
  } catch (error) {
    if (signal?.aborted) throw error;
    const e = error as { stderr?: string; stdout?: string; message?: string };
    const text = (e.stderr || e.message || '').trim();
    log('error', 'get-runtimes.ps1 falhou:', text, e.stdout ?? '');
    const first = text.split(/\r?\n/).find(l => l.trim() && !/^\s*(At |No |\+|CategoryInfo|FullyQualifiedErrorId)/.test(l)) ?? text;
    throw new Error(T('Não foi possível baixar os componentes do VODKA (Direct3D 12, DLSS, Streamline): {v0}', { v0: first.trim() }));
  }
}

/**
 * Grava (ou acerta) o launcher-config.json do launcher do VODKA com as pastas que o VIceStation usa.
 * Mantém tudo o que o usuário já escolheu lá; só os caminhos são acertados. O arquivo é opcional:
 * se não der para gravar, o jogo abre do mesmo jeito pelo VIceStation.
 */
export async function syncLauncherConfig(dir: string, gameDir: string | null, launchPatch?: Record<string, unknown>): Promise<void> {
  const file = larpPaths(dir).launcherConfig;
  let config: Record<string, unknown> = {};
  try {
    config = JSON.parse((await fsp.readFile(file, 'utf8')).replace(/^﻿/, '')) as Record<string, unknown>;
    if (!config || typeof config !== 'object' || Array.isArray(config)) config = {};
  } catch {
    /* ainda não existe */
  }
  const paths = { ...((config.paths as Record<string, unknown> | undefined) ?? {}) };
  paths.larpExe = path.join(dir, 'vodka.exe');
  paths.dataDir = path.join(dir, 'data');
  paths.cacheDir = path.join(dir, 'cache');
  if (gameDir) paths.gameDir = gameDir;
  const next: Record<string, unknown> = { ...config, paths };
  if (launchPatch && Object.keys(launchPatch).length) {
    next.launch = { ...(((config.launch as Record<string, unknown> | undefined) ?? {})), ...launchPatch };
  }
  const text = JSON.stringify(next, null, 2) + '\n';
  try {
    if (fs.existsSync(file) && (await fsp.readFile(file, 'utf8')) === text) return;
    await fsp.writeFile(`${file}.tmp`, text, 'utf8');
    await fsp.rename(`${file}.tmp`, file);
  } catch (error) {
    log('warn', 'Não foi possível gravar o launcher-config.json do VODKA:', error);
  }
}

/**
 * Espelha no launcher-config.json do VODKA as opções de abertura que só ele lê de lá
 * (LaunchOptions: resolução, VSync, edições...). Sem isto, o launcher do VODKA sobrescreve
 * o settings.ini e as mudanças feitas pelo VIceStation somem — os dois brigavam pelo arquivo.
 */
export async function syncVodkaLaunchOptions(dir: string, patch: Record<string, unknown>): Promise<void> {
  await syncLauncherConfig(dir, null, patch);
}

/** O nome do executável do jogo, como o launcher do VODKA o procura. */
const GAME_EXE = 'game_scarlett_master.exe';

function gameExeIn(gameDir: string): string {
  for (const name of [GAME_EXE, 'Game_Scarlett_Master.exe']) if (fs.existsSync(path.join(gameDir, name))) return path.join(gameDir, name);
  return path.join(gameDir, GAME_EXE);
}

/** Arquitetura de uma placa NVIDIA pelo nome, como hardware::adapter_family do launcher do VODKA. */
export function nvidiaArch(name: string | null | undefined): 'turing' | 'ampere' | 'ada' | 'blackwell' | 'unknown' {
  const lower = (name ?? '').toLowerCase();
  if (lower.includes('rtx')) {
    for (const word of lower.split(/\s+/)) {
      if (word === 'blackwell') return 'blackwell';
      if (word === 'ada') return 'ada';
      if (word === 'quadro') return 'turing';
    }
  }
  const compact = lower.replace(/ /g, '');
  for (const [model, arch] of [['titanrtx', 'turing'], ['rtxa', 'ampere'], ['rtx2050', 'ampere'], ['rtx20', 'turing'], ['gtx16', 'turing'], ['rtx30', 'ampere'], ['rtx40', 'ada'], ['rtx50', 'blackwell']] as const)
    if (compact.includes(model)) return arch;
  return 'unknown';
}

export type VodkaDlssRuntime = 'none' | 'int8' | 'unlocker';

/**
 * O que a geração de quadros DLSS precisa carregado antes do jogo criar o dispositivo: dlss_fg_runtime e
 * FrameGenChoice do launcher 0.8.1 (process/runtimes.rs). `saved` é o settings.ini; `env`, o ambiente do jogador.
 */
export function vodkaDlssPlan(o: {
  nvidia: boolean;
  arch: string | null;
  streamline: boolean;
  dlssInt8: string;
  useMfgUnlocker: boolean;
  env: NodeJS.ProcessEnv;
  saved: Record<string, string>;
}): { runtime: VodkaDlssRuntime; xess: number | null } {
  const envOf = (key: string) => {
    const hit = Object.entries(o.env).find(([k]) => k.toUpperCase() === key);
    const text = hit?.[1]?.trim().toLowerCase();
    return text ? text : undefined;
  };
  const genEnv = envOf('LARP_FRAME_GENERATOR');
  const generator = (genEnv === '1' || genEnv === 'dlss' ? 'dlss' : genEnv === '2' || genEnv === 'fsr' ? 'fsr' : genEnv === 'xess' ? 'xess' : undefined) ?? o.saved.frame_generator ?? 'default';
  const mulEnv = envOf('LARP_FRAME_GENERATION');
  const multiplier =
    (mulEnv === '0' || mulEnv === 'off' ? 'off' : mulEnv === '1' || mulEnv === '2' || mulEnv === '2x' ? '2x' : mulEnv === '3' || mulEnv === '3x' ? '3x' : mulEnv === '4' || mulEnv === '4x' ? '4x' : undefined) ??
    o.saved.frame_generation ??
    'off';
  const rate = (text: string) => {
    const n = Number.parseInt(text.replace(/x$/, ''), 10);
    return n >= 2 && n <= 4 ? n : null;
  };
  const xessEnv = envOf('LARP_XESS_FG');
  const xess = xessEnv !== undefined ? rate(xessEnv) : generator === 'xess' ? rate(multiplier) : null;
  const startsDlss = xess == null && ['2x', '3x', '4x'].includes(multiplier) && (generator === 'default' || generator === 'dlss');
  const neural = o.saved.neural_rendering === 'on';
  const int8 = o.dlssInt8 !== 'off';
  if (!o.nvidia || !o.streamline || xess != null || !(int8 || o.useMfgUnlocker)) return { runtime: 'none', xess };
  const old = o.arch === 'turing' || o.arch === 'ampere';
  if (old && int8) return { runtime: 'int8', xess };
  if (old && o.useMfgUnlocker && (startsDlss || !neural)) return { runtime: 'unlocker', xess };
  if (o.arch === 'ada' && o.useMfgUnlocker && startsDlss && multiplier !== '2x') return { runtime: 'unlocker', xess };
  return { runtime: 'none', xess };
}

/** O TrueKeys está instalado de verdade: o truekeys.ini e o loader do FidelityFX trocado (diferente do original guardado). */
function truekeysInstalled(gameDir: string): boolean {
  try {
    if (!fs.statSync(path.join(gameDir, 'truekeys.ini')).isFile()) return false;
    const a = path.join(gameDir, 'amd_fidelityfx_loader_xbox_original.dll');
    const b = path.join(gameDir, 'amd_fidelityfx_loader_xbox.dll');
    const sa = fs.statSync(a);
    const sb = fs.statSync(b);
    if (!sa.size || !sb.size) return false;
    return sa.size !== sb.size || !fs.readFileSync(a).equals(fs.readFileSync(b));
  } catch {
    return false;
  }
}

/** Variáveis LARP_* que o launcher do VODKA controla (MANAGED_LARP_ENV_KEYS dele + as do catálogo): as do sistema são tiradas, como ele faz. */
const MANAGED = new Set([
  'LARP_LOG', 'LARP_GAME_DIR', 'LARP_CACHE_DIR', 'LARP_SHADER_REPLACE', 'LARP_DATA_DIR', 'LARP_DLSS_PATH', 'LARP_FSR_PATH', 'LARP_XESS_PATH', 'LARP_STREAMLINE_DIR', 'LARP_MNK_BINDINGS', 'LARP_PROMPTS', 'LARP_OVERLAY_THEME', 'LARP_XESS_FG', 'LARP_MFG_UNLOCKER', 'LARP_DLSS_PRESET', 'LARP_DLSS_INT8', 'LARP_DLSS_INT8_DIR', 'LARP_OWNED', 'LARP_RT', 'LARP_SUBRENDER_WORKERS', 'LARP_LAZY_PIPELINES', 'LARP_PERF_OVERLAY', 'LARP_HIDE_PIPELINE_BANNER', 'LARP_GAME_LANGUAGE', 'LARP_ULTRAWIDE', 'LARP_MODS_DIR', 'LARP_NO_TEARING', 'LARP_VSYNC', 'LARP_ASYNC_COMPUTE', 'LARP_WEATHER_FIX', 'LARP_RAIN_FIX', 'LARP_DLSS_INT8_FG', 'LARP_DS_TRIGGERS', 'LARP_DS_HAPTICS', 'LARP_DS_TRIGGER_STRENGTH', 'LARP_DS_LIGHTBAR', 'LARP_MIP_BIAS', 'LARP_KEPT_MIPS_MB', 'LARP_DSTORAGE_CACHE_GB',
  ...[...settingsFor('larpcity'), ...settingsFor('vodka'), ...settingsFor('vodka-rdna')].flatMap(d => (d.env ? [d.env.toUpperCase()] : [])),
]);

/** Comando e ambiente para abrir o jogo pelo VODKA, como o vodka-launcher.exe monta. */
export function vodkaCommand(
  dir: string,
  gameDir: string,
  profile: Profile,
  env: NodeJS.ProcessEnv = process.env,
  skipIntro = true,
  ownedIds: string[] = [],
  gpu: { vendor?: string | null; name?: string | null } = {},
  /** Abertura compatível: só o que o vodka-launcher.exe passaria, sem as variáveis dos Ajustes nem o options.ini do VIceStation. */
  compat = false,
): { exe: string; args: string[]; env: NodeJS.ProcessEnv } {
  const p = larpPaths(dir);
  const out: NodeJS.ProcessEnv = {};
  for (const [k, v] of Object.entries(env)) if (!MANAGED.has(k.toUpperCase())) out[k] = v;
  const data = path.join(dir, 'data');
  const cache = path.join(dir, 'cache');
  fs.mkdirSync(path.join(data, '7952987A'), { recursive: true });
  fs.mkdirSync(cache, { recursive: true });
  Object.assign(out, {
    LARP_LOG: 'info',
    NO_COLOR: '1',
    LARP_GAME_DIR: gameDir,
    LARP_CACHE_DIR: cache,
    LARP_DATA_DIR: data,
    LARP_SHADER_REPLACE: p.shaderReplace,
    LARP_DLSS_PATH: path.join(dir, 'dlss'),
    LARP_FSR_PATH: path.join(dir, 'fsr'),
    LARP_XESS_PATH: path.join(dir, 'xess'),
  });
  const streamline = fs.existsSync(path.join(dir, 'streamline', 'sl.interposer.dll'));
  if (streamline) out.LARP_STREAMLINE_DIR = path.join(dir, 'streamline');
  // Teclado e mouse: o bindings.ini da pasta do jogo, como o launcher do VODKA (se existir).
  // Os ícones dos botões (Prompts) moram na linha Prompts desse arquivo; a variável garante o
  // mesmo valor mesmo se o ambiente do sistema trouxer um LARP_PROMPTS velho (ela é removida acima).
  const bindings = path.join(gameDir, 'bindings.ini');
  if (fs.existsSync(bindings)) {
    out.LARP_MNK_BINDINGS = bindings;
    const prompts = readVodkaBindings(bindings).state.prompts;
    if (prompts && prompts !== 'auto') out.LARP_PROMPTS = prompts;
  }

  // Ajustes do jogo (settings.ini mesclado com o launcher-config): os que têm variável de ambiente
  // no catálogo são passados por ela, como o launcher do VODKA faz com os dele. Sem isto, só o
  // options.ini valia e mudar pelo VIceStation não surtia efeito na abertura direta.
  let gameValues: Record<string, string> = {};
  try {
    gameValues = readGameSettings(dir, null).values;
  } catch {
    /* sem settings.ini: valem os padrões do jogo */
  }
  // Na abertura compatível o jogo lê o settings.ini sozinho, como pelo launcher do VODKA (as linhas do F10 não
  // ficam presas pela variável).
  if (!compat) {
    for (const def of settingsFor(p.port)) {
      const v = def.env ? gameValues[def.key] : undefined;
      if (def.env && v && v !== 'default') out[def.env] = v;
    }
    if (gameValues.sync_interval === '1') out.LARP_VSYNC = '1';
  }
  // Opções de abertura do launcher (launcher-config.json › launch): o VIceStation as assume e
  // aplica as mesmas variáveis/argumentos que o vodka-launcher.exe passaria (prepare_command dele).
  const launch = readLaunchOptions(dir);
  if (launch.shaderReplace && fs.existsSync(launch.shaderReplace)) out.LARP_SHADER_REPLACE = launch.shaderReplace;
  // DLSS, como o launcher 0.8.1 (process/runtimes.rs e plan.rs): fora da NVIDIA nada de DLSS; o MFG Unlocker só
  // na arquitetura e na geração de quadros em que o launcher o carrega (nunca numa RTX 50); o INT8 e o Unlocker
  // nunca juntos (os dois interceptam o NGX). Até a 3.4.0 o VIceStation carregava o Unlocker em qualquer RTX
  // sempre que o arquivo existia, e foi a diferença mais provável dos fechamentos relatados só pelo VIceStation.
  const nvidia = gpu.vendor ? /nvidia/i.test(gpu.vendor) : p.port === 'vodka';
  const dlss = vodkaDlssPlan({
    nvidia,
    arch: nvidia ? nvidiaArch(gpu.name) : null,
    streamline,
    dlssInt8: nvidia ? launch.dlssInt8 : 'off',
    useMfgUnlocker: nvidia && launch.useMfgUnlocker,
    env,
    saved: gameValues,
  });
  if (nvidia && launch.dlssPreset && launch.dlssPreset !== 'default') out.LARP_DLSS_PRESET = launch.dlssPreset;
  if (dlss.xess != null) out.LARP_XESS_FG = String(dlss.xess);
  const mfgFile =
    dlss.runtime === 'unlocker'
      ? [launch.mfgUnlocker, path.join(dir, 'mfg', 'MFGUnlocker.dll'), path.join(gameDir, 'bin', 'mfg', 'MFGUnlocker.dll')].find(f => !!f && fs.existsSync(f))
      : undefined;
  if (mfgFile) out.LARP_MFG_UNLOCKER = mfgFile;
  else if (dlss.runtime === 'int8') out.LARP_DLSS_INT8_FG = '1';
  if (nvidia && launch.dlssInt8 && launch.dlssInt8 !== 'off' && !mfgFile) {
    out.LARP_DLSS_INT8 = launch.dlssInt8;
    out.LARP_DLSS_INT8_DIR = fs.existsSync(path.join(gameDir, 'dlss-int8', 'dlssg_sm86.dll')) ? path.join(gameDir, 'dlss-int8') : path.join(dir, 'dlss-int8');
  }
  out.LARP_RT = launch.rt || 'hardware';
  out.LARP_ULTRAWIDE = launch.ultrawide ? '1' : '0';
  if (launch.disableNativeMods) out.LARP_NO_MODS = '1';
  else if (launch.modsDir) out.LARP_MODS_DIR = launch.modsDir;
  if (launch.mipBias != null) out.LARP_MIP_BIAS = String(launch.mipBias);
  if (launch.gpuCrashDiagnostics) out.LARP_D3D12_DRED = '1';
  if (launch.dsInput === 'native') {
    out.LARP_DUALSENSE = 'native';
    out.LARP_DS_SDL = '0';
  } else if (launch.dsInput === 'sdl') {
    out.LARP_DUALSENSE = 'auto';
    out.LARP_DS_SDL = '1';
  }
  // 0 = o jogo decide (sem a variável); outro valor vai para 5 a 8, como o launcher corrige ao carregar a config.
  if (launch.subrenderWorkers > 0) out.LARP_SUBRENDER_WORKERS = String(Math.min(8, Math.max(5, Math.round(launch.subrenderWorkers))));
  out.LARP_LAZY_PIPELINES = launch.lazyPipelines ? '1' : '0';
  out.LARP_PERF_OVERLAY = launch.perfOverlay ? '1' : '0';
  if (launch.hidePipelineBanner) out.LARP_HIDE_PIPELINE_BANNER = '1';
  if (launch.gameLanguage && launch.gameLanguage !== 'auto') out.LARP_GAME_LANGUAGE = launch.gameLanguage;
  if (!launch.allowTearing) out.LARP_NO_TEARING = '1';
  if (launch.vsync) out.LARP_VSYNC = '1';
  else if (launchOptionPresent(dir, 'vsync')) delete out.LARP_VSYNC;
  if (!launch.asyncCompute) out.LARP_ASYNC_COMPUTE = '0';
  if (launch.weatherFix) out.LARP_WEATHER_FIX = '1';
  if (launch.rainFix) out.LARP_RAIN_FIX = '1';
  // TrueKeys (mod de teclado) precisa do WM_INPUT na janela do jogo: o launcher desliga a thread de mouse bruto
  // quando acha o truekeys.ini e o loader do FidelityFX trocado. Um valor posto à mão pelo jogador vale.
  if (!Object.keys(env).some(k => k.toUpperCase() === 'LARP_MOUSE_RAW_THREAD') && truekeysInstalled(gameDir)) out.LARP_MOUSE_RAW_THREAD = '0';
  if (!launch.dsTriggers) out.LARP_DS_TRIGGERS = '0';
  if (!launch.dsHaptics) out.LARP_DS_HAPTICS = '0';
  if (['strong', 'medium', 'weak', 'off'].includes(launch.dsTriggerStrength)) out.LARP_DS_TRIGGER_STRENGTH = launch.dsTriggerStrength;
  if (launch.dsLightbar && launch.dsLightbar !== 'dynamic') out.LARP_DS_LIGHTBAR = launch.dsLightbar;
  if (launch.keptMipsMb != null) out.LARP_KEPT_MIPS_MB = String(launch.keptMipsMb);
  if (launch.dstorageCacheGb != null) out.LARP_DSTORAGE_CACHE_GB = String(launch.dstorageCacheGb);
  // Edições: as do VIceStation (parâmetro) unidas às do launcher-config (ultimateEdition/viceCityPack).
  const owned = [...new Set([...ownedIds, ...(launch.ultimateEdition ? ['9PN4LLBR8RCH'] : []), ...(launch.viceCityPack ? ['9PLVSSH8849X'] : [])])];
  if (owned.length) out.LARP_OWNED = owned.join(',');

  const args = ['run', gameExeIn(gameDir), '--execute', '--console', profile === 'series-s' ? 'series-s' : 'series-x'];
  // options.ini do VIceStation: frame_rate vira LARP_FRAME_RATE; stream_budget, --stream-budget.
  let options: ReturnType<typeof parseOptions> = {};
  try {
    if (!compat) options = parseOptions(fs.readFileSync(p.options, 'utf8'));
  } catch {
    /* sem options.ini: valem os ajustes do jogo */
  }
  if (options.frame_rate && /^(20|30|40|60)$/.test(options.frame_rate)) out.LARP_FRAME_RATE = options.frame_rate;
  if (options.stream_budget && /^\d+$/.test(options.stream_budget)) args.push('--stream-budget', options.stream_budget);
  else if (launch.streamBudget != null) args.push('--stream-budget', String(launch.streamBudget));
  if (launch.cardBudget != null) args.push('--card-budget', String(launch.cardBudget));
  // Depois de --, os argumentos vão para o jogo: -skipToIIS pula a intro (o launcher do VODKA sempre passa).
  args.push('--', ...(skipIntro ? ['-skipToIIS'] : []));
  return { exe: p.vodkaExe, args, env: out };
}

/**
 * Perfil do driver NVIDIA (shader heap) para o vodka.exe: "vodka.exe nvprofile".
 * Códigos: 0 gravado, 1 falhou, 2 precisa de administrador, 3 nada a fazer.
 */
export async function vodkaNvProfile(dir: string): Promise<number | null> {
  try {
    await execFileAsync(larpPaths(dir).vodkaExe, ['nvprofile'], { cwd: dir, windowsHide: true, timeout: 30000 });
    return 0;
  } catch (error) {
    const code = (error as { code?: unknown }).code;
    return typeof code === 'number' ? code : null;
  }
}

/** Grava o game-dir.txt (como o configure.ps1 do LARP faz) e acerta o launcher-config.json. */
export async function configureVodkaGameDir(dir: string, gameDir: string): Promise<void> {
  fs.writeFileSync(larpPaths(dir).gameDirTxt, `﻿${gameDir}\r\n`, 'utf8');
  await syncLauncherConfig(dir, gameDir);
}
