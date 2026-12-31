/**
 * Ajustes do Suspect Nativo (settings.ini). Gerado por scripts/gen-suspect-catalog.mjs do native_settings.rs do launcher
 * dele; não editar à mão. Fonte: GPL-3.0.
 */
import type { LarpSettingDef } from './catalog';

export const SUSPECT_NATIVE_VERSION = '3.2.0';

export const SUSPECT_NATIVE_SETTINGS: LarpSettingDef[] = [
 {
  "key": "resolution",
  "section": "picture",
  "label": "Resolution",
  "about": "Output size the title renders at: its window, its back buffers and the targets sized from the output (the render size is a part of it).",
  "choices": [
   "5120x2160",
   "5120x1440",
   "3840x2400",
   "3840x2160",
   "3840x1600",
   "3840x1200",
   "3840x1080",
   "3440x1440",
   "2560x1600",
   "2560x1440",
   "2560x1080",
   "1920x1200",
   "1920x1080",
   "1680x1050",
   "1664x936",
   "1280x800",
   "1280x720"
  ],
  "when": {
   "kind": "start"
  },
  "env": null
 },
 {
  "key": "display_mode",
  "section": "picture",
  "label": "Window mode",
  "about": "Borderless: fills the whole monitor with Direct Flip and instant Alt+Tab (default). Windowed: standard movable window with a frame. Alt+Enter toggles while playing.",
  "choices": [
   "borderless",
   "windowed"
  ],
  "when": {
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "frame_rate",
  "section": "picture",
  "label": "Frame-rate cap",
  "about": "Frames a second the title aims for: the frame interval it asks for and the least step of its game clock.",
  "choices": [
   "20",
   "30",
   "40",
   "60",
   "116",
   "120",
   "138",
   "144",
   "158",
   "165",
   "224",
   "240",
   "unlimited"
  ],
  "when": {
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "sync_interval",
  "section": "picture",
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
  "env": null
 },
 {
  "key": "hdr",
  "section": "picture",
  "label": "HDR10",
  "about": "HDR10 output (BT.2020 PQ). Requires Windows HDR turned on for your display; falls back cleanly to SDR otherwise.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "start"
  },
  "env": null
 },
 {
  "key": "upscaler",
  "section": "picture",
  "label": "Upscaler",
  "about": "What upscales the picture: NVIDIA DLSS, AMD FSR (FSR 4 on the AMD cards that have it, else FSR 3.1) or DittoSR (its folder dittosr beside larp.exe, or LARP_DITTOSR_PATH), in place of the title's own, which renders at two thirds of the output size (off).",
  "choices": [
   "off",
   "dlss",
   "fsr"
  ],
  "when": {
   "kind": "reset"
  },
  "env": null
 },
 {
  "key": "upscaler_mode",
  "section": "picture",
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
  "env": null
 },
 {
  "key": "upscaler_sharpening",
  "section": "picture",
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
  "env": null
 },
 {
  "key": "upscaler_sharpener",
  "section": "picture",
  "label": "Sharpening filter",
  "about": "RCAS (default) or NIS with DLSS and FSR. CAS requires DLSS. Switches live.",
  "choices": [
   "rcas",
   "cas",
   "nis"
  ],
  "when": {
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "ray_reconstruction",
  "section": "picture",
  "label": "Ray Reconstruction",
  "about": "Use DLSS to denoise ray-traced reflections and shadows. Requires nvngx_dlssd.dll. The title's spatial filters are configured at startup.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "dlss_preset",
  "section": "picture",
  "label": "DLSS preset",
  "about": "DLSS's model preset: K (default), J, L or M. NVIDIA cards.",
  "choices": [
   "k",
   "j",
   "m",
   "l"
  ],
  "when": {
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "frame_generation",
  "section": "picture",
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
  "env": null
 },
 {
  "key": "frame_generator",
  "section": "picture",
  "label": "Frame generator",
  "about": "What generates the pictures between the title's frames: NVIDIA DLSS frame generation, AMD FSR's, MVFG, the layer's own (any card, up to 6x), or DittoSR's (its ini's frame_gen=1). Each works with each upscaler.",
  "choices": [
   "dlss",
   "fsr",
   "xess",
   "mvfg"
  ],
  "when": {
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "reflex",
  "section": "picture",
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
  "env": null
 },
 {
  "key": "frame_warp",
  "section": "picture",
  "label": "Reflex 2 Frame Warp",
  "about": "Experimental. Warps the 3D view to your aim. RTX, nvngx_latewarp.dll and an upscaler. Alone or with DLSS FG, not FSR/XeSS FG. Off by default.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "frame_warp_reach",
  "section": "picture",
  "label": "Frame Warp reach",
  "about": "Degrees Frame Warp may turn a frame (less in 3rd person, vehicles, low FPS). Above 1.9 leaves NGX's cleanest kernel: more edge smear.",
  "choices": [
   "1.0°",
   "1.5°",
   "1.9°",
   "2.5°",
   "3.0°",
   "4.0°"
  ],
  "when": {
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "neural_rendering",
  "section": "picture",
  "label": "Neural Rendering (DLSS 5)",
  "about": "Off by default. Native Windows + upscaler. Get Runtimes in System. RTX 50 uses NVIDIA-signed NGX. RTX 20/30/40 uses hash-pinned openNR.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "neural_rendering_scale",
  "section": "picture",
  "label": "Neural Rendering resolution",
  "about": "Sets the model resolution. Lower settings reduce GPU work and fine detail. The display resolution stays the same.",
  "choices": [
   "100%",
   "75%",
   "50%"
  ],
  "when": {
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "texture_detail",
  "section": "picture",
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
  "env": null
 },
 {
  "key": "object_detail_distance",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "texture_distance_all",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "reflection_quality",
  "section": "untested",
  "label": "Reflection quality",
  "about": "Quality of reflections.",
  "choices": [
   "low",
   "medium",
   "high",
   "ultra"
  ],
  "when": {
   "kind": "start"
  },
  "env": null
 },
 {
  "key": "mirror_quality",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "water_lighting_quality",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "water_simulation_quality",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "volumetrics_lighting_quality",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "directional_shadow_quality",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "local_shadow_quality",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "shadow_soft_shadows",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "shadow_grass_shadows",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "ray_tracing",
  "section": "picture",
  "label": "Ray tracing preset",
  "about": "Off: the title's ray-traced shadows at their lowest. Lite: sun shadows medium, the rest low. Both refit moving objects every other frame. Full: the title's own (default).",
  "choices": [
   "hardware",
   "software",
   "off"
  ],
  "when": {
   "kind": "start"
  },
  "env": null
 },
 {
  "key": "rt_local_shadows",
  "section": "untested",
  "label": "Ray-traced local shadows",
  "about": "Ray-traced shadows of local lights.",
  "choices": [
   "low",
   "medium",
   "high",
   "ultra"
  ],
  "when": {
   "kind": "start"
  },
  "env": null
 },
 {
  "key": "rt_directional_shadows",
  "section": "untested",
  "label": "Ray-traced sun shadows",
  "about": "Ray-traced shadows of the sun.",
  "choices": [
   "low"
  ],
  "when": {
   "kind": "start"
  },
  "env": null
 },
 {
  "key": "rt_lod_light_shadows",
  "section": "untested",
  "label": "Ray-traced distant lights",
  "about": "Ray-traced shadows of distant lights.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "rt_dynamic_shadows",
  "section": "untested",
  "label": "Ray-traced moving shadows",
  "about": "Ray-traced shadows of moving objects.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "global_illumination_quality",
  "section": "untested",
  "label": "Global illumination quality",
  "about": "Quality of the global illumination.",
  "choices": [
   "low",
   "medium",
   "high"
  ],
  "when": {
   "kind": "reset"
  },
  "env": null
 },
 {
  "key": "bvh_quality",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "scaling_mode",
  "section": "picture",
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
   "kind": "start"
  },
  "env": null
 },
 {
  "key": "taa",
  "section": "picture",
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
  "env": null
 },
 {
  "key": "exposure",
  "section": "picture",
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
  "env": null
 },
 {
  "key": "gamma",
  "section": "picture",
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
  "env": null
 },
 {
  "key": "hud_placement",
  "section": "picture",
  "label": "HUD placement",
  "about": "Experimental radar placement on native ultrawide output.",
  "choices": [
   "centered",
   "screen edges"
  ],
  "when": {
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "hud_scale",
  "section": "picture",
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
  "env": null
 },
 {
  "key": "motion_blur",
  "section": "picture",
  "label": "Motion blur",
  "about": "The title's motion blur.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "reset"
  },
  "env": null
 },
 {
  "key": "depth_of_field",
  "section": "picture",
  "label": "Depth of field",
  "about": "Experimental. Off: no depth-of-field blur, everything stays in focus.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "vignette",
  "section": "picture",
  "label": "Vignette",
  "about": "Experimental. Off: the corners of the picture are not darkened (the final pass runs a little slower).",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "aim_vignette",
  "section": "picture",
  "label": "Aim and speed vignette",
  "about": "Experimental, game build 1.0.2.1 only. Off: no dark vignette when aiming or moving fast; the exposure then stays as it is too.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "start"
  },
  "env": null
 },
 {
  "key": "dark_edges",
  "section": "picture",
  "label": "Dark screen edges",
  "about": "Experimental, partial: if square blocks show, turn it back on. Off: the top, bottom and sides are not darkened.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "heat_haze",
  "section": "picture",
  "label": "Heat haze",
  "about": "Experimental. Off: skips heat shimmer distortion while keeping sky and atmosphere intact.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "first_person",
  "section": "picture",
  "label": "First-person view",
  "about": "The view from the character's eyes, on foot and driving (the title has it, no control of its reaches it). F7 switches it too. Game build 1.0.2.1 only.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "first_person_fov",
  "section": "picture",
  "label": "First-person FOV",
  "about": "Base horizontal field of view at 16:9. Zoom still works.",
  "choices": [
   "70",
   "71",
   "72",
   "73",
   "74",
   "75",
   "76",
   "77",
   "78",
   "79",
   "80",
   "81",
   "82",
   "83",
   "84",
   "85",
   "86",
   "87",
   "88",
   "89",
   "90",
   "91",
   "92",
   "93",
   "94",
   "95",
   "96",
   "97",
   "98",
   "99",
   "100",
   "101",
   "102",
   "103",
   "104",
   "105",
   "106",
   "107",
   "108",
   "109",
   "110",
   "111",
   "112",
   "113",
   "114",
   "115",
   "116",
   "117",
   "118",
   "119",
   "120"
  ],
  "when": {
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "lighting_quality",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "particle_quality",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "tessellation",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "subsurface_scatter_quality",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "decal_quality",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "hair_simulation_quality",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "pom_quality",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "texture_streaming_quality",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "deepsurface_quality",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "fur_display_quality",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "hair_gpu_memory_budget",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "damage_models_enabled",
  "section": "untested",
  "label": "Damage models",
  "about": "Damage models of vehicles and objects.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "decoration_texture_shift",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "texture_upgrades_a_frame",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "people_texture_limit",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "people_props_texture_limit",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "vehicle_texture_limit",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "weapon_texture_limit",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "vehicle_hd_count",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "shadow_alpha_shadow_quality",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "shadow_alpha_tinted_shadows",
  "section": "untested",
  "label": "Tinted see-through shadows",
  "about": "Tinted shadows of see-through surfaces.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "shadow_long_shadows",
  "section": "untested",
  "label": "Long shadows",
  "about": "Long shadows.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "shadow_particle_shadows",
  "section": "untested",
  "label": "Particle shadows",
  "about": "Shadows of particles.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "water_surface_wave_sim_quality",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "volumetrics_raymarch_resolution_unclamped",
  "section": "untested",
  "label": "Volumetric full resolution",
  "about": "Ray marching of volumetric effects at an unclamped resolution.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "reset"
  },
  "env": null
 },
 {
  "key": "map_msaa",
  "section": "untested",
  "label": "Map multisampling",
  "about": "Multisampling of the map.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "timecycle_quality",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "directional_screen_space_shadow_quality",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "async_compute_enabled",
  "section": "untested",
  "label": "Asynchronous compute",
  "about": "Lets the title run work on its asynchronous compute queue.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "crowd_density",
  "section": "picture",
  "label": "Crowd density",
  "about": "Scales ambient pedestrian and scenario spawn density live (0% to 150%) to cut CPU AI and draw load (1.0.2.1).",
  "choices": [
   "0%",
   "10%",
   "25%",
   "40%",
   "50%",
   "65%",
   "75%",
   "85%",
   "100%",
   "125%",
   "150%"
  ],
  "when": {
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "traffic_density",
  "section": "picture",
  "label": "Traffic density",
  "about": "Scales road and parked vehicle spawn density live (0% to 150%) to cut CPU simulation and draw load (1.0.2.1).",
  "choices": [
   "0%",
   "10%",
   "25%",
   "40%",
   "50%",
   "65%",
   "75%",
   "85%",
   "100%",
   "125%",
   "150%"
  ],
  "when": {
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "nvapi_cvv",
  "section": "picture",
  "label": "NVAPI CPU-Visible VRAM (CVV)",
  "about": "Opt-in NVIDIA NVAPI CPU-visible VRAM for NVIDIA GPUs with Resizable BAR / expanded BAR1 (> 256 MiB) when D3D12 GPU_UPLOAD is unavailable (e.g. RTX 20 Turing or Windows 10 / pre-24H2 RTX 30/40/50). Off by default; takes effect on next start.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "start"
  },
  "env": null
 },
 {
  "key": "skip_intro",
  "section": "picture",
  "label": "Skip intro videos",
  "about": "The opening videos at start end at once and the game goes straight on: the boot video, or the videos named in VICTORY_SKIP_INTRO_LIST. Videos in the game (TV, phone, cutscenes) always play.",
  "choices": [
   "off",
   "on",
   "all"
  ],
  "when": {
   "kind": "now"
  },
  "env": null
 }
];
