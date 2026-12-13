/**
 * Leitura e gravação do bindings.ini do VODKA/Vodka AMD, no mesmo formato que o launcher oficial
 * (launcher/src-tauri/src/bindings.rs) lê e grava: campos Enabled, Sensitivity, NativeAim,
 * AimSensitivity, InvertY, MenuMouse, Prompts, KeyboardDriving, VehicleAutoCenter,
 * NativeActions, WheelWeaponSwitch, SprintMode e uma linha por ação ("Acao = Tecla, Tecla").
 *
 * Onde fica: <pasta do jogo>\bindings.ini quando o jogo está registrado (é o caminho que o
 * VIceStation passa em LARP_MNK_BINDINGS, como o launcher do VODKA faz); sem pasta do jogo,
 * <port>\bindings.ini. Linhas que o VIceStation não conhece são preservadas no fim do arquivo.
 */
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type { LarpPort } from '../shared/types';
import { VODKA_CONTROLS, VODKA_DEFAULTS, VODKA_SINGLE_KEY_ACTIONS } from '../shared/vodka/controls';
import { decodeText } from './controls';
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
  keys: Record<string, string[]>;
  /** Linhas não reconhecidas do arquivo, devolvidas intactas ao gravar. */
  extras: string[];
}

const ACTION_SET = new Set(VODKA_CONTROLS.map(c => c.key));
const SINGLE = new Set(VODKA_SINGLE_KEY_ACTIONS);

export function defaultVodkaBindings(): VodkaBindingsState {
  const keys: Record<string, string[]> = {};
  for (const c of VODKA_CONTROLS) keys[c.key] = [...c.defaults];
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
export function parseVodkaBindings(text: string): VodkaBindingsState {
  const state = defaultVodkaBindings();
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
    const canon = VODKA_CONTROLS.find(c => c.key.toLowerCase() === key.toLowerCase())?.key;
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
  for (const c of VODKA_CONTROLS) {
    if (seen.has(c.key) || !VODKA_DEFAULTS.get(c.key)?.length) continue;
    if (c.key === 'Horn' && hornTaken) continue;
    state.keys[c.key] = [...(VODKA_DEFAULTS.get(c.key) ?? [])];
  }
  for (const a of SINGLE) {
    if ((state.keys[a] ?? []).length > 1) state.keys[a] = [(state.keys[a] ?? []).at(-1)!];
  }
  state.extras = extras;
  return state;
}

const fnum = (n: number) => String(Number(n.toFixed(6)));

/** Grava no mesmo formato e ordem do launcher oficial (format_ini), preservando linhas extras. */
export function formatVodkaBindings(state: VodkaBindingsState): string {
  const lines: string[] = [
    '# bindings.ini (VODKA/Vodka AMD) - edited by VIceStation; the game also edits it via F10 -> Controls.',
    `# Single-key actions: ${VODKA_SINGLE_KEY_ACTIONS.join(', ')}`,
    `Enabled = ${state.enabled ? 1 : 0}`,
    `Sensitivity = ${fnum(state.sensitivity)}`,
    `NativeAim = ${state.nativeAim ? 1 : 0}`,
    `AimSensitivity = ${fnum(state.aimSensitivity)}`,
    `InvertY = ${state.invertY ? 1 : 0}`,
    `MenuMouse = ${state.menuMouse ? 1 : 0}`,
    `Prompts = ${state.prompts}`,
    `KeyboardDriving = ${state.keyboardDriving ? 1 : 0}`,
    `VehicleAutoCenter = ${state.vehicleAutoCenter}`,
    `NativeActions = ${state.nativeActions ? 1 : 0}`,
    `WheelWeaponSwitch = ${state.wheelWeaponSwitch ? 1 : 0}`,
  ];
  const writeAction = (action: string, writeNone: boolean) => {
    const list = state.keys[action] ?? [];
    if (list.length) lines.push(`${action} = ${list.join(', ')}`);
    else if (writeNone) lines.push(`${action} = none`);
  };
  for (const a of ['Headlights', 'QuickThrow', 'SwitchShoulder', 'Dive', 'VehicleAim', 'Horn', 'Handbrake', 'AircraftYawLeft', 'AircraftYawRight', 'AircraftPitchForward', 'AircraftPitchBack', 'AircraftGear', 'Focus', 'RightStickMouse']) writeAction(a, true);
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

export function readVodkaBindings(file: string): { state: VodkaBindingsState; exists: boolean } {
  try {
    return { state: parseVodkaBindings(decodeText(fs.readFileSync(file))), exists: true };
  } catch {
    return { state: defaultVodkaBindings(), exists: false };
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

/** Token de tecla que o runtime do VODKA aceita (normalize_key do launcher, em conferência frouxa). */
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

export function isVodkaPort(port: LarpPort): boolean {
  return port !== 'larpcity';
}

export { ACTION_SET as VODKA_ACTION_SET };
