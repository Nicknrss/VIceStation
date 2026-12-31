/**
 * Vodka Continued (git.gtahub.st/ClemEsBot1/vodka-continued): continuação do VODKA para NVIDIA RTX e AMD Radeon
 * RX 6000 ou mais nova. Um só pacote para os dois; fora da NVIDIA não há DLSS, MFG Unlocker nem INT8 (como o
 * configure_for_vendor do launcher). As pastas do VODKA antigo (vodka.exe) ainda abrem por aqui: o que só o
 * Continued entende fica atrás de `continued`.
 *
 * O pacote oficial não tem launch.ps1, configure.ps1 nem BUILD.txt. O launcher dele (vodka-continued-launcher.exe)
 * abre o jogo assim, e o VIceStation faz igual (launcher/src-tauri/src/process, 1.1.2):
 *
 *   vodka-continued.exe run "<jogo>\game_scarlett_master.exe" --execute --console series-x|series-s [--stream-budget N] -- -skipToIIS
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
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { PORT_NAMES, type PortComponent, type Profile, type VodkaLaunchOptions } from '../shared/types';
import { autoResolution } from '../shared/vodka/launch';
import { settingsFor } from '../shared/larp/port-settings';
import { compareVersions } from '../shared/versions';
import { larpPaths, parseOptions, vodkaChangelogVersion } from './larp';
import { readGameSettings, writeGameSettings } from './game-settings';
import { ensureContinuedBindings, launchOptionPresent, readLaunchOptions, readVodkaBindings } from './vodka-bindings';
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
  DLSSRR: 'dlss\\nvngx_dlssd.dll',
  DLSSLATEWARP: 'dlss\\nvngx_latewarp.dll',
  DLSSINT8: 'dlss-int8\\dlssg_sm86.dll',
};

/** MFG Unlocker 1.7.3, do VODKA antigo: o Vodka Continued usa o 1.8.1, então conta como faltando. */
const OLD_MFG_SHA256 = 'ae31d1d40ad47c017e7a61c94b40ee828475ebc544bf4a84711c70b7fa46db7c';
const mfgSeen = new Map<string, { stamp: string; old: boolean }>();
function outdatedMfg(file: string): boolean {
  try {
    const st = fs.statSync(file);
    const stamp = `${st.size}:${st.mtimeMs}`;
    const hit = mfgSeen.get(file);
    if (hit?.stamp === stamp) return hit.old;
    const old = createHash('sha256').update(fs.readFileSync(file)).digest('hex') === OLD_MFG_SHA256;
    mfgSeen.set(file, { stamp, old });
    return old;
  } catch {
    return false;
  }
}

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
  const { continued } = larpPaths(dir);
  return vodkaRuntimeList(port, dir).filter(c => {
    const file = path.join(dir, RUNTIME_MARKERS[c]);
    return !fs.existsSync(file) || (c === 'MFG' && continued && outdatedMfg(file));
  });
}

/**
 * Componentes que só servem com uma opção ligada: o XeSS e, na NVIDIA, o Ray Reconstruction, o Frame Warp e o DLSS
 * INT8. Sem o arquivo, a opção não tem efeito no jogo; se não baixar, o resto funciona igual.
 */
export type OptionalRuntime = 'XeSS' | 'DLSSRR' | 'DLSSLATEWARP' | 'DLSSINT8';
const NVIDIA_OPTIONAL: OptionalRuntime[] = ['DLSSRR', 'DLSSLATEWARP', 'DLSSINT8'];

/** Falta o componente, e o get-runtimes.ps1 deste pacote sabe baixá-lo? (Um pacote antigo recusaria o nome.) */
const missingOptional = (dir: string, id: OptionalRuntime) => !fs.existsSync(path.join(dir, RUNTIME_MARKERS[id])) && scriptOffers(dir, id);

/** Os componentes opcionais que as escolhas atuais do jogador usam. */
export function wantedOptional(dir: string): OptionalRuntime[] {
  const v = readGameSettings(dir, null).values;
  const out: OptionalRuntime[] = v.upscaler === 'xess' || v.frame_generator === 'xess' ? ['XeSS'] : [];
  const p = larpPaths(dir);
  if (p.port !== 'vodka' || !p.continued) return out;
  if (v.ray_reconstruction === 'on') out.push('DLSSRR');
  if (v.frame_warp === 'on') out.push('DLSSLATEWARP');
  if (readLaunchOptions(dir).dlssInt8 !== 'off') out.push('DLSSINT8');
  return out;
}

/** Componentes do VODKA/RDNA para a tela Meu jogo: todos são pedidos pelo launcher do port. */
export function vodkaComponents(dir: string): PortComponent[] {
  const missing = new Set(missingRuntimes(dir));
  const out: PortComponent[] = vodkaRuntimeList(larpPaths(dir).port, dir).map(id => ({ id, ok: !missing.has(id), optional: false }));
  const p = larpPaths(dir);
  for (const id of ['XeSS', ...(p.port === 'vodka' && p.continued ? NVIDIA_OPTIONAL : [])] as OptionalRuntime[]) {
    const ok = fs.existsSync(path.join(dir, RUNTIME_MARKERS[id]));
    if (ok || scriptOffers(dir, id)) out.push({ id, ok, optional: true });
  }
  return out;
}

/**
 * Roda o scripts\get-runtimes.ps1 do pacote. Componentes já presentes e conferidos são pulados pelo
 * próprio script. `signal` cancela (a instalação pode ser cancelada no meio).
 */
export async function installRuntimes(dir: string, signal?: AbortSignal): Promise<void> {
  const script = larpPaths(dir).runtimesScript;
  if (!fs.existsSync(script)) throw new Error(T('O scripts\\get-runtimes.ps1 do Vodka Continued não está na pasta. Reinstale o Vodka Continued pela página Atualizações.'));
  if (process.env.VICE_STATION_TEST_VODKA_RUNTIMES === 'skip') return;
  await runRuntimesScript(dir, script, vodkaRuntimeList(larpPaths(dir).port, dir), signal);
  const still = missingRuntimes(dir, larpPaths(dir).port);
  if (still.length) throw new Error(T('Os componentes do Vodka Continued não ficaram completos (faltam: {v0}).', { v0: still.join(', ') }));
  // O XeSS vem junto (serve a qualquer placa); os da NVIDIA, quando a opção deles está ligada.
  await installOptional(dir, ['XeSS', ...wantedOptional(dir)], signal);
}

/** Baixa os opcionais pedidos que faltam, um por vez: um site fora do ar não derruba os outros. */
export async function installOptional(dir: string, ids: OptionalRuntime[] = wantedOptional(dir), signal?: AbortSignal): Promise<void> {
  if (process.env.VICE_STATION_TEST_VODKA_RUNTIMES === 'skip') return;
  for (const id of new Set(ids)) {
    if (!missingOptional(dir, id)) continue;
    try {
      await runRuntimesScript(dir, larpPaths(dir).runtimesScript, [id], signal);
    } catch (error) {
      if (signal?.aborted) throw error;
      log('warn', `Vodka Continued: o componente ${id} não foi baixado; o jogo abre sem ele.`, error);
    }
  }
}

async function runRuntimesScript(dir: string, script: string, components: readonly string[], signal?: AbortSignal): Promise<void> {
  try {
    await getRuntimes(dir, script, components, signal);
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error(T('Não foi possível baixar os componentes do Vodka Continued (Direct3D 12, DLSS, Streamline): {v0}', { v0: error instanceof Error ? error.message : String(error) }));
  }
}

/** Roda um get-runtimes.ps1 (o do Tequila recebe os mesmos parâmetros). O erro é a primeira linha útil do script. */
export async function getRuntimes(dir: string, script: string, components: readonly string[], signal?: AbortSignal): Promise<void> {
  log('info', `${PORT_NAMES[larpPaths(dir).port]}: baixando componentes (${components.join(', ')}) com scripts\\get-runtimes.ps1 em ${dir}`);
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
    throw new Error(first.trim());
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
  paths.larpExe = larpPaths(dir).larpExe;
  paths.dataDir = path.join(dir, 'data');
  paths.cacheDir = path.join(dir, 'cache');
  if (gameDir) paths.gameDir = gameDir;
  const next: Record<string, unknown> = { ...config, paths };
  if (launchPatch && Object.keys(launchPatch).length) {
    next.launch = { ...(((config.launch as Record<string, unknown> | undefined) ?? {})), ...launchPatch };
  }
  // O painel de desempenho saiu do launcher-config e foi para o settings.ini (perf_overlay): a escolha antiga vai junto.
  const launch = next.launch as Record<string, unknown> | undefined;
  if (larpPaths(dir).continued && launch && 'perfOverlay' in launch) {
    const { perfOverlay, ...rest } = launch;
    next.launch = rest;
    if (perfOverlay === true && !readGameSettings(dir, null).values.perf_overlay) await writeGameSettings(dir, { perf_overlay: 'full' }).catch(error => log('warn', 'perf_overlay não gravado:', error));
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
  /** Vodka Continued: nas RTX 20/30 o Unlocker só entra com a geração de quadros DLSS ligada. */
  continued?: boolean;
}): { runtime: VodkaDlssRuntime; xess: number | null } {
  const envOf = (key: string) => {
    const hit = Object.entries(o.env).find(([k]) => k.toUpperCase() === key);
    const text = hit?.[1]?.trim().toLowerCase();
    return text ? text : undefined;
  };
  const genEnv = envOf('LARP_FRAME_GENERATOR');
  const generator = (genEnv === '1' || genEnv === 'dlss' ? 'dlss' : genEnv === '2' || genEnv === 'fsr' ? 'fsr' : genEnv === '3' || genEnv === 'xess' ? 'xess' : undefined) ?? o.saved.frame_generator ?? 'default';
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
  if (old && o.useMfgUnlocker && (startsDlss || (!o.continued && !neural))) return { runtime: 'unlocker', xess };
  if (o.arch === 'ada' && o.useMfgUnlocker && startsDlss && multiplier !== '2x') return { runtime: 'unlocker', xess };
  return { runtime: 'none', xess };
}

/** O TrueKeys está instalado de verdade: o truekeys.ini e o loader do FidelityFX trocado (diferente do original guardado). */
export function truekeysInstalled(gameDir: string): boolean {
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
  'LARP_CONSOLE', 'LARP_STREAM_BUDGET_MB', 'LARP_CARD_BUDGET_MB', 'VODKA_NATIVE_ROOT', 'VODKA_PT_FULL',
  'LARP_RR_PRESET', 'LARP_NO_LETTERBOX', 'LARP_RESIZABLE_BAR', 'LARP_DISPLAY',
  ...[...settingsFor('larpcity'), ...settingsFor('vodka'), ...settingsFor('vodka-rdna')].flatMap(d => (d.env ? [d.env.toUpperCase()] : [])),
]);

/**
 * Variáveis extras do jogador ("LARP_NOME=valor; LARP_OUTRA=valor"), com as regras do launcher: só LARP_*, sem
 * repetir e sem as que uma opção já controla. Devolve o motivo quando o texto não serve.
 */
export function parseCustomEnv(text: string): { vars: [string, string][] } | { error: 'format' | 'managed' | 'repeated'; name: string } {
  const vars: [string, string][] = [];
  for (const part of text.split(';').map(s => s.trim()).filter(Boolean)) {
    const eq = part.indexOf('=');
    const name = (eq < 0 ? part : part.slice(0, eq)).trim().toUpperCase();
    const value = eq < 0 ? '' : part.slice(eq + 1).trim();
    // eslint-disable-next-line no-control-regex
    if (!/^LARP_[A-Z0-9_]+$/.test(name) || !value || /[\u0000-\u001f\u007f]/.test(value)) return { error: 'format', name: part.slice(0, 60) };
    if (MANAGED.has(name)) return { error: 'managed', name };
    if (vars.some(([n]) => n === name)) return { error: 'repeated', name };
    vars.push([name, value]);
  }
  return { vars };
}

/** O menu do MFG Unlocker não abre sozinho por cima do jogo na primeira vez (RTX40MFG-UI.ini, como o launcher faz). */
export function mfgMenuSeen(text: string): string | null {
  const lines = text ? text.replace(/\r?\n$/, '').split(/\r?\n/) : [];
  const head = lines.findIndex(l => /^\s*\[overlay\]\s*$/i.test(l));
  if (head < 0) return [...lines, ...(lines.length && lines.at(-1)?.trim() ? [''] : []), '[Overlay]', 'FirstLaunchMenuShown=1', ''].join('\r\n');
  const next = lines.findIndex((l, i) => i > head && /^\s*\[/.test(l));
  const end = next < 0 ? lines.length : next;
  const at = lines.findIndex((l, i) => i > head && i < end && /^\s*FirstLaunchMenuShown\s*=/i.test(l));
  if (at >= 0 && lines[at].split('=')[1].trim() === '1') return null;
  if (at >= 0) lines[at] = 'FirstLaunchMenuShown=1';
  else lines.splice(end, 0, 'FirstLaunchMenuShown=1');
  return [...lines, ''].join('\r\n');
}

export function markMfgMenuSeen(dir: string): void {
  const file = path.join(dir, 'RTX40MFG-UI.ini');
  try {
    const next = mfgMenuSeen(fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');
    if (next !== null) fs.writeFileSync(file, next, 'utf8');
  } catch (error) {
    log('warn', 'RTX40MFG-UI.ini não atualizado:', error);
  }
}

/** O que só o Vodka Continued entende, das opções de abertura (process/environment.rs do launcher). */
function continuedEnv(out: NodeJS.ProcessEnv, launch: VodkaLaunchOptions, env: NodeJS.ProcessEnv, nvidia: boolean): void {
  const inherited = (name: string) => Object.keys(env).some(k => k.toUpperCase() === name);
  if (nvidia && launch.rrPreset !== 'auto') out.LARP_RR_PRESET = launch.rrPreset;
  if (!launch.resizableBar) out.LARP_RESIZABLE_BAR = 'off';
  if (launch.noLetterbox) out.LARP_NO_LETTERBOX = '1';
  if (launch.steadierSound) for (const [k, v] of [['LARP_AUDIO_BUFFER_MS', '150'], ['LARP_AUDIO_MMCSS', '1']]) if (!inherited(k)) out[k] = v;
  out.LARP_RAIN_FIX = launch.rainFix ? '1' : '0';
  if (launch.gameDisplay && launch.gameDisplay !== 'last') out.LARP_DISPLAY = launch.gameDisplay;
}

/** O vodka-native.exe desta pasta é da 1.1.4 ou mais novo? A versão é a do CHANGELOG.md do pacote. */
function nativeTakesMore(dir: string): boolean {
  try {
    const v = vodkaChangelogVersion(fs.readFileSync(larpPaths(dir).changelog, 'utf8'));
    return !!v && compareVersions(v, '1.1.4') >= 0;
  } catch {
    return false;
  }
}

/** Comando e ambiente para abrir o jogo pelo Vodka Continued, como o vodka-continued-launcher.exe monta. */
export function vodkaCommand(
  dir: string,
  gameDir: string,
  profile: Profile,
  env: NodeJS.ProcessEnv = process.env,
  skipIntro = true,
  ownedIds: string[] = [],
  gpu: { vendor?: string | null; name?: string | null } = {},
  /** Abertura compatível: só o que o launcher oficial passaria, sem as variáveis dos Ajustes nem o options.ini do VIceStation. */
  compat = false,
  /** Monitor em que o jogo vai abrir, em pixels reais: a resolução automática segue o tamanho dele. */
  display: { width: number; height: number } | null = null,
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
  });
  // Cada pasta de componentes vale a do port ou, como no launcher, a de <jogo>\\bin.
  const runtimeDir = (sub: string, ...markers: string[]) =>
    [path.join(dir, sub), path.join(gameDir, 'bin', sub)].find(d => markers.some(m => fs.existsSync(path.join(d, m))));
  out.LARP_DLSS_PATH = runtimeDir('dlss', 'nvngx_dlss.dll') ?? path.join(dir, 'dlss');
  out.LARP_FSR_PATH = runtimeDir('fsr', 'amd_fidelityfx_loader_dx12.dll') ?? path.join(dir, 'fsr');
  out.LARP_XESS_PATH = runtimeDir('xess', 'libxess.dll', 'libxess_fg.dll') ?? path.join(dir, 'xess');
  const streamlineDir = runtimeDir('streamline', 'sl.interposer.dll');
  const streamline = !!streamlineDir;
  if (streamlineDir) out.LARP_STREAMLINE_DIR = streamlineDir;
  // Teclado e mouse: o bindings.ini da pasta do jogo, como o launcher do VODKA (se existir).
  // Os ícones dos botões (Prompts) moram na linha Prompts desse arquivo; a variável garante o
  // mesmo valor mesmo se o ambiente do sistema trouxer um LARP_PROMPTS velho (ela é removida acima).
  // O Vodka Continued cria o arquivo com os padrões se ele faltar, e lê o Prompts dali sozinho.
  const bindings = p.continued ? ensureContinuedBindings(dir, gameDir) : path.join(gameDir, 'bindings.ini');
  if (p.continued) {
    if (fs.existsSync(bindings)) out.LARP_MNK_BINDINGS = bindings;
  } else if (fs.existsSync(bindings)) {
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
  // No Vodka Continued e na abertura compatível o jogo lê o settings.ini sozinho, como pelo launcher oficial (as
  // linhas do F10 não ficam presas pela variável); só a resolução vai por variável, como ele faz.
  if (p.continued) {
    if (gameValues.sync_interval === '1') out.LARP_VSYNC = '1';
  } else if (!compat) {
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
    continued: p.continued,
  });
  if (nvidia && launch.dlssPreset && launch.dlssPreset !== 'default') out.LARP_DLSS_PRESET = launch.dlssPreset;
  if (dlss.xess != null) out.LARP_XESS_FG = String(dlss.xess);
  const mfgFile =
    dlss.runtime === 'unlocker'
      ? [launch.mfgUnlocker, path.join(dir, 'mfg', 'MFGUnlocker.dll'), path.join(gameDir, 'bin', 'mfg', 'MFGUnlocker.dll')].find(f => !!f && fs.existsSync(f))
      : undefined;
  if (mfgFile) {
    out.LARP_MFG_UNLOCKER = mfgFile;
    if (p.continued) markMfgMenuSeen(dir);
  }
  else if (dlss.runtime === 'int8') out.LARP_DLSS_INT8_FG = '1';
  if (nvidia && launch.dlssInt8 && launch.dlssInt8 !== 'off' && !mfgFile) {
    out.LARP_DLSS_INT8 = launch.dlssInt8;
    out.LARP_DLSS_INT8_DIR = fs.existsSync(path.join(gameDir, 'dlss-int8', 'dlssg_sm86.dll')) ? path.join(gameDir, 'dlss-int8') : path.join(dir, 'dlss-int8');
  }
  out.LARP_RT = launch.rt || 'hardware';
  if (p.continued) {
    // O ultrawide só vale com a resolução no automático, e aí é ele quem escolhe o tamanho.
    const picked = gameValues.resolution && gameValues.resolution !== 'default' ? gameValues.resolution : null;
    const ultrawide = launch.ultrawide && !picked;
    out.LARP_ULTRAWIDE = ultrawide ? '1' : '0';
    const console = profile === 'series-s' ? 'series-s' : 'series-x';
    const auto = autoResolution(console, display);
    if (picked) out.LARP_RESOLUTION = picked;
    else if (!ultrawide && auto !== autoResolution(console, null)) out.LARP_RESOLUTION = auto;
  } else out.LARP_ULTRAWIDE = launch.ultrawide ? '1' : '0';
  if (launch.disableNativeMods) out.LARP_NO_MODS = '1';
  else if (launch.modsDir) out.LARP_MODS_DIR = launch.modsDir;
  if (launch.mipBias != null) out.LARP_MIP_BIAS = String(launch.mipBias);
  if (launch.gpuCrashDiagnostics && !(p.continued && Object.keys(env).some(k => k.toUpperCase() === 'LARP_D3D12_DRED'))) out.LARP_D3D12_DRED = '1';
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
  if (!p.continued) out.LARP_PERF_OVERLAY = launch.perfOverlay ? '1' : '0';
  if (launch.hidePipelineBanner) out.LARP_HIDE_PIPELINE_BANNER = '1';
  if (launch.gameLanguage && launch.gameLanguage !== 'auto') out.LARP_GAME_LANGUAGE = launch.gameLanguage;
  if (!launch.allowTearing) out.LARP_NO_TEARING = '1';
  if (launch.vsync) out.LARP_VSYNC = '1';
  else if (launchOptionPresent(dir, 'vsync')) delete out.LARP_VSYNC;
  if (!launch.asyncCompute) out.LARP_ASYNC_COMPUTE = '0';
  if (launch.weatherFix) out.LARP_WEATHER_FIX = '1';
  if (p.continued) continuedEnv(out, launch, env, nvidia);
  else if (launch.rainFix) out.LARP_RAIN_FIX = '1';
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

  // As variáveis do jogador vencem as opções, como no launcher.
  if (p.continued && launch.customEnv) {
    const custom = parseCustomEnv(launch.customEnv);
    if ('vars' in custom) Object.assign(out, Object.fromEntries(custom.vars));
    else log('warn', `Variáveis extras ignoradas (${custom.error}): ${custom.name}`);
  }

  const args = ['run', gameExeIn(gameDir), '--execute', '--console', profile === 'series-s' ? 'series-s' : 'series-x'];
  // options.ini do VIceStation: frame_rate vira LARP_FRAME_RATE; stream_budget, --stream-budget.
  let options: ReturnType<typeof parseOptions> = {};
  try {
    if (!compat) options = parseOptions(fs.readFileSync(p.options, 'utf8'));
  } catch {
    /* sem options.ini: valem os ajustes do jogo */
  }
  if (options.frame_rate && /^(20|30|40|60)$/.test(options.frame_rate)) out.LARP_FRAME_RATE = options.frame_rate;
  const budget = options.stream_budget && /^\d+$/.test(options.stream_budget) ? options.stream_budget : launch.streamBudget != null ? String(launch.streamBudget) : null;
  // Renderer nativo: outro programa, com o mesmo ambiente; o que o normal recebe por argumento vai por variável.
  if (p.continued && launch.renderer === 'native') {
    out.LARP_CONSOLE = profile === 'series-s' ? 'series-s' : 'series-x';
    if (budget) out.LARP_STREAM_BUDGET_MB = budget;
    out.VODKA_NATIVE_ROOT = path.join(cache, 'native');
    if (launch.cardBudget != null) out.LARP_CARD_BUDGET_MB = String(launch.cardBudget);
    const native = ['play', gameDir, '--hosted', ...(nvidia ? ['--nvidia'] : [])];
    // Desde a 1.1.4 (launcher/src-tauri/src/native.rs): um native mais antigo recusaria os argumentos novos.
    if (nativeTakesMore(dir)) {
      if (launch.prepareMode === 'full' && !launch.lazyPipelines) native.push('--warmup-learned');
      if (!skipIntro) native.push('--intro', 'show');
      if (launch.cardBudget != null) native.push('--card-budget', String(launch.cardBudget));
      if (launch.gpuCrashDiagnostics) native.push('--dred', 'full');
    }
    return { exe: p.nativeExe, args: native, env: out };
  }
  if (p.continued && nvidia && launch.pathTracing) {
    // O path tracing só trabalha com o DLSS e sem geração de quadros; é o que o launcher dele passa.
    const ptOut = path.join(data, 'path-tracing');
    fs.mkdirSync(ptOut, { recursive: true });
    Object.assign(out, { VODKA_PT_FULL: '1', VODKA_PT_OUT: ptOut, LARP_UPSCALER: 'dlss', LARP_FRAME_GENERATION: 'off' });
  }
  if (budget) args.push('--stream-budget', budget);
  if (launch.cardBudget != null) args.push('--card-budget', String(launch.cardBudget));
  // Depois de --, os argumentos vão para o jogo: -skipToIIS pula a intro (o launcher do VODKA sempre passa).
  args.push('--', ...(skipIntro ? ['-skipToIIS'] : []));
  return { exe: p.vodkaExe, args, env: out };
}

/**
 * Perfil do driver NVIDIA (shader heap): "vodka-continued.exe nvprofile".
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
