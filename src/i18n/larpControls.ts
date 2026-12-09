/**
 * Nomes em português das ações e opções de controle do LARP City (shared/larp/controls.ts).
 * Em outros idiomas vale o texto original em inglês do LARP.
 */
import type { Locale } from '../../shared/types';
import { LARP_CONTROLS } from '../../shared/larp/controls';

const BY_KEY = Object.fromEntries(LARP_CONTROLS.map(c => [c.key, c]));

const ACTION_PT: Record<string, string> = {
  move_up: 'Andar para frente / Acelerar',
  move_down: 'Andar para trás / Frear',
  move_left: 'Andar para a esquerda / Virar à esquerda',
  move_right: 'Andar para a direita / Virar à direita',
  sprint: 'Pular / Confirmar (A)',
  jump: 'Corpo a corpo (X)',
  reload: 'Agachar / Voltar (B)',
  enter_vehicle: 'Entrar no veículo / Roubar (Y)',
  interact: 'Interagir (direcional direita)',
  weapon_wheel: 'Roda de armas (LB)',
  cover: 'Cobertura / Próximo inventário (RB)',
  crouch: 'Correr / Buzina (LS)',
  look_behind: 'Olhar para trás (RS)',
  focus: 'Foco / Especial (LS+RS)',
  menu: 'Pausa / Menu (Start)',
  view: 'Câmera / Mapa (Back)',
  dpad_up: 'Direcional cima (celular)',
  dpad_down: 'Direcional baixo',
  dpad_left: 'Direcional esquerda',
  dpad_right: 'Direcional direita',
  shoot_key: 'Atirar, tecla extra (RT)',
  aim_key: 'Mirar, tecla extra (LT)',
  handbrake: 'Freio de mão (A)',
  right_stick_mouse: 'Mouse → analógico direito',
  walk: 'Andar devagar (segurar)',
  horn: 'Buzina (no veículo)',
  radio_wheel: 'Rádio / menu do veículo (no veículo)',
  headlights: 'Faróis (no veículo)',
  left_stick_drag: 'Quebra-cabeça: analógico esquerdo (segurar)',
  right_stick_drag: 'Quebra-cabeça: analógico direito (ícone R)',
  flight_throttle_up: 'Aeronave: acelerar / subir',
  flight_throttle_down: 'Aeronave: desacelerar / descer',
  flight_yaw_left: 'Aeronave: leme à esquerda (X)',
  flight_yaw_right: 'Aeronave: leme à direita (B)',
  flight_pitch_down: 'Aeronave: bico para baixo',
  flight_pitch_up: 'Aeronave: bico para cima',
  flight_roll_left: 'Aeronave: girar à esquerda',
  flight_roll_right: 'Aeronave: girar à direita',
  flight_fire: 'Aeronave: disparar (RB)',
  flight_gear: 'Aeronave: trem de pouso (L3)',
  melee: 'Corpo a corpo, tecla extra',
  confirm: 'Confirmar (A)',
  cancel: 'Cancelar (B)',
  pause: 'Pausa, tecla extra',
  map: 'Mapa, tecla extra',
};

export const ACTION_GROUPS: { pt: string; en: string; keys: string[] }[] = [
  { pt: 'Movimento', en: 'Movement', keys: ['move_up', 'move_down', 'move_left', 'move_right', 'walk'] },
  {
    pt: 'Ações',
    en: 'Actions',
    keys: ['sprint', 'jump', 'reload', 'crouch', 'enter_vehicle', 'interact', 'weapon_wheel', 'cover', 'look_behind', 'focus', 'shoot_key', 'aim_key', 'right_stick_mouse', 'left_stick_drag', 'right_stick_drag'],
  },
  { pt: 'Menus e direcional', en: 'Menus and D-pad', keys: ['menu', 'view', 'confirm', 'cancel', 'pause', 'map', 'dpad_up', 'dpad_down', 'dpad_left', 'dpad_right'] },
  { pt: 'Veículos', en: 'Vehicles', keys: ['handbrake', 'horn', 'radio_wheel', 'headlights'] },
  {
    pt: 'Aeronaves',
    en: 'Aircraft',
    keys: ['flight_throttle_up', 'flight_throttle_down', 'flight_yaw_left', 'flight_yaw_right', 'flight_pitch_down', 'flight_pitch_up', 'flight_roll_left', 'flight_roll_right', 'flight_fire', 'flight_gear'],
  },
];

export function actionLabel(key: string, locale: Locale): string {
  if (locale.startsWith('pt') && ACTION_PT[key]) return ACTION_PT[key];
  return BY_KEY[key]?.label ?? key;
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

const PRETTY: Record<string, string> = {
  MOUSE1: 'Botão esquerdo',
  MOUSE2: 'Botão direito',
  MOUSE3: 'Botão do meio',
  MOUSE4: 'Mouse 4 (lateral)',
  MOUSE5: 'Mouse 5 (lateral)',
  LMB: 'Botão esquerdo',
  RMB: 'Botão direito',
  MMB: 'Botão do meio',
  SPACE: 'Espaço',
  ESC: 'Esc',
  UP: '↑',
  DOWN: '↓',
  LEFT: '←',
  RIGHT: '→',
  NONE: '—',
};

export function prettyKeys(value: string, locale: Locale): string {
  const pt = locale.startsWith('pt');
  return value
    .split(',')
    .map(p => p.trim())
    .filter(Boolean)
    .map(p => {
      const u = p.toUpperCase();
      if (u === 'NONE' || u === 'UNBOUND') return pt ? 'Nenhuma' : 'None';
      if (pt && PRETTY[u]) return PRETTY[u];
      if (!pt && /^MOUSE\d$/.test(u)) return `Mouse ${u.slice(5)}`;
      return u.length === 1 ? u : u.charAt(0) + u.slice(1).toLowerCase();
    })
    .join(' / ');
}
