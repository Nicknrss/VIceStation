/**
 * Controles do LARP City, como o F10 → Controles os grava:
 *
 *  - <larp>\controls.ini: perfil (classic / modern / custom), opções do mouse e as teclas de cada ação.
 *    Mesmas regras do LARP v1.3.0 (gameinput/mouse.rs): chaves sem diferenciar maiúsculas, apelidos
 *    (`a` = `sprint`), comentários com ";" ou "#", a última linha vale; editar uma tecla torna o
 *    perfil "custom"; escolher Classic PC grava o preset, Modern PC tira as teclas do arquivo.
 *  - <larp>\data\7952987A\menu_style.ini: opções lidas na abertura (modo teclado/controle, ícones
 *    dos botões, DualSense). O LARP regrava esse arquivo inteiro, em ordem alfabética, e tira a chave
 *    quando o valor volta ao padrão; fazemos igual.
 *
 * LARP More Better: as mesmas ações e opções, mas dentro do lmb.toml ([controls] e [controls.bindings]); com esse
 * arquivo, ele não lê o controls.ini.
 *
 * O launch.ps1 oficial fixa LARP_PROMPTS=auto e LARP_DS_TRIGGERS=1 no ambiente, e o ambiente vence o
 * menu_style.ini: por isso a escolha de ícones do F10 não vale quando o jogo abre pelo launch.ps1.
 * Quando o usuário escolhe outro estilo, o VIceStation inicia por uma cópia do launch.ps1 sem só
 * essas linhas (bin\launch-vicestation.ps1), refeita a cada abertura.
 */
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { LARP_CLASSIC_PRESET, LARP_CONTROLS, LARP_EXTRA_BINDINGS, LARP_KEY_NAMES } from '../shared/larp/controls';
import type { ControlsInfo, ControlsPatch, ControlsProfile, LarpPort } from '../shared/types';
import { vodkaControls, vodkaSingleKeys } from '../shared/vodka/controls';
import { larpPaths } from './larp';
import { parseToml, setToml } from './lmb-toml';
import { log } from './logger';
import { titleDir } from './saves';
import { continuedBindingFile, isVodkaPort, normalizeVodkaKey, readVodkaBindings, syncLaunchOptions, usesBindingsIni, validVodkaToken, vodkaBindingFile, writeVodkaBindings, type VodkaBindingsState } from './vodka-bindings';

import { T } from './i18n';
/** Opções do menu_style.ini que o VIceStation edita. O primeiro valor é o padrão. */
export const MENU_OPTIONS: Record<string, string[]> = {
  controls: ['auto', 'mnk', 'pad'],
  prompts: ['auto', 'xbox', 'playstation', 'keys'],
  ds_triggers: ['auto', '1', '0'],
  ds_trigger_strength: ['strong', 'medium', 'weak', 'off'],
  ds_lightbar: ['dynamic', 'off', 'blue', 'red', 'amber', 'magenta', 'white'],
  ds_haptics: ['auto', '1', '0'],
  haptics_gain: ['8', '0', '4', '6', '10', '12', '14'],
};

/** Opções do controls.ini (mouse e direção). O primeiro valor é o padrão. */
export const CONTROL_OPTIONS: Record<string, string[]> = {
  sensitivity: ['1', '0.25', '0.5', '0.75', '1.25', '1.5', '2', '3'],
  invert_y: ['0', '1'],
  wheel_invert: ['0', '1'],
  vehicle_auto_center: ['1', 'auto', '0'],
  keyboard_driving: ['1', '0'],
};

const BINDING_KEYS = [...LARP_CONTROLS.map(c => c.key), ...LARP_EXTRA_BINDINGS];
const ALIASES = new Map<string, string>(LARP_CONTROLS.flatMap(c => c.aliases.map(a => [a, c.key] as [string, string])));
const ALL_BINDING_NAMES = [...BINDING_KEYS, ...ALIASES.keys()];
const CLASSIC = new Map(LARP_CLASSIC_PRESET);
const KEY_NAMES = new Set(LARP_KEY_NAMES);
const DEFAULTS = new Map(LARP_CONTROLS.map(c => [c.key, c.default]));

/** Controles dentro do .toml do port: LARP More Better e Suspect Classic. O Suspect Nativo usa o controls.ini. */
const inToml = (larpDir: string) => {
  const { port, mode } = larpPaths(larpDir);
  return port === 'lmb' || (port === 'suspect' && mode !== 'native');
};

export function controlsFile(larpDir: string): string {
  if (inToml(larpDir)) return path.join(larpDir, larpPaths(larpDir).port === 'suspect' ? 'suspect.toml' : 'lmb.toml');
  return path.join(larpDir, 'controls.ini');
}

export function menuFile(larpDir: string): string {
  return path.join(titleDir(larpDir), 'menu_style.ini');
}

/** Como o LARP lê: UTF-16 pela marca (LE ou BE), senão UTF-8; sem BOM. */
export function decodeText(buf: Buffer): string {
  let text: string;
  if (buf[0] === 0xff && buf[1] === 0xfe) text = buf.subarray(2).toString('utf16le');
  else if (buf[0] === 0xfe && buf[1] === 0xff) {
    const swapped = Buffer.from(buf.subarray(2));
    swapped.swap16();
    text = swapped.toString('utf16le');
  } else text = buf.toString('utf8');
  return text.replace(/^﻿/, '');
}

function readText(file: string): string | null {
  try {
    return decodeText(fs.readFileSync(file));
  } catch {
    return null;
  }
}

const code = (line: string) => line.split(/[;#]/)[0].trim();

/** parse_ini_text do LARP: chave em minúsculas, a última vale, valores vazios ignorados. */
export function parseIni(text: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const line of text.replace(/^﻿/, '').split(/\r?\n/)) {
    const c = code(line);
    if (!c || c.startsWith('[')) continue;
    const eq = c.indexOf('=');
    if (eq < 0) continue;
    const key = c.slice(0, eq).trim().toLowerCase();
    const value = c.slice(eq + 1).trim();
    if (key && value) out.set(key, value);
  }
  return out;
}

/** upsert_ini_key do LARP: troca a primeira linha da chave (ou de um apelido), tira as outras, acrescenta no fim se faltar. */
export function upsertIniKey(text: string, key: string, aliases: string[], value: string): string {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const names = new Set([key, ...aliases].map(k => k.toLowerCase()));
  const out: string[] = [];
  let replaced = false;
  const lines = text.replace(/^﻿/, '').split(/\r?\n/);
  if (lines.length && lines[lines.length - 1] === '') lines.pop();
  for (const line of lines) {
    const c = code(line);
    const eq = c.indexOf('=');
    if (c && !c.startsWith('[') && eq >= 0 && names.has(c.slice(0, eq).trim().toLowerCase())) {
      if (!replaced) {
        out.push(`${key} = ${value}`);
        replaced = true;
      }
      continue;
    }
    out.push(line);
  }
  if (!replaced) out.push(`${key} = ${value}`);
  return out.join(eol) + eol;
}

export function removeIniKeys(text: string, keys: string[]): string {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const names = new Set(keys.map(k => k.toLowerCase()));
  const lines = text
    .replace(/^﻿/, '')
    .split(/\r?\n/)
    .filter(line => {
      const c = code(line);
      const eq = c.indexOf('=');
      return !(c && !c.startsWith('[') && eq >= 0 && names.has(c.slice(0, eq).trim().toLowerCase()));
    });
  if (lines.length && lines[lines.length - 1] === '') lines.pop();
  return lines.join(eol) + eol;
}

/** Valor do arquivo para uma ação, pela chave ou por um apelido. */
function fileBinding(entries: Map<string, string>, key: string): string | undefined {
  if (entries.has(key)) return entries.get(key);
  for (const [alias, target] of ALIASES) if (target === key && entries.has(alias)) return entries.get(alias);
  return undefined;
}

const norm = (v: string) =>
  v
    .split(',')
    .map(p => p.trim().toUpperCase())
    .filter(Boolean)
    .join(',');

/** infer_profile do LARP. */
export function inferProfile(entries: Map<string, string>): ControlsProfile {
  const hasBindings = ALL_BINDING_NAMES.some(k => entries.has(k));
  const matchesClassic = LARP_CLASSIC_PRESET.every(([k, v]) => {
    const f = fileBinding(entries, k);
    return f === undefined || norm(f) === norm(v);
  });
  const named = entries.get('profile');
  const p = named === 'default' ? 'modern' : named;
  if ((p === 'classic' || p === undefined) && (!hasBindings || matchesClassic)) return 'classic';
  if ((p === 'modern' || p === undefined) && !hasBindings) return 'modern';
  return 'custom';
}

/** Tecla efetiva de cada ação, como o LARP monta. */
export function effectiveBindings(entries: Map<string, string>, profile: ControlsProfile): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of BINDING_KEYS) {
    const fromFile = profile === 'classic' ? undefined : fileBinding(entries, key);
    out[key] = fromFile ?? (profile === 'classic' ? (CLASSIC.get(key) ?? DEFAULTS.get(key) ?? 'none') : (DEFAULTS.get(key) ?? 'none'));
  }
  return out;
}

/** "none" ou uma lista de teclas que o parse_vk do LARP aceita. */
export function validBinding(value: string): boolean {
  const v = value.trim();
  if (/^(none|unbound)$/i.test(v)) return true;
  const parts = v.split(',').map(p => p.trim());
  return (
    parts.length > 0 &&
    parts.length <= 3 &&
    parts.every(p => {
      const u = p.toUpperCase();
      return /^[A-Z0-9]$/.test(u) || /^0X[0-9A-F]{1,2}$/.test(u) || KEY_NAMES.has(u);
    })
  );
}

export function readMenu(larpDir: string): Map<string, string> {
  const text = readText(menuFile(larpDir)) ?? '';
  const out = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    const eq = line.indexOf('=');
    if (eq < 0) continue;
    const k = line.slice(0, eq).trim();
    const v = line.slice(eq + 1).trim();
    if (k && v) out.set(k, v);
  }
  return out;
}

/** Vodka Continued: o bindings.ini tem as ações e opções novas (o VODKA antigo e o VIctory Bogdy não as leem). */
const extendedBindings = (larpDir: string) => {
  const p = larpPaths(larpDir);
  return isVodkaPort(p.port) && p.continued;
};

/** O bindings.ini de cada port: na pasta do jogo (Vodka Continued e Tequila) ou na do próprio port (VIctory Bogdy e Darner). */
export function bindingsOf(larpDir: string): string {
  if (extendedBindings(larpDir) || larpPaths(larpDir).port === 'tequila') return continuedBindingFile(larpDir, gameDirOf(larpDir));
  return vodkaBindingFile(larpDir, ['bogdy', 'darner'].includes(larpPaths(larpDir).port) ? null : gameDirOf(larpDir));
}

/** Controles do Vodka Continued e do VIctory Bogdy: bindings.ini + menu_style.ini, no mesmo modelo da tela. */
function readVodkaControls(larpDir: string, port: LarpPort): ControlsInfo {
  const file = bindingsOf(larpDir);
  const extended = extendedBindings(larpDir);
  const { state, exists } = readVodkaBindings(file, extended);
  const on = (v: boolean) => (v ? '1' : '0');
  const menu = readMenu(larpDir);
  const menuValues: Record<string, string> = {};
  for (const [k, choices] of Object.entries(MENU_OPTIONS)) menuValues[k] = menu.get(k) ?? choices[0];
  menuValues.prompts = state.prompts;
  const bindings: Record<string, string> = {};
  for (const c of vodkaControls(extended)) bindings[c.key] = (state.keys[c.key]?.length ? state.keys[c.key].join(', ') : 'none');
  return {
    port,
    controlsFile: file,
    controlsExists: exists,
    menuFile: menuFile(larpDir),
    profile: 'custom',
    bindings,
    options: {
      sensitivity: String(state.sensitivity),
      invert_y: state.invertY ? '1' : '0',
      wheel_invert: '0',
      vehicle_auto_center: state.vehicleAutoCenter === 'on' ? '1' : state.vehicleAutoCenter === 'off' ? '0' : 'auto',
      keyboard_driving: state.keyboardDriving ? '1' : '0',
      ...(extended && {
        native_aim: on(state.nativeAim),
        aim_sensitivity: String(state.aimSensitivity),
        menu_mouse: on(state.menuMouse),
        wheel_weapon_switch: on(state.wheelWeaponSwitch),
        sprint_mode: state.sprintMode,
        gas_rise_ms: String(state.gasRiseMs),
        native_actions: on(state.nativeActions),
        auto_pad_layout: on(state.autoPadLayout),
        aircraft_bumper_yaw: on(state.aircraftBumperYaw),
        aircraft_tenkeyless: on(state.aircraftTenkeyless),
      }),
    },
    menu: menuValues,
    launchOverride: false,
    extended,
  };
}

const TOML_BINDING = 'controls.bindings.';
const TOML_OPTIONS = new Set(['sensitivity', 'invert_y', 'wheel_invert', 'vehicle_auto_center', 'keyboard_driving']);

/** [controls] e [controls.bindings] do lmb.toml no mesmo formato das entradas do controls.ini. */
function lmbEntries(text: string): Map<string, string> {
  const raw = parseToml(text);
  const onOff = (v: string) => (/^(true|on|1)$/i.test(v) ? '1' : /^(false|off|0)$/i.test(v) ? '0' : v);
  const out = new Map<string, string>([['profile', (raw['controls.preset'] || 'default').toLowerCase()]]);
  for (const [k, v] of Object.entries(raw)) {
    if (k.startsWith(TOML_BINDING)) out.set(k.slice(TOML_BINDING.length).toLowerCase(), v);
    else if (k.startsWith('controls.') && TOML_OPTIONS.has(k.slice(9))) out.set(k.slice(9), k === 'controls.sensitivity' ? String(Number(v)) : onOff(v));
  }
  return out;
}

/** Grava no lmb.toml como o F10 dele: um preset troca todas as teclas; editar uma tecla deixa o preset "custom". */
function applyLmbControls(source: string, patch: ControlsPatch): string {
  let text = source;
  const names = () => Object.keys(parseToml(text)).filter(k => k.startsWith(TOML_BINDING)).map(k => k.slice(TOML_BINDING.length));
  const drop = (keys: string[]) => {
    for (const n of names()) if (keys.includes(n.toLowerCase())) text = setToml(text, 'controls.bindings', n, null);
  };
  const preset = (p: ControlsProfile) => {
    text = setToml(text, 'controls', 'preset', p === 'modern' ? 'default' : p);
    text = setToml(text, 'controls', 'bindings_rev', 2);
  };
  if (patch.profile) {
    drop(ALL_BINDING_NAMES);
    if (patch.profile === 'classic') for (const [k, v] of LARP_CLASSIC_PRESET) text = setToml(text, 'controls.bindings', k, v);
    preset(patch.profile);
  }
  for (const [k, v] of Object.entries(patch.options ?? {}))
    text = setToml(text, 'controls', k, k === 'sensitivity' ? Number(v) : k === 'vehicle_auto_center' ? (v === '1' ? 'on' : v === '0' ? 'off' : v) : v === '1');
  if (patch.bindings && Object.keys(patch.bindings).length) {
    const entries = lmbEntries(text);
    if (inferProfile(entries) === 'classic') for (const [k, v] of LARP_CLASSIC_PRESET) if (fileBinding(entries, k) === undefined) text = setToml(text, 'controls.bindings', k, v);
    for (const [k, v] of Object.entries(patch.bindings)) {
      drop([k, ...[...ALIASES.entries()].filter(([, t]) => t === k).map(([a]) => a)]);
      text = setToml(text, 'controls.bindings', k, v.trim());
    }
    preset('custom');
  }
  return text;
}

export function readControls(larpDir: string): ControlsInfo {
  const port = larpPaths(larpDir).port;
  if (usesBindingsIni(port)) return readVodkaControls(larpDir, port);
  const text = readText(controlsFile(larpDir));
  const entries = inToml(larpDir) ? lmbEntries(text ?? '') : parseIni(text ?? '');
  const profile = inferProfile(entries);
  const menu = readMenu(larpDir);
  const menuValues: Record<string, string> = {};
  for (const [k, choices] of Object.entries(MENU_OPTIONS)) menuValues[k] = menu.get(k) ?? choices[0];
  const options: Record<string, string> = {};
  for (const [k, choices] of Object.entries(CONTROL_OPTIONS)) {
    const raw = entries.get(k) ?? (k === 'sensitivity' ? entries.get('mouse_sensitivity') : undefined);
    options[k] = raw ?? choices[0];
  }
  // Clancy: mesmo controls.ini (raiz) e menu_style.ini do LARP City; sem launch.ps1 que anule escolhas.
  return {
    port,
    controlsFile: controlsFile(larpDir),
    controlsExists: text !== null,
    menuFile: menuFile(larpDir),
    profile,
    bindings: effectiveBindings(entries, profile),
    options,
    menu: menuValues,
    launchOverride: port === 'larpcity' && launchOverrides(menuValues).length > 0,
  };
}

async function writeAtomic(file: string, text: string): Promise<void> {
  await fsp.mkdir(path.dirname(file), { recursive: true });
  if (fs.existsSync(file)) await fsp.copyFile(file, `${file}.bak`);
  const tmp = `${file}.vicestation-tmp`;
  await fsp.writeFile(tmp, text, 'utf8');
  await fsp.rename(tmp, file);
}

/** `extended`: a pasta é do Vodka Continued (controlsAreExtended). */
export function validateControlsPatch(raw: unknown, port: LarpPort = 'larpcity', extended = false): ControlsPatch {
  if (!raw || typeof raw !== 'object') throw new Error(T('Alteração inválida.'));
  const p = raw as ControlsPatch;
  if (usesBindingsIni(port)) return validateVodkaPatch(p, extended);
  const out: ControlsPatch = {};
  if (p.profile !== undefined) {
    if (!['classic', 'modern'].includes(p.profile)) throw new Error(T('Perfil inválido: {v0}.', { v0: String(p.profile) }));
    out.profile = p.profile;
  }
  for (const [field, table] of [
    ['menu', MENU_OPTIONS],
    ['options', CONTROL_OPTIONS],
  ] as const) {
    const values = p[field];
    if (values === undefined) continue;
    if (typeof values !== 'object' || values === null) throw new Error(T('Alteração inválida.'));
    for (const [k, v] of Object.entries(values)) {
      if (!table[k] || typeof v !== 'string' || !table[k].includes(v)) throw new Error(T('Valor inválido para {v0}: {v1}.', { v0: k, v1: String(v) }));
    }
    out[field] = values;
  }
  if (p.bindings !== undefined) {
    for (const [k, v] of Object.entries(p.bindings)) {
      if (!BINDING_KEYS.includes(k)) throw new Error(T('Ação desconhecida: {v0}.', { v0: k }));
      if (typeof v !== 'string' || !validBinding(v)) throw new Error(T('Tecla inválida para {v0}: {v1}.', { v0: k, v1: String(v) }));
    }
    out.bindings = p.bindings;
  }
  return out;
}

export const controlsAreExtended = extendedBindings;

const VC_FLAGS = ['native_aim', 'menu_mouse', 'wheel_weapon_switch', 'native_actions', 'auto_pad_layout', 'aircraft_bumper_yaw', 'aircraft_tenkeyless'];

/** Validação para o bindings.ini: mesmos campos da tela, domínios do formato dele. */
function validateVodkaPatch(p: ControlsPatch, extended: boolean): ControlsPatch {
  const out: ControlsPatch = {};
  if (p.menu !== undefined) {
    if (typeof p.menu !== 'object' || p.menu === null) throw new Error(T('Alteração inválida.'));
    for (const [k, v] of Object.entries(p.menu)) {
      if (!MENU_OPTIONS[k] || typeof v !== 'string' || !MENU_OPTIONS[k].includes(v)) throw new Error(T('Valor inválido para {v0}: {v1}.', { v0: k, v1: String(v) }));
    }
    out.menu = p.menu;
  }
  if (p.options !== undefined) {
    if (typeof p.options !== 'object' || p.options === null) throw new Error(T('Alteração inválida.'));
    for (const [k, v] of Object.entries(p.options)) {
      if (typeof v !== 'string') throw new Error(T('Alteração inválida.'));
      if (k === 'sensitivity') {
        const n = Number(v);
        if (!Number.isFinite(n) || n < 0.005 || n > 5) throw new Error(T('Valor inválido para {v0}: {v1}.', { v0: k, v1: v }));
      } else if (k === 'invert_y' || k === 'keyboard_driving' || k === 'wheel_invert') {
        if (!['0', '1'].includes(v)) throw new Error(T('Valor inválido para {v0}: {v1}.', { v0: k, v1: v }));
      } else if (k === 'vehicle_auto_center') {
        if (!['auto', 'on', 'off', '1', '0'].includes(v)) throw new Error(T('Valor inválido para {v0}: {v1}.', { v0: k, v1: v }));
      } else if (extended && VC_FLAGS.includes(k)) {
        if (!['0', '1'].includes(v)) throw new Error(T('Valor inválido para {v0}: {v1}.', { v0: k, v1: v }));
      } else if (extended && k === 'sprint_mode') {
        if (!['tap', 'holda', 'click', 'hold'].includes(v)) throw new Error(T('Valor inválido para {v0}: {v1}.', { v0: k, v1: v }));
      } else if (extended && (k === 'aim_sensitivity' || k === 'gas_rise_ms')) {
        const n = v.trim() ? Number(v) : NaN;
        const bad = k === 'gas_rise_ms' ? !Number.isInteger(n) || n < 0 || n > 5000 : !(n >= 0.00005 && n <= 0.05);
        if (bad) throw new Error(T('Valor inválido para {v0}: {v1}.', { v0: k, v1: v }));
      } else throw new Error(T('Opção desconhecida: {v0}', { v0: k }));
    }
    out.options = p.options;
  }
  if (p.bindings !== undefined) {
    const known = new Set(vodkaControls(extended).map(c => c.key));
    for (const [k, v] of Object.entries(p.bindings)) {
      if (!known.has(k)) throw new Error(T('Ação desconhecida: {v0}.', { v0: k }));
      const t = v.trim();
      if (!/^(none|unbound)$/i.test(t)) {
        const parts = t.split(',').map(s => s.trim()).filter(Boolean);
        if (!parts.length || parts.length > 3 || !parts.every(extended ? k2 => normalizeVodkaKey(k2) !== null : validVodkaToken)) throw new Error(T('Tecla inválida para {v0}: {v1}.', { v0: k, v1: v }));
      }
    }
    out.bindings = p.bindings;
  }
  return out;
}

async function writeVodkaControls(larpDir: string, patch: ControlsPatch): Promise<void> {
  const file = bindingsOf(larpDir);
  const extended = extendedBindings(larpDir);
  const { state, exists } = readVodkaBindings(file, extended);
  const next: VodkaBindingsState = { ...state, keys: { ...state.keys } };
  if (patch.menu?.prompts) next.prompts = patch.menu.prompts;
  const menuRest = { ...(patch.menu ?? {}) };
  delete menuRest.prompts;
  if (Object.keys(menuRest).length) {
    const menu = readMenu(larpDir);
    for (const [k, v] of Object.entries(menuRest)) {
      if (v === MENU_OPTIONS[k][0]) menu.delete(k);
      else menu.set(k, v);
    }
    const text = [...menu.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, v]) => `${k} = ${v}\n`).join('');
    await writeAtomic(menuFile(larpDir), text);
    log('info', `menu_style.ini (VODKA): ${Object.entries(menuRest).map(([k, v]) => `${k}=${v}`).join(', ')}`);
    // DualSense também mora no launcher-config do VODKA (ele passa por ambiente e vence o arquivo):
    // espelhar para a tela de Controles valer nas duas aberturas.
    const launchPatch: Record<string, unknown> = {};
    if (menuRest.ds_triggers !== undefined) launchPatch.dsTriggers = menuRest.ds_triggers !== '0';
    if (menuRest.ds_haptics !== undefined) launchPatch.dsHaptics = menuRest.ds_haptics !== '0';
    if (menuRest.ds_trigger_strength !== undefined) launchPatch.dsTriggerStrength = menuRest.ds_trigger_strength;
    if (menuRest.ds_lightbar !== undefined) launchPatch.dsLightbar = menuRest.ds_lightbar;
    if (Object.keys(launchPatch).length && isVodkaPort(larpPaths(larpDir).port)) await syncLaunchOptions(larpDir, { launch: launchPatch });
  }
  const o = patch.options ?? {};
  if (o.sensitivity !== undefined) next.sensitivity = Number(o.sensitivity);
  if (o.invert_y !== undefined) next.invertY = o.invert_y === '1';
  if (o.keyboard_driving !== undefined) next.keyboardDriving = o.keyboard_driving === '1';
  if (o.vehicle_auto_center !== undefined) next.vehicleAutoCenter = o.vehicle_auto_center === '1' ? 'on' : o.vehicle_auto_center === '0' ? 'off' : o.vehicle_auto_center;
  if (extended) {
    if (o.native_aim !== undefined) next.nativeAim = o.native_aim === '1';
    if (o.aim_sensitivity !== undefined) next.aimSensitivity = Number(o.aim_sensitivity);
    if (o.menu_mouse !== undefined) next.menuMouse = o.menu_mouse === '1';
    if (o.wheel_weapon_switch !== undefined) next.wheelWeaponSwitch = o.wheel_weapon_switch === '1';
    if (o.sprint_mode !== undefined) next.sprintMode = o.sprint_mode;
    if (o.gas_rise_ms !== undefined) next.gasRiseMs = Number(o.gas_rise_ms);
    if (o.native_actions !== undefined) next.nativeActions = o.native_actions === '1';
    if (o.auto_pad_layout !== undefined) next.autoPadLayout = o.auto_pad_layout === '1';
    if (o.aircraft_bumper_yaw !== undefined) next.aircraftBumperYaw = o.aircraft_bumper_yaw === '1';
    if (o.aircraft_tenkeyless !== undefined) next.aircraftTenkeyless = o.aircraft_tenkeyless === '1';
  }
  for (const [k, v] of Object.entries(patch.bindings ?? {})) {
    if (!(k in next.keys)) continue;
    const list = /^(none|unbound)$/i.test(v.trim()) ? [] : v.split(',').map(s => s.trim()).filter(Boolean);
    next.keys[k] = extended ? [...new Set(list.map(normalizeVodkaKey).filter((n): n is string => !!n))] : list;
  }
  // Ações de uma tecla só: o jogo usa a última atribuição (o launcher recusa gravar mais de uma).
  for (const a of vodkaSingleKeys(extended)) {
    if ((next.keys[a] ?? []).length > 1) next.keys[a] = [(next.keys[a] ?? []).at(-1)!];
  }
  try {
    await writeVodkaBindings(file, next);
  } catch (error) {
    // Pasta do jogo sem permissão de escrita: como o launcher, um arquivo novo vai para a pasta de dados do port.
    if (exists || (!extended && larpPaths(larpDir).port !== 'tequila')) throw error;
    log('warn', `bindings.ini não gravado em ${file}; usando a pasta de dados:`, error);
    await writeVodkaBindings(path.join(larpDir, 'data', 'bindings.ini'), next);
  }
}

export async function writeControls(larpDir: string, patch: ControlsPatch): Promise<void> {
  if (usesBindingsIni(larpPaths(larpDir).port)) return writeVodkaControls(larpDir, patch);
  if (inToml(larpDir)) {
    const file = controlsFile(larpDir);
    await writeAtomic(file, applyLmbControls(readText(file) ?? '', patch));
    log('info', `${path.basename(file)} atualizado: controles.`);
    return;
  }
  if (patch.menu && Object.keys(patch.menu).length) {
    const menu = readMenu(larpDir);
    for (const [k, v] of Object.entries(patch.menu)) {
      if (v === MENU_OPTIONS[k][0]) menu.delete(k);
      else menu.set(k, v);
    }
    const text = [...menu.entries()]
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([k, v]) => `${k} = ${v}\n`)
      .join('');
    await writeAtomic(menuFile(larpDir), text);
    log('info', `menu_style.ini: ${Object.entries(patch.menu).map(([k, v]) => `${k}=${v}`).join(', ')}`);
  }
  const touchesControls = patch.profile || (patch.options && Object.keys(patch.options).length) || (patch.bindings && Object.keys(patch.bindings).length);
  if (!touchesControls) return;
  const file = controlsFile(larpDir);
  let text = readText(file) ?? '# Mouse & Keyboard controls for larp (editable live via F10 -> Controls)\n';
  if (patch.profile) {
    // apply_profile_to: um preset troca todas as teclas; as opções do mouse ficam.
    text = removeIniKeys(text, ALL_BINDING_NAMES);
    if (patch.profile === 'classic') for (const [k, v] of LARP_CLASSIC_PRESET) text = upsertIniKey(text, k, [], v);
    text = upsertIniKey(text, 'profile', [], patch.profile);
  }
  for (const [k, v] of Object.entries(patch.options ?? {})) text = upsertIniKey(text, k, k === 'sensitivity' ? ['mouse_sensitivity'] : [], v);
  if (patch.bindings && Object.keys(patch.bindings).length) {
    // Editar uma tecla deixa o perfil "custom" (mark_custom). Com Classic, as outras teclas do preset
    // são gravadas antes, para nada mudar além da tecla editada.
    const entries = parseIni(text);
    const before = inferProfile(entries);
    if (before === 'classic') for (const [k, v] of LARP_CLASSIC_PRESET) if (fileBinding(entries, k) === undefined) text = upsertIniKey(text, k, [], v);
    for (const [k, v] of Object.entries(patch.bindings)) {
      const aliases = [...ALIASES.entries()].filter(([, t]) => t === k).map(([a]) => a);
      text = upsertIniKey(text, k, aliases, v.trim());
    }
    text = upsertIniKey(text, 'profile', [], 'custom');
  }
  await writeAtomic(file, text);
  log('info', `controls.ini atualizado (${[patch.profile && `perfil ${patch.profile}`, ...Object.keys(patch.options ?? {}), ...Object.keys(patch.bindings ?? {})].filter(Boolean).join(', ')}).`);
}

/** Linhas do launch.ps1 que impedem uma escolha do menu_style.ini de valer. */
function launchOverrides(menu: Record<string, string>): RegExp[] {
  const out: RegExp[] = [];
  if (menu.prompts && menu.prompts !== 'auto') out.push(/^\s*\$env:LARP_PROMPTS\s*=\s*'auto'\s*$/m);
  if (menu.ds_triggers === '0') out.push(/^\s*\$env:LARP_DS_TRIGGERS\s*=\s*'1'\s*$/m);
  return out;
}

/** Caracteres que o PowerShell trata como curinga em -Path ("Jogo [v1.0]": os colchetes viram um conjunto de letras). */
export const PS_WILDCARD = /[[\]*?]/;

/** Pasta do jogo gravada no game-dir.txt (primeira linha, sem BOM). */
function gameDirOf(larpDir: string): string | null {
  try {
    return fs.readFileSync(larpPaths(larpDir).gameDirTxt, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)[0].trim() || null;
  } catch {
    return null;
  }
}

/** Linha do launch.ps1 que confere o jogo com Test-Path sem -LiteralPath. */
const TITLE_TEST = /Test-Path \$title\b/;

/**
 * O script de abertura: o launch.ps1 oficial, ou uma cópia dele (launch-vicestation.ps1) com dois tipos
 * de ajuste, sem mexer no original:
 *  - sem as linhas que anulariam as escolhas do menu_style.ini;
 *  - com a pasta do jogo cheia de [ ] (ex.: "Jogo [GRUPO]"), "Test-Path $title" vira "Test-Path -LiteralPath $title":
 *    sem isso o PowerShell lê os colchetes como curinga e diz que o jogo não está lá.
 * Se alguma linha esperada não existir (outra versão do LARP), usa o original e avisa no log.
 */
export async function launchScriptFor(larpDir: string): Promise<{ script: string; note: string | null }> {
  const original = larpPaths(larpDir).launchPs1;
  const menu: Record<string, string> = Object.fromEntries(readMenu(larpDir));
  const overrides = launchOverrides(menu);
  const gameDir = gameDirOf(larpDir);
  const literal = !!gameDir && PS_WILDCARD.test(gameDir);
  const derived = path.join(path.dirname(original), 'launch-vicestation.ps1');
  if (!overrides.length && !literal) {
    await fsp.rm(derived, { force: true });
    return { script: original, note: null };
  }
  // latin1 ida e volta preserva os bytes do script (BOM e acentos incluídos).
  let text = await fsp.readFile(original, 'latin1');
  for (const re of overrides) {
    if (!re.test(text)) {
      log('warn', `launch.ps1 sem a linha esperada (${re.source}); usando o original.`);
      return { script: original, note: T('Esta versão do launch.ps1 é diferente da esperada: a escolha de ícones pode não valer.') };
    }
    text = text.replace(re, '# (VIceStation: linha removida para valer a escolha do menu_style.ini)');
  }
  if (literal) {
    if (!TITLE_TEST.test(text)) {
      log('warn', 'launch.ps1 sem a linha "Test-Path $title"; usando o original.');
      return { script: original, note: null };
    }
    text = text.replace(TITLE_TEST, 'Test-Path -LiteralPath $title');
  }
  await fsp.writeFile(derived, text, 'latin1');
  log('info', `Abrindo por launch-vicestation.ps1 (cópia do launch.ps1: ${overrides.length} linha(s) de ambiente removida(s)${literal ? '; pasta do jogo com [ ] lida literalmente' : ''}).`);
  return { script: derived, note: null };
}
