/**
 * VODKA (github.com/skuza-oss/vodka): fork do LARP só para placas NVIDIA RTX.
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
import type { Profile } from '../shared/types';
import { larpPaths, parseOptions } from './larp';
import { log } from './logger';

import { T } from './i18n';
const execFileAsync = promisify(execFile);

/** Componentes que o VIceStation pede ao get-runtimes.ps1 (os mesmos do exemplo do README do VODKA). */
export const VODKA_RUNTIMES = ['D3D12', 'DLSS', 'Streamline', 'MFG', 'FSR', 'SDL3'] as const;

/** Componentes do VODKA RDNA: os shaders de substituição (não vêm no zip), D3D12, FSR e SDL3. DLSS/Streamline/MFG são do lado NVIDIA. */
export const VODKA_RDNA_RUNTIMES = ['Shaders', 'D3D12', 'FSR', 'SDL3'] as const;

/** Arquivos que mostram que cada componente está na pasta (o script confere hash e assinatura de novo). */
const RUNTIME_MARKERS: Record<string, string> = {
  Shaders: 'shader-replace',
  D3D12: 'D3D12\\D3D12Core.dll',
  DLSS: 'dlss\\nvngx_dlss.dll',
  Streamline: 'streamline\\sl.interposer.dll',
  MFG: 'mfg\\MFGUnlocker.dll',
  FSR: 'fsr\\amd_fidelityfx_loader_dx12.dll',
  SDL3: 'SDL3.dll',
};

/** Pastas e arquivos que pertencem à instalação e passam para a versão nova numa atualização do VODKA/RDNA. */
export const VODKA_KEEP = ['shader-replace', 'D3D12', 'dlss', 'dlss-int8', 'streamline', 'mfg', 'fsr', 'xess', 'SDL3.dll', 'sdl3-license.txt', 'mods', 'ultrawide', 'launcher-config.json', 'RTX40MFG-UI.ini', 'bindings.ini'];

export function vodkaRuntimeList(port: string): readonly string[] {
  return port === 'vodka-rdna' ? VODKA_RDNA_RUNTIMES : VODKA_RUNTIMES;
}

export function missingRuntimes(dir: string, port = larpPaths(dir).port): string[] {
  return vodkaRuntimeList(port).filter(c => !fs.existsSync(path.join(dir, RUNTIME_MARKERS[c])));
}

/**
 * Roda o scripts\get-runtimes.ps1 do pacote. Componentes já presentes e conferidos são pulados pelo
 * próprio script. `signal` cancela (a instalação pode ser cancelada no meio).
 */
export async function installRuntimes(dir: string, signal?: AbortSignal): Promise<void> {
  const script = larpPaths(dir).runtimesScript;
  if (!fs.existsSync(script)) throw new Error(T('O scripts\\get-runtimes.ps1 do VODKA não está na pasta. Reinstale o VODKA pela página Atualizações.'));
  if (process.env.VICE_STATION_TEST_VODKA_RUNTIMES === 'skip') return;
  const components = vodkaRuntimeList(larpPaths(dir).port);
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
  const still = missingRuntimes(dir, larpPaths(dir).port);
  if (still.length) throw new Error(T('Os componentes do VODKA não ficaram completos (faltam: {v0}).', { v0: still.join(', ') }));
}

/**
 * Grava (ou acerta) o launcher-config.json do launcher do VODKA com as pastas que o VIceStation usa.
 * Mantém tudo o que o usuário já escolheu lá; só os caminhos são acertados. O arquivo é opcional:
 * se não der para gravar, o jogo abre do mesmo jeito pelo VIceStation.
 */
export async function syncLauncherConfig(dir: string, gameDir: string | null): Promise<void> {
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
  const next = { ...config, paths };
  const text = JSON.stringify(next, null, 2) + '\n';
  try {
    if (fs.existsSync(file) && (await fsp.readFile(file, 'utf8')) === text) return;
    await fsp.writeFile(`${file}.tmp`, text, 'utf8');
    await fsp.rename(`${file}.tmp`, file);
  } catch (error) {
    log('warn', 'Não foi possível gravar o launcher-config.json do VODKA:', error);
  }
}

/** O nome do executável do jogo, como o launcher do VODKA o procura. */
const GAME_EXE = 'game_scarlett_master.exe';

function gameExeIn(gameDir: string): string {
  for (const name of [GAME_EXE, 'Game_Scarlett_Master.exe']) if (fs.existsSync(path.join(gameDir, name))) return path.join(gameDir, name);
  return path.join(gameDir, GAME_EXE);
}

/** Variáveis LARP_* que o launcher do VODKA controla: as do sistema são tiradas, como ele faz. */
const MANAGED = ['LARP_LOG', 'LARP_GAME_DIR', 'LARP_CACHE_DIR', 'LARP_SHADER_REPLACE', 'LARP_DATA_DIR', 'LARP_DLSS_PATH', 'LARP_FSR_PATH', 'LARP_XESS_PATH', 'LARP_STREAMLINE_DIR', 'LARP_MNK_BINDINGS', 'LARP_MFG_UNLOCKER', 'LARP_FRAME_RATE'];

/** Comando e ambiente para abrir o jogo pelo VODKA, como o vodka-launcher.exe monta. */
export function vodkaCommand(
  dir: string,
  gameDir: string,
  profile: Profile,
  env: NodeJS.ProcessEnv = process.env,
  skipIntro = true,
): { exe: string; args: string[]; env: NodeJS.ProcessEnv } {
  const p = larpPaths(dir);
  const out: NodeJS.ProcessEnv = {};
  for (const [k, v] of Object.entries(env)) if (!MANAGED.includes(k.toUpperCase())) out[k] = v;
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
  if (fs.existsSync(path.join(dir, 'streamline', 'sl.interposer.dll'))) {
    out.LARP_STREAMLINE_DIR = path.join(dir, 'streamline');
    // Geração de quadros DLSS nas RTX 20/30/40 (o launcher do VODKA liga por padrão quando há Streamline).
    const mfg = path.join(dir, 'mfg', 'MFGUnlocker.dll');
    if (fs.existsSync(mfg)) out.LARP_MFG_UNLOCKER = mfg;
  }
  // Teclado e mouse: o bindings.ini da pasta do jogo, como o launcher do VODKA (se existir).
  const bindings = path.join(gameDir, 'bindings.ini');
  if (fs.existsSync(bindings)) out.LARP_MNK_BINDINGS = bindings;

  const args = ['run', gameExeIn(gameDir), '--execute', '--console', profile === 'series-s' ? 'series-s' : 'series-x'];
  // options.ini do VIceStation: frame_rate vira LARP_FRAME_RATE; stream_budget, --stream-budget.
  let options: ReturnType<typeof parseOptions> = {};
  try {
    options = parseOptions(fs.readFileSync(p.options, 'utf8'));
  } catch {
    /* sem options.ini: valem os ajustes do jogo */
  }
  if (options.frame_rate && /^(20|30|40|60)$/.test(options.frame_rate)) out.LARP_FRAME_RATE = options.frame_rate;
  if (options.stream_budget && /^\d+$/.test(options.stream_budget)) args.push('--stream-budget', options.stream_budget);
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
