/**
 * Ajustes do motor nativo do VIctory Bogdy, edição NVIDIA. Gerado por scripts/gen-deluxe-catalog.mjs do
 * settings.schema.json do pacote; não editar à mão. Fonte: GPL-3.0.
 */
import type { LarpSettingDef } from './catalog';

export const BOGDY_NVIDIA_SETTINGS_VERSION = '1.1.0';

export const BOGDY_NVIDIA_SETTINGS: LarpSettingDef[] = [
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
   "3840x1080",
   "3440x1440",
   "2560x1600",
   "2560x1440",
   "2560x1080",
   "2160x1440",
   "1920x1440",
   "1920x1200",
   "1920x1080",
   "1680x1050",
   "1664x936",
   "1280x800",
   "1280x720"
  ],
  "when": {
   "kind": "start",
   "why": "the title makes its window and back buffers at this size once, at start"
  },
  "env": "BOGDY_RESOLUTION"
 },
 {
  "key": "display_mode",
  "section": "picture",
  "label": "Window mode",
  "about": "Window or borderless full screen, at once and at every start. Alt+Enter also switches it while playing.",
  "choices": [
   "borderless",
   "windowed"
  ],
  "when": {
   "kind": "now"
  },
  "env": "BOGDY_DISPLAY_MODE"
 },
 {
  "key": "hdr",
  "section": "picture",
  "label": "HDR",
  "about": "HDR10. Windows' own HDR has to be on for that screen first.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "start",
   "why": "the title queries HDR capability once at startup"
  },
  "env": "BOGDY_HDR"
 },
 {
  "key": "hdr_paper_white",
  "section": "picture",
  "label": "HDR: menu brightness",
  "about": "With HDR on: how bright the menus and the HUD are, in nits. Raise it if they look dim, lower it if they glare. The game world stays as it is: Exposure is for that. Default 150. Changes at once.",
  "choices": [
   "80",
   "100",
   "150",
   "200",
   "250",
   "300",
   "400",
   "500"
  ],
  "when": {
   "kind": "now"
  },
  "env": "BOGDY_HDR_PAPER_WHITE"
 },
 {
  "key": "vsync",
  "section": "picture",
  "label": "VSync",
  "about": "Off: each picture is shown as soon as it is ready; best with FreeSync. On: no tearing, and no more pictures than the screen shows, generated ones too. Adaptive: on, but off while the game is slower than the screen.",
  "choices": [
   "off",
   "on",
   "adaptive"
  ],
  "when": {
   "kind": "now"
  },
  "env": "BOGDY_VSYNC"
 },
 {
  "key": "frame_rate",
  "section": "picture",
  "label": "Frame rate cap",
  "about": "The most frames a second the game itself makes. With frame generation 2x twice as many are shown: 60 here are 120 on the screen.",
  "choices": [
   "20",
   "25",
   "30",
   "35",
   "40",
   "45",
   "48",
   "50",
   "55",
   "60",
   "72",
   "75",
   "80",
   "90",
   "100",
   "116",
   "120",
   "138",
   "144",
   "158",
   "165",
   "180",
   "200",
   "224",
   "240",
   "unlimited"
  ],
  "when": {
   "kind": "now"
  },
  "env": "BOGDY_FRAME_RATE"
 },
 {
  "key": "sync_interval",
  "section": "picture",
  "label": "Sync interval",
  "about": "With VSync on: how many refreshes of the screen each picture stays for (2 at 60 Hz is 30 a second). Not with frame generation.",
  "choices": [
   "1",
   "2",
   "3",
   "4"
  ],
  "when": {
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "panel_scale",
  "section": "picture",
  "label": "Panels size",
  "about": "How large the panels and their letters are. The medium panel at 100 % is as tall as the screen takes; less makes it smaller. Applied at once.",
  "choices": [
   "50%",
   "60%",
   "70%",
   "75%",
   "80%",
   "90%",
   "100%",
   "110%",
   "120%",
   "125%",
   "130%",
   "140%",
   "150%",
   "200%",
   "250%"
  ],
  "when": {
   "kind": "now"
  },
  "env": "BOGDY_PANEL_SCALE"
 },
 {
  "key": "upscaler",
  "section": "picture",
  "label": "Upscaler",
  "about": "What enlarges the picture: NVIDIA DLSS (RTX cards), AMD FSR 3.1 or Intel XeSS (any card). Off: the game's own upscaler.",
  "choices": [
   "off",
   "dlss",
   "fsr",
   "xess"
  ],
  "when": {
   "kind": "now"
  },
  "env": "BOGDY_UPSCALER"
 },
 {
  "key": "upscaler_mode",
  "section": "picture",
  "label": "Upscaler quality",
  "about": "The size the picture is drawn at before it is enlarged. Native: not enlarged, the sharpest and the most work for the card. Ultra performance: the fastest and the least sharp.",
  "choices": [
   "native",
   "ultra quality",
   "quality",
   "balanced",
   "performance",
   "ultra performance"
  ],
  "when": {
   "kind": "now"
  },
  "env": "BOGDY_UPSCALER_SCALE"
 },
 {
  "key": "dlss_preset",
  "section": "picture",
  "label": "DLSS model",
  "about": "The DLSS model preset: K, J, M or L. Needs a recent DLSS file.",
  "choices": [
   "k",
   "j",
   "m",
   "l"
  ],
  "when": {
   "kind": "now"
  },
  "env": "BOGDY_DLSS_PRESET"
 },
 {
  "key": "scaling_mode",
  "section": "picture",
  "label": "Render scale (title's)",
  "about": "The game's own render size as a part of the output size, for its own upscaler. Lower is faster and softer. With DLSS, FSR or XeSS the upscaler quality sets the size.",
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
   "kind": "start",
   "why": "the title's upscaler is set up once, at start"
  },
  "env": null
 },
 {
  "key": "upscaler_sharpening",
  "section": "picture",
  "label": "Sharpen amount",
  "about": "Sharpening of the upscaled picture, under DLSS, FSR or XeSS. It does nothing with the game's own upscaler.",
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
  "env": "BOGDY_SHARPENING"
 },
 {
  "key": "frame_generation",
  "section": "picture",
  "label": "Frame generation",
  "about": "Pictures generated between the game's frames: 2x with FSR or XeSS; with DLSS up to 4x or 6x on RTX 50, 2x on RTX 40. Needs DLSS, FSR or XeSS as the upscaler.",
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
  "env": "BOGDY_FRAME_GENERATION"
 },
 {
  "key": "frame_generator",
  "section": "picture",
  "label": "Frame generator",
  "about": "Who makes the frames in between: NVIDIA DLSS (RTX 40 and 50), AMD FSR or Intel XeSS (2x on any card).",
  "choices": [
   "dlss",
   "fsr",
   "xess"
  ],
  "when": {
   "kind": "now"
  },
  "env": "BOGDY_FRAME_GENERATOR"
 },
 {
  "key": "neural_rendering",
  "section": "picture",
  "label": "Neural Rendering (DLSS 5)",
  "about": "NVIDIA's DLSS 5 over the finished picture. Its file comes with this version. Needs an RTX 50, a recent driver, and DLSS or FSR as the upscaler. Costs FPS and video memory. Off by default.",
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
  "label": "DLSS 5 resolution",
  "about": "The size DLSS 5 works at. Lower costs less and keeps less fine detail. Your resolution stays the same.",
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
  "env": "BOGDY_REFLEX"
 },
 {
  "key": "frame_warp",
  "section": "picture",
  "label": "NVIDIA Frame Warp",
  "about": "Just before each picture is shown, it is turned a little to where you are aiming, so a turn shows sooner. RTX cards. Its file comes with this version. It rests with FSR or XeSS frame generation. At 3840x2160 it can move the radar and the texts.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "now"
  },
  "env": "BOGDY_FRAME_WARP"
 },
 {
  "key": "frame_warp_reach",
  "section": "picture",
  "label": "Frame Warp reach",
  "about": "The most Frame Warp turns a picture. Up to 1.9° NVIDIA's warp stays clean; more follows fast turns further but can leave holes and grain at the edges of things.",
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
  "env": "BOGDY_FRAME_WARP_MAX_DEG"
 },
 {
  "key": "fps_mode",
  "section": "picture",
  "label": "FPS mode",
  "about": "On: 60% of people and cars; lamp shadows, reflections and mirrors at their lowest and tiny objects left out, in rows at default. Max: about 40%. Off (default): the game as set.",
  "choices": [
   "off",
   "on",
   "max"
  ],
  "when": {
   "kind": "start",
   "why": "FPS mode's options go in at the title's first apply"
  },
  "env": "BOGDY_FPS_MODE"
 },
 {
  "key": "object_detail_distance",
  "section": "untested",
  "label": "Object detail distance",
  "about": "Distance scale of object detail. Higher values load many more objects, which costs memory and speed. At 4 the game can close while a save loads; pick 2 or less if it does.",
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
  "key": "crowd_density",
  "section": "picture",
  "label": "Crowd density",
  "about": "How many people walk the streets and sit at benches and stalls, as a share of the title's own (0% to 150%). Fewer people take load off the CPU in busy streets. Applies at once to the people who come next; those already there stay until they leave. Game build b99f876b only.",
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
  "env": "BOGDY_CROWD_DENSITY"
 },
 {
  "key": "traffic_density",
  "section": "picture",
  "label": "Traffic density",
  "about": "How many vehicles drive the roads and stand parked, as a share of the title's own (0% to 150%). Fewer vehicles take load off the CPU in busy streets. Applies at once to the vehicles that come next; those already there stay until they leave. Game build b99f876b only.",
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
  "env": "BOGDY_TRAFFIC_DENSITY"
 },
 {
  "key": "texture_detail",
  "section": "picture",
  "label": "Texture quality",
  "about": "Streamed textures one or two levels coarser than the title asks for, at every distance (textures the title loads whole with their object, often close-up props and characters, keep every level): each level down takes about three quarters off the nearest textures' memory on the card. For a card whose memory fills (the VRAM row of the panel, F9).",
  "choices": [
   "full",
   "1 level down",
   "2 levels down"
  ],
  "when": {
   "kind": "now"
  },
  "env": "BOGDY_TEXTURE_DETAIL"
 },
 {
  "key": "nvapi_cvv",
  "section": "picture",
  "label": "NVAPI CPU-Visible VRAM (CVV)",
  "about": "Only for NVIDIA cards with Resizable BAR on. Lets the processor write straight into the card's memory through NVIDIA's driver where Windows doesn't offer that: on Windows older than 11 24H2, or for a card Windows leaves out, such as an RTX 20. Does nothing where Windows already offers it. Off by default; takes effect at the next start.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "start",
   "why": "the card's memory is taken once, at the start"
  },
  "env": "BOGDY_CVV"
 },
 {
  "key": "exposure",
  "section": "picture",
  "label": "Exposure",
  "about": "Brightens or darkens the picture, before the interface (-2 to +2 EV). +1 is twice the light. The title's own exposure stays. Applies live and saves without restarting. Works with HDR too.",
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
  "env": "BOGDY_EXPOSURE"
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
  "key": "taa",
  "section": "picture",
  "label": "Temporal anti-aliasing",
  "about": "The game's own temporal anti-aliasing. 0 turns it off, but only while the upscaler is off: under DLSS, FSR or XeSS the game's own value stays, because leaves would flicker without it.",
  "choices": [
   "0",
   "1",
   "2"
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
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "motion_blur_limit",
  "section": "picture",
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
  "env": null
 },
 {
  "key": "motion_blur_scale",
  "section": "picture",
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
  "env": null
 },
 {
  "key": "depth_of_field",
  "section": "picture",
  "label": "Depth of field",
  "about": "Off: no blur of what is nearer or farther than the focus.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "now"
  },
  "env": "BOGDY_DEPTH_OF_FIELD"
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
   "kind": "now"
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
  "key": "water_quality",
  "section": "untested",
  "label": "Water quality",
  "about": "Water as a whole. The game leaves this one unused and goes by \"Water lighting quality\" and \"Water simulation quality\": change those.",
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
  "key": "volumetrics_quality",
  "section": "untested",
  "label": "Volumetrics quality",
  "about": "Fog and light shafts as a whole. The game leaves this one unused and goes by \"Volumetric lighting quality\" and \"Volumetric ray marching quality\": change those.",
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
  "key": "tree_quality",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "vignette",
  "section": "picture",
  "label": "Vignette",
  "about": "Off: the picture's vignette is left out. Coloured edges that tell you something stay.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "now"
  },
  "env": "BOGDY_VIGNETTE"
 },
 {
  "key": "aim_vignette",
  "section": "picture",
  "label": "Aim and speed vignette",
  "about": "Off: no vignette when aiming or moving fast. Needs the title's b99f876b executable; another one is left as it is.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "start",
   "why": "the title's code is patched for it once, before it runs"
  },
  "env": "BOGDY_AIM_VIGNETTE"
 },
 {
  "key": "dark_edges",
  "section": "picture",
  "label": "Dark screen edges",
  "about": "Off: top, bottom and sides are not darkened.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "now"
  },
  "env": "BOGDY_DARK_EDGES"
 },
 {
  "key": "heat_haze",
  "section": "picture",
  "label": "Heat haze",
  "about": "Off: no shimmer of hot air over roads, fires and exhausts; the sky and the atmosphere stay as they are. Leaves out the heat haze alone (Lighting's Heap defrag and heat haze also skips the defrag). Counts at once.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "now"
  },
  "env": "BOGDY_HEAT_HAZE"
 },
 {
  "key": "ray_tracing",
  "section": "picture",
  "label": "Ray tracing",
  "about": "The title's light, shadows and reflections. Hardware: on the card's ray tracing cores. Software: in this build the same as hardware. Off: no scene structures are built, for weaker cards; the light estimate, reflection estimate and mirror light stand in. Takes effect at the next start.",
  "choices": [
   "hardware",
   "software",
   "off"
  ],
  "when": {
   "kind": "start",
   "why": "the title takes memory for what rays find when it loads it"
  },
  "env": "BOGDY_RAY_TRACING"
 },
 {
  "key": "ray_reconstruction",
  "section": "picture",
  "label": "Ray Reconstruction (DLSS)",
  "about": "On: DLSS Ray Reconstruction cleans up ray-traced reflections and lighting. NVIDIA RTX cards with DLSS upscaling and ray tracing on. Default off. Takes effect at the next start.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "now"
  },
  "env": "BOGDY_RR"
 },
 {
  "key": "reflection_quality",
  "section": "untested",
  "label": "Reflection quality",
  "about": "Quality of the game's reflections.",
  "choices": [
   "low",
   "medium",
   "high",
   "ultra"
  ],
  "when": {
   "kind": "start",
   "why": "a crash was reported after changing reflections during play"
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
   "high",
   "ultra"
  ],
  "when": {
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "rt_directional_shadows",
  "section": "untested",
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
   "kind": "start",
   "why": "the title makes the scene they are traced in once, at start"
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
  "key": "first_person",
  "section": "picture",
  "label": "First-person view",
  "about": "The view from the character's eyes, on foot and driving (the title has it, no control of its reaches it). F7 switches it too. Game build b99f876b only.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "now"
  },
  "env": "BOGDY_FIRST_PERSON"
 },
 {
  "key": "first_person_fov",
  "section": "picture",
  "label": "First-person FOV on foot",
  "about": "Base horizontal field of view at 16:9, through the character's eyes on foot. Zoom still works. 84 is about the game's own.",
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
  "key": "hud_placement",
  "section": "picture",
  "label": "HUD placement",
  "about": "On a screen wider than 16:9: the radar at the edge of the screen, or beside the middle, nearer to your eyes. The rest of the HUD stays at the edges.",
  "choices": [
   "centered",
   "screen edges"
  ],
  "when": {
   "kind": "now"
  },
  "env": "BOGDY_HUD_PLACEMENT"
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
  "env": "BOGDY_HUD_SCALE"
 },
 {
  "key": "skip_intro",
  "section": "picture",
  "label": "Skip intro videos",
  "about": "Skips the movies that play once (logos, intros), or all movies including the looping menu ones.",
  "choices": [
   "off",
   "on",
   "all"
  ],
  "when": {
   "kind": "now"
  },
  "env": "BOGDY_SKIP_INTRO"
 },
 {
  "key": "discord_presence",
  "section": "picture",
  "label": "Discord Rich Presence",
  "about": "Shows on your Discord profile that you play NVIDIA V1.1. It speaks only to the Discord app on this PC.",
  "choices": [
   "off",
   "on"
  ],
  "when": {
   "kind": "now"
  },
  "env": "BOGDY_DISCORD_PRESENCE"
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
  "key": "async_compute_enabled",
  "section": "untested",
  "label": "Asynchronous compute",
  "about": "Lets the game work on its asynchronous compute queue. Does something only with Recording threads at the game's 5: with more, as Bogdy sets it, the queue stays off.",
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
  "key": "alpha_transmission",
  "section": "untested",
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
  "key": "grass_lod",
  "section": "untested",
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
  "key": "texture_distance_high_mat",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "texture_distance_medium_mat",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "texture_distance_low_mat",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "texture_distance_buildings",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "texture_distance_objects",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "texture_distance_hd_models",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "texture_distance_lone_hd",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "texture_distance_distant",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "texture_distance_far_1",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "texture_distance_far_2",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "texture_distance_far_3",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "texture_distance_far_4",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "small_cull_threshold",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "lens_flares_screen_res_div_exponent",
  "section": "untested",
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
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "sharpen_intensity",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "ssro_sample_count",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "transfer_queues_enabled",
  "section": "untested",
  "label": "Transfer queues",
  "about": "Lets the title use its transfer queues.",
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
  "key": "tree_tessellation_enabled",
  "section": "untested",
  "label": "Tree tessellation",
  "about": "Tessellation of trees.",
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
  "key": "imposter_quality",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "vehicle_lod_bias",
  "section": "untested",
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
   "kind": "now"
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
   "kind": "now"
  },
  "env": null
 },
 {
  "key": "water_reflection_res_x",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "water_reflection_res_y",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "water_reflection_ssr",
  "section": "untested",
  "label": "Water screen-space reflection",
  "about": "Screen-space reflections on water.",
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
  "key": "water_tessellation_quality",
  "section": "untested",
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
  "env": null
 },
 {
  "key": "world_height_shadow_quality",
  "section": "untested",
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
  "key": "vrs_enabled",
  "section": "untested",
  "label": "Variable-rate shading",
  "about": "Variable-rate shading, the console's way to draw parts of the picture coarser. It does nothing on a PC yet: every pixel is shaded.",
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
  "key": "texture_level_bias",
  "section": "untested",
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
  "env": null
 }
];
