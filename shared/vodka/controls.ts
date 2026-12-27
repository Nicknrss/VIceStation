/**
 * Ações de teclado/mouse do Vodka Continued (bindings.ini), extraídas do launcher oficial
 * (launcher/src-tauri/src/bindings.rs, 1.1.2): a lista de ações, os padrões
 * de cada uma e as que só aceitam uma tecla. No VODKA as ações são os botões do controle
 * (RT, A, DpadUp...): cada ação guarda as teclas do teclado/mouse que as disparam.
 * Os mesmos nomes valem na NVIDIA e na AMD. VODKA_CONTROLS é a base comum, que o VIctory Bogdy e o VODKA antigo
 * também usam; as ações que só o Vodka Continued lê ficam em VC_EXTRA_CONTROLS.
 */

export interface VodkaControlDef {
  /** Nome da ação no bindings.ini, como o launcher grava (ex.: "MoveUp", "RT"). */
  key: string;
  /** Teclas padrão (arquivo novo do launcher); lista vazia = sem tecla. */
  defaults: string[];
}

/** Grupos da tela de Controles (mesmos grupos da tela do LARP City, com as ações do VODKA). */
export type VodkaActionGroupId = 'movement' | 'actions' | 'menus' | 'vehicles' | 'aircraft';

export const VODKA_ACTION_GROUPS: { id: VodkaActionGroupId; keys: string[] }[] = [
  { id: 'movement', keys: ['MoveUp', 'MoveDown', 'MoveLeft', 'MoveRight', 'Sprint'] },
  {
    id: 'actions',
    keys: ['RT', 'LT', 'A', 'B', 'X', 'Y', 'LB', 'RB', 'LS', 'RS', 'Focus', 'Dive', 'QuickThrow', 'SwitchShoulder', 'VehicleAim', 'RightStickMouse', 'LookUp', 'LookDown', 'LookLeft', 'LookRight'],
  },
  { id: 'menus', keys: ['Menu', 'View', 'DpadUp', 'DpadDown', 'DpadLeft', 'DpadRight'] },
  { id: 'vehicles', keys: ['Headlights', 'Horn', 'Handbrake'] },
  { id: 'aircraft', keys: ['AircraftYawLeft', 'AircraftYawRight', 'AircraftPitchForward', 'AircraftPitchBack', 'AircraftGear'] },
];

/** Ações com um só slot em tempo de execução: o launcher recusa gravar mais de uma tecla nelas. */
export const VODKA_SINGLE_KEY_ACTIONS: readonly string[] = [
  'Headlights',
  'QuickThrow',
  'SwitchShoulder',
  'Dive',
  'VehicleAim',
  'Horn',
  'Handbrake',
  'AircraftYawLeft',
  'AircraftYawRight',
  'AircraftPitchForward',
  'AircraftPitchBack',
  'AircraftGear',
  'RightStickMouse',
];

export const VODKA_CONTROLS: VodkaControlDef[] = [
  { key: 'MoveUp', defaults: ['W'] },
  { key: 'MoveDown', defaults: ['S'] },
  { key: 'MoveLeft', defaults: ['A'] },
  { key: 'MoveRight', defaults: ['D'] },
  { key: 'Sprint', defaults: [] },
  { key: 'RT', defaults: ['Mouse1'] },
  { key: 'LT', defaults: ['Mouse2'] },
  { key: 'A', defaults: ['Shift', 'Enter'] },
  { key: 'B', defaults: ['R', 'Backspace'] },
  { key: 'X', defaults: ['Space', 'X'] },
  { key: 'Y', defaults: ['F'] },
  { key: 'LB', defaults: ['Tab'] },
  { key: 'RB', defaults: ['Q', 'Mouse5'] },
  { key: 'LS', defaults: ['Ctrl'] },
  { key: 'RS', defaults: ['C', 'Mouse3'] },
  { key: 'Menu', defaults: ['Esc'] },
  { key: 'View', defaults: ['V'] },
  { key: 'DpadUp', defaults: ['Up'] },
  { key: 'DpadDown', defaults: ['Down'] },
  { key: 'DpadLeft', defaults: ['Left'] },
  { key: 'DpadRight', defaults: ['E', 'Right'] },
  { key: 'Headlights', defaults: ['H'] },
  { key: 'QuickThrow', defaults: ['G'] },
  { key: 'SwitchShoulder', defaults: ['X'] },
  { key: 'Dive', defaults: ['Ctrl'] },
  { key: 'VehicleAim', defaults: ['Mouse2'] },
  { key: 'Horn', defaults: ['N'] },
  { key: 'Handbrake', defaults: ['Space'] },
  { key: 'AircraftYawLeft', defaults: ['Q'] },
  { key: 'AircraftYawRight', defaults: ['E'] },
  { key: 'AircraftPitchForward', defaults: ['Shift'] },
  { key: 'AircraftPitchBack', defaults: ['Ctrl'] },
  { key: 'AircraftGear', defaults: ['G'] },
  { key: 'Focus', defaults: ['CapsLock', 'Mouse4'] },
  { key: 'RightStickMouse', defaults: ['Alt'] },
  { key: 'LookUp', defaults: ['I'] },
  { key: 'LookDown', defaults: ['K'] },
  { key: 'LookLeft', defaults: ['J'] },
  { key: 'LookRight', defaults: ['L'] },
];

/** Só no Vodka Continued. Vêm sem tecla; rolagem e tiro da aeronave só valem com AircraftBumperYaw ligado. */
export const VC_EXTRA_CONTROLS: VodkaControlDef[] = [
  { key: 'Nitro', defaults: [] },
  { key: 'AircraftRollLeft', defaults: [] },
  { key: 'AircraftRollRight', defaults: [] },
  { key: 'AircraftFire', defaults: [] },
];

export const vodkaControls = (extended: boolean): VodkaControlDef[] => (extended ? [...VODKA_CONTROLS, ...VC_EXTRA_CONTROLS] : VODKA_CONTROLS);

/** No Continued, inclinar a aeronave aceita várias teclas; nitro e tiro, uma só. */
export const vodkaSingleKeys = (extended: boolean): readonly string[] =>
  extended ? [...VODKA_SINGLE_KEY_ACTIONS.filter(a => !a.startsWith('AircraftPitch')), 'Nitro', 'AircraftFire'] : VODKA_SINGLE_KEY_ACTIONS;

export function vodkaActionGroups(extended: boolean): { id: VodkaActionGroupId; keys: string[] }[] {
  if (!extended) return VODKA_ACTION_GROUPS;
  const extra: Partial<Record<VodkaActionGroupId, string[]>> = { vehicles: ['Nitro'], aircraft: ['AircraftRollLeft', 'AircraftRollRight', 'AircraftFire'] };
  return VODKA_ACTION_GROUPS.map(g => ({ id: g.id, keys: [...g.keys, ...(extra[g.id] ?? [])] }));
}

/** Nomes antigos que o jogo ainda lê. */
export const VC_ACTION_ALIASES: Record<string, string> = {
  quick_throw: 'QuickThrow', switch_shoulder: 'SwitchShoulder', vehicle_aim: 'VehicleAim',
  aircraft_yaw_left: 'AircraftYawLeft', yawleft: 'AircraftYawLeft', aircraft_yaw_right: 'AircraftYawRight', yawright: 'AircraftYawRight',
  aircraft_gear: 'AircraftGear', landinggear: 'AircraftGear', aircraftpitchdown: 'AircraftPitchForward', aircraftpitchup: 'AircraftPitchBack',
  right_stick_mouse: 'RightStickMouse',
};

export const VODKA_DEFAULTS = new Map(VODKA_CONTROLS.map(c => [c.key, c.defaults]));

/** Rótulo legível de uma ação do VODKA ("MoveUp" → "Move Up", "DpadLeft" → "Dpad Left"). */
export function vodkaActionLabel(key: string): string {
  if (key.length <= 2) return key;
  return key.replace(/([a-z0-9])([A-Z])/g, '$1 $2');
}
