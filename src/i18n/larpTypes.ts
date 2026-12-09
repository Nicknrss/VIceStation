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

/** Os ajustes que o LARP marca como "untested" (Opções avançadas). */
export const ADVANCED_KEYS = [
  'desired_fps', 'directional_shadow_quality', 'global_illumination_quality', 'graphics_quality_preset',
  'lighting_quality', 'local_shadow_quality', 'mirror_quality', 'particle_quality', 'reflection_quality',
  'subsurface_scatter_quality', 'tessellation', 'texture_quality', 'volumetrics_quality', 'water_quality',
  'async_compute_enabled', 'alpha_transmission', 'bvh_quality', 'damage_models_enabled', 'decal_quality',
  'decoration_texture_shift', 'deepsurface_quality', 'directional_screen_space_shadow_quality', 'fur_display_quality',
  'grass_lod', 'hair_gpu_memory_budget', 'hair_simulation_quality', 'object_detail_distance', 'texture_distance_all',
  'texture_distance_high_mat', 'texture_distance_medium_mat', 'texture_distance_low_mat', 'texture_distance_buildings',
  'texture_distance_objects', 'texture_distance_hd_models', 'texture_distance_lone_hd', 'texture_distance_distant',
  'texture_distance_far_1', 'texture_distance_far_2', 'texture_distance_far_3', 'texture_distance_far_4',
  'small_cull_threshold', 'texture_upgrades_a_frame', 'texture_streaming_quality',
  'lens_flares_screen_res_div_exponent', 'people_texture_limit', 'people_props_texture_limit', 'pom_quality',
  'rt_directional_shadows', 'rt_local_shadows', 'rt_lod_light_shadows', 'rt_dynamic_shadows',
  'shadow_alpha_shadow_quality', 'shadow_alpha_tinted_shadows', 'shadow_grass_shadows', 'shadow_long_shadows',
  'shadow_particle_shadows', 'shadow_soft_shadows', 'sharpen_intensity', 'ssro_sample_count',
  'transfer_queues_enabled', 'tree_quality', 'tree_tessellation_enabled', 'imposter_quality', 'vehicle_lod_bias',
  'vehicle_texture_limit', 'vehicle_hd_count', 'volumetrics_lighting_quality',
  'volumetrics_raymarch_resolution_unclamped', 'water_lighting_quality', 'water_reflection_res_x',
  'water_reflection_res_y', 'water_reflection_ssr', 'water_simulation_quality', 'water_surface_wave_sim_quality',
  'water_tessellation_quality', 'weapon_texture_limit', 'world_height_shadow_quality', 'map_msaa', 'vrs_enabled',
  'timecycle_quality', 'texture_level_bias',
] as const;
export type AdvancedKey = (typeof ADVANCED_KEYS)[number];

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
  /** Opções avançadas: [nome, descrição] */
  advanced: Record<AdvancedKey, [string, string]>;
  choices: Record<ChoiceKey, string>;
  actionGroups: Record<ActionGroupId, string>;
  actions: Record<ActionKey, string>;
  keys: Record<KeyName, string>;
}
