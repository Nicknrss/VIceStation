/**
 * Formato das traduções do catálogo do LARP City (ajustes do F10 e ações de controle).
 * Cada idioma em ./locales/larp-<lang>.ts é um LarpDict completo: o typecheck falha se faltar algo.
 * Em inglês vale o texto original do LARP (shared/larp/catalog.ts e shared/larp/controls.ts).
 */
export const SETTING_KEYS = [
  'language', 'resolution', 'upscaler', 'upscaler_mode', 'upscaler_sharpening', 'frame_generation', 'frame_generator',
  'reflex', 'texture_detail', 'nvapi_cvv', 'first_person', 'scaling_mode', 'taa', 'motion_blur', 'motion_blur_limit',
  'motion_blur_scale', 'gamma', 'exposure', 'sync_interval', 'hud_placement', 'hud_scale', 'keep_graphics_pipelines', 'frame_rate',
] as const;
export type SettingKey = (typeof SETTING_KEYS)[number];

export const CHOICE_KEYS = [
  'off', 'on', 'full', '1 level down', '2 levels down', 'centered', 'screen edges', 'native', 'ultra quality', 'quality',
  'balanced', 'performance', 'ultra performance', 'low', 'medium', 'high', 'mvfg',
] as const;
export type ChoiceKey = (typeof CHOICE_KEYS)[number];

export const ACTION_KEYS = [
  'move_up', 'move_down', 'move_left', 'move_right', 'sprint', 'jump', 'reload', 'enter_vehicle', 'interact', 'weapon_wheel',
  'cover', 'crouch', 'look_behind', 'focus', 'menu', 'view', 'dpad_up', 'dpad_down', 'dpad_left', 'dpad_right', 'shoot_key',
  'aim_key', 'handbrake', 'right_stick_mouse', 'walk', 'horn', 'radio_wheel', 'headlights', 'left_stick_drag', 'right_stick_drag',
  'flight_throttle_up', 'flight_throttle_down', 'flight_yaw_left', 'flight_yaw_right', 'flight_pitch_down', 'flight_pitch_up',
  'flight_roll_left', 'flight_roll_right', 'flight_fire', 'flight_gear', 'melee', 'confirm', 'cancel', 'pause', 'map',
] as const;
export type ActionKey = (typeof ACTION_KEYS)[number];

export type SettingGroupId = 'upscaling' | 'image' | 'effects' | 'interface' | 'advanced' | 'other';
export type ActionGroupId = 'movement' | 'actions' | 'menus' | 'vehicles' | 'aircraft';
export type KeyName = 'left' | 'right' | 'middle' | 'mouse4' | 'mouse5' | 'space' | 'none';

export interface LarpDict {
  groups: Record<SettingGroupId, string>;
  /** [nome, descrição] */
  settings: Record<SettingKey, [string, string]>;
  choices: Record<ChoiceKey, string>;
  actionGroups: Record<ActionGroupId, string>;
  actions: Record<ActionKey, string>;
  keys: Record<KeyName, string>;
}
