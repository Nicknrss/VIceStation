/**
 * Nomes traduzidos das ações de controle do LARP City (shared/larp/controls.ts).
 * Em inglês vale o texto original do LARP; as descrições (dica ao passar o mouse) ficam no original.
 */
import type { Locale } from '../../shared/types';
import { larpDict, LARP_EN } from './larpDicts.ts';
import type { ActionGroupId, ActionKey, KeyName } from './larpTypes.ts';
import { LARP_CONTROLS } from '../../shared/larp/controls';

const BY_KEY = Object.fromEntries(LARP_CONTROLS.map(c => [c.key, c]));

export const ACTION_GROUPS: { id: ActionGroupId; keys: string[] }[] = [
  { id: 'movement', keys: ['move_up', 'move_down', 'move_left', 'move_right', 'walk'] },
  {
    id: 'actions',
    keys: ['sprint', 'jump', 'reload', 'crouch', 'enter_vehicle', 'interact', 'weapon_wheel', 'cover', 'look_behind', 'focus', 'shoot_key', 'aim_key', 'right_stick_mouse', 'left_stick_drag', 'right_stick_drag'],
  },
  { id: 'menus', keys: ['menu', 'view', 'confirm', 'cancel', 'pause', 'map', 'dpad_up', 'dpad_down', 'dpad_left', 'dpad_right'] },
  { id: 'vehicles', keys: ['handbrake', 'horn', 'radio_wheel', 'headlights'] },
  {
    id: 'aircraft',
    keys: ['flight_throttle_up', 'flight_throttle_down', 'flight_yaw_left', 'flight_yaw_right', 'flight_pitch_down', 'flight_pitch_up', 'flight_roll_left', 'flight_roll_right', 'flight_fire', 'flight_gear'],
  },
];

export function actionGroupTitle(id: ActionGroupId, locale: Locale): string {
  return (larpDict(locale) ?? LARP_EN).actionGroups[id];
}

export function actionLabel(key: string, locale: Locale): string {
  return larpDict(locale)?.actions[key as ActionKey] ?? BY_KEY[key]?.label ?? key;
}

export function actionAbout(key: string): string {
  return BY_KEY[key]?.about ?? '';
}

/** KeyboardEvent.code → nome aceito pelo controls.ini (parse_vk do LARP). */
const CODE_TO_LARP: Record<string, string> = {
  Space: 'SPACE',
  ShiftLeft: 'SHIFT',
  ShiftRight: 'SHIFT',
  ControlLeft: 'CTRL',
  ControlRight: 'CTRL',
  AltLeft: 'ALT',
  AltRight: 'ALT',
  Tab: 'TAB',
  Enter: 'ENTER',
  NumpadEnter: 'ENTER',
  Escape: 'ESC',
  Backspace: 'BACKSPACE',
  ArrowUp: 'UP',
  ArrowDown: 'DOWN',
  ArrowLeft: 'LEFT',
  ArrowRight: 'RIGHT',
  CapsLock: 'CAPSLOCK',
  Insert: 'INSERT',
  Delete: 'DELETE',
  Home: 'HOME',
  End: 'END',
  PageUp: 'PAGEUP',
  PageDown: 'PAGEDOWN',
  NumpadMultiply: 'NUMMULTIPLY',
  NumpadAdd: 'NUMADD',
  NumpadSubtract: 'NUMSUBTRACT',
  NumpadDecimal: 'NUMDECIMAL',
  NumpadDivide: 'NUMDIVIDE',
  Minus: 'MINUS',
  Equal: 'EQUALS',
  Comma: 'COMMA',
  Period: 'PERIOD',
  Slash: 'SLASH',
  Semicolon: 'SEMICOLON',
  BracketLeft: 'LBRACKET',
  BracketRight: 'RBRACKET',
  Backslash: 'BACKSLASH',
  Backquote: 'GRAVE',
  Quote: 'QUOTE',
};

export function keyFromEvent(code: string): string | null {
  let m = /^Key([A-Z])$/.exec(code);
  if (m) return m[1];
  m = /^Digit([0-9])$/.exec(code);
  if (m) return m[1];
  m = /^Numpad([0-9])$/.exec(code);
  if (m) return `NUM${m[1]}`;
  m = /^F([1-9]|1[0-2])$/.exec(code);
  if (m) return `F${m[1]}`;
  return CODE_TO_LARP[code] ?? null;
}

/** MouseEvent.button → nome do controls.ini. */
export function keyFromMouse(button: number): string | null {
  return ['MOUSE1', 'MOUSE3', 'MOUSE2', 'MOUSE4', 'MOUSE5'][button] ?? null;
}

const MOUSE_NAMES: Record<string, KeyName> = { MOUSE1: 'left', LMB: 'left', MOUSE2: 'right', RMB: 'right', MOUSE3: 'middle', MMB: 'middle', MOUSE4: 'mouse4', MOUSE5: 'mouse5', SPACE: 'space' };
const SYMBOLS: Record<string, string> = { ESC: 'Esc', UP: '↑', DOWN: '↓', LEFT: '←', RIGHT: '→' };

/** Códigos de tecla que o Vodka Continued grava para a pontuação e o teclado numérico (layout americano). */
const CODE_SYMBOLS: Record<string, string> = { '0XBA': ';', '0XBB': '=', '0XBC': ',', '0XBD': '-', '0XBE': '.', '0XBF': '/', '0XC0': '`', '0XDB': '[', '0XDC': '\\', '0XDD': ']', '0XDE': "'", '0X6A': 'Num *', '0X6B': 'Num +', '0X6D': 'Num -', '0X6E': 'Num .', '0X6F': 'Num /' };

export function prettyKeys(value: string, locale: Locale): string {
  const names = (larpDict(locale) ?? LARP_EN).keys;
  return value
    .split(',')
    .map(p => p.trim())
    .filter(Boolean)
    .map(p => {
      const u = p.toUpperCase();
      if (u === 'NONE' || u === 'UNBOUND') return names.none;
      if (MOUSE_NAMES[u]) return names[MOUSE_NAMES[u]];
      if (SYMBOLS[u]) return SYMBOLS[u];
      if (CODE_SYMBOLS[u]) return CODE_SYMBOLS[u];
      return u.length === 1 ? u : u.charAt(0) + u.slice(1).toLowerCase();
    })
    .join(' / ');
}
