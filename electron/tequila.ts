/**
 * Tequila (github.com/recompdev/tequila, 1.0.0): derivado do LARP e do VODKA, um pacote para qualquer placa.
 *
 * Os dois motores abrem pelo mesmo programa; LARP_ENGINE escolhe:
 *   tequila.exe run "<jogo>\game_scarlett_master.exe" --execute --console series-x|series-s
 *               [--stream-budget MB] [--card-budget MB] -- [-skipToIIS]
 *   classic (Legacy)   o próprio tequila.exe roda o jogo
 *   native             ele cria native\tequila.exe na primeira abertura, abre-o e pode terminar antes dele (native-game.ts)
 *
 * As escolhas ficam no launcher-config.json do launcher dele (paths e launch, em camelCase), que o VIceStation também lê:
 * o que o jogador mudou por lá vale aqui. Ambiente como o process.rs do launcher (prepare_command).
 *
 * Componentes de terceiros: scripts\get-runtimes.ps1 do pacote, que baixa dos fabricantes e confere cada arquivo.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { RenderMode } from '../shared/render-mode';
import type { BogdyLaunchOptions, PortComponent, Profile } from '../shared/types';
import { settingsFor } from '../shared/larp/port-settings';
import { readGameSettings } from './game-settings';
import { T } from './i18n';
import { larpPaths, TEQUILA_EXE } from './larp';
import { log } from './logger';
import { getRuntimes, markMfgMenuSeen, syncLauncherConfig, truekeysInstalled } from './vodka';
import { defaultVodkaBindings, formatVodkaBindings, readLauncherConfig, syncLaunchOptions, readVodkaBindings, continuedBindingFile } from './vodka-bindings';

const GAME_EXE = 'game_scarlett_master.exe';

/** Componente do script → arquivo que mostra que ele está na pasta. */
const MARKERS: Record<string, string> = {
  D3D12: 'D3D12\\D3D12Core.dll',
  FSR: 'fsr\\amd_fidelityfx_loader_dx12.dll',
  SDL3: 'SDL3.dll',
  XeSS: 'xess\\libxess.dll',
  DLSS: 'dlss\\nvngx_dlss.dll',
  Streamline: 'streamline\\sl.interposer.dll',
  MFG: 'mfg\\MFGUnlocker.dll',
  DLSSRR: 'dlss\\nvngx_dlssd.dll',
};
/** Sem eles o jogo não abre direito em nenhuma placa. */
const REQUIRED = ['D3D12', 'FSR', 'SDL3'];
const NVIDIA_PARTS = ['DLSS', 'Streamline', 'MFG', 'DLSSRR'];

/** O que passa de uma versão do Tequila para a seguinte, além de data\ e game-dir.txt. */
export const TEQUILA_KEEP = ['D3D12', 'dlss', 'dlss-int8', 'streamline', 'mfg', 'fsr', 'xess', 'SDL3.dll', 'mods', 'launcher-config.json', 'RTX40MFG-UI.ini', 'bindings.ini'];

const partsFor = (nvidia: boolean) => [...REQUIRED, 'XeSS', ...(nvidia ? NVIDIA_PARTS : [])];

export function tequilaComponents(dir: string, nvidia: boolean): PortComponent[] {
  return partsFor(nvidia).map(id => ({ id, ok: fs.existsSync(path.join(dir, MARKERS[id])), optional: !REQUIRED.includes(id) }));
}

/** Baixa o que falta. Um obrigatório que falhe é erro; um opcional vira aviso. */
export async function installTequilaRuntimes(dir: string, nvidia: boolean, signal?: AbortSignal): Promise<string[]> {
  if (process.env.VICE_STATION_TEST_TEQUILA_RUNTIMES === 'skip') return [];
  const missing = tequilaComponents(dir, nvidia).filter(c => !c.ok);
  if (!missing.length) return [];
  const script = larpPaths(dir).runtimesScript;
  if (!fs.existsSync(script)) throw new Error(T('A pasta do {port} está incompleta: extraia o pacote inteiro ou reinstale pela página Atualizações.', { port: 'Tequila' }));
  const required = missing.filter(c => !c.optional).map(c => c.id);
  if (required.length) {
    try {
      await getRuntimes(dir, script, required, signal);
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new Error(T('Não foi possível baixar os componentes do {port}: {v0}', { port: 'Tequila', v0: error instanceof Error ? error.message : String(error) }));
    }
  }
  const notes: string[] = [];
  for (const { id } of missing.filter(c => c.optional)) {
    try {
      await getRuntimes(dir, script, [id], signal);
    } catch (error) {
      if (signal?.aborted) throw error;
      log('warn', `Tequila: o componente ${id} não foi baixado:`, error);
      notes.push(T('O componente {v0} do {port} não foi baixado; o jogo abre sem ele.', { v0: id, port: 'Tequila' }));
    }
  }
  return notes;
}

// ---------------- escolhas (launcher-config.json › launch) ----------------

type Launch = Record<string, unknown>;
const launchOf = (dir: string): Launch => {
  const l = readLauncherConfig(dir).launch;
  return l && typeof l === 'object' && !Array.isArray(l) ? (l as Launch) : {};
};
const on = (v: unknown, dflt: boolean) => (typeof v === 'boolean' ? v : dflt);
const text = (v: unknown, dflt: string) => (typeof v === 'string' && v ? v : dflt);
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** O motor escolhido: classic é o padrão do Tequila. */
export const tequilaMode = (dir: string): RenderMode => (launchOf(dir).engine === 'native' ? 'native' : 'legacy');
export const setTequilaMode = (dir: string, mode: RenderMode): Promise<void> => syncLaunchOptions(dir, { launch: { engine: mode === 'native' ? 'native' : 'classic' } });

/** Os mods não têm chave no launcher dele: o VIceStation guarda a sua ao lado. */
const MODS_OFF = 'vicestation-mods-off.txt';

export function readTequilaLaunch(dir: string): BogdyLaunchOptions {
  return { streamBudget: num(launchOf(dir).streamBudget), mods: !fs.existsSync(path.join(dir, MODS_OFF)), amdTuning: false, extra: '' };
}

export async function writeTequilaLaunch(dir: string, patch: unknown): Promise<BogdyLaunchOptions> {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw new Error(T('Ajustes inválidos.'));
  for (const [k, v] of Object.entries(patch)) {
    if (k === 'streamBudget' && (v === null || (Number.isInteger(v) && (v as number) >= 2000 && (v as number) <= 16000))) await syncLaunchOptions(dir, { launch: { streamBudget: v } });
    else if (k === 'mods' && v === true) fs.rmSync(path.join(dir, MODS_OFF), { force: true });
    else if (k === 'mods' && v === false) fs.writeFileSync(path.join(dir, MODS_OFF), 'VIceStation opens Tequila without mods while this file exists.\r\n', 'utf8');
    else throw new Error(T('Valor inválido para {v0}.', { v0: k }));
  }
  return readTequilaLaunch(dir);
}

// ---------------- abertura ----------------

/** As variáveis que uma opção controla: as herdadas do sistema são tiradas, e as outras LARP_* do jogador passam. */
const MANAGED = new Set([
  ...'ENGINE LOG GAME_DIR CACHE_DIR SHADER_REPLACE DATA_DIR DLSS_PATH FSR_PATH XESS_PATH STREAMLINE_DIR MNK MNK_BINDINGS OVERLAY_THEME XESS_FG MFG_UNLOCKER XEMFG OPTISCALER_XEFG OPTISCALER_XEFG_MULT FG_CAMERA FRAME_CAP DISPLAY DLSS_PRESET DLSS_RR_PRESET RR_PRESET DLSS_INT8 DLSS_INT8_DIR DLSS_INT8_FG_ENGINE OWNED RT RR_FORCE FOG_FILTER FORCE_RT SUBRENDER_WORKERS LAZY_PIPELINES PERF_OVERLAY HIDE_PIPELINE_BANNER ACHIEVEMENTS ACHIEVEMENT_SIZE ACHIEVEMENT_PLACE ACHIEVEMENT_VOLUME ULTRAWIDE RESOLUTION NO_TEARING VSYNC ASYNC_COMPUTE WEATHER_FIX STEADY_INDIRECT_LIGHT RT_FAR_OBJECTS SHADOW_FIX PAD_MENU_CHORD DS_TRIGGERS DS_HAPTICS HAPTICS_GAIN_DB HAPTICS_LOG DS_SPEAKER DS_SPEAKER_GAIN_DB DS_POLICE_RADIO DS_PS5_FEEL DS_TRIGGER_STRENGTH DS_LIGHTBAR XBOX_LED IMPULSE_TRIGGERS MIP_BIAS KEPT_MIPS_MB TEXTURE_POLICY QUAD_PREWARM RAIN_BARRIERS KILLS_GO_ON FSR_FG_MOTION DSTORAGE_CACHE_GB RDNA2_BENT_CONES RDNA2_NIGHT_SHADOWS CONSOLE STREAM_BUDGET_MB CARD_BUDGET_MB SKIP_INTRO LOG_FILE NO_MODS'
    .split(' ')
    .map(n => `LARP_${n}`),
  ...settingsFor('tequila').flatMap(d => (d.env ? [d.env.toUpperCase()] : [])),
]);

function ensureBindings(dir: string, gameDir: string): string | null {
  const inGame = path.join(gameDir, 'bindings.ini');
  const inData = path.join(dir, 'data', 'bindings.ini');
  const found = [inGame, inData].find(f => fs.existsSync(f));
  if (found) return found;
  for (const file of [inGame, inData]) {
    try {
      fs.writeFileSync(file, formatVodkaBindings(defaultVodkaBindings(false)), { encoding: 'utf8', flag: 'wx' });
      return file;
    } catch (error) {
      log('warn', `bindings.ini não criado em ${file}:`, error);
    }
  }
  return null;
}

export interface TequilaLaunch {
  profile: Profile;
  skipIntro: boolean;
  ownedIds: string[];
  gpu: { vendor?: string | null; name?: string | null };
  /** O aviso de conquista do VIceStation vai aparecer: o do Tequila fica desligado. */
  ownToast?: boolean;
  language?: string;
}

export const tequilaNativeLog = (dir: string) => path.join(dir, 'logs', 'tequila.log');

export function tequilaCommand(dir: string, gameDir: string, o: TequilaLaunch, env: NodeJS.ProcessEnv = process.env): { exe: string; args: string[]; env: NodeJS.ProcessEnv } {
  const p = larpPaths(dir);
  const l = launchOf(dir);
  const native = tequilaMode(dir) === 'native';
  const nvidia = o.gpu.vendor === 'NVIDIA';
  const out: NodeJS.ProcessEnv = Object.fromEntries(Object.entries(env).filter(([k]) => !MANAGED.has(k.toUpperCase())));
  const data = path.join(dir, 'data');
  const cache = path.join(dir, 'cache');
  fs.mkdirSync(path.join(data, '7952987A'), { recursive: true });
  fs.mkdirSync(cache, { recursive: true });
  let saved: Record<string, string> = {};
  try {
    saved = readGameSettings(dir, null).values;
  } catch {
    /* sem settings.ini: valem os padrões do jogo */
  }
  const set = (name: string, value: string | number) => {
    out[`LARP_${name}`] = String(value);
  };
  const runtime = (sub: string, marker: string) => [path.join(dir, sub), path.join(gameDir, 'bin', sub)].find(d => fs.existsSync(path.join(d, marker)));

  out.NO_COLOR = '1';
  set('LOG', 'info');
  set('ENGINE', native ? 'native' : 'classic');
  set('GAME_DIR', gameDir);
  set('DATA_DIR', data);
  set('CACHE_DIR', cache);
  set('SHADER_REPLACE', p.shaderReplace);
  set('DLSS_PATH', runtime('dlss', 'nvngx_dlss.dll') ?? path.join(dir, 'dlss'));
  set('FSR_PATH', runtime('fsr', 'amd_fidelityfx_loader_dx12.dll') ?? path.join(dir, 'fsr'));
  set('XESS_PATH', runtime('xess', 'libxess.dll') ?? path.join(dir, 'xess'));
  const streamline = nvidia ? runtime('streamline', 'sl.interposer.dll') : undefined;
  if (streamline) set('STREAMLINE_DIR', streamline);
  const bindings = ensureBindings(dir, gameDir);
  if (bindings) set('MNK_BINDINGS', bindings);
  if (o.language) set('LANGUAGE', o.language);

  // Geração de quadros: a do XeSS e o MFG Unlocker nunca juntos.
  const xess = saved.frame_generator === 'xess' ? /^([234])x$/.exec(saved.frame_generation ?? '')?.[1] : undefined;
  if (xess) set('XESS_FG', xess);
  else if (streamline && on(l.useMfgUnlocker, true)) {
    const mfg = [text(l.mfgUnlocker, ''), path.join(dir, 'mfg', 'MFGUnlocker.dll'), path.join(gameDir, 'bin', 'mfg', 'MFGUnlocker.dll')].find(f => f && fs.existsSync(f));
    if (mfg) {
      set('MFG_UNLOCKER', mfg);
      markMfgMenuSeen(dir);
    }
  }
  const pick = (key: string, dflt: string) => (text(l[key], dflt) === dflt ? null : text(l[key], dflt));
  const resolution = pick('resolution', 'default');
  if (resolution) set('RESOLUTION', resolution);
  if (nvidia) {
    const dlss = pick('dlssPreset', 'default');
    if (dlss) set('DLSS_PRESET', dlss);
    const rr = pick('rrPreset', 'default');
    if (rr) {
      set('DLSS_RR_PRESET', rr);
      set('RR_PRESET', rr);
    }
    const int8 = pick('dlssInt8', 'off');
    if (int8 && !out.LARP_MFG_UNLOCKER) {
      set('DLSS_INT8', int8);
      set('DLSS_INT8_DIR', runtime('dlss-int8', 'dlssg_sm86.dll') ?? path.join(dir, 'dlss-int8'));
    }
    if (on(l.rrForce, false)) set('RR_FORCE', 1);
  }
  set('RT', 'hardware');
  const bias = l.mipBias;
  set('MIP_BIAS', typeof bias === 'number' ? bias : text(bias, 'stable'));
  // Desligado não é "0": o motor nativo leria isso como outra coisa.
  if (on(l.ultrawide, false)) set('ULTRAWIDE', 1);
  if (text(l.fgCamera, 'real') === 'projection') set('FG_CAMERA', 'projection');
  const cap = pick('frameCap', 'off');
  if (cap) set('FRAME_CAP', cap);
  const display = pick('display', 'default');
  if (display && /^\d{1,2}$/.test(display)) set('DISPLAY', display);
  const owned = [...new Set([...o.ownedIds, ...(on(l.ultimateEdition, false) ? ['9PN4LLBR8RCH'] : []), ...(on(l.viceCityPack, false) ? ['9PLVSSH8849X'] : [])])];
  if (owned.length) set('OWNED', owned.join(','));

  const workers = num(l.subrenderWorkers) ?? 0;
  set('SUBRENDER_WORKERS', workers > 0 ? workers : 'auto');
  set('LAZY_PIPELINES', on(l.lazyPipelines, false) ? 1 : 0);
  set('PERF_OVERLAY', on(l.perfOverlay, false) ? 1 : 0);
  if (on(l.hidePipelineBanner, false)) set('HIDE_PIPELINE_BANNER', 1);
  if (on(l.sharpShadows, false)) set('SHADOW_FIX', 1);
  if (!o.ownToast && on(l.trophies, true)) {
    set('ACHIEVEMENTS', 1);
    const size = pick('trophySize', 'normal');
    if (size) set('ACHIEVEMENT_SIZE', size);
    const place = pick('trophyPlace', 'top');
    if (place) set('ACHIEVEMENT_PLACE', place);
  }
  if (!on(l.keyboardMouse, true) || !readVodkaBindings(continuedBindingFile(dir, gameDir)).state.enabled) set('MNK', 0);
  if (!('LARP_MOUSE_RAW_THREAD' in out) && truekeysInstalled(gameDir)) set('MOUSE_RAW_THREAD', 0);
  if (!on(l.allowTearing, true)) set('NO_TEARING', 1);
  if (on(l.vsync, false)) set('VSYNC', 1);
  if (!on(l.asyncCompute, true) || (native && on(l.waterSparkles, false))) set('ASYNC_COMPUTE', 0);
  set('WEATHER_FIX', on(l.weatherFix, true) ? 1 : 0);
  if (!on(l.dsTriggers, true)) set('DS_TRIGGERS', 0);
  if (!on(l.dsHaptics, true)) set('DS_HAPTICS', 0);
  const speaker = text(l.dsSpeaker, 'off');
  set('DS_SPEAKER', speaker === 'all' ? 1 : speaker === 'police' ? 'police' : 0);
  set('DS_TRIGGER_STRENGTH', text(l.dsTriggerStrength, 'strong'));
  const lightbar = pick('dsLightbar', 'dynamic');
  if (lightbar) set('DS_LIGHTBAR', lightbar);
  const led = pick('xboxLed', 'auto');
  if (led) set('XBOX_LED', led);
  if (!on(l.xboxTriggers, true)) set('IMPULSE_TRIGGERS', 0);
  for (const [key, name] of [['keptMipsMb', 'KEPT_MIPS_MB'], ['dstorageCacheGb', 'DSTORAGE_CACHE_GB']] as const) {
    const n = num(l[key]);
    if (n != null) set(name, n);
  }
  if (typeof l.texturePolicy === 'string' && l.texturePolicy) set('TEXTURE_POLICY', l.texturePolicy);
  set('QUAD_PREWARM', on(l.quadPrewarm, os.totalmem() >= 40 * 1024 ** 3) ? 1 : 0);
  if (l.rainBarriers === 'off') set('RAIN_BARRIERS', 'off');
  if (!readTequilaLaunch(dir).mods) set('NO_MODS', 1);

  const console_ = o.profile === 'series-s' ? 'series-s' : 'series-x';
  const stream = num(l.streamBudget);
  const card = num(l.cardBudget);
  if (native) {
    set('CONSOLE', console_);
    if (stream) set('STREAM_BUDGET_MB', stream);
    if (card) set('CARD_BUDGET_MB', card);
    if (o.skipIntro) set('SKIP_INTRO', 'on');
    set('STEADY_INDIRECT_LIGHT', on(l.steadyLight, false) ? 1 : 0);
    set('RT_FAR_OBJECTS', on(l.rtFarObjects, false) ? 1 : 0);
    if (on(l.fsrFgMotion, o.gpu.vendor === 'AMD')) set('FSR_FG_MOTION', 1);
    if (!on(l.rdna2ShadowFix, true)) {
      set('RDNA2_BENT_CONES', 0);
      set('RDNA2_NIGHT_SHADOWS', 0);
    }
    const fog = pick('fogFilter', 'default');
    if (fog) set('FOG_FILTER', fog === 'on' ? 1 : 0);
    if (!on(l.fastStartup, true)) set('FAST_STARTUP', 0);
    // O log do jogo sai ao lado deste, como tequila-native.log.
    set('LOG_FILE', tequilaNativeLog(dir));
  } else if (on(l.amdFoliageFix, false)) set('KILLS_GO_ON', 'all');

  const args = ['run', path.join(gameDir, GAME_EXE), '--execute', '--console', console_];
  if (stream) args.push('--stream-budget', String(stream));
  if (card) args.push('--card-budget', String(card));
  args.push('--', ...(o.skipIntro ? ['-skipToIIS'] : []));
  return { exe: path.join(dir, TEQUILA_EXE), args, env: out };
}

export async function configureTequilaGameDir(dir: string, gameDir: string): Promise<void> {
  fs.writeFileSync(larpPaths(dir).gameDirTxt, `\uFEFF${gameDir}\r\n`, 'utf8');
  await syncLauncherConfig(dir, gameDir);
}
