/**
 * Catálogo dos ajustes do LARP City (menu F10 / data\\7952987A\\settings.ini), extraído de
 * github.com/larpcity/larp, tag v1.3.0: crates/larp-game/src/settings.rs (SETTINGS e RENAMED_KEYS)
 * e crates/larp-hle/src/settings/file.rs (seção [layer]). LARP City: GPL-3.0.
 * Gerado automaticamente; não editar à mão. Valores aceitos: o texto de uma das escolhas ou "default".
 */
export type LarpSettingSection = 'picture' | 'untested' | 'layer';

export interface LarpSettingDef {
  key: string;
  section: LarpSettingSection;
  /** Nome em inglês, como no menu F10. */
  label: string;
  about: string;
  choices: string[];
  when: { kind: 'now' | 'reset' | 'start'; why?: string };
  /** Variável de ambiente que vence o arquivo. */
  env: string | null;
  /** Seção real no settings.ini, quando o port guarda a opção fora de [picture]/[untested] (ex.: [textures]). */
  ini?: string;
}

export const LARP_SETTINGS_VERSION = '1.3.0';

export const LARP_SETTINGS: LarpSettingDef[] = [
  {
    "key": "language",
    "label": "Language",
    "about": "Display language for the menu, performance overlay and advisor. Takes effect immediately.",
    "choices": [
      "en",
      "de",
      "fr",
      "pl",
      "tr",
      "zh-CN",
      "zh-TW",
      "es",
      "pt-BR",
      "ru",
      "it"
    ],
    "when": {
      "kind": "now"
    },
    "env": "LARP_LANGUAGE",
    "section": "picture"
  },
  {
    "key": "resolution",
    "label": "Resolution",
    "about": "Output size the title renders at: its window, its back buffers and the targets sized from the output (the render size is a part of it).",
    "choices": [
      "3840x2160",
      "5120x1440",
      "3440x1440",
      "2560x1440",
      "1920x1080",
      "1664x936",
      "1280x720"
    ],
    "when": {
      "kind": "start",
      "why": "the title makes its window and back buffers at this size once, at start"
    },
    "env": "LARP_RESOLUTION",
    "section": "picture"
  },
  {
    "key": "frame_rate",
    "label": "Frame-rate cap",
    "about": "Frames a second the title aims for: the frame interval it asks for and the least step of its game clock.",
    "choices": [
      "30",
      "40",
      "60"
    ],
    "when": {
      "kind": "now"
    },
    "env": "LARP_FRAME_RATE",
    "section": "picture"
  },
  {
    "key": "upscaler",
    "label": "Upscaler",
    "about": "What upscales the picture: NVIDIA DLSS, AMD FSR (FSR 4 on the AMD cards that have it, else FSR 3.1) or DittoSR (its folder dittosr beside larp.exe, or LARP_DITTOSR_PATH), in place of the title's own, which renders at two thirds of the output size (off).",
    "choices": [
      "off",
      "dlss",
      "fsr",
      "dittosr"
    ],
    "when": {
      "kind": "reset"
    },
    "env": "LARP_UPSCALER",
    "section": "picture"
  },
  {
    "key": "upscaler_mode",
    "label": "Upscaler mode",
    "about": "Render size while DLSS, FSR or DittoSR upscales, each side as a part of the output's: native 1 (anti-aliasing alone), ultra quality 0.77, quality 0.667, balanced 0.58, performance 0.5, ultra performance 0.333, to the nearest multiple of 16 pixels.",
    "choices": [
      "native",
      "ultra quality",
      "quality",
      "balanced",
      "performance",
      "ultra performance"
    ],
    "when": {
      "kind": "reset"
    },
    "env": "LARP_UPSCALER_SCALE",
    "section": "picture"
  },
  {
    "key": "upscaler_sharpening",
    "label": "Upscaler sharpening",
    "about": "Sharpening of the upscaled picture: FSR's own under FSR, NVIDIA Image Scaling's under DLSS, none with the title's own upscaler. DittoSR sharpens by its own dittosr.ini (sharpness). The title's own sharpening never runs with an upscaler.",
    "choices": [
      "off",
      "0.1",
      "0.2",
      "0.3",
      "0.4",
      "0.5",
      "0.6",
      "0.7",
      "0.8",
      "0.9",
      "1"
    ],
    "when": {
      "kind": "now"
    },
    "env": "LARP_SHARPENING",
    "section": "picture"
  },
  {
    "key": "hud_placement",
    "label": "HUD placement",
    "about": "Experimental radar placement on native ultrawide output.",
    "choices": [
      "centered",
      "screen edges"
    ],
    "when": {
      "kind": "now"
    },
    "env": "LARP_HUD_PLACEMENT",
    "section": "picture"
  },
  {
    "key": "hud_scale",
    "label": "HUD scale",
    "about": "Experimental radar size, anchored at the bottom left.",
    "choices": [
      "50%",
      "75%",
      "100%",
      "125%",
      "150%"
    ],
    "when": {
      "kind": "now"
    },
    "env": "LARP_HUD_SCALE",
    "section": "picture"
  },
  {
    "key": "exposure",
    "label": "Exposure (EV)",
    "about": "Live brightness offset in EV for the finished picture (-2.0 to +2.0 EV). Works immediately without restarting.",
    "choices": [
      "-2.0",
      "-1.5",
      "-1.0",
      "-0.75",
      "-0.5",
      "-0.25",
      "0.0",
      "+0.25",
      "+0.5",
      "+0.75",
      "+1.0",
      "+1.5",
      "+2.0"
    ],
    "when": {
      "kind": "now"
    },
    "env": "LARP_EXPOSURE",
    "section": "picture"
  },
  {
    "key": "frame_generation",
    "label": "Frame generation",
    "about": "Pictures generated between the title's frames: one to five to each (2x to 6x; FSR and DittoSR make one). Needs DLSS, FSR or DittoSR upscaling.",
    "choices": [
      "off",
      "2x",
      "3x",
      "4x",
      "5x",
      "6x"
    ],
    "when": {
      "kind": "now"
    },
    "env": "LARP_FRAME_GENERATION",
    "section": "picture"
  },
  {
    "key": "frame_generator",
    "label": "Frame generator",
    "about": "What generates the pictures between the title's frames: NVIDIA DLSS frame generation, AMD FSR's, MVFG, the layer's own (any card, up to 6x), or DittoSR's (its ini's frame_gen=1). Each works with each upscaler.",
    "choices": [
      "dlss",
      "fsr",
      "mvfg",
      "ditto"
    ],
    "when": {
      "kind": "now"
    },
    "env": "LARP_FRAME_GENERATOR",
    "section": "picture"
  },
  {
    "key": "reflex",
    "label": "NVIDIA Reflex",
    "about": "The driver starts each frame's game tick as late as the card can take the frame, so what the pad does shows sooner. Boost also holds the card at its highest clock. NVIDIA cards.",
    "choices": [
      "off",
      "on",
      "boost"
    ],
    "when": {
      "kind": "now"
    },
    "env": "LARP_REFLEX",
    "section": "picture"
  },
  {
    "key": "texture_detail",
    "label": "Texture detail",
    "about": "Streamed textures one or two levels coarser than the title asks for, at every distance: each level down takes about three quarters off the nearest textures' memory on the card. For a card whose memory fills (the VRAM row of the panel, F9).",
    "choices": [
      "full",
      "1 level down",
      "2 levels down"
    ],
    "when": {
      "kind": "now"
    },
    "env": "LARP_TEXTURE_DETAIL",
    "section": "picture"
  },
  {
    "key": "nvapi_cvv",
    "label": "NVAPI CPU-Visible VRAM (CVV)",
    "about": "Opt-in NVIDIA NVAPI CPU-visible VRAM for NVIDIA GPUs with Resizable BAR / expanded BAR1 (> 256 MiB) when D3D12 GPU_UPLOAD is unavailable (e.g. RTX 20 Turing or Windows 10 / pre-24H2 RTX 30/40/50). Off by default; takes effect on next start.",
    "choices": [
      "off",
      "on"
    ],
    "when": {
      "kind": "start",
      "why": "host GPU upload buffers are chosen once at device startup"
    },
    "env": "LARP_CVV",
    "section": "picture"
  },
  {
    "key": "first_person",
    "label": "First-person view",
    "about": "The view from the character's eyes, on foot and driving (the title has it, no control of its reaches it). F7 switches it too. Game build 1.0.2.1 only.",
    "choices": [
      "off",
      "on"
    ],
    "when": {
      "kind": "now"
    },
    "env": "LARP_FIRST_PERSON",
    "section": "picture"
  },
  {
    "key": "scaling_mode",
    "label": "Render scale (title's)",
    "about": "The title's own render size as a part of the output size; while DLSS or FSR upscales its size is used instead.",
    "choices": [
      "1/1",
      "1/2",
      "2/3",
      "3/4",
      "4/5",
      "5/6",
      "7/8",
      "9/10",
      "11/12",
      "14/15",
      "29/30"
    ],
    "when": {
      "kind": "reset"
    },
    "env": null,
    "section": "picture"
  },
  {
    "key": "taa",
    "label": "Temporal anti-aliasing",
    "about": "The title's temporal anti-aliasing: 0 turns it off, above 0 on. Under DLSS, FSR and DittoSR the title already runs its FidelityFX path instead of its own TAA2 pass, so leave it at default (the title's own value).",
    "choices": [
      "0",
      "1",
      "2"
    ],
    "when": {
      "kind": "reset"
    },
    "env": null,
    "section": "picture"
  },
  {
    "key": "motion_blur",
    "label": "Motion blur",
    "about": "The title's motion blur.",
    "choices": [
      "off",
      "on"
    ],
    "when": {
      "kind": "reset"
    },
    "env": null,
    "section": "picture"
  },
  {
    "key": "motion_blur_limit",
    "label": "Motion blur limit",
    "about": "Longest blur, the limit of the motion blur's length (the title's default is 16).",
    "choices": [
      "4",
      "8",
      "12",
      "16",
      "24",
      "32"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "picture"
  },
  {
    "key": "motion_blur_scale",
    "label": "Motion blur scale",
    "about": "Strength of the motion blur, a factor on its length (the title's default is 1).",
    "choices": [
      "0.25",
      "0.5",
      "0.75",
      "1",
      "1.5",
      "2"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "picture"
  },
  {
    "key": "gamma",
    "label": "Gamma",
    "about": "The picture's gamma, 2.4 at the title's default of 15 (gamma x 0.0533 + 1.6).",
    "choices": [
      "0",
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "7",
      "8",
      "9",
      "10",
      "11",
      "12",
      "13",
      "14",
      "15",
      "16",
      "17",
      "18",
      "19",
      "20",
      "21",
      "22",
      "23",
      "24",
      "25",
      "26",
      "27",
      "28",
      "29",
      "30"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "picture"
  },
  {
    "key": "sync_interval",
    "label": "Sync interval",
    "about": "Display refreshes a frame; it sets the frame rate only while the frame-rate cap is 0.",
    "choices": [
      "1",
      "2",
      "3",
      "4"
    ],
    "when": {
      "kind": "reset"
    },
    "env": null,
    "section": "picture"
  },
  {
    "key": "desired_fps",
    "label": "Desired frame rate",
    "about": "A frame rate the title keeps beside the cap; no reader of it was found.",
    "choices": [
      "30",
      "40",
      "60"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "directional_shadow_quality",
    "label": "Sun shadow quality",
    "about": "Quality of the sun's shadows.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "reset"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "global_illumination_quality",
    "label": "Global illumination quality",
    "about": "Quality of the global illumination.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "reset"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "graphics_quality_preset",
    "label": "Graphics quality preset",
    "about": "The title's graphics preset number; no reader of it was found.",
    "choices": [
      "0",
      "1",
      "2",
      "3"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "lighting_quality",
    "label": "Lighting quality",
    "about": "Quality of the lighting.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "local_shadow_quality",
    "label": "Local shadow quality",
    "about": "Quality of the shadows of local lights.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "reset"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "mirror_quality",
    "label": "Mirror quality",
    "about": "Quality of mirror reflections.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "reset"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "particle_quality",
    "label": "Particle quality",
    "about": "Quality of particles.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "reflection_quality",
    "label": "Reflection quality",
    "about": "Quality of reflections.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "reset"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "subsurface_scatter_quality",
    "label": "Subsurface scattering",
    "about": "Quality of subsurface scattering (skin and the like).",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "reset"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "tessellation",
    "label": "Tessellation",
    "about": "Tessellation level.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "texture_quality",
    "label": "Texture quality",
    "about": "Texture quality; no reader of it was found.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "volumetrics_quality",
    "label": "Volumetrics quality",
    "about": "Quality of volumetric effects (fog, light shafts).",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "water_quality",
    "label": "Water quality",
    "about": "Quality of water.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "async_compute_enabled",
    "label": "Asynchronous compute",
    "about": "Lets the title run work on its asynchronous compute queue.",
    "choices": [
      "off",
      "on"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "alpha_transmission",
    "label": "Light through thin surfaces",
    "about": "Quality of light through thin surfaces (leaves, cloth).",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "bvh_quality",
    "label": "Ray-tracing structure quality",
    "about": "Quality of the ray-tracing structures.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "damage_models_enabled",
    "label": "Damage models",
    "about": "Damage models of vehicles and objects.",
    "choices": [
      "off",
      "on"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "decal_quality",
    "label": "Decal quality",
    "about": "Quality of decals.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "decoration_texture_shift",
    "label": "Decoration texture shift",
    "about": "Resolution of decoration textures, as a power-of-two shift down.",
    "choices": [
      "0",
      "1",
      "2",
      "3"
    ],
    "when": {
      "kind": "reset"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "deepsurface_quality",
    "label": "Deep surface quality",
    "about": "Quality of deep surfaces (snow, mud, sand that deforms).",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "reset"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "directional_screen_space_shadow_quality",
    "label": "Sun screen-space shadows",
    "about": "Quality of the sun's screen-space shadows.",
    "choices": [
      "0",
      "1",
      "2",
      "3"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "fur_display_quality",
    "label": "Fur display quality",
    "about": "Quality of fur.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "grass_lod",
    "label": "Grass detail distance",
    "about": "Distance scale of grass detail.",
    "choices": [
      "0.25",
      "0.5",
      "0.75",
      "1",
      "1.5",
      "2",
      "4"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "hair_gpu_memory_budget",
    "label": "Hair memory budget",
    "about": "Memory budget of hair on the card.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "hair_simulation_quality",
    "label": "Hair simulation quality",
    "about": "Quality of the hair simulation.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "object_detail_distance",
    "label": "Object detail distance",
    "about": "Distance scale of object detail.",
    "choices": [
      "0.25",
      "0.5",
      "0.75",
      "1",
      "1.5",
      "2",
      "4"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "texture_distance_all",
    "label": "Texture distance, all",
    "about": "Texture detail distance scale, all textures.",
    "choices": [
      "0.25",
      "0.5",
      "0.75",
      "1",
      "1.5",
      "2",
      "4"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "texture_distance_high_mat",
    "label": "Texture distance, high mat.",
    "about": "Texture detail distance scale, high-detail materials.",
    "choices": [
      "0.0625",
      "0.125",
      "0.1875",
      "0.25",
      "0.375",
      "0.5",
      "1"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "texture_distance_medium_mat",
    "label": "Texture distance, medium mat.",
    "about": "Texture detail distance scale, medium-detail materials.",
    "choices": [
      "0.125",
      "0.25",
      "0.375",
      "0.5",
      "0.75",
      "1",
      "2"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "texture_distance_low_mat",
    "label": "Texture distance, low mat.",
    "about": "Texture detail distance scale, low-detail materials.",
    "choices": [
      "0.25",
      "0.5",
      "0.75",
      "1",
      "1.5",
      "2",
      "4"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "texture_distance_buildings",
    "label": "Texture distance, buildings",
    "about": "Texture detail distance scale, buildings.",
    "choices": [
      "0.25",
      "0.5",
      "0.75",
      "1",
      "1.5",
      "2",
      "4"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "texture_distance_objects",
    "label": "Texture distance, objects",
    "about": "Texture detail distance scale, objects.",
    "choices": [
      "0.25",
      "0.5",
      "0.75",
      "1",
      "1.5",
      "2",
      "4"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "texture_distance_hd_models",
    "label": "Texture distance, HD models",
    "about": "Texture detail distance scale, high-detail models.",
    "choices": [
      "0.25",
      "0.5",
      "0.75",
      "1",
      "1.5",
      "2",
      "4"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "texture_distance_lone_hd",
    "label": "Texture distance, lone HD",
    "about": "Texture detail distance scale, high-detail models without a parent.",
    "choices": [
      "0.25",
      "0.5",
      "0.75",
      "1",
      "1.5",
      "2",
      "4"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "texture_distance_distant",
    "label": "Texture distance, distant",
    "about": "Texture detail distance scale, distant models.",
    "choices": [
      "0.5",
      "1",
      "1.5",
      "2",
      "3",
      "4",
      "8"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "texture_distance_far_1",
    "label": "Texture distance, far 1",
    "about": "Texture detail distance scale, far models, level 1.",
    "choices": [
      "1",
      "2",
      "3",
      "4",
      "6",
      "8",
      "16"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "texture_distance_far_2",
    "label": "Texture distance, far 2",
    "about": "Texture detail distance scale, far models, level 2.",
    "choices": [
      "2",
      "4",
      "6",
      "8",
      "12",
      "16",
      "32"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "texture_distance_far_3",
    "label": "Texture distance, far 3",
    "about": "Texture detail distance scale, far models, level 3.",
    "choices": [
      "4",
      "8",
      "12",
      "16",
      "24",
      "32",
      "64"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "texture_distance_far_4",
    "label": "Texture distance, far 4",
    "about": "Texture detail distance scale, far models, level 4.",
    "choices": [
      "8",
      "16",
      "24",
      "32",
      "48",
      "64",
      "128"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "small_cull_threshold",
    "label": "Small object cull size",
    "about": "Size under which small objects are not drawn.",
    "choices": [
      "0",
      "0.5",
      "1",
      "2",
      "4"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "texture_upgrades_a_frame",
    "label": "Texture upgrades a frame",
    "about": "Texture detail upgrades the streamer makes a frame at most.",
    "choices": [
      "1",
      "2",
      "5",
      "10",
      "20",
      "40"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "texture_streaming_quality",
    "label": "Texture streaming quality",
    "about": "Quality of texture streaming.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "lens_flares_screen_res_div_exponent",
    "label": "Lens flare resolution shift",
    "about": "Resolution of lens flares, as a power-of-two division of the screen.",
    "choices": [
      "0",
      "1",
      "2",
      "3",
      "4"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "people_texture_limit",
    "label": "People texture limit",
    "about": "Highest texture quality of people.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "people_props_texture_limit",
    "label": "People props texture limit",
    "about": "Highest texture quality of people's props.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "pom_quality",
    "label": "Parallax occlusion quality",
    "about": "Quality of parallax occlusion mapping.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "rt_directional_shadows",
    "label": "Ray-traced sun shadows",
    "about": "Ray-traced shadows of the sun.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "rt_local_shadows",
    "label": "Ray-traced local shadows",
    "about": "Ray-traced shadows of local lights.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "rt_lod_light_shadows",
    "label": "Ray-traced distant lights",
    "about": "Ray-traced shadows of distant lights.",
    "choices": [
      "off",
      "on"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "rt_dynamic_shadows",
    "label": "Ray-traced moving shadows",
    "about": "Ray-traced shadows of moving objects.",
    "choices": [
      "off",
      "on"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "shadow_alpha_shadow_quality",
    "label": "See-through shadow quality",
    "about": "Quality of shadows of see-through surfaces.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "shadow_alpha_tinted_shadows",
    "label": "Tinted see-through shadows",
    "about": "Tinted shadows of see-through surfaces.",
    "choices": [
      "off",
      "on"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "shadow_grass_shadows",
    "label": "Grass shadows",
    "about": "Quality of grass shadows.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "shadow_long_shadows",
    "label": "Long shadows",
    "about": "Long shadows.",
    "choices": [
      "off",
      "on"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "shadow_particle_shadows",
    "label": "Particle shadows",
    "about": "Shadows of particles.",
    "choices": [
      "off",
      "on"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "shadow_soft_shadows",
    "label": "Soft shadows",
    "about": "Soft shadows.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "reset"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "sharpen_intensity",
    "label": "Sharpening strength (adv.)",
    "about": "A second sharpening strength, of the advanced part; no reader of it was found.",
    "choices": [
      "0",
      "0.25",
      "0.5",
      "0.75",
      "1",
      "1.25",
      "1.5",
      "2"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "ssro_sample_count",
    "label": "Screen-space samples",
    "about": "Samples of the screen-space reflection and occlusion.",
    "choices": [
      "1",
      "2",
      "4",
      "8"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "transfer_queues_enabled",
    "label": "Transfer queues",
    "about": "Lets the title use its transfer queues.",
    "choices": [
      "off",
      "on"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "tree_quality",
    "label": "Tree quality",
    "about": "Quality of trees.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "tree_tessellation_enabled",
    "label": "Tree tessellation",
    "about": "Tessellation of trees.",
    "choices": [
      "off",
      "on"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "imposter_quality",
    "label": "Imposter quality",
    "about": "Quality of imposters (flat stand-ins for distant objects).",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "vehicle_lod_bias",
    "label": "Vehicle detail bias",
    "about": "Detail bias of vehicles.",
    "choices": [
      "-1",
      "-0.5",
      "0",
      "0.5",
      "1"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "vehicle_texture_limit",
    "label": "Vehicle texture limit",
    "about": "Highest texture quality of vehicles.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "vehicle_hd_count",
    "label": "High-detail vehicles",
    "about": "Vehicles in high detail at once.",
    "choices": [
      "0",
      "1",
      "2",
      "3",
      "4",
      "6",
      "8"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "volumetrics_lighting_quality",
    "label": "Volumetric lighting quality",
    "about": "Quality of the lighting of volumetric effects.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "reset"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "volumetrics_raymarch_resolution_unclamped",
    "label": "Volumetric full resolution",
    "about": "Ray marching of volumetric effects at an unclamped resolution.",
    "choices": [
      "off",
      "on"
    ],
    "when": {
      "kind": "reset"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "water_lighting_quality",
    "label": "Water lighting quality",
    "about": "Quality of the lighting of water.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "reset"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "water_reflection_res_x",
    "label": "Water reflection width",
    "about": "Width of the water reflection.",
    "choices": [
      "256",
      "512",
      "1024",
      "2048"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "water_reflection_res_y",
    "label": "Water reflection height",
    "about": "Height of the water reflection.",
    "choices": [
      "128",
      "256",
      "512",
      "1024"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "water_reflection_ssr",
    "label": "Water screen-space reflection",
    "about": "Screen-space reflections on water.",
    "choices": [
      "off",
      "on"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "water_simulation_quality",
    "label": "Water simulation quality",
    "about": "Quality of the water simulation.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "reset"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "water_surface_wave_sim_quality",
    "label": "Water wave simulation",
    "about": "Quality of the water surface wave simulation.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "water_tessellation_quality",
    "label": "Water tessellation",
    "about": "Tessellation of water.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "weapon_texture_limit",
    "label": "Weapon texture limit",
    "about": "Highest texture quality of weapons.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "world_height_shadow_quality",
    "label": "Height-map shadow quality",
    "about": "Quality of the world height-map shadows.",
    "choices": [
      "0",
      "1",
      "2",
      "3"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "map_msaa",
    "label": "Map multisampling",
    "about": "Multisampling of the map.",
    "choices": [
      "off",
      "on"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "vrs_enabled",
    "label": "Variable-rate shading",
    "about": "Variable-rate shading.",
    "choices": [
      "off",
      "on"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "timecycle_quality",
    "label": "Time-of-day quality",
    "about": "Quality of the time-of-day effects.",
    "choices": [
      "low",
      "medium",
      "high",
      "ultra"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "texture_level_bias",
    "label": "Texture level bias",
    "about": "Texture level bias added by hand (below 0 sharper, above 0 blurrier).",
    "choices": [
      "-2",
      "-1",
      "-0.5",
      "0",
      "0.5",
      "1"
    ],
    "when": {
      "kind": "now"
    },
    "env": null,
    "section": "untested"
  },
  {
    "key": "keep_graphics_pipelines",
    "section": "layer",
    "label": "Keep warmed graphics pipelines",
    "about": "Keep warmed graphics pipelines resident in system RAM. Enable only on PCs with 64 GB or more of installed system RAM and sufficient commit headroom.",
    "choices": [
      "off",
      "on"
    ],
    "when": {
      "kind": "start",
      "why": "read at startup"
    },
    "env": "LARP_KEEP_GRAPHICS_PIPELINES"
  }
];

/** Chaves antigas que o LARP ainda lê como as atuais (antiga, atual). */
export const LARP_RENAMED_KEYS: [string, string][] = [["lod_scale", "object_detail_distance"], ["tex_lod_scale_global", "texture_distance_all"], ["tex_lod_scale_mat_high", "texture_distance_high_mat"], ["tex_lod_scale_mat_med", "texture_distance_medium_mat"], ["tex_lod_scale_mat_low", "texture_distance_low_mat"], ["tex_lod_scale_buildings", "texture_distance_buildings"], ["tex_lod_scale_objects", "texture_distance_objects"], ["tex_lod_scale_hd", "texture_distance_hd_models"], ["tex_lod_scale_orphan_hd", "texture_distance_lone_hd"], ["tex_lod_scale_lod", "texture_distance_distant"], ["tex_lod_scale_slod1", "texture_distance_far_1"], ["tex_lod_scale_slod2", "texture_distance_far_2"], ["tex_lod_scale_slod3", "texture_distance_far_3"], ["tex_lod_scale_slod4", "texture_distance_far_4"], ["max_tex_upgrades_per_frame", "texture_upgrades_a_frame"], ["decoration_resolution_shift", "decoration_texture_shift"], ["manual_mip_bias", "texture_level_bias"], ["ped_max_texture_quality", "people_texture_limit"], ["ped_prop_max_texture_quality", "people_props_texture_limit"], ["vehicle_max_texture_quality", "vehicle_texture_limit"], ["weapon_max_texture_quality", "weapon_texture_limit"]];

export const LARP_SETTINGS_BY_KEY: Record<string, LarpSettingDef> = Object.fromEntries(LARP_SETTINGS.map(s => [s.key, s]));
