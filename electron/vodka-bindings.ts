/**
 * Leitura e gravação do bindings.ini do Vodka Continued, no mesmo formato que o launcher oficial
 * (launcher/src-tauri/src/bindings.rs) lê e grava: campos Enabled, Sensitivity, NativeAim,
 * AimSensitivity, InvertY, MenuMouse, Prompts, KeyboardDriving, VehicleAutoCenter,
 * NativeActions, WheelWeaponSwitch, SprintMode e uma linha por ação ("Acao = Tecla, Tecla").
 * O modo `extended` é o do Vodka Continued: ações e campos novos, nomes de tecla normalizados e as regras dele para
 * o que falta no arquivo. O VIctory Bogdy e o VODKA antigo usam o formato de antes, e as linhas novas ficam intactas.
 *
 * Onde fica: <pasta do jogo>\bindings.ini quando o jogo está registrado (é o caminho que o
 * VIceStation passa em LARP_MNK_BINDINGS, como o launcher oficial faz); sem pasta do jogo,
 * <port>\bindings.ini. Linhas que o VIceStation não conhece são preservadas no fim do arquivo.
 */
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type { LarpPort, VodkaLaunchOptions } from '../shared/types';
import { VC_ACTION_ALIASES, VODKA_DEFAULTS, vodkaControls, vodkaSingleKeys } from '../shared/vodka/controls';
import { VC_DLSS_PRESETS, VC_GAME_LANGUAGES, VC_INT8_MODES, VC_LIGHTBAR, VC_PREPARE_MODES, VC_RENDERERS, VC_RR_PRESETS, VC_TRIGGER_STRENGTHS } from '../shared/vodka/launch';
import { decodeText } from './controls';
import { larpPaths } from './larp';
import { log } from './logger';

export interface VodkaBindingsState {
  enabled: boolean;
  sensitivity: number;
  nativeAim: boolean;
  aimSensitivity: number;
  invertY: boolean;
  menuMouse: boolean;
  prompts: string;
  keyboardDriving: boolean;
  vehicleAutoCenter: string;
  nativeActions: boolean;
  wheelWeaponSwitch: boolean;
  sprintMode: string;
  /** Arquivo do Vodka Continued: os cinco campos abaixo e as ações novas só são gravados nele. */
  extended: boolean;
  gasRiseMs: number;
  aircraftBumperYaw: boolean;
  aircraftTenkeyless: boolean;
  autoPadLayout: boolean;
  keys: Record<string, string[]>;
  /** Linhas não reconhecidas do arquivo, devolvidas intactas ao gravar. */
  extras: string[];
}

export function defaultVodkaBindings(extended = false): VodkaBindingsState {
  const keys: Record<string, string[]> = {};
  for (const c of vodkaControls(extended)) keys[c.key] = [...c.defaults];
  return {
    enabled: true,
    sensitivity: 0.135,
    nativeAim: true,
    aimSensitivity: 0.0015,
    invertY: false,
    menuMouse: true,
    prompts: 'auto',
    keyboardDriving: true,
    vehicleAutoCenter: 'auto',
    nativeActions: true,
    wheelWeaponSwitch: true,
    sprintMode: 'tap',
    extended,
    gasRiseMs: 0,
    aircraftBumperYaw: false,
    aircraftTenkeyless: false,
    autoPadLayout: true,
    keys,
    extras: [],
  };
}

function flag(v: string | undefined, dflt: boolean): boolean {
  if (v === undefined) return dflt;
  const s = v.trim().toLowerCase();
  if (['1', 'on', 'true', 'yes'].includes(s)) return true;
  if (['0', 'off', 'false', 'no'].includes(s)) return false;
  return dflt;
}

function floatIn(v: string | undefined, dflt: number, min: number, max: number): number {
  const n = v === undefined ? NaN : Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? n : dflt;
}

/** Lê o bindings.ini como o launcher lê (campos ausentes valem os padrões do arquivo novo). */
export function parseVodkaBindings(text: string, extended = false): VodkaBindingsState {
  return extended ? parseContinued(text) : parseBase(text);
}

const PROMPT_ALIASES: Record<string, string> = { keycaps: 'keys', keyboard: 'keys', kb: 'keys', ps: 'playstation', dualsense: 'playstation' };
const CENTER_ALIASES: Record<string, string> = { delay: 'auto', pc: 'auto', '0': 'off', false: 'off', no: 'off', never: 'off', '1': 'on', true: 'on', yes: 'on', stock: 'on' };
const SPRINT_ALIASES: Record<string, string> = { holdls: 'hold', tapa: 'tap' };
/** Campo do arquivo (com o nome antigo em snake_case, que o jogo também lê) → nome sem "_" em minúsculas. */
const VC_FIELDS = ['enabled', 'sensitivity', 'nativeaim', 'aimsensitivity', 'mousesensitivity', 'inverty', 'menumouse', 'prompts', 'keyboarddriving', 'vehicleautocenter', 'gasrisems', 'autopadlayout', 'nativeactions', 'aircraftbumperyaw', 'aircrafttenkeyless', 'wheelweaponswitch', 'sprintmode'];
/** O que o launcher completa num arquivo antigo; as demais ações ausentes ficam sem tecla (lacuna de propósito). */
const VC_BACKFILL = ['Headlights', 'QuickThrow', 'SwitchShoulder', 'Dive', 'VehicleAim', 'Nitro', 'Horn', 'Handbrake', 'AircraftYawLeft', 'AircraftYawRight', 'AircraftRollLeft', 'AircraftRollRight', 'AircraftFire', 'AircraftPitchForward', 'AircraftPitchBack', 'AircraftGear', 'Focus', 'RightStickMouse'];
const BUMPER_ONLY = new Set(['AircraftRollLeft', 'AircraftRollRight', 'AircraftFire']);
const isUnbound = (s: string) => /^(none|unbound|off)?$/i.test(s.trim());

/** Lê o bindings.ini do Vodka Continued com as regras do launcher dele (bindings.rs, parse_with_extras). */
function parseContinued(text: string): VodkaBindingsState {
  const defaults = defaultVodkaBindings(true);
  const state: VodkaBindingsState = { ...defaults, sensitivity: 0.045, keys: Object.fromEntries(Object.keys(defaults.keys).map(k => [k, [] as string[]])), extras: [] };
  const single = new Set(vodkaSingleKeys(true));
  const names = new Map(Object.keys(defaults.keys).map(k => [k.toLowerCase(), k]));
  for (const [alias, action] of Object.entries(VC_ACTION_ALIASES)) names.set(alias, action);
  const seen = new Set<string>();
  const fields = new Map<string, string>();
  for (const raw of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const line = raw.split('#')[0].trim();
    if (!line) continue;
    const eq = line.indexOf('=');
    if (eq < 0 || line.startsWith('[')) {
      state.extras.push(raw);
      continue;
    }
    const key = line.slice(0, eq).trim().toLowerCase();
    const val = line.slice(eq + 1).trim();
    const field = key.replace(/_/g, '');
    if (VC_FIELDS.includes(field)) {
      fields.set(field, val);
      continue;
    }
    const action = names.get(key);
    if (!action) {
      state.extras.push(raw);
      continue;
    }
    seen.add(action);
    // Ação de uma tecla só: vale a última linha.
    if (single.has(action)) state.keys[action] = [];
    for (const part of val.split(',')) {
      const k = isUnbound(part) ? null : normalizeVodkaKey(part);
      if (k && !state.keys[action].includes(k)) state.keys[action].push(k);
    }
  }
  const oneOf = (name: string, aliases: Record<string, string>, valid: string[], dflt: string) => {
    const v = (fields.get(name) ?? '').toLowerCase();
    const real = aliases[v] ?? v;
    return valid.includes(real) ? real : dflt;
  };
  state.enabled = flag(fields.get('enabled'), true);
  state.sensitivity = floatIn(fields.get('sensitivity'), state.sensitivity, 0.005, 5);
  state.nativeAim = flag(fields.get('nativeaim'), true);
  state.aimSensitivity = floatIn(fields.get('aimsensitivity') ?? fields.get('mousesensitivity'), state.aimSensitivity, 0.00005, 0.05);
  state.invertY = flag(fields.get('inverty'), false);
  state.menuMouse = flag(fields.get('menumouse'), true);
  state.prompts = oneOf('prompts', PROMPT_ALIASES, ['auto', 'keys', 'xbox', 'playstation'], 'auto');
  state.keyboardDriving = flag(fields.get('keyboarddriving'), true);
  state.vehicleAutoCenter = oneOf('vehicleautocenter', CENTER_ALIASES, ['auto', 'on', 'off'], 'auto');
  state.gasRiseMs = Math.round(floatIn(fields.get('gasrisems'), 0, 0, 5000));
  state.nativeActions = flag(fields.get('nativeactions'), true);
  state.aircraftBumperYaw = flag(fields.get('aircraftbumperyaw'), false);
  state.aircraftTenkeyless = flag(fields.get('aircrafttenkeyless'), false);
  state.autoPadLayout = flag(fields.get('autopadlayout'), true);
  state.wheelWeaponSwitch = flag(fields.get('wheelweaponswitch'), true);
  state.sprintMode = oneOf('sprintmode', SPRINT_ALIASES, ['click', 'hold', 'tap', 'holda'], 'tap');

  // Arquivo sem nenhuma ação: o jogo usa todos os padrões.
  if (!seen.size && state.enabled) {
    if (!fields.has('sensitivity')) state.sensitivity = defaults.sensitivity;
    state.keys = defaults.keys;
    return state;
  }
  const active = (action: string) => state.aircraftBumperYaw || !BUMPER_ONLY.has(action);
  const used = Object.entries(state.keys).filter(([a]) => active(a)).flatMap(([, keys]) => keys.map(stockKeyName));
  const pitchSet = seen.has('AircraftPitchForward') || seen.has('AircraftPitchBack');
  for (const action of VC_BACKFILL) {
    if (seen.has(action) || (pitchSet && action.startsWith('AircraftPitch')) || (action === 'Horn' && used.includes('N'))) continue;
    state.keys[action] = defaults.keys[action].filter(k => !(action === 'Focus' && k === 'Mouse4' && used.includes('Mouse4')));
  }
  // Sem a linha AutoPadLayout, só um arquivo com todas as teclas de fábrica acompanha o layout do controle.
  if (!fields.has('autopadlayout'))
    state.autoPadLayout = seen.has('Focus') && Object.entries(defaults.keys).every(([a, stock]) => !active(a) || [...new Set(state.keys[a].map(stockKeyName))].join() === stock.join());
  return state;
}

function parseBase(text: string): VodkaBindingsState {
  const state = defaultVodkaBindings();
  const controls = vodkaControls(false);
  const seen = new Set<string>();
  const extras: string[] = [];
  const fields = new Map<string, string>();
  for (const raw of text.replace(/^﻿/, '').split(/\r?\n/)) {
    const line = raw.split('#')[0].trim();
    if (!line) continue;
    const eq = line.indexOf('=');
    if (eq < 0 || line.startsWith('[')) {
      extras.push(raw);
      continue;
    }
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim();
    const canon = controls.find(c => c.key.toLowerCase() === key.toLowerCase())?.key;
    if (canon) {
      seen.add(canon);
      state.keys[canon] = val ? val.split(',').map(s => s.trim()).filter(s => s && !/^(none|unbound|off)$/i.test(s)) : [];
      continue;
    }
    const known = ['enabled', 'sensitivity', 'nativeaim', 'aimsensitivity', 'mousesensitivity', 'inverty', 'menumouse', 'prompts', 'keyboarddriving', 'vehicleautocenter', 'nativeactions', 'wheelweaponswitch', 'sprintmode'];
    if (!known.includes(key.toLowerCase())) {
      extras.push(raw);
      continue;
    }
    fields.set(key.toLowerCase(), val);
  }
  state.enabled = flag(fields.get('enabled'), state.enabled);
  state.sensitivity = floatIn(fields.get('sensitivity'), state.sensitivity, 0.005, 5);
  state.nativeAim = flag(fields.get('nativeaim'), state.nativeAim);
  state.aimSensitivity = floatIn(fields.get('aimsensitivity') ?? fields.get('mousesensitivity'), state.aimSensitivity, 0.00005, 0.05);
  state.invertY = flag(fields.get('inverty'), state.invertY);
  state.menuMouse = flag(fields.get('menumouse'), state.menuMouse);
  const prompts = (fields.get('prompts') ?? 'auto').trim().toLowerCase();
  state.prompts = ['auto', 'keys', 'xbox', 'playstation'].includes(prompts) ? prompts : 'auto';
  state.keyboardDriving = flag(fields.get('keyboarddriving'), state.keyboardDriving);
  const vac = (fields.get('vehicleautocenter') ?? 'auto').trim().toLowerCase();
  state.vehicleAutoCenter = ['auto', 'on', 'off'].includes(vac) ? vac : vac === 'never' ? 'off' : vac === 'stock' || vac === 'yes' ? 'on' : 'auto';
  state.nativeActions = flag(fields.get('nativeactions'), state.nativeActions);
  state.wheelWeaponSwitch = flag(fields.get('wheelweaponswitch'), state.wheelWeaponSwitch);
  const sprint = (fields.get('sprintmode') ?? 'tap').trim().toLowerCase();
  state.sprintMode = ['click', 'hold', 'tap', 'holda'].includes(sprint) ? sprint : 'tap';
  // Ações novas de um bindings.ini antigo ganham o padrão ao carregar (backfill do launcher),
  // exceto quando a tecla padrão já está ocupada por outra ação.
  const hornTaken = Object.values(state.keys).flat().some(k => k.toUpperCase() === 'N' || k.toUpperCase() === '0X4E');
  for (const c of controls) {
    if (seen.has(c.key) || !VODKA_DEFAULTS.get(c.key)?.length) continue;
    if (c.key === 'Horn' && hornTaken) continue;
    state.keys[c.key] = [...(VODKA_DEFAULTS.get(c.key) ?? [])];
  }
  for (const a of vodkaSingleKeys(false)) {
    if ((state.keys[a] ?? []).length > 1) state.keys[a] = [(state.keys[a] ?? []).at(-1)!];
  }
  state.extras = extras;
  return state;
}

const fnum = (n: number) => String(Number(n.toFixed(6)));

/** Grava no mesmo formato e ordem do launcher oficial (format_ini), preservando linhas extras. */
export function formatVodkaBindings(state: VodkaBindingsState): string {
  const x = state.extended;
  const lines: string[] = [
    '# bindings.ini - edited by VIceStation; the game also edits it via F10 -> Controls.',
    `# Single-key actions: ${vodkaSingleKeys(x).join(', ')}`,
    `Enabled = ${state.enabled ? 1 : 0}`,
    `Sensitivity = ${fnum(state.sensitivity)}`,
    `NativeAim = ${state.nativeAim ? 1 : 0}`,
    `AimSensitivity = ${fnum(state.aimSensitivity)}`,
    `InvertY = ${state.invertY ? 1 : 0}`,
    `MenuMouse = ${state.menuMouse ? 1 : 0}`,
    `Prompts = ${state.prompts}`,
    `KeyboardDriving = ${state.keyboardDriving ? 1 : 0}`,
    `VehicleAutoCenter = ${state.vehicleAutoCenter}`,
    ...(x ? [`GasRiseMs = ${state.gasRiseMs}`] : []),
    `NativeActions = ${state.nativeActions ? 1 : 0}`,
    ...(x && state.aircraftBumperYaw ? ['AircraftBumperYaw = 1'] : []),
    ...(x && state.aircraftTenkeyless ? ['AircraftTenkeyless = 1'] : []),
    ...(x ? [`AutoPadLayout = ${state.autoPadLayout ? 1 : 0}`] : []),
    `WheelWeaponSwitch = ${state.wheelWeaponSwitch ? 1 : 0}`,
  ];
  const writeAction = (action: string, writeNone: boolean) => {
    const list = state.keys[action] ?? [];
    if (list.length) lines.push(`${action} = ${list.join(', ')}`);
    else if (writeNone) lines.push(`${action} = none`);
  };
  for (const a of ['Headlights', 'QuickThrow', 'SwitchShoulder', 'Dive', 'VehicleAim', ...(x ? ['Nitro'] : []), 'Horn', 'Handbrake', 'AircraftYawLeft', 'AircraftYawRight', ...(x ? ['AircraftRollLeft', 'AircraftRollRight', 'AircraftFire'] : []), 'AircraftPitchForward', 'AircraftPitchBack', 'AircraftGear', 'Focus', 'RightStickMouse']) writeAction(a, true);
  for (const a of ['MoveUp', 'MoveDown', 'MoveLeft', 'MoveRight']) writeAction(a, false);
  writeAction('Sprint', true);
  lines.push(`SprintMode = ${state.sprintMode}`);
  for (const a of ['RT', 'LT', 'A', 'B', 'X', 'Y', 'LB', 'RB', 'LS', 'RS', 'Menu', 'View', 'DpadUp', 'DpadDown', 'DpadLeft', 'DpadRight', 'LookUp', 'LookDown', 'LookLeft', 'LookRight']) writeAction(a, false);
  if (state.extras.length) lines.push('', ...state.extras);
  return lines.join('\r\n') + '\r\n';
}

export function vodkaBindingFile(dir: string, gameDir: string | null): string {
  return gameDir ? path.join(gameDir, 'bindings.ini') : path.join(dir, 'bindings.ini');
}

/** Vodka Continued: na pasta do jogo; na de dados se só lá houver (pasta do jogo sem permissão de escrita). */
export function continuedBindingFile(dir: string, gameDir: string | null): string {
  if (!gameDir) return path.join(dir, 'bindings.ini');
  const inGame = path.join(gameDir, 'bindings.ini');
  const inData = path.join(dir, 'data', 'bindings.ini');
  return !fs.existsSync(inGame) && fs.existsSync(inData) ? inData : inGame;
}

/** O arquivo que o jogo vai ler, criado com os padrões se faltar (na pasta de dados se a do jogo recusar). */
export function ensureContinuedBindings(dir: string, gameDir: string): string {
  const file = continuedBindingFile(dir, gameDir);
  if (fs.existsSync(file)) return file;
  const text = formatVodkaBindings(defaultVodkaBindings(true));
  for (const target of [file, path.join(dir, 'data', 'bindings.ini')]) {
    try {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, text, { encoding: 'utf8', flag: 'wx' });
      return target;
    } catch (error) {
      log('warn', `bindings.ini não criado em ${target}:`, error);
    }
  }
  return file;
}

export function readVodkaBindings(file: string, extended = false): { state: VodkaBindingsState; exists: boolean } {
  try {
    return { state: parseVodkaBindings(decodeText(fs.readFileSync(file)), extended), exists: true };
  } catch {
    return { state: defaultVodkaBindings(extended), exists: false };
  }
}

export async function writeVodkaBindings(file: string, state: VodkaBindingsState): Promise<void> {
  await fsp.mkdir(path.dirname(file), { recursive: true });
  if (fs.existsSync(file)) await fsp.copyFile(file, `${file}.bak`);
  const tmp = `${file}.vicestation-tmp`;
  await fsp.writeFile(tmp, formatVodkaBindings(state), 'utf8');
  await fsp.rename(tmp, file);
  log('info', `bindings.ini atualizado: ${file}`);
}

const PUNCTUATION: Record<string, number> = {
  SEMICOLON: 0xba, EQUALS: 0xbb, PLUS: 0xbb, COMMA: 0xbc, MINUS: 0xbd, PERIOD: 0xbe, DOT: 0xbe, SLASH: 0xbf, GRAVE: 0xc0, TILDE: 0xc0,
  LBRACKET: 0xdb, BACKSLASH: 0xdc, RBRACKET: 0xdd, QUOTE: 0xde, APOSTROPHE: 0xde,
  // Nomes que a tela de Controles captura e o jogo só aceita como código.
  NUMMULTIPLY: 0x6a, NUMADD: 0x6b, NUMSUBTRACT: 0x6d, NUMDECIMAL: 0x6e, NUMDIVIDE: 0x6f,
};
const NAMED_KEYS: Record<string, string> = {
  Mouse1: 'LMB LEFTMOUSE', Mouse2: 'RMB RIGHTMOUSE', Mouse3: 'MMB', Mouse4: 'MB4 XBUTTON1', Mouse5: 'MB5 XBUTTON2', WheelUp: '', WheelDown: '',
  Backspace: 'BKSP BACK', Tab: '', Enter: 'RETURN', Shift: '', LShift: 'LEFT_SHIFT LEFTSHIFT', RShift: 'RIGHT_SHIFT RIGHTSHIFT',
  Ctrl: 'CONTROL', LCtrl: 'LCONTROL LEFT_CTRL LEFTCTRL', RCtrl: 'RCONTROL RIGHT_CTRL RIGHTCTRL', Alt: 'MENU', LAlt: 'LMENU LEFT_ALT LEFTALT', RAlt: 'RMENU RIGHT_ALT RIGHTALT',
  CapsLock: 'CAPS', Esc: 'ESCAPE', Space: 'SPACEBAR', PageUp: 'PGUP', PageDown: 'PGDN', End: '', Home: '', Insert: 'INS', Delete: 'DEL',
  Left: 'ARROW_LEFT', Up: 'ARROW_UP', Right: 'ARROW_RIGHT', Down: 'ARROW_DOWN',
};
const KEY_NAMES = new Map(Object.entries(NAMED_KEYS).flatMap(([name, aliases]) => [name.toUpperCase(), ...aliases.split(' ').filter(Boolean)].map(a => [a, name] as const)));

/** O nome que o jogo grava para a tecla (normalize_key do launcher), ou null se ele não a aceita. */
export function normalizeVodkaKey(token: string): string | null {
  const u = token.trim().toUpperCase();
  if (/^[A-Z0-9]$/.test(u) || /^F([1-9]|1[0-2])$/.test(u)) return u;
  const num = /^NUM(?:PAD)?([0-9])$/.exec(u);
  if (num) return `Num${num[1]}`;
  const hex = (n: number) => `0x${n.toString(16).toUpperCase().padStart(2, '0')}`;
  if (/^0X[0-9A-F]+$/.test(u)) {
    const code = parseInt(u.slice(2), 16);
    return code > 0 && code < 255 ? hex(code) : null;
  }
  return PUNCTUATION[u] ? hex(PUNCTUATION[u]) : (KEY_NAMES.get(u) ?? null);
}

const STOCK_CODES: Record<string, string> = {
  '0x01': 'Mouse1', '0x02': 'Mouse2', '0x04': 'Mouse3', '0x05': 'Mouse4', '0x06': 'Mouse5', '0x08': 'Backspace', '0x09': 'Tab', '0x0D': 'Enter', '0x10': 'Shift',
  '0x11': 'Ctrl', '0x12': 'Alt', '0x14': 'CapsLock', '0x1B': 'Esc', '0x20': 'Space', '0x25': 'Left', '0x26': 'Up', '0x27': 'Right', '0x28': 'Down',
};
/** 0x4E e "N" são a mesma tecla. */
function stockKeyName(key: string): string {
  const letter = /^0x(4[1-9A-F]|5[0-9A])$/i.exec(key);
  return letter ? String.fromCharCode(parseInt(letter[1], 16)) : (STOCK_CODES[key] ?? key);
}

/** Token de tecla que o VIctory Bogdy e o VODKA antigo aceitam (conferência frouxa). */
export function validVodkaToken(token: string): boolean {
  const t = token.trim();
  if (!t) return false;
  const u = t.toUpperCase();
  if (/^[A-Z0-9]$/.test(u)) return true;
  if (/^0X[0-9A-F]{1,2}$/.test(u)) return true;
  if (/^F([1-9]|1[0-2])$/.test(u)) return true;
  if (/^NUM[0-9]$/.test(u) || /^MOUSE[1-5]$/.test(u) || u === 'WHEELUP' || u === 'WHEELDOWN') return true;
  return /^[A-Z][A-Z0-9]*$/i.test(t) && t.length <= 16;
}

export function isVodkaPort(port: LarpPort | 'bogdy-deluxe' | 'bogdy-nvidia' | 'suspect-native'): boolean {
  return port === 'vodka' || port === 'vodka-rdna';
}

/** Ports que guardam teclado e mouse no bindings.ini (o VIctory Bogdy, o Tequila e o Darner herdaram o formato do VODKA). */
export function usesBindingsIni(port: LarpPort): boolean {
  return isVodkaPort(port) || port === 'bogdy' || port === 'tequila' || port === 'darner';
}

/** Padrões do launcher-config.json › launch (Default do launcher do Vodka Continued). */
export const VODKA_LAUNCH_DEFAULTS: VodkaLaunchOptions = {
  console: 'series-s',
  resolution: 'default',
  skipIntro: true,
  streamBudget: null,
  cardBudget: null,
  keptMipsMb: null,
  ultimateEdition: false,
  viceCityPack: false,
  dlssPreset: 'default',
  rrPreset: 'auto',
  dlssInt8: 'off',
  rt: 'hardware',
  renderer: 'normal',
  resizableBar: true,
  noLetterbox: false,
  steadierSound: false,
  gameDisplay: 'last',
  customEnv: '',
  continued: true,
  mipBias: null,
  // 0 = automático (o jogo decide). O launcher 0.8 só passa LARP_SUBRENDER_WORKERS com 5 a 8 escolhido à mão.
  subrenderWorkers: 0,
  lazyPipelines: false,
  prepareMode: 'full',
  perfOverlay: false,
  hidePipelineBanner: false,
  autoMinimize: true,
  gameLanguage: 'auto',
  ultrawide: false,
  disableNativeMods: false,
  allowTearing: true,
  vsync: false,
  asyncCompute: true,
  pathTracing: false,
  weatherFix: false,
  rainFix: true,
  gpuCrashDiagnostics: false,
  dsInput: 'auto',
  dsTriggers: true,
  dsTriggerStrength: 'strong',
  dsLightbar: 'dynamic',
  dsHaptics: true,
  dstorageCacheGb: null,
  useMfgUnlocker: true,
  mfgUnlocker: '',
  modsDir: '',
  shaderReplace: '',
};

export function readLauncherConfig(dir: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(fs.readFileSync(larpPaths(dir).launcherConfig, 'utf8').replace(/^﻿/, '')) as Record<string, unknown>;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

const asBool = (v: unknown, dflt: boolean) => (typeof v === 'boolean' ? v : dflt);
const asNum = (v: unknown, dflt: number | null) => (typeof v === 'number' && Number.isFinite(v) ? v : dflt);
const asStr = (v: unknown, dflt: string) => (typeof v === 'string' ? v : dflt);

/** Estado completo das opções de abertura do VODKA (defaults do launcher onde não há config). */
export function readLaunchOptions(dir: string): VodkaLaunchOptions {
  const config = readLauncherConfig(dir);
  const launch = (config.launch && typeof config.launch === 'object' && !Array.isArray(config.launch) ? config.launch : {}) as Record<string, unknown>;
  const paths = (config.paths && typeof config.paths === 'object' && !Array.isArray(config.paths) ? config.paths : {}) as Record<string, unknown>;
  const { continued } = larpPaths(dir);
  // O VODKA antigo trazia a correção de chuva desligada. No Continued ela vale até o launcher dele anotar a escolha
  // (rainFixDefaultV090): sem a marca, o false do arquivo é só o padrão velho.
  const base = { ...VODKA_LAUNCH_DEFAULTS, rainFix: continued };
  const pick = (v: unknown, valid: readonly string[], dflt: string) => (!continued ? asStr(v, dflt) : valid.includes(v as string) ? (v as string) : dflt);
  return {
    continued,
    renderer: pick(launch.renderer, VC_RENDERERS, base.renderer),
    rrPreset: pick(launch.rrPreset, VC_RR_PRESETS, base.rrPreset),
    resizableBar: asBool(launch.resizableBar, base.resizableBar),
    noLetterbox: asBool(launch.noLetterbox, base.noLetterbox),
    steadierSound: asBool(launch.steadierSound, base.steadierSound),
    gameDisplay: asStr(launch.gameDisplay, base.gameDisplay),
    customEnv: asStr(launch.customEnv, base.customEnv),
    console: asStr(launch.console, base.console),
    resolution: asStr(launch.resolution, base.resolution),
    skipIntro: asBool(launch.skipIntro, base.skipIntro),
    streamBudget: asNum(launch.streamBudget, base.streamBudget),
    cardBudget: asNum(launch.cardBudget, base.cardBudget),
    keptMipsMb: asNum(launch.keptMipsMb, base.keptMipsMb),
    ultimateEdition: asBool(launch.ultimateEdition, base.ultimateEdition),
    viceCityPack: asBool(launch.viceCityPack, base.viceCityPack),
    dlssPreset: pick(launch.dlssPreset, VC_DLSS_PRESETS, base.dlssPreset),
    dlssInt8: pick(launch.dlssInt8, VC_INT8_MODES, base.dlssInt8),
    rt: continued ? 'hardware' : asStr(launch.rt, base.rt),
    mipBias: asNum(launch.mipBias, base.mipBias),
    subrenderWorkers: asNum(launch.subrenderWorkers, base.subrenderWorkers) ?? base.subrenderWorkers,
    lazyPipelines: asBool(launch.lazyPipelines, base.lazyPipelines),
    prepareMode: pick(launch.prepareMode, VC_PREPARE_MODES, base.prepareMode),
    perfOverlay: asBool(launch.perfOverlay, base.perfOverlay),
    hidePipelineBanner: asBool(launch.hidePipelineBanner, base.hidePipelineBanner),
    autoMinimize: asBool(launch.autoMinimize, base.autoMinimize),
    gameLanguage: pick(launch.gameLanguage, VC_GAME_LANGUAGES, base.gameLanguage),
    ultrawide: asBool(launch.ultrawide, base.ultrawide),
    disableNativeMods: asBool(launch.disableNativeMods, base.disableNativeMods),
    allowTearing: asBool(launch.allowTearing, base.allowTearing),
    vsync: asBool(launch.vsync, base.vsync),
    asyncCompute: asBool(launch.asyncCompute, base.asyncCompute),
    pathTracing: continued && asBool(launch.pathTracing, base.pathTracing),
    weatherFix: asBool(launch.weatherFix, base.weatherFix),
    rainFix: continued && config.rainFixDefaultV090 !== true ? true : asBool(launch.rainFix, base.rainFix),
    gpuCrashDiagnostics: asBool(launch.gpuCrashDiagnostics, base.gpuCrashDiagnostics),
    dsInput: asStr(launch.dsInput, base.dsInput),
    dsTriggers: asBool(launch.dsTriggers, base.dsTriggers),
    dsTriggerStrength: pick(launch.dsTriggerStrength, VC_TRIGGER_STRENGTHS, base.dsTriggerStrength),
    dsLightbar: pick(launch.dsLightbar, VC_LIGHTBAR, base.dsLightbar),
    dsHaptics: asBool(launch.dsHaptics, base.dsHaptics),
    dstorageCacheGb: asNum(launch.dstorageCacheGb, base.dstorageCacheGb),
    useMfgUnlocker: asBool(launch.useMfgUnlocker, base.useMfgUnlocker),
    mfgUnlocker: asStr(launch.mfgUnlocker, base.mfgUnlocker),
    modsDir: asStr(paths.modsDir, ''),
    shaderReplace: asStr(paths.shaderReplace, ''),
  };
}

/** A chave existe no launcher-config (distingue “ausente” de “false” gravado pelo launcher). */
export function launchOptionPresent(dir: string, key: string): boolean {
  const launch = readLauncherConfig(dir).launch;
  return !!launch && typeof launch === 'object' && !Array.isArray(launch) && key in (launch as Record<string, unknown>);
}

/** Mescla campos no launcher-config.json (launch e/ou paths), preservando o resto do arquivo. */
export async function syncLaunchOptions(dir: string, patch: { launch?: Record<string, unknown>; paths?: Record<string, unknown> }): Promise<void> {
  const file = larpPaths(dir).launcherConfig;
  const config = readLauncherConfig(dir);
  const next: Record<string, unknown> = { ...config };
  // Escolher a correção de chuva aqui vale como a anotação do launcher: ele não a religa.
  if (patch.launch && 'rainFix' in patch.launch) next.rainFixDefaultV090 = true;
  if (patch.launch) next.launch = { ...(((config.launch as Record<string, unknown> | undefined) ?? {})), ...patch.launch };
  if (patch.paths) next.paths = { ...(((config.paths as Record<string, unknown> | undefined) ?? {})), ...patch.paths };
  try {
    await fsp.mkdir(path.dirname(file), { recursive: true });
    const tmp = `${file}.tmp`;
    await fsp.writeFile(tmp, JSON.stringify(next, null, 2) + '\n', 'utf8');
    await fsp.rename(tmp, file);
  } catch (error) {
    log('warn', 'Não foi possível gravar o launcher-config.json do VODKA:', error);
  }
}
