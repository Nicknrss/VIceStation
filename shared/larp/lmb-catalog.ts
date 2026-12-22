/**
 * Ajustes do larp-more-better (LMB) que o VIceStation mostra. O LMB guarda tudo no lmb.toml da pasta dele, com
 * nomes e valores próprios; aqui cada um aponta para a opção equivalente do catálogo do LARP (mesmo nome, mesma
 * tradução e mesma recomendação). Lido de launcher/crates/larp-settings-core/src/registry.rs, tag v0.8.1 (GPL-3.0).
 * O que não está aqui continua no menu F10 dele.
 */
import type { LarpSettingDef } from './catalog';

export const LMB_SETTINGS_VERSION = '0.8.1';

export interface LmbField {
  /** Nome da opção no VIceStation. */
  key: string;
  /** Seção e chave no lmb.toml. */
  section: string;
  name: string;
  /** bool: true/false; number: número sem aspas; text: entre aspas. */
  type: 'bool' | 'number' | 'text';
  /** Valor do VIceStation → valor do lmb.toml, quando são diferentes. */
  map?: Record<string, string>;
  /** Escolhas, quando diferem das do catálogo do LARP. */
  choices?: string[];
  when?: 'now' | 'reset' | 'start';
  /** Opção que só o LMB tem: nome e descrição em inglês. */
  own?: { label: string; about: string };
}

const ON_OFF = ['off', 'on'];
const QUALITY = ['low', 'medium', 'high', 'ultra'];
const f = (key: string, section: string, name: string, type: LmbField['type'], when: LmbField['when'], extra: Partial<LmbField> = {}): LmbField => ({ key, section, name, type, when, ...extra });

export const LMB_FIELDS: LmbField[] = [
  f('upscaler', 'graphics', 'upscaler', 'text', 'reset', { choices: ['off', 'dlss', 'fsr', 'xess', 'dittosr'] }),
  f('upscaler_mode', 'graphics', 'upscaler_mode', 'text', 'reset', {
    choices: ['native', 'ultra quality', 'quality', 'balanced', 'performance', 'ultra performance'],
    map: { 'ultra quality': 'ultra-quality', performance: 'perf', 'ultra performance': 'ultra-perf' },
  }),
  f('upscaler_sharpening', 'graphics', 'sharpening', 'number', 'now', { map: { off: '0' } }),
  f('dlss_preset', 'graphics', 'dlss_preset', 'text', 'reset', { choices: ['J', 'K', 'L', 'M'], map: { J: 'j', K: 'k', L: 'l', M: 'm' } }),
  f('ray_reconstruction', 'graphics', 'ray_reconstruction', 'bool', 'reset', { choices: ON_OFF }),
  f('neural_rendering', 'graphics', 'dlss_nr', 'bool', 'start', { choices: ON_OFF }),
  f('frame_generation', 'graphics', 'fg_multiplier', 'text', 'reset', { choices: ['off', '2x', '3x', '4x', '5x', '6x'] }),
  f('frame_generator', 'graphics', 'fg_backend', 'text', 'start', { choices: ['dlss', 'fsr', 'xess', 'mvfg'], map: { dlss: 'auto' } }),
  f('reflex', 'graphics', 'latency_mode', 'text', 'now', { choices: ['off', 'on', 'boost', 'frame_warp'], map: { on: 'reflex', boost: 'reflex_boost' } }),
  f('rt_ultra', 'graphics', 'rt_ultra', 'text', 'start', {
    choices: ['off', 'auto', 'crisp', 'max'],
    own: { label: 'Extra ray tracing quality', about: "Sharper ray-traced shadows and reflections than the title's own. Off (default): the title's ray tracing as it is. The others cost more GPU time and video memory." },
  }),
  f('texture_detail', 'graphics', 'texture_detail', 'text', 'now', { choices: ['full', '1 level down', '2 levels down'] }),
  f('anisotropy', 'graphics', 'aniso_16', 'bool', 'start', { choices: ['off', '16x'], map: { '16x': 'on' } }),
  f('draw_scale', 'graphics', 'view_distance', 'text', 'start', { choices: ['75%', '100%', '125%', '150%'], map: { '75%': '0.75', '100%': '1', '125%': '1.25', '150%': '1.5' } }),
  f('lod_scale', 'graphics', 'lod_scale', 'text', 'start'),
  f('motion_blur', 'graphics', 'motion_blur', 'bool', 'reset', { choices: ON_OFF }),
  f('motion_blur_scale', 'graphics', 'motion_blur_scale', 'number', 'now'),
  f('motion_blur_limit', 'graphics', 'motion_blur_limit', 'number', 'now'),
  f('depth_of_field', 'graphics', 'depth_of_field', 'bool', 'now', { choices: ON_OFF }),
  f('vignette', 'graphics', 'vignette', 'bool', 'now', { choices: ON_OFF }),
  f('aim_vignette', 'graphics', 'aim_vignette', 'bool', 'start', { choices: ON_OFF }),
  f('heat_haze', 'graphics', 'heatwave', 'bool', 'start', { choices: ON_OFF }),
  f('scaling_mode', 'graphics', 'scaling_mode', 'text', 'reset'),
  f('taa', 'graphics', 'taa', 'text', 'reset'),
  f('weather_fix', 'graphics', 'weather_fix', 'bool', 'start', { choices: ON_OFF }),
  f('rain_fix', 'graphics', 'rain_fix', 'bool', 'now', { choices: ON_OFF }),
  f('vram_limit', 'graphics', 'vram_limit', 'text', 'start', {
    choices: ['off', '50', '60', '70', '80', '90'],
    own: { label: 'Video memory limit', about: "Most of the card's video memory the port may use, in percent. Lower it if the game closes or stutters when other programs also use the card." },
  }),
  f('low_memory', 'graphics', 'low_memory', 'text', 'start', {
    choices: ['auto', 'on', 'off'],
    own: { label: 'Low memory mode', about: 'Uses less RAM and video memory. Auto (default): turns itself on for PCs with little memory.' },
  }),
  f('prewarm_tier', 'graphics', 'prewarm_tier', 'text', 'start', {
    choices: ['full', 'essential', 'fast', 'off'],
    own: { label: 'Shader preparation', about: 'How many shaders are prepared before playing. Full (default): slower first start and fewer stutters. Off: starts sooner and stutters more.' },
  }),
  f('resolution', 'display', 'resolution', 'text', 'start'),
  f('display_mode', 'display', 'window_mode', 'text', 'now', { choices: ['borderless', 'fullscreen', 'windowed'] }),
  f('frame_rate', 'display', 'frame_rate', 'number', 'now', { choices: ['30', '40', '60', '90', '120', '144', '165', '240'] }),
  f('vsync', 'display', 'vsync', 'bool', 'now', { choices: ON_OFF }),
  f('frame_pacing', 'display', 'frame_pacing', 'text', 'start', {
    choices: ['manual', 'auto_vrr'],
    own: { label: 'Frame pacing', about: 'Manual (default): the limits you choose. Automatic: keeps the frame rate inside the range of a G-Sync or FreeSync screen.' },
  }),
  f('background_fps', 'display', 'background_fps', 'number', 'start', {
    choices: ['0', '15', '30', '60'],
    own: { label: 'Frame rate in the background', about: 'Frame-rate limit while another window is in front (default 30). 0: no limit.' },
  }),
  f('gamma', 'display', 'gamma', 'number', 'now'),
  f('hdr', 'display', 'hdr', 'bool', 'start', { choices: ON_OFF }),
  f('hdr_peak_nits', 'display', 'hdr_peak_nits', 'number', 'now'),
  f('hdr_paper_white', 'display', 'hdr_paper_white', 'number', 'now'),
  f('first_person', 'controls', 'first_person', 'bool', 'now', { choices: ON_OFF }),
  f('first_person_fov', 'controls', 'first_person_fov', 'number', 'now'),
  f('prompts', 'controls', 'prompts', 'text', 'now', {
    choices: ['auto', 'xbox', 'playstation', 'steam', 'keys'],
    own: { label: 'Button icons', about: 'Which icons the game shows: Xbox, PlayStation, Steam or keyboard. Auto (default): the device in use.' },
  }),
  f('ds_triggers', 'controls', 'ds_triggers', 'bool', 'now', { choices: ON_OFF }),
  f('ds_haptics', 'controls', 'ds_haptics', 'bool', 'now', { choices: ON_OFF }),
  f('ds_lightbar', 'controls', 'ds_lightbar', 'bool', 'start', { choices: ON_OFF }),
  f('perf_overlay', 'ui', 'perf_overlay', 'text', 'now', {
    choices: ['off', 'mini', 'medium'],
    own: { label: 'Performance panel', about: 'Small panel with the frame rate and the load on the card, over the game.' },
  }),
  // Qualidade geral, na seção [graphics] dele.
  ...['directional_shadow_quality', 'local_shadow_quality', 'volumetrics_quality', 'reflection_quality', 'water_quality'].map(k => f(k, 'graphics', k, 'text', 'start', { choices: QUALITY })),
  f('shadow_soft_shadows', 'graphics', 'soft_shadows', 'text', 'start', { choices: QUALITY }),
  f('tree_tessellation_enabled', 'graphics', 'tree_tessellation', 'bool', 'start', { choices: ON_OFF }),
];

/** Campos avançados do jogo, na seção [raw_block] (nomes antigos do LARP). */
export const LMB_RAW: string[] = [
  'global_illumination_quality', 'lighting_quality', 'mirror_quality', 'particle_quality', 'subsurface_scatter_quality', 'tessellation', 'texture_quality', 'async_compute_enabled',
  'alpha_transmission', 'bvh_quality', 'damage_models_enabled', 'decal_quality', 'decoration_resolution_shift', 'deepsurface_quality', 'directional_screen_space_shadow_quality',
  'fur_display_quality', 'grass_lod', 'hair_gpu_memory_budget', 'hair_simulation_quality', 'tex_lod_scale_global', 'tex_lod_scale_mat_high', 'tex_lod_scale_mat_med',
  'tex_lod_scale_mat_low', 'tex_lod_scale_buildings', 'tex_lod_scale_objects', 'tex_lod_scale_hd', 'tex_lod_scale_orphan_hd', 'tex_lod_scale_lod', 'tex_lod_scale_slod1',
  'tex_lod_scale_slod2', 'tex_lod_scale_slod3', 'tex_lod_scale_slod4', 'small_cull_threshold', 'max_tex_upgrades_per_frame', 'texture_streaming_quality',
  'lens_flares_screen_res_div_exponent', 'ped_max_texture_quality', 'ped_prop_max_texture_quality', 'pom_quality', 'rt_directional_shadows', 'rt_local_shadows',
  'rt_lod_light_shadows', 'rt_dynamic_shadows', 'shadow_alpha_shadow_quality', 'shadow_alpha_tinted_shadows', 'shadow_grass_shadows', 'shadow_long_shadows',
  'shadow_particle_shadows', 'sharpen_intensity', 'ssro_sample_count', 'transfer_queues_enabled', 'tree_quality', 'imposter_quality', 'vehicle_lod_bias',
  'vehicle_max_texture_quality', 'vehicle_hd_count', 'volumetrics_lighting_quality', 'volumetrics_raymarch_resolution_unclamped', 'water_lighting_quality',
  'water_reflection_res_x', 'water_reflection_res_y', 'water_reflection_ssr', 'water_simulation_quality', 'water_surface_wave_sim_quality', 'water_tessellation_quality',
  'weapon_max_texture_quality', 'world_height_shadow_quality', 'map_msaa', 'vrs_enabled', 'timecycle_quality', 'manual_mip_bias',
];

/** Monta o catálogo do LMB a partir das definições já conhecidas; `find` devolve a de uma chave em qualquer port. */
export function buildLmb(find: (key: string) => LarpSettingDef | undefined, current: (key: string) => string): { defs: LarpSettingDef[]; fields: Map<string, LmbField> } {
  const defs: LarpSettingDef[] = [];
  const fields = new Map<string, LmbField>();
  const add = (field: LmbField, section?: LarpSettingDef['section']) => {
    const base = find(field.key);
    if (!base && !field.own) return;
    defs.push({
      key: field.key,
      section: section ?? base?.section ?? 'picture',
      label: field.own?.label ?? base!.label,
      about: field.own?.about ?? base!.about,
      choices: field.choices ?? base!.choices,
      when: { kind: field.when ?? 'start' },
      env: null,
    });
    fields.set(field.key, field);
  };
  for (const field of LMB_FIELDS) add(field);
  for (const name of LMB_RAW) {
    const key = current(name);
    const bool = find(key)?.choices.join() === 'off,on';
    add({ key, section: 'raw_block', name, type: bool ? 'bool' : 'text', when: 'start' }, 'untested');
  }
  return { defs, fields };
}
