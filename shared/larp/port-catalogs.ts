/**
 * Opções do menu F10 dos ports que não são o LARP City, lidas do settings.rs de cada um na tag indicada.
 * Texto: a opção é igual à do catálogo base (catalog.ts). Objeto: só esse port a tem, ou a tem com outros valores.
 * Gerado por scripts/gen-port-catalogs.mjs; não editar à mão. Fontes: GPL-3.0.
 */
import type { LarpSettingDef } from './catalog';

export interface PortCatalog {
  version: string;
  /** O port usa os nomes atuais do LARP (texture_distance_all…); senão, os antigos (tex_lod_scale_global…). */
  currentNames: boolean;
  items: (string | LarpSettingDef)[];
}

export const PORT_CATALOGS: Record<'vodka' | 'vodka-rdna' | 'clancy' | 'bogdy' | 'tequila' | 'mandy' | 'darner', PortCatalog> = {
 "vodka": {
  "version": "1.1.2",
  "currentNames": false,
  "items": [
   {
    "key": "resolution",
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
     "2880x1920",
     "2880x1800",
     "2560x1600",
     "2560x1440",
     "2560x1080",
     "2160x1440",
     "1920x1200",
     "1920x1080",
     "1680x1050",
     "1664x936",
     "1600x1200",
     "1600x900",
     "1440x1080",
     "1440x900",
     "1280x960",
     "1280x800",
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
    "key": "display_mode",
    "label": "Window mode",
    "about": "Borderless: fills the whole monitor with Direct Flip and instant Alt+Tab (default). Windowed: standard movable window with a frame. Alt+Enter toggles while playing.",
    "choices": [
     "borderless",
     "windowed"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_DISPLAY_MODE",
    "section": "picture"
   },
   {
    "key": "hdr",
    "label": "HDR10",
    "about": "HDR10 output (BT.2020 PQ). Requires Windows HDR turned on for your display; falls back cleanly to SDR otherwise.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title queries HDR capability once at startup"
    },
    "env": "LARP_HDR",
    "section": "picture"
   },
   {
    "key": "hdr_peak_brightness",
    "label": "HDR peak brightness",
    "about": "Brightest highlights in HDR, in nits. Set it to your display's peak brightness. The game's default is 1000.",
    "choices": [
     "400",
     "500",
     "600",
     "700",
     "800",
     "900",
     "1000",
     "1100",
     "1200",
     "1300",
     "1400",
     "1500",
     "1600",
     "1700",
     "1800",
     "1900",
     "2000",
     "2500",
     "3000",
     "4000"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "hdr_black_level",
    "label": "HDR black level",
    "about": "How dark the shadows get in HDR. Lower gives deeper blacks. The game's default is 50.",
    "choices": [
     "0",
     "5",
     "10",
     "15",
     "20",
     "25",
     "30",
     "35",
     "40",
     "45",
     "50",
     "55",
     "60",
     "65",
     "70",
     "75",
     "80",
     "85",
     "90",
     "95",
     "100"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "hdr_brightness",
    "label": "HDR brightness",
    "about": "Overall brightness of the picture in HDR. Highlights stay under the peak brightness. The game's default is 50.",
    "choices": [
     "0",
     "5",
     "10",
     "15",
     "20",
     "25",
     "30",
     "35",
     "40",
     "45",
     "50",
     "55",
     "60",
     "65",
     "70",
     "75",
     "80",
     "85",
     "90",
     "95",
     "100"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "hdr_paper_white",
    "label": "HDR HUD brightness",
    "about": "Brightness of the HUD, the game's menus and the performance and settings overlays in HDR, in nits. The default is 150.",
    "choices": [
     "80",
     "100",
     "120",
     "150",
     "180",
     "203",
     "250",
     "300",
     "400",
     "500"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_HDR_PAPER_WHITE",
    "section": "picture"
   },
   {
    "key": "frame_rate",
    "label": "Frame-rate cap",
    "about": "Frames a second the title aims for: the frame interval it asks for and the least step of its game clock.",
    "choices": [
     "20",
     "25",
     "30",
     "40",
     "60",
     "120"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_FRAME_RATE",
    "section": "picture"
   },
   {
    "key": "frame_pacing",
    "label": "Smooth frame pacing",
    "about": "Keeps frames evenly spaced when the game runs below the frame rate limit. May add a little input delay.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_FRAME_PACING",
    "section": "picture"
   },
   {
    "key": "upscaler",
    "label": "Upscaler",
    "about": "Game Default (TAAU) uses the game's upscaler. At 1920x1080 it renders at 1280x720. Select DLSS, FSR or XeSS to change the render scale.",
    "choices": [
     "off",
     "dlss",
     "fsr",
     "xess"
    ],
    "when": {
     "kind": "reset"
    },
    "env": "LARP_UPSCALER",
    "section": "picture"
   },
   "upscaler_mode",
   "upscaler_sharpening",
   {
    "key": "upscaler_sharpener",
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
    "env": "LARP_SHARPENER",
    "section": "picture"
   },
   {
    "key": "ray_reconstruction",
    "label": "Ray Reconstruction",
    "about": "Use DLSS to denoise ray-traced reflections and shadows. Requires nvngx_dlssd.dll. The title's spatial filters are configured at startup.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_RR",
    "section": "picture"
   },
   {
    "key": "raw_reflections",
    "label": "Raw reflections",
    "about": "Sharper, fuller reflections: the title hands them on unfiltered and Ray Reconstruction cleans them. Costs GPU time. Needs DLSS with ray_reconstruction on at the start; both stay on while they run.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title is patched for it at the start"
    },
    "env": "LARP_RR_RAW",
    "section": "picture"
   },
   {
    "key": "neural_rendering",
    "label": "Neural Rendering (DLSS 5)",
    "about": "Off by default. Native Windows + upscaler. Get Runtimes in System. RTX 50 uses NVIDIA-signed NGX. RTX 20/30/40 uses hash-pinned openNR.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "neural_rendering_scale",
    "label": "Neural Rendering resolution",
    "about": "Sets the model resolution. Lower settings reduce GPU work and fine detail. The display resolution stays the same.",
    "choices": [
     "100%",
     "75%",
     "50%",
     "25%"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "neural_rendering_passes",
    "label": "Neural Rendering passes",
    "about": "Extra passes cost GPU time and VRAM. Cards with 8 GB or low available memory run at 1x even when you choose 2x or 3x.",
    "choices": [
     "1x",
     "2x",
     "3x"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "neural_rendering_style",
    "label": "Neural Rendering style",
    "about": "Natural keeps the game's exposure and colours. Standard and cinematic add stronger contrast and shadow darkening.",
    "choices": [
     "natural",
     "standard",
     "cinematic"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "neural_rendering_strength",
    "label": "Neural Rendering strength",
    "about": "Blends the neural picture with the game's own picture in linear light. Lower values keep more of the original lighting.",
    "choices": [
     "100%",
     "80%",
     "60%",
     "40%",
     "20%"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "neural_rendering_detail",
    "label": "Neural Rendering detail",
    "about": "Fine surface detail and micro-contrast added by DLSS 5. Lower values reduce sharpening without lowering resolution.",
    "choices": [
     "100%",
     "75%",
     "50%",
     "25%",
     "0%"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "neural_rendering_local_tone",
    "label": "Neural Rendering local tone",
    "about": "Local contrast and tone mapping strength applied by DLSS 5 (default 0%). Updates live without recreating the model.",
    "choices": [
     "0%",
     "25%",
     "50%",
     "75%",
     "100%"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "neural_rendering_skin_detail",
    "label": "Neural Rendering skin detail",
    "about": "Detail strength on character skin: Auto follows the model default, or set 0% to 100% live without recreating the model.",
    "choices": [
     "auto",
     "0%",
     "25%",
     "50%",
     "75%",
     "100%"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "neural_rendering_auto_mask",
    "label": "Neural Rendering auto mask",
    "about": "Lets DLSS 5 automatically mask characters and foreground elements (default on). Updates live.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "neural_rendering_preset",
    "label": "Neural Rendering preset",
    "about": "Model variant: Auto lets the driver choose, A is the main model, and B is the lighter, faster model.",
    "choices": [
     "auto",
     "A",
     "B"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "frame_generation",
    "label": "Frame generation",
    "about": "Pictures generated between the title's frames: one, two or three to each (2x to 4x; FSR is 2x; XeSS is 2x on NVIDIA/AMD and up to 4x on Intel Arc). Needs DLSS, FSR or XeSS upscaling.",
    "choices": [
     "off",
     "2x",
     "3x",
     "4x"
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
    "about": "What generates the pictures between the title's frames: NVIDIA DLSS frame generation (Streamline; RTX 40/50 or MFG-Unlocker), AMD FSR (2x on any card), or Intel XeSS (2x on NVIDIA/AMD, 2x-4x on Intel Arc; libxess_fg.dll + libxell.dll in xess\\ beside vodka-continued.exe; takes effect on restart).",
    "choices": [
     "dlss",
     "fsr",
     "xess"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_FRAME_GENERATOR",
    "section": "picture"
   },
   "reflex",
   {
    "key": "anti_lag",
    "label": "AMD Anti-Lag 2",
    "about": "The driver starts each frame's game tick as late as the card can take the frame, so what the pad does shows sooner. AMD cards. Off by itself while frame generation runs.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_ANTI_LAG",
    "section": "picture"
   },
   {
    "key": "frame_warp",
    "label": "Reflex 2 Frame Warp",
    "about": "Experimental. Warps the 3D view to your aim. RTX, nvngx_latewarp.dll and an upscaler. Alone or with DLSS FG, not FSR/XeSS FG. Off by default.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "frame_warp_reach",
    "label": "Frame Warp reach",
    "about": "Degrees Frame Warp may turn a frame (less in 3rd person, vehicles, low FPS). Above 1.9 leaves NGX's cleanest kernel: more edge smear.",
    "choices": [
     "1.0",
     "1.5",
     "1.9",
     "2.5",
     "3.0",
     "4.0"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_FRAME_WARP_MAX_DEG",
    "section": "picture"
   },
   "texture_detail",
   {
    "key": "texture_sharpness",
    "label": "Texture sharpness",
    "about": "Sharp keeps fine texture detail when upscaling, as the title asks. Soft is one level softer, for grating or fabric that shimmers. Off looks blurry.",
    "choices": [
     "sharp",
     "soft",
     "off"
    ],
    "when": {
     "kind": "start",
     "why": "the title's samplers are made with it once, at start"
    },
    "env": "LARP_SECONDARY_MIP_BIAS",
    "section": "picture"
   },
   {
    "key": "anisotropic_filtering",
    "label": "16x anisotropic filtering",
    "about": "Keeps roads, floors and walls sharp when seen at a low angle. Off uses the title's own, lower levels. A change prepares some pipelines again.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title's samplers and pipelines are made with it"
    },
    "env": "LARP_ANISO_16",
    "section": "picture"
   },
   {
    "key": "shadow_smoothing",
    "label": "Smooth lamp shadows",
    "about": "Softens the grainy edges of ray-traced lamp shadows. Only with Ray-traced local shadows (rt_local_shadows) on Medium or higher. Costs some GPU time.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the filter's program is chosen once, at start"
    },
    "env": "LARP_SHADOW_SMOOTHING",
    "section": "picture"
   },
   {
    "key": "full_reflections",
    "label": "Full-detail reflections",
    "about": "Traces ray-traced reflections at full detail at every quality level, as the title's Ultra does. Costs GPU time.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title's quality table is changed at the start"
    },
    "env": "LARP_FULL_REFLECTIONS",
    "section": "picture"
   },
   {
    "key": "depth_of_field",
    "label": "Depth of field",
    "about": "Experimental. Off: no depth-of-field blur, everything stays in focus.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title's shaders are translated with it once, at start"
    },
    "env": "LARP_DEPTH_OF_FIELD",
    "section": "picture"
   },
   {
    "key": "first_person",
    "label": "First-person view",
    "about": "Switches to the character's view: everywhere, or only in vehicles. Game build 1.0.2.1 only.",
    "choices": [
     "off",
     "on",
     "vehicles"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_FIRST_PERSON",
    "section": "picture"
   },
   {
    "key": "first_person_fov",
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
    "env": null,
    "section": "picture"
   },
   {
    "key": "color_filter",
    "label": "Colour filter",
    "about": "Reduces the yellow cast in the picture. 0% leaves it unchanged; 100% gives the strongest correction.",
    "choices": [
     "0%",
     "25%",
     "50%",
     "75%",
     "100%"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_COLOR_FILTER",
    "section": "picture"
   },
   {
    "key": "vignette",
    "label": "Vignette",
    "about": "Experimental. Off: the corners of the picture are not darkened (the final pass runs a little slower).",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title's shaders are translated with it once, at start"
    },
    "env": "LARP_VIGNETTE",
    "section": "picture"
   },
   {
    "key": "aim_vignette",
    "label": "Aim and speed vignette",
    "about": "Experimental, game build 1.0.2.1 only. Off: no dark vignette when aiming or moving fast; the exposure then stays as it is too.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title's code is patched for it once, before it runs"
    },
    "env": "LARP_AIM_VIGNETTE",
    "section": "picture"
   },
   {
    "key": "dark_edges",
    "label": "Dark screen edges",
    "about": "Experimental, partial: if square blocks show, turn it back on. Off: the top, bottom and sides are not darkened.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title's shaders are translated with it once, at start"
    },
    "env": "LARP_DARK_EDGES",
    "section": "picture"
   },
   {
    "key": "heat_haze",
    "label": "Heat haze",
    "about": "Experimental. Off: skips heat shimmer distortion while keeping sky and atmosphere intact.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title's shaders are translated with it once, at start"
    },
    "env": "LARP_HEAT_HAZE",
    "section": "picture"
   },
   {
    "key": "draw_scale",
    "label": "Draw distance scale",
    "about": "Scales object and grass detail distances and raises small-object culling below 100% to cut CPU draw calls live.",
    "choices": [
     "20%",
     "30%",
     "40%",
     "50%",
     "60%",
     "70%",
     "80%",
     "90%",
     "100%",
     "125%",
     "150%"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_DRAW_SCALE",
    "section": "picture"
   },
   {
    "key": "crowd_density",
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
    "env": "LARP_CROWD_DENSITY",
    "section": "picture"
   },
   {
    "key": "traffic_density",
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
    "env": "LARP_TRAFFIC_DENSITY",
    "section": "picture"
   },
   "scaling_mode",
   "taa",
   "motion_blur",
   "motion_blur_limit",
   "motion_blur_scale",
   "gamma",
   "sync_interval",
   {
    "key": "rain_fix",
    "label": "Rain Fix override (F10)",
    "about": "Default follows the launcher. On or Off overrides it immediately. Missions and cutscenes keep their own rain.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "menu_key",
    "label": "Settings menu key",
    "about": "Open or close settings. Reset to restore F10.",
    "choices": [
     "f1",
     "f2",
     "f3",
     "f4",
     "f10"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "first_person_key",
    "label": "First-person key",
    "about": "Choose Off to free F7 for another action.",
    "choices": [
     "f7",
     "off"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "perf_overlay",
    "label": "Performance overlay",
    "about": "Show a compact frame rate display or detailed performance statistics.",
    "choices": [
     "off",
     "simple",
     "full"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_PERF_OVERLAY",
    "section": "picture"
   },
   {
    "key": "panel_scale",
    "label": "Performance overlay size",
    "about": "Resize the performance overlay and its text. Large sizes shrink to fit the screen.",
    "choices": [
     "75%",
     "100%",
     "125%",
     "150%",
     "200%"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_PANEL_SCALE",
    "section": "picture"
   },
   {
    "key": "panel_key",
    "label": "Performance overlay key",
    "about": "Cycle the performance overlay between Off, Simple and Full. Choose Off to disable the shortcut.",
    "choices": [
     "f1",
     "f2",
     "f3",
     "f4",
     "f5",
     "f6",
     "f7",
     "f8",
     "f9",
     "f11",
     "f12",
     "insert",
     "home",
     "end",
     "pageup",
     "pagedown",
     "pause",
     "scrolllock",
     "printscreen",
     "off"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_PANEL_KEY",
    "section": "picture"
   },
   {
    "key": "perf_alerts",
    "label": "Perf Alerts",
    "about": "Auto warns only when VRAM, memory or shader compiling hurts FPS (F11 hides it). Always shows what limits FPS at the top. Off: none.",
    "choices": [
     "auto",
     "always",
     "off"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "panel_position",
    "label": "Performance overlay position",
    "about": "Choose where on the screen to show the performance overlay.",
    "choices": [
     "top-left",
     "top-right",
     "bottom-left",
     "bottom-right",
     "top-center",
     "bottom-center"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_PANEL_POSITION",
    "section": "picture"
   },
   {
    "key": "overlay_opacity",
    "label": "Overlay opacity",
    "about": "Lower values show more of the game behind the performance overlay, settings and notices. Text stays solid.",
    "choices": [
     "40%",
     "45%",
     "50%",
     "55%",
     "60%",
     "65%",
     "70%",
     "75%",
     "80%",
     "85%",
     "90%",
     "95%",
     "100%"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_OVERLAY_OPACITY",
    "section": "picture"
   },
   {
    "key": "left_stick_sensitivity",
    "label": "Left stick sensitivity",
    "about": "Controller only. Below 100%, a full push reduces movement and steering.",
    "choices": [
     "25%",
     "50%",
     "60%",
     "70%",
     "80%",
     "90%",
     "100%",
     "110%",
     "120%",
     "130%",
     "140%",
     "150%",
     "175%",
     "200%"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "left_stick_curve",
    "label": "Left stick curve",
    "about": "Controller only. Quadratic softens small moves and keeps the full push.",
    "choices": [
     "linear",
     "quadratic"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "right_stick_sensitivity",
    "label": "Right stick sensitivity",
    "about": "Controller only. Below 100%, a full push turns the camera more slowly.",
    "choices": [
     "25%",
     "50%",
     "60%",
     "70%",
     "80%",
     "90%",
     "100%",
     "110%",
     "120%",
     "130%",
     "140%",
     "150%",
     "175%",
     "200%"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "right_stick_curve",
    "label": "Right stick curve",
    "about": "Controller only. Quadratic softens small moves and keeps the full push.",
    "choices": [
     "linear",
     "quadratic"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   "desired_fps",
   "directional_shadow_quality",
   "global_illumination_quality",
   "graphics_quality_preset",
   "lighting_quality",
   "local_shadow_quality",
   "mirror_quality",
   "particle_quality",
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
     "kind": "start",
     "why": "a crash was reported after changing reflections during play"
    },
    "env": null,
    "section": "untested"
   },
   "subsurface_scatter_quality",
   "tessellation",
   "texture_quality",
   "volumetrics_quality",
   "water_quality",
   "async_compute_enabled",
   "alpha_transmission",
   "bvh_quality",
   "damage_models_enabled",
   "decal_quality",
   {
    "key": "decoration_resolution_shift",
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
   "deepsurface_quality",
   "directional_screen_space_shadow_quality",
   "fur_display_quality",
   "grass_lod",
   "hair_gpu_memory_budget",
   "hair_simulation_quality",
   {
    "key": "lod_scale",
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
    "key": "tex_lod_scale_global",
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
    "key": "tex_lod_scale_mat_high",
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
    "key": "tex_lod_scale_mat_med",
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
    "key": "tex_lod_scale_mat_low",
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
    "key": "tex_lod_scale_buildings",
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
    "key": "tex_lod_scale_objects",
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
    "key": "tex_lod_scale_hd",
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
    "key": "tex_lod_scale_orphan_hd",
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
    "key": "tex_lod_scale_lod",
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
    "key": "tex_lod_scale_slod1",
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
    "key": "tex_lod_scale_slod2",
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
    "key": "tex_lod_scale_slod3",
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
    "key": "tex_lod_scale_slod4",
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
   "small_cull_threshold",
   {
    "key": "max_tex_upgrades_per_frame",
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
   "texture_streaming_quality",
   "lens_flares_screen_res_div_exponent",
   {
    "key": "ped_max_texture_quality",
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
    "key": "ped_prop_max_texture_quality",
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
   "pom_quality",
   "rt_directional_shadows",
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
     "kind": "start",
     "why": "the title makes the scene they are traced in once, at start"
    },
    "env": null,
    "section": "untested"
   },
   "rt_lod_light_shadows",
   "rt_dynamic_shadows",
   "shadow_alpha_shadow_quality",
   "shadow_alpha_tinted_shadows",
   "shadow_grass_shadows",
   "shadow_long_shadows",
   "shadow_particle_shadows",
   "shadow_soft_shadows",
   "sharpen_intensity",
   "ssro_sample_count",
   "transfer_queues_enabled",
   "tree_quality",
   "tree_tessellation_enabled",
   "imposter_quality",
   "vehicle_lod_bias",
   {
    "key": "vehicle_max_texture_quality",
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
   "vehicle_hd_count",
   "volumetrics_lighting_quality",
   "volumetrics_raymarch_resolution_unclamped",
   "water_lighting_quality",
   "water_reflection_res_x",
   "water_reflection_res_y",
   "water_reflection_ssr",
   "water_simulation_quality",
   "water_surface_wave_sim_quality",
   "water_tessellation_quality",
   {
    "key": "weapon_max_texture_quality",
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
   "world_height_shadow_quality",
   "map_msaa",
   "vrs_enabled",
   "timecycle_quality",
   {
    "key": "manual_mip_bias",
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
    "key": "controller_light_bar",
    "label": "Light bar effect",
    "about": "Police lights on the light bar. Turn this off to keep your Light bar color on all the time. Also works with a PS4 controller.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_light_bar_color",
    "label": "Light bar color",
    "about": "Not on PS5. The light bar's color while the police are not chasing you. Also works with a PS4 controller.",
    "choices": [
     "blue",
     "red",
     "amber",
     "magenta",
     "green",
     "purple",
     "white"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_light_bar_jason",
    "label": "Jason's light bar color",
    "about": "Not on PS5. Instead of Light bar color while you play Jason. Police lights still win. Also works with a PS4 controller.",
    "choices": [
     "blue",
     "red",
     "amber",
     "magenta",
     "green",
     "purple",
     "white"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_light_bar_lucia",
    "label": "Lucia's light bar color",
    "about": "Not on PS5. Instead of Light bar color while you play Lucia. Police lights still win. Also works with a PS4 controller.",
    "choices": [
     "blue",
     "red",
     "amber",
     "magenta",
     "green",
     "purple",
     "white"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_wanted_stars",
    "label": "Wanted stars on player lights",
    "about": "DualSense only, not on PS5. Player lights show wanted stars like PS5 player numbers. All off with none, all five blink at six.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_speaker",
    "label": "Controller speaker",
    "about": "DualSense: phone, calls, GPS and police radio on its speaker, or on your normal output too. Off with headphones in the controller.",
    "choices": [
     "off",
     "on",
     "both"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_speaker_volume",
    "label": "Controller speaker volume",
    "about": "DualSense: how loud its speaker is, 1 to 10. Needs Controller speaker on.",
    "choices": [
     "1",
     "2",
     "3",
     "4",
     "5",
     "6",
     "7",
     "8",
     "9",
     "10"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_mute_button",
    "label": "Mute button",
    "about": "DualSense: a press moves its speaker's sounds to the normal output, or back. Lit while muted.",
    "choices": [
     "off",
     "controller speaker"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_speaker_phone",
    "label": "Controller phone and GPS",
    "about": "DualSense: phone, calls and GPS play on the controller. Needs Controller speaker on.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_cop_scanner",
    "label": "Controller cop scanner",
    "about": "DualSense: the cop scanner plays on the controller. Needs Controller speaker on.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_connection",
    "label": "Controller connection",
    "about": "Auto: cable if it's in, else Bluetooth. Bluetooth: always wireless. USB: no haptics or sound without cable. Also works with a PS4 controller.",
    "choices": [
     "auto",
     "bluetooth",
     "usb"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_vibration_strength",
    "label": "Vibration strength",
    "about": "DualSense, on top of the game's own vibration setting: off there is off here. A low Windows volume for the controller makes it weaker.",
    "choices": [
     "off",
     "1",
     "2",
     "3",
     "4",
     "5",
     "6",
     "7",
     "8",
     "9",
     "10"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_haptics_boost",
    "label": "Haptics boost",
    "about": "DualSense, USB and Bluetooth. Makes vibration stronger than on PS5, up to about Xbox strength at Max.",
    "choices": [
     "off",
     "low",
     "medium",
     "high",
     "max"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_trigger_strength",
    "label": "Trigger strength",
    "about": "DualSense: how strong the adaptive triggers are. 10 is as on PS5. Above 10: stronger than PS5, uses more battery.",
    "choices": [
     "off",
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
     "20"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_trigger_aim",
    "label": "Aim trigger",
    "about": "Not on PS5. L2 on foot and as a passenger. Default and when unsure: Trigger strength. Above 10: stronger than PS5, uses more battery.",
    "choices": [
     "off",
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
     "20"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_trigger_shoot",
    "label": "Shoot trigger",
    "about": "Not on PS5. R2 on foot and as a passenger. Default and when unsure: Trigger strength. Above 10: stronger than PS5, uses more battery.",
    "choices": [
     "off",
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
     "20"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_trigger_brake",
    "label": "Brake trigger",
    "about": "Not on PS5. L2 in the driver's seat of any vehicle. Default and when unsure: Trigger strength. Above 10: stronger than PS5, uses more battery.",
    "choices": [
     "off",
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
     "20"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_trigger_gas",
    "label": "Gas trigger",
    "about": "Not on PS5. R2 in the driver's seat of any vehicle. Default and when unsure: Trigger strength. Above 10: stronger than PS5, uses more battery.",
    "choices": [
     "off",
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
     "20"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_trigger_stiffness",
    "label": "Always on stiffness",
    "about": "Not on PS5, uses more battery. Steady resistance on both triggers, 10 is full. Adds to light game effects. Off in menus, the map and F10.",
    "choices": [
     "off",
     "1",
     "2",
     "3",
     "4",
     "5",
     "6",
     "7",
     "8",
     "9",
     "10"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_touchpad",
    "label": "Touchpad",
    "about": "Not on PS5. One finger moves around the map, two zoom it. Swipes are D-pad presses outside the map. Also works with a PS4 controller.",
    "choices": [
     "off",
     "map",
     "swipes",
     "map and swipes"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_touchpad_sensitivity",
    "label": "Touchpad sensitivity",
    "about": "How fast the touchpad moves and zooms the map, 1 to 10. Higher also takes shorter swipes. Also works with a PS4 controller.",
    "choices": [
     "1",
     "2",
     "3",
     "4",
     "5",
     "6",
     "7",
     "8",
     "9",
     "10"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_touchpad_invert",
    "label": "Invert touchpad map",
    "about": "Off: you move across the map the way your finger goes. On: your finger pulls the map along. Also works with a PS4 controller.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_swipe_up",
    "label": "Swipe up",
    "about": "What this swipe on the touchpad presses while you play. Needs Swipes on under Touchpad. Also works with a PS4 controller.",
    "choices": [
     "off",
     "cross",
     "circle",
     "square",
     "triangle",
     "L1",
     "R1",
     "L2",
     "R2",
     "L3",
     "R3",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options",
     "touchpad click"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_swipe_down",
    "label": "Swipe down",
    "about": "What this swipe on the touchpad presses while you play. Needs Swipes on under Touchpad. Also works with a PS4 controller.",
    "choices": [
     "off",
     "cross",
     "circle",
     "square",
     "triangle",
     "L1",
     "R1",
     "L2",
     "R2",
     "L3",
     "R3",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options",
     "touchpad click"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_swipe_left",
    "label": "Swipe left",
    "about": "What this swipe on the touchpad presses while you play. Needs Swipes on under Touchpad. Also works with a PS4 controller.",
    "choices": [
     "off",
     "cross",
     "circle",
     "square",
     "triangle",
     "L1",
     "R1",
     "L2",
     "R2",
     "L3",
     "R3",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options",
     "touchpad click"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_swipe_right",
    "label": "Swipe right",
    "about": "What this swipe on the touchpad presses while you play. Needs Swipes on under Touchpad. Also works with a PS4 controller.",
    "choices": [
     "off",
     "cross",
     "circle",
     "square",
     "triangle",
     "L1",
     "R1",
     "L2",
     "R2",
     "L3",
     "R3",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options",
     "touchpad click"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_swipe_up_hold",
    "label": "Swipe up and hold",
    "about": "Held down while the finger stays after the swipe. Off: only the swipe. Needs Swipes on. Also works with a PS4 controller.",
    "choices": [
     "off",
     "cross",
     "circle",
     "square",
     "triangle",
     "L1",
     "R1",
     "L2",
     "R2",
     "L3",
     "R3",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options",
     "touchpad click"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_swipe_down_hold",
    "label": "Swipe down and hold",
    "about": "Held down while the finger stays after the swipe. Off: only the swipe. Needs Swipes on. Also works with a PS4 controller.",
    "choices": [
     "off",
     "cross",
     "circle",
     "square",
     "triangle",
     "L1",
     "R1",
     "L2",
     "R2",
     "L3",
     "R3",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options",
     "touchpad click"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_swipe_left_hold",
    "label": "Swipe left and hold",
    "about": "Held down while the finger stays after the swipe. Off: only the swipe. Needs Swipes on. Also works with a PS4 controller.",
    "choices": [
     "off",
     "cross",
     "circle",
     "square",
     "triangle",
     "L1",
     "R1",
     "L2",
     "R2",
     "L3",
     "R3",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options",
     "touchpad click"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_swipe_right_hold",
    "label": "Swipe right and hold",
    "about": "Held down while the finger stays after the swipe. Off: only the swipe. Needs Swipes on. Also works with a PS4 controller.",
    "choices": [
     "off",
     "cross",
     "circle",
     "square",
     "triangle",
     "L1",
     "R1",
     "L2",
     "R2",
     "L3",
     "R3",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options",
     "touchpad click"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_cross",
    "label": "Cross / A",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_circle",
    "label": "Circle / B",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_square",
    "label": "Square / X",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_triangle",
    "label": "Triangle / Y",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_l1",
    "label": "L1 / LB",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_r1",
    "label": "R1 / RB",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_l2",
    "label": "L2 / LT",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_r2",
    "label": "R2 / RT",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_l3",
    "label": "L3 / LS",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_r3",
    "label": "R3 / RS",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_up",
    "label": "D-pad up",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_down",
    "label": "D-pad down",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_left",
    "label": "D-pad left",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_right",
    "label": "D-pad right",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_options",
    "label": "Options / Menu",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_touchpad_click",
    "label": "Create / Touchpad click / View",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_cross",
    "label": "Cross / A",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_circle",
    "label": "Circle / B",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_square",
    "label": "Square / X",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_triangle",
    "label": "Triangle / Y",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_l1",
    "label": "L1 / LB",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_r1",
    "label": "R1 / RB",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_l2",
    "label": "L2 / LT",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_r2",
    "label": "R2 / RT",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_l3",
    "label": "L3 / LS",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_r3",
    "label": "R3 / RS",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_up",
    "label": "D-pad up",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_down",
    "label": "D-pad down",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_left",
    "label": "D-pad left",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_right",
    "label": "D-pad right",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_options",
    "label": "Options / Menu",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_touchpad_click",
    "label": "Create / Touchpad click / View",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_cross",
    "label": "Cross / A",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_circle",
    "label": "Circle / B",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_square",
    "label": "Square / X",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_triangle",
    "label": "Triangle / Y",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_l1",
    "label": "L1 / LB",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_r1",
    "label": "R1 / RB",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_l2",
    "label": "L2 / LT",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_r2",
    "label": "R2 / RT",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_l3",
    "label": "L3 / LS",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_r3",
    "label": "R3 / RS",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_up",
    "label": "D-pad up",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_down",
    "label": "D-pad down",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_left",
    "label": "D-pad left",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_right",
    "label": "D-pad right",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_options",
    "label": "Options / Menu",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_touchpad_click",
    "label": "Create / Touchpad click / View",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_cross",
    "label": "Cross / A",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_circle",
    "label": "Circle / B",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_square",
    "label": "Square / X",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_triangle",
    "label": "Triangle / Y",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_l1",
    "label": "L1 / LB",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_r1",
    "label": "R1 / RB",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_l2",
    "label": "L2 / LT",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_r2",
    "label": "R2 / RT",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_l3",
    "label": "L3 / LS",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_r3",
    "label": "R3 / RS",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_up",
    "label": "D-pad up",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_down",
    "label": "D-pad down",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_left",
    "label": "D-pad left",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_right",
    "label": "D-pad right",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_options",
    "label": "Options / Menu",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_touchpad_click",
    "label": "Create / Touchpad click / View",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_cross",
    "label": "Cross / A",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_circle",
    "label": "Circle / B",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_square",
    "label": "Square / X",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_triangle",
    "label": "Triangle / Y",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_l1",
    "label": "L1 / LB",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_r1",
    "label": "R1 / RB",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_l2",
    "label": "L2 / LT",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_r2",
    "label": "R2 / RT",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_l3",
    "label": "L3 / LS",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_r3",
    "label": "R3 / RS",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_up",
    "label": "D-pad up",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_down",
    "label": "D-pad down",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_left",
    "label": "D-pad left",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_right",
    "label": "D-pad right",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_options",
    "label": "Options / Menu",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_touchpad_click",
    "label": "Create / Touchpad click / View",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_edge_left_paddle",
    "label": "Left paddle",
    "about": "DualSense Edge only, untested: the button its left paddle also presses.",
    "choices": [
     "off",
     "cross",
     "circle",
     "square",
     "triangle",
     "L1",
     "R1",
     "L2",
     "R2",
     "L3",
     "R3",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options",
     "touchpad click"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_edge_right_paddle",
    "label": "Right paddle",
    "about": "DualSense Edge only, untested: the button its right paddle also presses.",
    "choices": [
     "off",
     "cross",
     "circle",
     "square",
     "triangle",
     "L1",
     "R1",
     "L2",
     "R2",
     "L3",
     "R3",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options",
     "touchpad click"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_edge_left_fn",
    "label": "Left Fn",
    "about": "DualSense Edge only, untested: the button its left Fn button also presses.",
    "choices": [
     "off",
     "cross",
     "circle",
     "square",
     "triangle",
     "L1",
     "R1",
     "L2",
     "R2",
     "L3",
     "R3",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options",
     "touchpad click"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_edge_right_fn",
    "label": "Right Fn",
    "about": "DualSense Edge only, untested: the button its right Fn button also presses.",
    "choices": [
     "off",
     "cross",
     "circle",
     "square",
     "triangle",
     "L1",
     "R1",
     "L2",
     "R2",
     "L3",
     "R3",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options",
     "touchpad click"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   }
  ]
 },
 "vodka-rdna": {
  "version": "1.1.2",
  "currentNames": false,
  "items": [
   {
    "key": "resolution",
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
     "2880x1920",
     "2880x1800",
     "2560x1600",
     "2560x1440",
     "2560x1080",
     "2160x1440",
     "1920x1200",
     "1920x1080",
     "1680x1050",
     "1664x936",
     "1600x1200",
     "1600x900",
     "1440x1080",
     "1440x900",
     "1280x960",
     "1280x800",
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
    "key": "display_mode",
    "label": "Window mode",
    "about": "Borderless: fills the whole monitor with Direct Flip and instant Alt+Tab (default). Windowed: standard movable window with a frame. Alt+Enter toggles while playing.",
    "choices": [
     "borderless",
     "windowed"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_DISPLAY_MODE",
    "section": "picture"
   },
   {
    "key": "hdr",
    "label": "HDR10",
    "about": "HDR10 output (BT.2020 PQ). Requires Windows HDR turned on for your display; falls back cleanly to SDR otherwise.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title queries HDR capability once at startup"
    },
    "env": "LARP_HDR",
    "section": "picture"
   },
   {
    "key": "hdr_peak_brightness",
    "label": "HDR peak brightness",
    "about": "Brightest highlights in HDR, in nits. Set it to your display's peak brightness. The game's default is 1000.",
    "choices": [
     "400",
     "500",
     "600",
     "700",
     "800",
     "900",
     "1000",
     "1100",
     "1200",
     "1300",
     "1400",
     "1500",
     "1600",
     "1700",
     "1800",
     "1900",
     "2000",
     "2500",
     "3000",
     "4000"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "hdr_black_level",
    "label": "HDR black level",
    "about": "How dark the shadows get in HDR. Lower gives deeper blacks. The game's default is 50.",
    "choices": [
     "0",
     "5",
     "10",
     "15",
     "20",
     "25",
     "30",
     "35",
     "40",
     "45",
     "50",
     "55",
     "60",
     "65",
     "70",
     "75",
     "80",
     "85",
     "90",
     "95",
     "100"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "hdr_brightness",
    "label": "HDR brightness",
    "about": "Overall brightness of the picture in HDR. Highlights stay under the peak brightness. The game's default is 50.",
    "choices": [
     "0",
     "5",
     "10",
     "15",
     "20",
     "25",
     "30",
     "35",
     "40",
     "45",
     "50",
     "55",
     "60",
     "65",
     "70",
     "75",
     "80",
     "85",
     "90",
     "95",
     "100"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "hdr_paper_white",
    "label": "HDR HUD brightness",
    "about": "Brightness of the HUD, the game's menus and the performance and settings overlays in HDR, in nits. The default is 150.",
    "choices": [
     "80",
     "100",
     "120",
     "150",
     "180",
     "203",
     "250",
     "300",
     "400",
     "500"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_HDR_PAPER_WHITE",
    "section": "picture"
   },
   {
    "key": "frame_rate",
    "label": "Frame-rate cap",
    "about": "Frames a second the title aims for: the frame interval it asks for and the least step of its game clock.",
    "choices": [
     "20",
     "25",
     "30",
     "40",
     "60",
     "120"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_FRAME_RATE",
    "section": "picture"
   },
   {
    "key": "frame_pacing",
    "label": "Smooth frame pacing",
    "about": "Keeps frames evenly spaced when the game runs below the frame rate limit. May add a little input delay.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_FRAME_PACING",
    "section": "picture"
   },
   {
    "key": "upscaler",
    "label": "Upscaler",
    "about": "Game Default (TAAU) uses the game's upscaler. At 1920x1080 it renders at 1280x720. Select DLSS, FSR or XeSS to change the render scale.",
    "choices": [
     "off",
     "dlss",
     "fsr",
     "xess"
    ],
    "when": {
     "kind": "reset"
    },
    "env": "LARP_UPSCALER",
    "section": "picture"
   },
   "upscaler_mode",
   "upscaler_sharpening",
   {
    "key": "upscaler_sharpener",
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
    "env": "LARP_SHARPENER",
    "section": "picture"
   },
   {
    "key": "ray_reconstruction",
    "label": "Ray Reconstruction",
    "about": "Use DLSS to denoise ray-traced reflections and shadows. Requires nvngx_dlssd.dll. The title's spatial filters are configured at startup.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_RR",
    "section": "picture"
   },
   {
    "key": "raw_reflections",
    "label": "Raw reflections",
    "about": "Sharper, fuller reflections: the title hands them on unfiltered and Ray Reconstruction cleans them. Costs GPU time. Needs DLSS with ray_reconstruction on at the start; both stay on while they run.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title is patched for it at the start"
    },
    "env": "LARP_RR_RAW",
    "section": "picture"
   },
   {
    "key": "neural_rendering",
    "label": "Neural Rendering (DLSS 5)",
    "about": "Off by default. Native Windows + upscaler. Get Runtimes in System. RTX 50 uses NVIDIA-signed NGX. RTX 20/30/40 uses hash-pinned openNR.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "neural_rendering_scale",
    "label": "Neural Rendering resolution",
    "about": "Sets the model resolution. Lower settings reduce GPU work and fine detail. The display resolution stays the same.",
    "choices": [
     "100%",
     "75%",
     "50%",
     "25%"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "neural_rendering_passes",
    "label": "Neural Rendering passes",
    "about": "Extra passes cost GPU time and VRAM. Cards with 8 GB or low available memory run at 1x even when you choose 2x or 3x.",
    "choices": [
     "1x",
     "2x",
     "3x"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "neural_rendering_style",
    "label": "Neural Rendering style",
    "about": "Natural keeps the game's exposure and colours. Standard and cinematic add stronger contrast and shadow darkening.",
    "choices": [
     "natural",
     "standard",
     "cinematic"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "neural_rendering_strength",
    "label": "Neural Rendering strength",
    "about": "Blends the neural picture with the game's own picture in linear light. Lower values keep more of the original lighting.",
    "choices": [
     "100%",
     "80%",
     "60%",
     "40%",
     "20%"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "neural_rendering_detail",
    "label": "Neural Rendering detail",
    "about": "Fine surface detail and micro-contrast added by DLSS 5. Lower values reduce sharpening without lowering resolution.",
    "choices": [
     "100%",
     "75%",
     "50%",
     "25%",
     "0%"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "neural_rendering_local_tone",
    "label": "Neural Rendering local tone",
    "about": "Local contrast and tone mapping strength applied by DLSS 5 (default 0%). Updates live without recreating the model.",
    "choices": [
     "0%",
     "25%",
     "50%",
     "75%",
     "100%"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "neural_rendering_skin_detail",
    "label": "Neural Rendering skin detail",
    "about": "Detail strength on character skin: Auto follows the model default, or set 0% to 100% live without recreating the model.",
    "choices": [
     "auto",
     "0%",
     "25%",
     "50%",
     "75%",
     "100%"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "neural_rendering_auto_mask",
    "label": "Neural Rendering auto mask",
    "about": "Lets DLSS 5 automatically mask characters and foreground elements (default on). Updates live.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "neural_rendering_preset",
    "label": "Neural Rendering preset",
    "about": "Model variant: Auto lets the driver choose, A is the main model, and B is the lighter, faster model.",
    "choices": [
     "auto",
     "A",
     "B"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "frame_generation",
    "label": "Frame generation",
    "about": "Pictures generated between the title's frames: one, two or three to each (2x to 4x; FSR is 2x; XeSS is 2x on NVIDIA/AMD and up to 4x on Intel Arc). Needs DLSS, FSR or XeSS upscaling.",
    "choices": [
     "off",
     "2x",
     "3x",
     "4x"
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
    "about": "What generates the pictures between the title's frames: NVIDIA DLSS frame generation (Streamline; RTX 40/50 or MFG-Unlocker), AMD FSR (2x on any card), or Intel XeSS (2x on NVIDIA/AMD, 2x-4x on Intel Arc; libxess_fg.dll + libxell.dll in xess\\ beside vodka-continued.exe; takes effect on restart).",
    "choices": [
     "dlss",
     "fsr",
     "xess"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_FRAME_GENERATOR",
    "section": "picture"
   },
   "reflex",
   {
    "key": "anti_lag",
    "label": "AMD Anti-Lag 2",
    "about": "The driver starts each frame's game tick as late as the card can take the frame, so what the pad does shows sooner. AMD cards. Off by itself while frame generation runs.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_ANTI_LAG",
    "section": "picture"
   },
   {
    "key": "frame_warp",
    "label": "Reflex 2 Frame Warp",
    "about": "Experimental. Warps the 3D view to your aim. RTX, nvngx_latewarp.dll and an upscaler. Alone or with DLSS FG, not FSR/XeSS FG. Off by default.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "frame_warp_reach",
    "label": "Frame Warp reach",
    "about": "Degrees Frame Warp may turn a frame (less in 3rd person, vehicles, low FPS). Above 1.9 leaves NGX's cleanest kernel: more edge smear.",
    "choices": [
     "1.0",
     "1.5",
     "1.9",
     "2.5",
     "3.0",
     "4.0"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_FRAME_WARP_MAX_DEG",
    "section": "picture"
   },
   "texture_detail",
   {
    "key": "texture_sharpness",
    "label": "Texture sharpness",
    "about": "Sharp keeps fine texture detail when upscaling, as the title asks. Soft is one level softer, for grating or fabric that shimmers. Off looks blurry.",
    "choices": [
     "sharp",
     "soft",
     "off"
    ],
    "when": {
     "kind": "start",
     "why": "the title's samplers are made with it once, at start"
    },
    "env": "LARP_SECONDARY_MIP_BIAS",
    "section": "picture"
   },
   {
    "key": "anisotropic_filtering",
    "label": "16x anisotropic filtering",
    "about": "Keeps roads, floors and walls sharp when seen at a low angle. Off uses the title's own, lower levels. A change prepares some pipelines again.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title's samplers and pipelines are made with it"
    },
    "env": "LARP_ANISO_16",
    "section": "picture"
   },
   {
    "key": "shadow_smoothing",
    "label": "Smooth lamp shadows",
    "about": "Softens the grainy edges of ray-traced lamp shadows. Only with Ray-traced local shadows (rt_local_shadows) on Medium or higher. Costs some GPU time.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the filter's program is chosen once, at start"
    },
    "env": "LARP_SHADOW_SMOOTHING",
    "section": "picture"
   },
   {
    "key": "full_reflections",
    "label": "Full-detail reflections",
    "about": "Traces ray-traced reflections at full detail at every quality level, as the title's Ultra does. Costs GPU time.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title's quality table is changed at the start"
    },
    "env": "LARP_FULL_REFLECTIONS",
    "section": "picture"
   },
   {
    "key": "depth_of_field",
    "label": "Depth of field",
    "about": "Experimental. Off: no depth-of-field blur, everything stays in focus.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title's shaders are translated with it once, at start"
    },
    "env": "LARP_DEPTH_OF_FIELD",
    "section": "picture"
   },
   {
    "key": "first_person",
    "label": "First-person view",
    "about": "Switches to the character's view: everywhere, or only in vehicles. Game build 1.0.2.1 only.",
    "choices": [
     "off",
     "on",
     "vehicles"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_FIRST_PERSON",
    "section": "picture"
   },
   {
    "key": "first_person_fov",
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
    "env": null,
    "section": "picture"
   },
   {
    "key": "color_filter",
    "label": "Colour filter",
    "about": "Reduces the yellow cast in the picture. 0% leaves it unchanged; 100% gives the strongest correction.",
    "choices": [
     "0%",
     "25%",
     "50%",
     "75%",
     "100%"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_COLOR_FILTER",
    "section": "picture"
   },
   {
    "key": "vignette",
    "label": "Vignette",
    "about": "Experimental. Off: the corners of the picture are not darkened (the final pass runs a little slower).",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title's shaders are translated with it once, at start"
    },
    "env": "LARP_VIGNETTE",
    "section": "picture"
   },
   {
    "key": "aim_vignette",
    "label": "Aim and speed vignette",
    "about": "Experimental, game build 1.0.2.1 only. Off: no dark vignette when aiming or moving fast; the exposure then stays as it is too.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title's code is patched for it once, before it runs"
    },
    "env": "LARP_AIM_VIGNETTE",
    "section": "picture"
   },
   {
    "key": "dark_edges",
    "label": "Dark screen edges",
    "about": "Experimental, partial: if square blocks show, turn it back on. Off: the top, bottom and sides are not darkened.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title's shaders are translated with it once, at start"
    },
    "env": "LARP_DARK_EDGES",
    "section": "picture"
   },
   {
    "key": "heat_haze",
    "label": "Heat haze",
    "about": "Experimental. Off: skips heat shimmer distortion while keeping sky and atmosphere intact.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title's shaders are translated with it once, at start"
    },
    "env": "LARP_HEAT_HAZE",
    "section": "picture"
   },
   {
    "key": "draw_scale",
    "label": "Draw distance scale",
    "about": "Scales object and grass detail distances and raises small-object culling below 100% to cut CPU draw calls live.",
    "choices": [
     "20%",
     "30%",
     "40%",
     "50%",
     "60%",
     "70%",
     "80%",
     "90%",
     "100%",
     "125%",
     "150%"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_DRAW_SCALE",
    "section": "picture"
   },
   {
    "key": "crowd_density",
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
    "env": "LARP_CROWD_DENSITY",
    "section": "picture"
   },
   {
    "key": "traffic_density",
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
    "env": "LARP_TRAFFIC_DENSITY",
    "section": "picture"
   },
   "scaling_mode",
   "taa",
   "motion_blur",
   "motion_blur_limit",
   "motion_blur_scale",
   "gamma",
   "sync_interval",
   {
    "key": "rain_fix",
    "label": "Rain Fix override (F10)",
    "about": "Default follows the launcher. On or Off overrides it immediately. Missions and cutscenes keep their own rain.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "menu_key",
    "label": "Settings menu key",
    "about": "Open or close settings. Reset to restore F10.",
    "choices": [
     "f1",
     "f2",
     "f3",
     "f4",
     "f10"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "first_person_key",
    "label": "First-person key",
    "about": "Choose Off to free F7 for another action.",
    "choices": [
     "f7",
     "off"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "perf_overlay",
    "label": "Performance overlay",
    "about": "Show a compact frame rate display or detailed performance statistics.",
    "choices": [
     "off",
     "simple",
     "full"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_PERF_OVERLAY",
    "section": "picture"
   },
   {
    "key": "panel_scale",
    "label": "Performance overlay size",
    "about": "Resize the performance overlay and its text. Large sizes shrink to fit the screen.",
    "choices": [
     "75%",
     "100%",
     "125%",
     "150%",
     "200%"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_PANEL_SCALE",
    "section": "picture"
   },
   {
    "key": "panel_key",
    "label": "Performance overlay key",
    "about": "Cycle the performance overlay between Off, Simple and Full. Choose Off to disable the shortcut.",
    "choices": [
     "f1",
     "f2",
     "f3",
     "f4",
     "f5",
     "f6",
     "f7",
     "f8",
     "f9",
     "f11",
     "f12",
     "insert",
     "home",
     "end",
     "pageup",
     "pagedown",
     "pause",
     "scrolllock",
     "printscreen",
     "off"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_PANEL_KEY",
    "section": "picture"
   },
   {
    "key": "perf_alerts",
    "label": "Perf Alerts",
    "about": "Auto warns only when VRAM, memory or shader compiling hurts FPS (F11 hides it). Always shows what limits FPS at the top. Off: none.",
    "choices": [
     "auto",
     "always",
     "off"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "panel_position",
    "label": "Performance overlay position",
    "about": "Choose where on the screen to show the performance overlay.",
    "choices": [
     "top-left",
     "top-right",
     "bottom-left",
     "bottom-right",
     "top-center",
     "bottom-center"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_PANEL_POSITION",
    "section": "picture"
   },
   {
    "key": "overlay_opacity",
    "label": "Overlay opacity",
    "about": "Lower values show more of the game behind the performance overlay, settings and notices. Text stays solid.",
    "choices": [
     "40%",
     "45%",
     "50%",
     "55%",
     "60%",
     "65%",
     "70%",
     "75%",
     "80%",
     "85%",
     "90%",
     "95%",
     "100%"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_OVERLAY_OPACITY",
    "section": "picture"
   },
   {
    "key": "left_stick_sensitivity",
    "label": "Left stick sensitivity",
    "about": "Controller only. Below 100%, a full push reduces movement and steering.",
    "choices": [
     "25%",
     "50%",
     "60%",
     "70%",
     "80%",
     "90%",
     "100%",
     "110%",
     "120%",
     "130%",
     "140%",
     "150%",
     "175%",
     "200%"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "left_stick_curve",
    "label": "Left stick curve",
    "about": "Controller only. Quadratic softens small moves and keeps the full push.",
    "choices": [
     "linear",
     "quadratic"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "right_stick_sensitivity",
    "label": "Right stick sensitivity",
    "about": "Controller only. Below 100%, a full push turns the camera more slowly.",
    "choices": [
     "25%",
     "50%",
     "60%",
     "70%",
     "80%",
     "90%",
     "100%",
     "110%",
     "120%",
     "130%",
     "140%",
     "150%",
     "175%",
     "200%"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "right_stick_curve",
    "label": "Right stick curve",
    "about": "Controller only. Quadratic softens small moves and keeps the full push.",
    "choices": [
     "linear",
     "quadratic"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   "desired_fps",
   "directional_shadow_quality",
   "global_illumination_quality",
   "graphics_quality_preset",
   "lighting_quality",
   "local_shadow_quality",
   "mirror_quality",
   "particle_quality",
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
     "kind": "start",
     "why": "a crash was reported after changing reflections during play"
    },
    "env": null,
    "section": "untested"
   },
   "subsurface_scatter_quality",
   "tessellation",
   "texture_quality",
   "volumetrics_quality",
   "water_quality",
   "async_compute_enabled",
   "alpha_transmission",
   "bvh_quality",
   "damage_models_enabled",
   "decal_quality",
   {
    "key": "decoration_resolution_shift",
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
   "deepsurface_quality",
   "directional_screen_space_shadow_quality",
   "fur_display_quality",
   "grass_lod",
   "hair_gpu_memory_budget",
   "hair_simulation_quality",
   {
    "key": "lod_scale",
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
    "key": "tex_lod_scale_global",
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
    "key": "tex_lod_scale_mat_high",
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
    "key": "tex_lod_scale_mat_med",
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
    "key": "tex_lod_scale_mat_low",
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
    "key": "tex_lod_scale_buildings",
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
    "key": "tex_lod_scale_objects",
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
    "key": "tex_lod_scale_hd",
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
    "key": "tex_lod_scale_orphan_hd",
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
    "key": "tex_lod_scale_lod",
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
    "key": "tex_lod_scale_slod1",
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
    "key": "tex_lod_scale_slod2",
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
    "key": "tex_lod_scale_slod3",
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
    "key": "tex_lod_scale_slod4",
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
   "small_cull_threshold",
   {
    "key": "max_tex_upgrades_per_frame",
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
   "texture_streaming_quality",
   "lens_flares_screen_res_div_exponent",
   {
    "key": "ped_max_texture_quality",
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
    "key": "ped_prop_max_texture_quality",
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
   "pom_quality",
   "rt_directional_shadows",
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
     "kind": "start",
     "why": "the title makes the scene they are traced in once, at start"
    },
    "env": null,
    "section": "untested"
   },
   "rt_lod_light_shadows",
   "rt_dynamic_shadows",
   "shadow_alpha_shadow_quality",
   "shadow_alpha_tinted_shadows",
   "shadow_grass_shadows",
   "shadow_long_shadows",
   "shadow_particle_shadows",
   "shadow_soft_shadows",
   "sharpen_intensity",
   "ssro_sample_count",
   "transfer_queues_enabled",
   "tree_quality",
   "tree_tessellation_enabled",
   "imposter_quality",
   "vehicle_lod_bias",
   {
    "key": "vehicle_max_texture_quality",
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
   "vehicle_hd_count",
   "volumetrics_lighting_quality",
   "volumetrics_raymarch_resolution_unclamped",
   "water_lighting_quality",
   "water_reflection_res_x",
   "water_reflection_res_y",
   "water_reflection_ssr",
   "water_simulation_quality",
   "water_surface_wave_sim_quality",
   "water_tessellation_quality",
   {
    "key": "weapon_max_texture_quality",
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
   "world_height_shadow_quality",
   "map_msaa",
   "vrs_enabled",
   "timecycle_quality",
   {
    "key": "manual_mip_bias",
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
    "key": "controller_light_bar",
    "label": "Light bar effect",
    "about": "Police lights on the light bar. Turn this off to keep your Light bar color on all the time. Also works with a PS4 controller.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_light_bar_color",
    "label": "Light bar color",
    "about": "Not on PS5. The light bar's color while the police are not chasing you. Also works with a PS4 controller.",
    "choices": [
     "blue",
     "red",
     "amber",
     "magenta",
     "green",
     "purple",
     "white"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_light_bar_jason",
    "label": "Jason's light bar color",
    "about": "Not on PS5. Instead of Light bar color while you play Jason. Police lights still win. Also works with a PS4 controller.",
    "choices": [
     "blue",
     "red",
     "amber",
     "magenta",
     "green",
     "purple",
     "white"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_light_bar_lucia",
    "label": "Lucia's light bar color",
    "about": "Not on PS5. Instead of Light bar color while you play Lucia. Police lights still win. Also works with a PS4 controller.",
    "choices": [
     "blue",
     "red",
     "amber",
     "magenta",
     "green",
     "purple",
     "white"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_wanted_stars",
    "label": "Wanted stars on player lights",
    "about": "DualSense only, not on PS5. Player lights show wanted stars like PS5 player numbers. All off with none, all five blink at six.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_speaker",
    "label": "Controller speaker",
    "about": "DualSense: phone, calls, GPS and police radio on its speaker, or on your normal output too. Off with headphones in the controller.",
    "choices": [
     "off",
     "on",
     "both"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_speaker_volume",
    "label": "Controller speaker volume",
    "about": "DualSense: how loud its speaker is, 1 to 10. Needs Controller speaker on.",
    "choices": [
     "1",
     "2",
     "3",
     "4",
     "5",
     "6",
     "7",
     "8",
     "9",
     "10"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_mute_button",
    "label": "Mute button",
    "about": "DualSense: a press moves its speaker's sounds to the normal output, or back. Lit while muted.",
    "choices": [
     "off",
     "controller speaker"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_speaker_phone",
    "label": "Controller phone and GPS",
    "about": "DualSense: phone, calls and GPS play on the controller. Needs Controller speaker on.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_cop_scanner",
    "label": "Controller cop scanner",
    "about": "DualSense: the cop scanner plays on the controller. Needs Controller speaker on.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_connection",
    "label": "Controller connection",
    "about": "Auto: cable if it's in, else Bluetooth. Bluetooth: always wireless. USB: no haptics or sound without cable. Also works with a PS4 controller.",
    "choices": [
     "auto",
     "bluetooth",
     "usb"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_vibration_strength",
    "label": "Vibration strength",
    "about": "DualSense, on top of the game's own vibration setting: off there is off here. A low Windows volume for the controller makes it weaker.",
    "choices": [
     "off",
     "1",
     "2",
     "3",
     "4",
     "5",
     "6",
     "7",
     "8",
     "9",
     "10"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_haptics_boost",
    "label": "Haptics boost",
    "about": "DualSense, USB and Bluetooth. Makes vibration stronger than on PS5, up to about Xbox strength at Max.",
    "choices": [
     "off",
     "low",
     "medium",
     "high",
     "max"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_trigger_strength",
    "label": "Trigger strength",
    "about": "DualSense: how strong the adaptive triggers are. 10 is as on PS5. Above 10: stronger than PS5, uses more battery.",
    "choices": [
     "off",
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
     "20"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_trigger_aim",
    "label": "Aim trigger",
    "about": "Not on PS5. L2 on foot and as a passenger. Default and when unsure: Trigger strength. Above 10: stronger than PS5, uses more battery.",
    "choices": [
     "off",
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
     "20"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_trigger_shoot",
    "label": "Shoot trigger",
    "about": "Not on PS5. R2 on foot and as a passenger. Default and when unsure: Trigger strength. Above 10: stronger than PS5, uses more battery.",
    "choices": [
     "off",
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
     "20"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_trigger_brake",
    "label": "Brake trigger",
    "about": "Not on PS5. L2 in the driver's seat of any vehicle. Default and when unsure: Trigger strength. Above 10: stronger than PS5, uses more battery.",
    "choices": [
     "off",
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
     "20"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_trigger_gas",
    "label": "Gas trigger",
    "about": "Not on PS5. R2 in the driver's seat of any vehicle. Default and when unsure: Trigger strength. Above 10: stronger than PS5, uses more battery.",
    "choices": [
     "off",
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
     "20"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_trigger_stiffness",
    "label": "Always on stiffness",
    "about": "Not on PS5, uses more battery. Steady resistance on both triggers, 10 is full. Adds to light game effects. Off in menus, the map and F10.",
    "choices": [
     "off",
     "1",
     "2",
     "3",
     "4",
     "5",
     "6",
     "7",
     "8",
     "9",
     "10"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_touchpad",
    "label": "Touchpad",
    "about": "Not on PS5. One finger moves around the map, two zoom it. Swipes are D-pad presses outside the map. Also works with a PS4 controller.",
    "choices": [
     "off",
     "map",
     "swipes",
     "map and swipes"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_touchpad_sensitivity",
    "label": "Touchpad sensitivity",
    "about": "How fast the touchpad moves and zooms the map, 1 to 10. Higher also takes shorter swipes. Also works with a PS4 controller.",
    "choices": [
     "1",
     "2",
     "3",
     "4",
     "5",
     "6",
     "7",
     "8",
     "9",
     "10"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_touchpad_invert",
    "label": "Invert touchpad map",
    "about": "Off: you move across the map the way your finger goes. On: your finger pulls the map along. Also works with a PS4 controller.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_swipe_up",
    "label": "Swipe up",
    "about": "What this swipe on the touchpad presses while you play. Needs Swipes on under Touchpad. Also works with a PS4 controller.",
    "choices": [
     "off",
     "cross",
     "circle",
     "square",
     "triangle",
     "L1",
     "R1",
     "L2",
     "R2",
     "L3",
     "R3",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options",
     "touchpad click"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_swipe_down",
    "label": "Swipe down",
    "about": "What this swipe on the touchpad presses while you play. Needs Swipes on under Touchpad. Also works with a PS4 controller.",
    "choices": [
     "off",
     "cross",
     "circle",
     "square",
     "triangle",
     "L1",
     "R1",
     "L2",
     "R2",
     "L3",
     "R3",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options",
     "touchpad click"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_swipe_left",
    "label": "Swipe left",
    "about": "What this swipe on the touchpad presses while you play. Needs Swipes on under Touchpad. Also works with a PS4 controller.",
    "choices": [
     "off",
     "cross",
     "circle",
     "square",
     "triangle",
     "L1",
     "R1",
     "L2",
     "R2",
     "L3",
     "R3",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options",
     "touchpad click"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_swipe_right",
    "label": "Swipe right",
    "about": "What this swipe on the touchpad presses while you play. Needs Swipes on under Touchpad. Also works with a PS4 controller.",
    "choices": [
     "off",
     "cross",
     "circle",
     "square",
     "triangle",
     "L1",
     "R1",
     "L2",
     "R2",
     "L3",
     "R3",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options",
     "touchpad click"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_swipe_up_hold",
    "label": "Swipe up and hold",
    "about": "Held down while the finger stays after the swipe. Off: only the swipe. Needs Swipes on. Also works with a PS4 controller.",
    "choices": [
     "off",
     "cross",
     "circle",
     "square",
     "triangle",
     "L1",
     "R1",
     "L2",
     "R2",
     "L3",
     "R3",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options",
     "touchpad click"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_swipe_down_hold",
    "label": "Swipe down and hold",
    "about": "Held down while the finger stays after the swipe. Off: only the swipe. Needs Swipes on. Also works with a PS4 controller.",
    "choices": [
     "off",
     "cross",
     "circle",
     "square",
     "triangle",
     "L1",
     "R1",
     "L2",
     "R2",
     "L3",
     "R3",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options",
     "touchpad click"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_swipe_left_hold",
    "label": "Swipe left and hold",
    "about": "Held down while the finger stays after the swipe. Off: only the swipe. Needs Swipes on. Also works with a PS4 controller.",
    "choices": [
     "off",
     "cross",
     "circle",
     "square",
     "triangle",
     "L1",
     "R1",
     "L2",
     "R2",
     "L3",
     "R3",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options",
     "touchpad click"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_swipe_right_hold",
    "label": "Swipe right and hold",
    "about": "Held down while the finger stays after the swipe. Off: only the swipe. Needs Swipes on. Also works with a PS4 controller.",
    "choices": [
     "off",
     "cross",
     "circle",
     "square",
     "triangle",
     "L1",
     "R1",
     "L2",
     "R2",
     "L3",
     "R3",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options",
     "touchpad click"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_cross",
    "label": "Cross / A",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_circle",
    "label": "Circle / B",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_square",
    "label": "Square / X",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_triangle",
    "label": "Triangle / Y",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_l1",
    "label": "L1 / LB",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_r1",
    "label": "R1 / RB",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_l2",
    "label": "L2 / LT",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_r2",
    "label": "R2 / RT",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_l3",
    "label": "L3 / LS",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_r3",
    "label": "R3 / RS",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_up",
    "label": "D-pad up",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_down",
    "label": "D-pad down",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_left",
    "label": "D-pad left",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_right",
    "label": "D-pad right",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_options",
    "label": "Options / Menu",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_touchpad_click",
    "label": "Create / Touchpad click / View",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_cross",
    "label": "Cross / A",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_circle",
    "label": "Circle / B",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_square",
    "label": "Square / X",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_triangle",
    "label": "Triangle / Y",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_l1",
    "label": "L1 / LB",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_r1",
    "label": "R1 / RB",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_l2",
    "label": "L2 / LT",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_r2",
    "label": "R2 / RT",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_l3",
    "label": "L3 / LS",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_r3",
    "label": "R3 / RS",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_up",
    "label": "D-pad up",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_down",
    "label": "D-pad down",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_left",
    "label": "D-pad left",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_right",
    "label": "D-pad right",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_options",
    "label": "Options / Menu",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drive_touchpad_click",
    "label": "Create / Touchpad click / View",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_cross",
    "label": "Cross / A",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_circle",
    "label": "Circle / B",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_square",
    "label": "Square / X",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_triangle",
    "label": "Triangle / Y",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_l1",
    "label": "L1 / LB",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_r1",
    "label": "R1 / RB",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_l2",
    "label": "L2 / LT",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_r2",
    "label": "R2 / RT",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_l3",
    "label": "L3 / LS",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_r3",
    "label": "R3 / RS",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_up",
    "label": "D-pad up",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_down",
    "label": "D-pad down",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_left",
    "label": "D-pad left",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_right",
    "label": "D-pad right",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_options",
    "label": "Options / Menu",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_boat_touchpad_click",
    "label": "Create / Touchpad click / View",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_cross",
    "label": "Cross / A",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_circle",
    "label": "Circle / B",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_square",
    "label": "Square / X",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_triangle",
    "label": "Triangle / Y",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_l1",
    "label": "L1 / LB",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_r1",
    "label": "R1 / RB",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_l2",
    "label": "L2 / LT",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_r2",
    "label": "R2 / RT",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_l3",
    "label": "L3 / LS",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_r3",
    "label": "R3 / RS",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_up",
    "label": "D-pad up",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_down",
    "label": "D-pad down",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_left",
    "label": "D-pad left",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_right",
    "label": "D-pad right",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_options",
    "label": "Options / Menu",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_fly_touchpad_click",
    "label": "Create / Touchpad click / View",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_cross",
    "label": "Cross / A",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_circle",
    "label": "Circle / B",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_square",
    "label": "Square / X",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_triangle",
    "label": "Triangle / Y",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_l1",
    "label": "L1 / LB",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_r1",
    "label": "R1 / RB",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_l2",
    "label": "L2 / LT",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_r2",
    "label": "R2 / RT",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_l3",
    "label": "L3 / LS",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_r3",
    "label": "R3 / RS",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_up",
    "label": "D-pad up",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_down",
    "label": "D-pad down",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_left",
    "label": "D-pad left",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_right",
    "label": "D-pad right",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_options",
    "label": "Options / Menu",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_remap_drone_touchpad_click",
    "label": "Create / Touchpad click / View",
    "about": "What this button presses while you play. Menus, the map and F10 stay normal. Prompts on screen still show the original buttons.",
    "choices": [
     "cross / A",
     "circle / B",
     "square / X",
     "triangle / Y",
     "L1 / LB",
     "R1 / RB",
     "L2 / LT",
     "R2 / RT",
     "L3 / LS",
     "R3 / RS",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options / Menu",
     "touchpad click / View"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_edge_left_paddle",
    "label": "Left paddle",
    "about": "DualSense Edge only, untested: the button its left paddle also presses.",
    "choices": [
     "off",
     "cross",
     "circle",
     "square",
     "triangle",
     "L1",
     "R1",
     "L2",
     "R2",
     "L3",
     "R3",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options",
     "touchpad click"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_edge_right_paddle",
    "label": "Right paddle",
    "about": "DualSense Edge only, untested: the button its right paddle also presses.",
    "choices": [
     "off",
     "cross",
     "circle",
     "square",
     "triangle",
     "L1",
     "R1",
     "L2",
     "R2",
     "L3",
     "R3",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options",
     "touchpad click"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_edge_left_fn",
    "label": "Left Fn",
    "about": "DualSense Edge only, untested: the button its left Fn button also presses.",
    "choices": [
     "off",
     "cross",
     "circle",
     "square",
     "triangle",
     "L1",
     "R1",
     "L2",
     "R2",
     "L3",
     "R3",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options",
     "touchpad click"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "controller_edge_right_fn",
    "label": "Right Fn",
    "about": "DualSense Edge only, untested: the button its right Fn button also presses.",
    "choices": [
     "off",
     "cross",
     "circle",
     "square",
     "triangle",
     "L1",
     "R1",
     "L2",
     "R2",
     "L3",
     "R3",
     "d-pad up",
     "d-pad down",
     "d-pad left",
     "d-pad right",
     "options",
     "touchpad click"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture",
    "ini": "controller"
   }
  ]
 },
 "clancy": {
  "version": "1.9.2",
  "currentNames": true,
  "items": [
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
    "env": "CLANCY_LANGUAGE",
    "section": "picture"
   },
   {
    "key": "resolution",
    "label": "Resolution",
    "about": "Output size the title renders at: its window, its back buffers and the targets sized from the output (the render size is a part of it).",
    "choices": [
     "3840x2160",
     "2560x1440",
     "1920x1080",
     "1664x936",
     "1600x900",
     "1280x720",
     "5120x2160",
     "3840x1600",
     "3440x1440",
     "2560x1080",
     "5120x1440",
     "3840x1080"
    ],
    "when": {
     "kind": "start",
     "why": "the title makes its window and back buffers at this size once, at start"
    },
    "env": "CLANCY_RESOLUTION",
    "section": "picture"
   },
   {
    "key": "frame_rate",
    "label": "Frame-rate cap",
    "about": "Frames a second the title aims for: the frame interval it asks for and the least step of its game clock.",
    "choices": [
     "30",
     "40",
     "60",
     "120",
     "240"
    ],
    "when": {
     "kind": "now"
    },
    "env": "CLANCY_FRAME_RATE",
    "section": "picture"
   },
   {
    "key": "upscaler",
    "label": "Upscaler",
    "about": "What upscales the picture: NVIDIA DLSS, AMD FSR (FSR 4 on the AMD cards that have it, else FSR 3.1) or DittoSR (its folder dittosr beside clancy.exe, or CLANCY_DITTOSR_PATH), in place of the title's own, which renders at two thirds of the output size (off).",
    "choices": [
     "off",
     "dlss",
     "fsr",
     "dittosr"
    ],
    "when": {
     "kind": "reset"
    },
    "env": "CLANCY_UPSCALER",
    "section": "picture"
   },
   {
    "key": "upscaler_mode",
    "label": "Upscaler mode",
    "about": "Render size while DLSS, FSR or DittoSR upscales, each side as a part of the output's: native 1 (anti-aliasing alone, the output size), ultra quality 0.77, quality 0.667, balanced 0.58, performance 0.5, ultra performance 0.333, these to the nearest multiple of 16 pixels.",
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
    "env": "CLANCY_UPSCALER_SCALE",
    "section": "picture"
   },
   {
    "key": "dlss_rr",
    "label": "DLSS Ray Reconstruction (Experimental)",
    "about": "Replaces DLSS Super Resolution with NVIDIA DLSS Ray Reconstruction via local nvngx_dlssd.dll (in bin\\dlss), using the title's unpacked G-buffer (albedo, specular, normals, roughness). Needs DLSS upscaling. NVIDIA cards.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": "CLANCY_DLSS_RR",
    "section": "picture"
   },
   {
    "key": "title_denoisers",
    "label": "Title RT denoisers",
    "about": "Experimental: disables the title's own ray-tracing denoisers at startup for DLSS Ray Reconstruction: on (default), reflections (disables spatial reflection filters), reflections raw (also disables reflection temporal history while keeping GI/AO history), or off (also resets GI temporal history). Game build 1.0.2.1 only; takes effect on next start.",
    "choices": [
     "on",
     "reflections",
     "reflections raw",
     "off"
    ],
    "when": {
     "kind": "start",
     "why": "title denoiser patches are applied once at startup before the title runs"
    },
    "env": "CLANCY_TITLE_DENOISERS",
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
    "env": "CLANCY_SHARPENING",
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
    "env": "CLANCY_HUD_PLACEMENT",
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
    "env": "CLANCY_HUD_SCALE",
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
    "env": "CLANCY_EXPOSURE",
    "section": "picture"
   },
   {
    "key": "borderless",
    "label": "Borderless fullscreen",
    "about": "The window as a borderless one over its whole monitor (on), or a window with its frame (off). Alt+Enter switches too.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": "CLANCY_BORDERLESS",
    "section": "picture"
   },
   {
    "key": "hdr",
    "label": "HDR10 output",
    "about": "The picture as HDR10 on a display Windows has in HDR mode; the title then makes its own HDR picture. Off is the SDR picture.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the display is told to the title, and the swap chain's colour space chosen, once at start"
    },
    "env": "CLANCY_HDR",
    "section": "picture"
   },
   {
    "key": "hdr_paper_white",
    "label": "HDR paper white (nits)",
    "about": "How bright the SDR parts (the HUD and the menus) are on an HDR10 output. Works immediately without restarting.",
    "choices": [
     "80",
     "100",
     "120",
     "150",
     "203",
     "250",
     "300",
     "400",
     "500"
    ],
    "when": {
     "kind": "now"
    },
    "env": "CLANCY_HDR_PAPER_WHITE",
    "section": "picture"
   },
   {
    "key": "hdr_peak_nits",
    "label": "HDR peak brightness (nits)",
    "about": "The display's peak brightness as the title is told it, which its HDR tone mapping aims at. Default is what the display reports.",
    "choices": [
     "400",
     "600",
     "800",
     "1000",
     "1500",
     "2000",
     "4000"
    ],
    "when": {
     "kind": "start",
     "why": "the display is told to the title once, at start"
    },
    "env": "CLANCY_HDR_MAX_NITS",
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
    "env": "CLANCY_FRAME_GENERATION",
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
    "env": "CLANCY_FRAME_GENERATOR",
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
    "env": "CLANCY_REFLEX",
    "section": "picture"
   },
   {
    "key": "reflex_warp",
    "label": "Reflex 2 Frame Warp",
    "about": "Reprojects the finished frame to your newest look angle right before scanout via local nvngx_latewarp.dll (in bin\\dlss or bin\\streamline), with sub-frame mouse and stick prediction. Runs while frame generation is off. NVIDIA cards.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": "CLANCY_REFLEX_WARP",
    "section": "picture"
   },
   {
    "key": "antilag2",
    "label": "AMD Anti-Lag 2",
    "about": "The driver starts each frame's game tick as late as the card can take the frame, so what the pad does shows sooner. AMD cards. Off by itself while frame generation runs.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": "CLANCY_ANTILAG2",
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
    "env": "CLANCY_TEXTURE_DETAIL",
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
    "env": "CLANCY_CVV",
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
    "env": "CLANCY_FIRST_PERSON",
    "section": "picture"
   },
   {
    "key": "fov_third_on_foot",
    "label": "FOV: third person, on foot",
    "about": "Width of the view behind the character on foot, in horizontal degrees at 16:9. Default is the title's own. Game build 1.0.2.1 only. The number is exact for the title's normal view; where its camera is wider or tighter, so is yours.",
    "choices": [
     "80",
     "85",
     "90",
     "95",
     "100",
     "105",
     "110",
     "115",
     "120"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "fov_third_vehicle",
    "label": "FOV: third person, vehicle",
    "about": "Width of the view behind a vehicle you are in, in horizontal degrees at 16:9. Default is the title's own. Game build 1.0.2.1 only. The number is exact for the title's normal view; where its camera is wider or tighter, so is yours.",
    "choices": [
     "80",
     "85",
     "90",
     "95",
     "100",
     "105",
     "110",
     "115",
     "120"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "fov_first_on_foot",
    "label": "FOV: first person, on foot",
    "about": "Width of the first-person view on foot, in horizontal degrees at 16:9. Default is the title's own. Game build 1.0.2.1 only. The number is exact for the title's normal view; where its camera is wider or tighter, so is yours.",
    "choices": [
     "80",
     "85",
     "90",
     "95",
     "100",
     "105",
     "110",
     "115",
     "120"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "fov_first_vehicle",
    "label": "FOV: first person, vehicle",
    "about": "Width of the first-person view in a vehicle, in horizontal degrees at 16:9. Default is the title's own. Game build 1.0.2.1 only. The number is exact for the title's normal view; where its camera is wider or tighter, so is yours.",
    "choices": [
     "80",
     "85",
     "90",
     "95",
     "100",
     "105",
     "110",
     "115",
     "120"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "weather_fix",
    "label": "Weather fix",
    "about": "Experimental: puts right the title's stuck weather: expired weather holds, weather locks that scripts leave behind, and the season of the story chapter reached. Weather still changes slowly, by the title's own schedule. Game build 1.0.2.1 only.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the hook is placed once, before the title starts"
    },
    "env": "CLANCY_WEATHER_FIX",
    "section": "picture"
   },
   {
    "key": "crowd_density",
    "label": "Pedestrian density",
    "about": "How many people the streets have, as a part of the title's own number (those of scenarios too): fewer is lighter on the processor. Changes as people come and go. Game build 1.0.2.1 only.",
    "choices": [
     "25%",
     "50%",
     "75%",
     "100%"
    ],
    "when": {
     "kind": "now"
    },
    "env": "CLANCY_CROWD_DENSITY",
    "section": "picture"
   },
   {
    "key": "traffic_density",
    "label": "Traffic density",
    "about": "How many vehicles drive the roads and stand parked, as a part of the title's own number: fewer is lighter on the processor. Changes as vehicles come and go. Game build 1.0.2.1 only.",
    "choices": [
     "25%",
     "50%",
     "75%",
     "100%"
    ],
    "when": {
     "kind": "now"
    },
    "env": "CLANCY_TRAFFIC_DENSITY",
    "section": "picture"
   },
   {
    "key": "vsync",
    "label": "V-Sync",
    "about": "Each frame waits for the screen's refresh: no tearing, a little more input delay. Off: frames go to the screen as soon as they are made, the better choice with G-SYNC or FreeSync (with a frame-rate cap a little under the screen's rate).",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": "CLANCY_VSYNC",
    "section": "picture"
   },
   {
    "key": "vignette",
    "label": "Vignette",
    "about": "The darkened corners and edges of the picture, also when aiming or moving fast. Off removes them. Game build 1.0.2.1 only.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "film_grain",
    "label": "Film grain",
    "about": "Experimental: the noise the title lays over the picture. Off removes it. Not yet confirmed in game. Game build 1.0.2.1 only.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "lens_flares",
    "label": "Lens flares",
    "about": "Experimental: the flares bright lights and the sun leave on the lens. Off removes them. Not yet confirmed in game. Game build 1.0.2.1 only.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "depth_of_field",
    "label": "Depth of field",
    "about": "The blur of what is out of focus, also when aiming and in scenes. Off keeps everything sharp. Game build 1.0.2.1 only.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   "scaling_mode",
   "taa",
   "motion_blur",
   "motion_blur_limit",
   "motion_blur_scale",
   {
    "key": "gamma",
    "label": "Gamma",
    "about": "The picture's gamma: 2.40 by default, the standard for SDR (the title's step 15; each step 0.0533).",
    "choices": [
     "1.60",
     "1.65",
     "1.71",
     "1.76",
     "1.81",
     "1.87",
     "1.92",
     "1.97",
     "2.03",
     "2.08",
     "2.13",
     "2.19",
     "2.24",
     "2.29",
     "2.35",
     "2.40",
     "2.45",
     "2.51",
     "2.56",
     "2.61",
     "2.67",
     "2.72",
     "2.77",
     "2.83",
     "2.88",
     "2.93",
     "2.99",
     "3.04",
     "3.09",
     "3.15",
     "3.20"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   "sync_interval",
   "desired_fps",
   "directional_shadow_quality",
   "global_illumination_quality",
   "graphics_quality_preset",
   "lighting_quality",
   "local_shadow_quality",
   "mirror_quality",
   "particle_quality",
   "reflection_quality",
   "subsurface_scatter_quality",
   "tessellation",
   "texture_quality",
   "volumetrics_quality",
   "water_quality",
   "async_compute_enabled",
   "alpha_transmission",
   "bvh_quality",
   "damage_models_enabled",
   "decal_quality",
   "decoration_texture_shift",
   "deepsurface_quality",
   "directional_screen_space_shadow_quality",
   "fur_display_quality",
   "grass_lod",
   "hair_gpu_memory_budget",
   "hair_simulation_quality",
   "object_detail_distance",
   "texture_distance_all",
   "texture_distance_high_mat",
   "texture_distance_medium_mat",
   "texture_distance_low_mat",
   "texture_distance_buildings",
   "texture_distance_objects",
   "texture_distance_hd_models",
   "texture_distance_lone_hd",
   "texture_distance_distant",
   "texture_distance_far_1",
   "texture_distance_far_2",
   "texture_distance_far_3",
   "texture_distance_far_4",
   "small_cull_threshold",
   "texture_upgrades_a_frame",
   "texture_streaming_quality",
   "lens_flares_screen_res_div_exponent",
   "people_texture_limit",
   "people_props_texture_limit",
   "pom_quality",
   "rt_directional_shadows",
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
     "kind": "start",
     "why": "the title takes the value while it runs, but draws with it only once its renderer's resources are made again"
    },
    "env": null,
    "section": "untested"
   },
   "rt_lod_light_shadows",
   "rt_dynamic_shadows",
   "shadow_alpha_shadow_quality",
   "shadow_alpha_tinted_shadows",
   "shadow_grass_shadows",
   "shadow_long_shadows",
   "shadow_particle_shadows",
   "shadow_soft_shadows",
   "sharpen_intensity",
   "ssro_sample_count",
   "transfer_queues_enabled",
   "tree_quality",
   "tree_tessellation_enabled",
   "imposter_quality",
   "vehicle_lod_bias",
   "vehicle_texture_limit",
   "vehicle_hd_count",
   "volumetrics_lighting_quality",
   "volumetrics_raymarch_resolution_unclamped",
   "water_lighting_quality",
   "water_reflection_res_x",
   "water_reflection_res_y",
   "water_reflection_ssr",
   "water_simulation_quality",
   "water_surface_wave_sim_quality",
   "water_tessellation_quality",
   "weapon_texture_limit",
   "world_height_shadow_quality",
   "map_msaa",
   "vrs_enabled",
   "timecycle_quality",
   "texture_level_bias"
  ]
 },
 "bogdy": {
  "version": "2.4.0",
  "currentNames": false,
  "items": [
   {
    "key": "language",
    "label": "Language",
    "about": "Language of these menus and the overlay (F9, loading card): auto follows Windows; English or Spanish.",
    "choices": [
     "en",
     "es"
    ],
    "when": {
     "kind": "now"
    },
    "env": "BOGDY_LANGUAGE",
    "section": "picture"
   },
   {
    "key": "picture_mode",
    "label": "Picture mode",
    "about": "Xbox Series S or Series X with its picture: sets console, resolution, upscaler and render size together. Series S + FSR is fastest; 1440p native is sharpest. Custom: each option as set.",
    "choices": [
     "series-s-fsr",
     "series-s",
     "1080p-to-1440p",
     "1080p-fsr",
     "native-1440p",
     "series-x"
    ],
    "when": {
     "kind": "start",
     "why": "the console model is chosen when the game starts"
    },
    "env": "VICTORY_PICTURE_MODE",
    "section": "picture"
   },
   {
    "key": "resolution",
    "label": "Resolution",
    "about": "Output size: the window and everything sized from it. A size you pick here is used exactly; change the launcher's picture afterwards and its size applies again. Left alone, ultrawide takes the screen's width. The first start after a change prepares pipelines again.",
    "choices": [
     "5120x1440",
     "3840x2400",
     "3840x2160",
     "3840x1600",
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
     "kind": "start",
     "why": "the title makes its window and back buffers at this size once, at start"
    },
    "env": "BOGDY_RESOLUTION",
    "section": "picture"
   },
   {
    "key": "ultrawide",
    "label": "Ultrawide",
    "about": "Picture, HUD and menus in the screen's shape (VI-Ultrawide by outcome). Auto: only on screens wider than 16:9. A resolution you pick yourself is used as it is. The launcher's On or Off wins over this.",
    "choices": [
     "auto",
     "on",
     "off"
    ],
    "when": {
     "kind": "start",
     "why": "the title is patched for its picture shape before it starts"
    },
    "env": "BOGDY_ULTRAWIDE",
    "section": "picture"
   },
   {
    "key": "display_mode",
    "label": "Window mode",
    "about": "Borderless: fills the whole monitor with Direct Flip and instant Alt+Tab (default). Windowed: standard movable window with a frame. Alt+Enter toggles while playing.",
    "choices": [
     "borderless",
     "windowed"
    ],
    "when": {
     "kind": "now"
    },
    "env": "BOGDY_DISPLAY_MODE",
    "section": "picture"
   },
   {
    "key": "hdr",
    "label": "HDR10",
    "about": "HDR10 output (BT.2020 PQ). Auto (default): on only when Windows HDR is on for your display; SDR otherwise.",
    "choices": [
     "auto",
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title queries HDR capability once at startup"
    },
    "env": "BOGDY_HDR",
    "section": "picture"
   },
   {
    "key": "frame_rate",
    "label": "Frame-rate cap",
    "about": "Frames a second the title aims for: the frame interval it asks for and the least step of its game clock. Unlimited asks for 240 (above 60).",
    "choices": [
     "20",
     "30",
     "40",
     "60",
     "120",
     "unlimited"
    ],
    "when": {
     "kind": "now"
    },
    "env": "BOGDY_FRAME_RATE",
    "section": "picture"
   },
   {
    "key": "vsync",
    "label": "V-Sync",
    "about": "Presents at the display's refresh (no tearing, caps at the refresh rate). Off (default): presents at once, tearing allowed where the display can.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the swap chain's present interval is read once"
    },
    "env": "BOGDY_VSYNC",
    "section": "picture"
   },
   {
    "key": "antilag2_max_fps",
    "label": "Anti-Lag 2 frame limit",
    "about": "AMD driver frame limit while Anti-Lag 2 is on (off: none). Has no effect with Anti-Lag 2 off.",
    "choices": [
     "off",
     "30",
     "40",
     "60",
     "90",
     "120",
     "144"
    ],
    "when": {
     "kind": "now"
    },
    "env": "VICTORY_ANTILAG2_MAX_FPS",
    "section": "picture"
   },
   {
    "key": "upscaler",
    "label": "Upscaler",
    "about": "Game Default (TAAU) uses the game's upscaler. At 1920x1080 it renders at 1280x720. Select DLSS, FSR or XeSS to change the render scale.",
    "choices": [
     "off",
     "dlss",
     "fsr",
     "xess"
    ],
    "when": {
     "kind": "reset"
    },
    "env": "BOGDY_UPSCALER",
    "section": "picture"
   },
   {
    "key": "upscaler_mode",
    "label": "Upscaler mode",
    "about": "Native uses DLAA with DLSS. Series S supports up to 2560x1440 (experimental). At 1920x1080, Quality renders at 1280x720.",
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
    "env": "BOGDY_UPSCALER_SCALE",
    "section": "picture"
   },
   {
    "key": "upscaler_sharpening",
    "label": "Upscaler sharpening",
    "about": "Sharpening strength for the upscaled picture (off to 1.0): runs AMD RCAS or CAS under DLSS, FSR's own RCAS under FSR, none with the title's own upscaler.",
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
    "env": "BOGDY_SHARPENING",
    "section": "picture"
   },
   {
    "key": "upscaler_sharpener",
    "label": "DLSS sharpener",
    "about": "Sharpening filter used with DLSS: AMD RCAS (anti-ringing + denoise, default) or AMD CAS (contrast-adaptive micro-contrast). Switches live.",
    "choices": [
     "rcas",
     "cas"
    ],
    "when": {
     "kind": "now"
    },
    "env": "BOGDY_SHARPENER",
    "section": "picture"
   },
   {
    "key": "ray_reconstruction",
    "label": "Ray Reconstruction",
    "about": "Use DLSS to denoise ray-traced reflections and shadows. Requires nvngx_dlssd.dll. The title's spatial filters are configured at startup.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": "BOGDY_RR",
    "section": "picture"
   },
   {
    "key": "neural_rendering",
    "label": "Neural Rendering (DLSS 5)",
    "about": "Experimental. Needs RTX 50 and DLSS, FSR or XeSS upscaling. Supply NVIDIA's signed nvngx_dlssnr.dll in the dlss folder. Costs FPS and VRAM.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "neural_rendering_scale",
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
    "env": null,
    "section": "picture"
   },
   {
    "key": "frame_generation",
    "label": "Frame generation",
    "about": "Pictures generated between the title's frames: one, two or three to each (2x to 4x; 6x on RTX 50; FSR is 2x; XeSS is 2x on NVIDIA/AMD and up to 4x on Intel Arc). Needs DLSS, FSR or XeSS upscaling.",
    "choices": [
     "off",
     "2x",
     "3x",
     "4x",
     "6x"
    ],
    "when": {
     "kind": "now"
    },
    "env": "BOGDY_FRAME_GENERATION",
    "section": "picture"
   },
   {
    "key": "frame_generator",
    "label": "Frame generator",
    "about": "What generates the pictures between the title's frames: NVIDIA DLSS frame generation (Streamline; RTX 40/50 or MFG-Unlocker), AMD FSR (2x on any card), or Intel XeSS (2x on NVIDIA/AMD, 2x-4x on Intel Arc; libxess_fg.dll + libxell.dll in xess\\ beside bogdy.exe; takes effect on restart).",
    "choices": [
     "dlss",
     "fsr",
     "xess"
    ],
    "when": {
     "kind": "now"
    },
    "env": "BOGDY_FRAME_GENERATOR",
    "section": "picture"
   },
   {
    "key": "antilag2",
    "label": "AMD Anti-Lag 2",
    "about": "The driver starts each frame's game tick as late as the card can take it, so input shows sooner. AMD cards. V1.4 measured a frame-rate cost.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": "VICTORY_ANTILAG2",
    "section": "picture"
   },
   {
    "key": "fsr_version",
    "label": "FSR version",
    "about": "The FSR upscaler the runtime makes: the newest it offers (default), 4 (RDNA 4) or 3.1 (any card).",
    "choices": [
     "4",
     "3.1"
    ],
    "when": {
     "kind": "start",
     "why": "FSR reads it when it makes its context"
    },
    "env": "BOGDY_FSR_VERSION",
    "section": "picture"
   },
   {
    "key": "fsr_hudless",
    "label": "FSR FG without HUD",
    "about": "FSR frame generation is given the picture before the HUD, so the HUD does not ghost. AMD cards, test option.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the frame generator is set up with it once"
    },
    "env": "BOGDY_FSR_HUDLESS",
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
    "env": "BOGDY_REFLEX",
    "section": "picture"
   },
   {
    "key": "dlss_preset",
    "label": "DLSS preset",
    "about": "DLSS's model preset: K (default), J, L or M. NVIDIA cards.",
    "choices": [
     "J",
     "K",
     "L",
     "M"
    ],
    "when": {
     "kind": "start",
     "why": "DLSS is made with it"
    },
    "env": "BOGDY_DLSS_PRESET",
    "section": "picture"
   },
   {
    "key": "exposure",
    "label": "Exposure (EV)",
    "about": "Brightness offset of the finished picture, -2.0 to +2.0 EV. Live. 0.0 (default) leaves the picture as the game makes it.",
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
    "env": "BOGDY_EXPOSURE",
    "section": "picture"
   },
   {
    "key": "fps_mode",
    "label": "FPS mode",
    "about": "On: 60% of people and cars, cheaper local shadows, reflections, mirrors, tiny objects culled. Max: about 40%. Off (default): the game as set.",
    "choices": [
     "off",
     "on",
     "max"
    ],
    "when": {
     "kind": "start",
     "why": "FPS mode's options go in at the title's first apply"
    },
    "env": "BOGDY_FPS_MODE",
    "section": "picture"
   },
   {
    "key": "nvapi_cvv",
    "label": "NVIDIA CPU-visible VRAM",
    "about": "NVIDIA only: card memory the CPU writes through NVAPI (BAR1 above 256 MiB) where GPU upload heaps are missing. Off by default.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "NVAPI's card memory is chosen once, at start"
    },
    "env": "BOGDY_CVV",
    "section": "picture"
   },
   {
    "key": "frame_warp",
    "label": "Reflex 2 Frame Warp (Experimental)",
    "about": "Experimental NVIDIA Reflex 2 Frame Warp (requires nvngx_latewarp.dll in dlss/ or streamline/). Warps each HUDless 3D frame to your latest camera aim right before display while keeping the HUD unwarped. Best in 1st-person at high FPS without Frame Gen. Off by default.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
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
    "env": "BOGDY_TEXTURE_DETAIL",
    "section": "picture"
   },
   {
    "key": "depth_of_field",
    "label": "Depth of field",
    "about": "Experimental. Off: no depth-of-field blur, everything stays in focus.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title's shaders are translated with it once, at start"
    },
    "env": "BOGDY_DEPTH_OF_FIELD",
    "section": "picture"
   },
   {
    "key": "first_person",
    "label": "First-person view",
    "about": "Switches to the character's view on foot and while driving. F7 also toggles it. Game build 1.0.2.1 only.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": "BOGDY_FIRST_PERSON",
    "section": "picture"
   },
   {
    "key": "first_person_fov",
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
    "env": null,
    "section": "picture"
   },
   {
    "key": "vignette",
    "label": "Vignette",
    "about": "Experimental. Off: the corners of the picture are not darkened (the final pass runs a little slower).",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title's shaders are translated with it once, at start"
    },
    "env": "BOGDY_VIGNETTE",
    "section": "picture"
   },
   {
    "key": "aim_vignette",
    "label": "Aim and speed vignette",
    "about": "Experimental, game build 1.0.2.1 only. Off: no dark vignette when aiming or moving fast; the exposure then stays as it is too.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title's code is patched for it once, before it runs"
    },
    "env": "BOGDY_AIM_VIGNETTE",
    "section": "picture"
   },
   {
    "key": "weather_fix",
    "label": "Dynamic weather fix",
    "about": "Experimental. On: the weather changes over time and with the seasons again instead of staying stuck. Off (default): the game as it is.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title's code is patched for it once, before it runs"
    },
    "env": "BOGDY_WEATHER_FIX",
    "section": "picture"
   },
   {
    "key": "discord_presence",
    "label": "Discord Rich Presence",
    "about": "Shows on your Discord profile that you play BY BOGDY 6 PC EDITION. Local only: it speaks to the Discord app on this PC through its pipe (needs PowerShell 7), no other network.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": "VICTORY_DISCORD_PRESENCE",
    "section": "picture"
   },
   {
    "key": "skip_intro",
    "label": "Skip intro videos",
    "about": "The opening videos at start end at once and the game goes straight on: the boot video, or the videos named in VICTORY_SKIP_INTRO_LIST. Videos in the game (TV, phone, cutscenes) always play.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the intro videos play at start, before the menu can open"
    },
    "env": "VICTORY_SKIP_INTRO",
    "section": "picture"
   },
   {
    "key": "dark_edges",
    "label": "Dark screen edges",
    "about": "Experimental, partial: if square blocks show, turn it back on. Off: the top, bottom and sides are not darkened.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title's shaders are translated with it once, at start"
    },
    "env": "BOGDY_DARK_EDGES",
    "section": "picture"
   },
   {
    "key": "heat_haze",
    "label": "Heat haze",
    "about": "Experimental. Off: skips heat shimmer distortion while keeping sky and atmosphere intact.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title's shaders are translated with it once, at start"
    },
    "env": "BOGDY_HEAT_HAZE",
    "section": "picture"
   },
   {
    "key": "draw_scale",
    "label": "Draw distance scale",
    "about": "Scales object and grass detail distances and raises small-object culling below 100% to cut CPU draw calls live.",
    "choices": [
     "20%",
     "30%",
     "40%",
     "50%",
     "60%",
     "70%",
     "80%",
     "90%",
     "100%",
     "125%",
     "150%"
    ],
    "when": {
     "kind": "now"
    },
    "env": "BOGDY_DRAW_SCALE",
    "section": "picture"
   },
   {
    "key": "crowd_density",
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
    "env": "BOGDY_CROWD_DENSITY",
    "section": "picture"
   },
   {
    "key": "traffic_density",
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
    "env": "BOGDY_TRAFFIC_DENSITY",
    "section": "picture"
   },
   "scaling_mode",
   "taa",
   "motion_blur",
   "motion_blur_limit",
   "motion_blur_scale",
   "gamma",
   "sync_interval",
   {
    "key": "panel_scale",
    "label": "Performance overlay size",
    "about": "Resize the F9 performance overlay and its text. Large sizes shrink to fit the screen.",
    "choices": [
     "75%",
     "100%",
     "125%",
     "150%",
     "200%"
    ],
    "when": {
     "kind": "now"
    },
    "env": "BOGDY_PANEL_SCALE",
    "section": "picture"
   },
   {
    "key": "anisotropy",
    "label": "Anisotropic filtering",
    "about": "Least anisotropy of the title's anisotropic samplers: sharper ground and roads at an angle. Default: the title's own.",
    "choices": [
     "2x",
     "4x",
     "8x",
     "16x"
    ],
    "when": {
     "kind": "start",
     "why": "samplers are made with it once"
    },
    "env": "BOGDY_ANISOTROPY",
    "section": "picture",
    "ini": "textures"
   },
   {
    "key": "ray_tracing",
    "label": "Ray tracing preset",
    "about": "Off: the title's ray-traced shadows at their lowest. Lite: sun shadows medium, the rest low. Both refit moving objects every other frame. Full: the title's own (default).",
    "choices": [
     "off",
     "lite",
     "full"
    ],
    "when": {
     "kind": "start",
     "why": "the title reads its ray-tracing options at its first apply"
    },
    "env": "BOGDY_RT_PRESET",
    "section": "picture"
   },
   {
    "key": "host_ray_tracing",
    "label": "Ray tracing (host)",
    "about": "Hardware (default): the host builds and traces the ray-tracing structures. Off: rays trace an empty scene (no ray-traced shadows, less GPU and CPU).",
    "choices": [
     "hardware",
     "off"
    ],
    "when": {
     "kind": "start",
     "why": "the host decides once, when ray tracing is first made"
    },
    "env": "BOGDY_RT",
    "section": "picture",
    "ini": "ray_tracing"
   },
   {
    "key": "ds_triggers",
    "label": "DualSense triggers",
    "about": "Adaptive trigger effects on a DualSense: on (default), off, or auto (the title's).",
    "choices": [
     "on",
     "off",
     "auto"
    ],
    "when": {
     "kind": "start",
     "why": "the pad reads it when it starts"
    },
    "env": "BOGDY_DS_TRIGGERS",
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "ds_haptics",
    "label": "DualSense haptics",
    "about": "Haptic feedback from the game's rumble on a DualSense: auto (default), on or off.",
    "choices": [
     "auto",
     "on",
     "off"
    ],
    "when": {
     "kind": "start",
     "why": "the pad reads it when it starts"
    },
    "env": "BOGDY_DS_HAPTICS",
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "ds_lightbar",
    "label": "DualSense lightbar",
    "about": "Lightbar colour of a DualSense. Default: the game's own.",
    "choices": [
     "blue",
     "red",
     "amber",
     "magenta",
     "white",
     "off"
    ],
    "when": {
     "kind": "start",
     "why": "the pad reads it when it starts"
    },
    "env": "BOGDY_DS_LIGHTBAR",
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "ds_strength_left",
    "label": "Left trigger strength",
    "about": "Strength of the left trigger's effects on a DualSense: strong (default), medium, weak or off.",
    "choices": [
     "strong",
     "medium",
     "weak",
     "off"
    ],
    "when": {
     "kind": "now"
    },
    "env": "BOGDY_DS_TRIGGER_STRENGTH_L",
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "ds_strength_right",
    "label": "Right trigger strength",
    "about": "Strength of the right trigger's effects on a DualSense: medium (default), strong, weak or off.",
    "choices": [
     "medium",
     "strong",
     "weak",
     "off"
    ],
    "when": {
     "kind": "now"
    },
    "env": "BOGDY_DS_TRIGGER_STRENGTH_R",
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "pad_a",
    "label": "Gamepad A",
    "about": "What this gamepad button gives the game. Default: itself. Live.",
    "choices": [
     "A",
     "B",
     "X",
     "Y",
     "LB",
     "RB",
     "LS",
     "RS",
     "View",
     "Menu",
     "Up",
     "Down",
     "Left",
     "Right"
    ],
    "when": {
     "kind": "now"
    },
    "env": "VICTORY_PAD_A",
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "pad_b",
    "label": "Gamepad B",
    "about": "What this gamepad button gives the game. Default: itself. Live.",
    "choices": [
     "A",
     "B",
     "X",
     "Y",
     "LB",
     "RB",
     "LS",
     "RS",
     "View",
     "Menu",
     "Up",
     "Down",
     "Left",
     "Right"
    ],
    "when": {
     "kind": "now"
    },
    "env": "VICTORY_PAD_B",
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "pad_x",
    "label": "Gamepad X",
    "about": "What this gamepad button gives the game. Default: itself. Live.",
    "choices": [
     "A",
     "B",
     "X",
     "Y",
     "LB",
     "RB",
     "LS",
     "RS",
     "View",
     "Menu",
     "Up",
     "Down",
     "Left",
     "Right"
    ],
    "when": {
     "kind": "now"
    },
    "env": "VICTORY_PAD_X",
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "pad_y",
    "label": "Gamepad Y",
    "about": "What this gamepad button gives the game. Default: itself. Live.",
    "choices": [
     "A",
     "B",
     "X",
     "Y",
     "LB",
     "RB",
     "LS",
     "RS",
     "View",
     "Menu",
     "Up",
     "Down",
     "Left",
     "Right"
    ],
    "when": {
     "kind": "now"
    },
    "env": "VICTORY_PAD_Y",
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "pad_lb",
    "label": "Gamepad LB",
    "about": "What this gamepad button gives the game. Default: itself. Live.",
    "choices": [
     "A",
     "B",
     "X",
     "Y",
     "LB",
     "RB",
     "LS",
     "RS",
     "View",
     "Menu",
     "Up",
     "Down",
     "Left",
     "Right"
    ],
    "when": {
     "kind": "now"
    },
    "env": "VICTORY_PAD_LB",
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "pad_rb",
    "label": "Gamepad RB",
    "about": "What this gamepad button gives the game. Default: itself. Live.",
    "choices": [
     "A",
     "B",
     "X",
     "Y",
     "LB",
     "RB",
     "LS",
     "RS",
     "View",
     "Menu",
     "Up",
     "Down",
     "Left",
     "Right"
    ],
    "when": {
     "kind": "now"
    },
    "env": "VICTORY_PAD_RB",
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "pad_ls",
    "label": "Gamepad left stick click",
    "about": "What this gamepad button gives the game. Default: itself. Live.",
    "choices": [
     "A",
     "B",
     "X",
     "Y",
     "LB",
     "RB",
     "LS",
     "RS",
     "View",
     "Menu",
     "Up",
     "Down",
     "Left",
     "Right"
    ],
    "when": {
     "kind": "now"
    },
    "env": "VICTORY_PAD_LS",
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "pad_rs",
    "label": "Gamepad right stick click",
    "about": "What this gamepad button gives the game. Default: itself. Live.",
    "choices": [
     "A",
     "B",
     "X",
     "Y",
     "LB",
     "RB",
     "LS",
     "RS",
     "View",
     "Menu",
     "Up",
     "Down",
     "Left",
     "Right"
    ],
    "when": {
     "kind": "now"
    },
    "env": "VICTORY_PAD_RS",
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "pad_view",
    "label": "Gamepad View",
    "about": "What this gamepad button gives the game. Default: itself. Live.",
    "choices": [
     "A",
     "B",
     "X",
     "Y",
     "LB",
     "RB",
     "LS",
     "RS",
     "View",
     "Menu",
     "Up",
     "Down",
     "Left",
     "Right"
    ],
    "when": {
     "kind": "now"
    },
    "env": "VICTORY_PAD_VIEW",
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "pad_menu",
    "label": "Gamepad Menu",
    "about": "What this gamepad button gives the game. Default: itself. Live.",
    "choices": [
     "A",
     "B",
     "X",
     "Y",
     "LB",
     "RB",
     "LS",
     "RS",
     "View",
     "Menu",
     "Up",
     "Down",
     "Left",
     "Right"
    ],
    "when": {
     "kind": "now"
    },
    "env": "VICTORY_PAD_MENU",
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "pad_up",
    "label": "Gamepad d-pad up",
    "about": "What this gamepad button gives the game. Default: itself. Live.",
    "choices": [
     "A",
     "B",
     "X",
     "Y",
     "LB",
     "RB",
     "LS",
     "RS",
     "View",
     "Menu",
     "Up",
     "Down",
     "Left",
     "Right"
    ],
    "when": {
     "kind": "now"
    },
    "env": "VICTORY_PAD_UP",
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "pad_down",
    "label": "Gamepad d-pad down",
    "about": "What this gamepad button gives the game. Default: itself. Live.",
    "choices": [
     "A",
     "B",
     "X",
     "Y",
     "LB",
     "RB",
     "LS",
     "RS",
     "View",
     "Menu",
     "Up",
     "Down",
     "Left",
     "Right"
    ],
    "when": {
     "kind": "now"
    },
    "env": "VICTORY_PAD_DOWN",
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "pad_left",
    "label": "Gamepad d-pad left",
    "about": "What this gamepad button gives the game. Default: itself. Live.",
    "choices": [
     "A",
     "B",
     "X",
     "Y",
     "LB",
     "RB",
     "LS",
     "RS",
     "View",
     "Menu",
     "Up",
     "Down",
     "Left",
     "Right"
    ],
    "when": {
     "kind": "now"
    },
    "env": "VICTORY_PAD_LEFT",
    "section": "picture",
    "ini": "controller"
   },
   {
    "key": "pad_right",
    "label": "Gamepad d-pad right",
    "about": "What this gamepad button gives the game. Default: itself. Live.",
    "choices": [
     "A",
     "B",
     "X",
     "Y",
     "LB",
     "RB",
     "LS",
     "RS",
     "View",
     "Menu",
     "Up",
     "Down",
     "Left",
     "Right"
    ],
    "when": {
     "kind": "now"
    },
    "env": "VICTORY_PAD_RIGHT",
    "section": "picture",
    "ini": "controller"
   },
   "directional_shadow_quality",
   "global_illumination_quality",
   "lighting_quality",
   "local_shadow_quality",
   "mirror_quality",
   "particle_quality",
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
     "kind": "start",
     "why": "a crash was reported after changing reflections during play"
    },
    "env": null,
    "section": "untested"
   },
   "subsurface_scatter_quality",
   "tessellation",
   "volumetrics_quality",
   "water_quality",
   "async_compute_enabled",
   "alpha_transmission",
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
    "section": "picture",
    "ini": "ray_tracing"
   },
   "damage_models_enabled",
   "decal_quality",
   {
    "key": "decoration_resolution_shift",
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
   "deepsurface_quality",
   "directional_screen_space_shadow_quality",
   "fur_display_quality",
   "grass_lod",
   "hair_gpu_memory_budget",
   "hair_simulation_quality",
   {
    "key": "lod_scale",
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
    "section": "picture",
    "ini": "textures"
   },
   {
    "key": "tex_lod_scale_global",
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
    "key": "tex_lod_scale_mat_high",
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
    "key": "tex_lod_scale_mat_med",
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
    "key": "tex_lod_scale_mat_low",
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
    "key": "tex_lod_scale_buildings",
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
    "key": "tex_lod_scale_objects",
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
    "key": "tex_lod_scale_hd",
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
    "key": "tex_lod_scale_orphan_hd",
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
    "key": "tex_lod_scale_lod",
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
    "section": "picture",
    "ini": "textures"
   },
   {
    "key": "tex_lod_scale_slod1",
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
    "key": "tex_lod_scale_slod2",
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
    "key": "tex_lod_scale_slod3",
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
    "key": "tex_lod_scale_slod4",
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
   "small_cull_threshold",
   {
    "key": "max_tex_upgrades_per_frame",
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
   "texture_streaming_quality",
   "lens_flares_screen_res_div_exponent",
   {
    "key": "ped_max_texture_quality",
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
    "key": "ped_prop_max_texture_quality",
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
   "pom_quality",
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
    "section": "picture",
    "ini": "ray_tracing"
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
    "section": "picture",
    "ini": "ray_tracing"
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
    "section": "picture",
    "ini": "ray_tracing"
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
    "section": "picture",
    "ini": "ray_tracing"
   },
   "shadow_alpha_shadow_quality",
   "shadow_alpha_tinted_shadows",
   "shadow_grass_shadows",
   "shadow_long_shadows",
   "shadow_particle_shadows",
   "shadow_soft_shadows",
   "ssro_sample_count",
   "transfer_queues_enabled",
   "tree_quality",
   "tree_tessellation_enabled",
   "imposter_quality",
   "vehicle_lod_bias",
   {
    "key": "vehicle_max_texture_quality",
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
   "vehicle_hd_count",
   "volumetrics_lighting_quality",
   "volumetrics_raymarch_resolution_unclamped",
   "water_lighting_quality",
   "water_reflection_res_x",
   "water_reflection_res_y",
   "water_reflection_ssr",
   "water_simulation_quality",
   "water_surface_wave_sim_quality",
   "water_tessellation_quality",
   {
    "key": "weapon_max_texture_quality",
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
   "world_height_shadow_quality",
   "map_msaa",
   "vrs_enabled",
   "timecycle_quality",
   {
    "key": "manual_mip_bias",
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
    "section": "picture",
    "ini": "textures"
   }
  ]
 },
 "tequila": {
  "version": "1.0.0",
  "currentNames": false,
  "items": [
   {
    "key": "resolution",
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
     "2880x1920",
     "2880x1800",
     "2560x1600",
     "2560x1440",
     "2560x1080",
     "2160x1440",
     "1920x1200",
     "1920x1080",
     "1920x800",
     "1680x1050",
     "1664x936",
     "1600x1200",
     "1600x900",
     "1440x1080",
     "1440x900",
     "1280x960",
     "1280x800",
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
    "key": "display_mode",
    "label": "Window mode",
    "about": "Borderless: fills the whole monitor with Direct Flip and instant Alt+Tab (default). Windowed: standard movable window with a frame. Alt+Enter toggles while playing.",
    "choices": [
     "borderless",
     "windowed"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_DISPLAY_MODE",
    "section": "picture"
   },
   {
    "key": "hdr",
    "label": "HDR",
    "about": "HDR10: the game's own picture. RenoDX HDR: softer highlights that keep their colour, deeper shadows. Needs HDR on in Windows, else SDR.",
    "choices": [
     "off",
     "on",
     "renodx"
    ],
    "when": {
     "kind": "start",
     "why": "the title queries HDR capability once at startup"
    },
    "env": "LARP_HDR",
    "section": "picture"
   },
   {
    "key": "hdr_peak_brightness",
    "label": "HDR peak brightness",
    "about": "Brightest highlights in HDR, in nits. Set it to your display's peak brightness. The game's default is 1000.",
    "choices": [
     "400",
     "500",
     "600",
     "700",
     "800",
     "900",
     "1000",
     "1100",
     "1200",
     "1300",
     "1400",
     "1500",
     "1600",
     "1700",
     "1800",
     "1900",
     "2000",
     "2500",
     "3000",
     "4000"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "hdr_black_level",
    "label": "HDR black level",
    "about": "How dark the shadows get in HDR. Lower gives deeper blacks. The game's default is 50.",
    "choices": [
     "0",
     "5",
     "10",
     "15",
     "20",
     "25",
     "30",
     "35",
     "40",
     "45",
     "50",
     "55",
     "60",
     "65",
     "70",
     "75",
     "80",
     "85",
     "90",
     "95",
     "100"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "hdr_brightness",
    "label": "HDR brightness",
    "about": "Overall brightness of the picture in HDR. Highlights stay under the peak brightness. The game's default is 50.",
    "choices": [
     "0",
     "5",
     "10",
     "15",
     "20",
     "25",
     "30",
     "35",
     "40",
     "45",
     "50",
     "55",
     "60",
     "65",
     "70",
     "75",
     "80",
     "85",
     "90",
     "95",
     "100"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "hdr_paper_white",
    "label": "HDR paper white",
    "about": "White level for HDR overlays and the standard HDR10 HUD in nits. RenoDX has its own UI brightness setting.",
    "choices": [
     "80",
     "100",
     "120",
     "150",
     "180",
     "203",
     "250",
     "300",
     "400",
     "500"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_HDR_PAPER_WHITE",
    "section": "picture"
   },
   {
    "key": "frame_rate",
    "label": "Frame-rate cap",
    "about": "Frames a second the title aims for: the frame interval it asks for and the least step of its game clock.",
    "choices": [
     "20",
     "25",
     "30",
     "40",
     "60",
     "80",
     "100",
     "120",
     "144",
     "240"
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
    "about": "Game Default (TAAU) uses the game's upscaler. At 1920x1080 it renders at 1280x720. Select DLSS, FSR or XeSS to change the render scale.",
    "choices": [
     "off",
     "dlss",
     "fsr",
     "xess"
    ],
    "when": {
     "kind": "reset"
    },
    "env": "LARP_UPSCALER",
    "section": "picture"
   },
   "upscaler_mode",
   "upscaler_sharpening",
   {
    "key": "upscaler_sharpener",
    "label": "DLSS sharpener",
    "about": "Sharpening filter used with DLSS: AMD RCAS (anti-ringing + denoise, default) or AMD CAS (contrast-adaptive micro-contrast). Switches live.",
    "choices": [
     "rcas",
     "cas"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_SHARPENER",
    "section": "picture"
   },
   {
    "key": "ray_reconstruction",
    "label": "Ray Reconstruction",
    "about": "DLSS cleans up ray tracing. Force on: not paused at low VRAM, also for Max RT (next start). Can overfill VRAM and stutter.",
    "choices": [
     "off",
     "on",
     "force on"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_RR",
    "section": "picture"
   },
   {
    "key": "neural_rendering",
    "label": "Neural Rendering (DLSS 5)",
    "about": "Off by default. Native Windows + upscaler. Force on: skips VRAM/guardrail/backoff pauses (can overfill VRAM). Get Runtimes in System.",
    "choices": [
     "off",
     "on",
     "force on"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_NEURAL_RENDERING",
    "section": "picture"
   },
   {
    "key": "neural_rendering_scale",
    "label": "Neural Rendering resolution",
    "about": "Default 70% (Quality) looks close to 100% for just over half its GPU cost. For more speed: 60% (Balanced) or 50% (Performance).",
    "choices": [
     "25%",
     "30%",
     "35%",
     "40%",
     "45%",
     "50%",
     "55%",
     "60%",
     "65%",
     "70%",
     "75%",
     "80%",
     "85%",
     "90%",
     "95%",
     "100%"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "frame_generation",
    "label": "Frame generation",
    "about": "Pictures generated between the title's frames: one, two or three to each (2x to 4x; FSR is 2x; XeSS is 2x on NVIDIA/AMD and up to 4x on Intel Arc). Needs DLSS, FSR or XeSS upscaling.",
    "choices": [
     "off",
     "2x",
     "3x",
     "4x"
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
    "about": "What generates the pictures between the title's frames: NVIDIA DLSS frame generation (Streamline; RTX 40/50 or MFG-Unlocker), AMD FSR (2x on any card), or Intel XeSS (2x on NVIDIA/AMD, 2x-4x on Intel Arc; libxess_fg.dll + libxell.dll in xess\\ beside vodka.exe; takes effect on restart).",
    "choices": [
     "dlss",
     "fsr",
     "xess"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_FRAME_GENERATOR",
    "section": "picture"
   },
   "reflex",
   {
    "key": "frame_warp",
    "label": "Reflex 2 Frame Warp",
    "about": "Experimental. Warps the 3D view to your aim. RTX, nvngx_latewarp.dll and an upscaler. Alone or with DLSS FG, not FSR/XeSS FG. Off by default.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "frame_warp_reach",
    "label": "Frame Warp reach",
    "about": "Degrees Frame Warp may turn a frame (less in 3rd person, vehicles, low FPS). Above 1.9 leaves NGX's cleanest kernel: more edge smear.",
    "choices": [
     "1.0",
     "1.5",
     "1.9",
     "2.5",
     "3.0",
     "4.0"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_FRAME_WARP_MAX_DEG",
    "section": "picture"
   },
   "texture_detail",
   {
    "key": "full_reflections",
    "label": "Full-detail reflections",
    "about": "Traces ray-traced reflections at full detail at every quality level, as the title's Ultra does. Costs GPU time.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title's quality table is changed at the start"
    },
    "env": "LARP_FULL_REFLECTIONS",
    "section": "picture"
   },
   {
    "key": "depth_of_field",
    "label": "Depth of field",
    "about": "Experimental. Off: no depth-of-field blur, everything stays in focus.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title's shaders are translated with it once, at start"
    },
    "env": "LARP_DEPTH_OF_FIELD",
    "section": "picture"
   },
   "first_person",
   {
    "key": "first_person_fov",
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
    "env": null,
    "section": "picture"
   },
   {
    "key": "vignette",
    "label": "Vignette",
    "about": "Experimental. Off: the corners of the picture are not darkened (the final pass runs a little slower).",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title's shaders are translated with it once, at start"
    },
    "env": "LARP_VIGNETTE",
    "section": "picture"
   },
   {
    "key": "aim_vignette",
    "label": "Aim and speed vignette",
    "about": "Experimental, game build 1.0.2.1 only. Off: no dark vignette when aiming or moving fast; the exposure then stays as it is too.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title's code is patched for it once, before it runs"
    },
    "env": "LARP_AIM_VIGNETTE",
    "section": "picture"
   },
   {
    "key": "dark_edges",
    "label": "Dark screen edges",
    "about": "Experimental, partial: if square blocks show, turn it back on. Off: the top, bottom and sides are not darkened.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title's shaders are translated with it once, at start"
    },
    "env": "LARP_DARK_EDGES",
    "section": "picture"
   },
   {
    "key": "heat_haze",
    "label": "Heat haze",
    "about": "Experimental. Off: skips heat shimmer distortion while keeping sky and atmosphere intact.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title's shaders are translated with it once, at start"
    },
    "env": "LARP_HEAT_HAZE",
    "section": "picture"
   },
   {
    "key": "draw_scale",
    "label": "Draw distance scale",
    "about": "Scales object, grass and nearby texture detail distances. Default 100%. Higher values increase CPU and VRAM use.",
    "choices": [
     "20%",
     "30%",
     "40%",
     "50%",
     "60%",
     "70%",
     "80%",
     "90%",
     "100%",
     "125%",
     "150%"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_DRAW_SCALE",
    "section": "picture"
   },
   {
    "key": "crowd_density",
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
    "env": "LARP_CROWD_DENSITY",
    "section": "picture"
   },
   {
    "key": "traffic_density",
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
    "env": "LARP_TRAFFIC_DENSITY",
    "section": "picture"
   },
   "scaling_mode",
   "taa",
   "motion_blur",
   "motion_blur_limit",
   "motion_blur_scale",
   "gamma",
   "sync_interval",
   {
    "key": "rain_fix",
    "label": "Rain Fix override (F10)",
    "about": "Default follows the launcher. On or Off overrides it immediately. Missions and cutscenes keep their own rain.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "hud_placement",
    "label": "HUD placement",
    "about": "On a picture wider than 16:9: the HUD and the menus in its 16:9 middle or at the screen's edges.",
    "choices": [
     "centered",
     "screen edges"
    ],
    "when": {
     "kind": "start",
     "why": "the interface is laid out for one place, before the game begins"
    },
    "env": "LARP_HUD_PLACEMENT",
    "section": "picture"
   },
   {
    "key": "panel_scale",
    "label": "Performance overlay size",
    "about": "Resize the F9 performance overlay and its text. Large sizes shrink to fit the screen.",
    "choices": [
     "75%",
     "100%",
     "125%",
     "150%",
     "200%"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LARP_PANEL_SCALE",
    "section": "picture"
   },
   {
    "key": "perf_alerts",
    "label": "Perf Alerts",
    "about": "Auto warns only when VRAM, memory or shader compiling hurts FPS (F11 hides it). Always shows what limits FPS at the top. Off: none.",
    "choices": [
     "auto",
     "always",
     "off"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   "desired_fps",
   "directional_shadow_quality",
   "global_illumination_quality",
   "graphics_quality_preset",
   "lighting_quality",
   "local_shadow_quality",
   "mirror_quality",
   "particle_quality",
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
     "kind": "start",
     "why": "a crash was reported after changing reflections during play"
    },
    "env": null,
    "section": "untested"
   },
   "subsurface_scatter_quality",
   "tessellation",
   "texture_quality",
   "volumetrics_quality",
   "water_quality",
   "async_compute_enabled",
   "alpha_transmission",
   "bvh_quality",
   "damage_models_enabled",
   "decal_quality",
   {
    "key": "decoration_resolution_shift",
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
   "deepsurface_quality",
   "directional_screen_space_shadow_quality",
   "fur_display_quality",
   "grass_lod",
   "hair_gpu_memory_budget",
   "hair_simulation_quality",
   {
    "key": "lod_scale",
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
    "key": "tex_lod_scale_global",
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
    "key": "tex_lod_scale_mat_high",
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
    "key": "tex_lod_scale_mat_med",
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
    "key": "tex_lod_scale_mat_low",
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
    "key": "tex_lod_scale_buildings",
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
    "key": "tex_lod_scale_objects",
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
    "key": "tex_lod_scale_hd",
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
    "key": "tex_lod_scale_orphan_hd",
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
    "key": "tex_lod_scale_lod",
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
    "key": "tex_lod_scale_slod1",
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
    "key": "tex_lod_scale_slod2",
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
    "key": "tex_lod_scale_slod3",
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
    "key": "tex_lod_scale_slod4",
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
   "small_cull_threshold",
   {
    "key": "max_tex_upgrades_per_frame",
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
   "texture_streaming_quality",
   "lens_flares_screen_res_div_exponent",
   {
    "key": "ped_max_texture_quality",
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
    "key": "ped_prop_max_texture_quality",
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
   "pom_quality",
   "rt_directional_shadows",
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
     "kind": "start",
     "why": "the title makes the scene they are traced in once, at start"
    },
    "env": null,
    "section": "untested"
   },
   "rt_lod_light_shadows",
   "rt_dynamic_shadows",
   "shadow_alpha_shadow_quality",
   "shadow_alpha_tinted_shadows",
   "shadow_grass_shadows",
   "shadow_long_shadows",
   "shadow_particle_shadows",
   "shadow_soft_shadows",
   "sharpen_intensity",
   "ssro_sample_count",
   "transfer_queues_enabled",
   "tree_quality",
   {
    "key": "tree_tessellation_enabled",
    "label": "Tree tessellation",
    "about": "Tessellation of trees. Off can reduce tree flicker and GPU load; needs a restart.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "tessellation changes require a restart to avoid geometry corruption"
    },
    "env": null,
    "section": "untested"
   },
   "imposter_quality",
   "vehicle_lod_bias",
   {
    "key": "vehicle_max_texture_quality",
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
   "vehicle_hd_count",
   "volumetrics_lighting_quality",
   "volumetrics_raymarch_resolution_unclamped",
   "water_lighting_quality",
   "water_reflection_res_x",
   "water_reflection_res_y",
   "water_reflection_ssr",
   "water_simulation_quality",
   "water_surface_wave_sim_quality",
   "water_tessellation_quality",
   {
    "key": "weapon_max_texture_quality",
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
   "world_height_shadow_quality",
   "map_msaa",
   "vrs_enabled",
   "timecycle_quality",
   {
    "key": "manual_mip_bias",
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
   }
  ]
 },
 "mandy": {
  "version": "2.2.6",
  "currentNames": true,
  "items": [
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
    "env": "LEONIDA_LANGUAGE",
    "section": "picture"
   },
   {
    "key": "resolution",
    "label": "Resolution",
    "about": "Output size the title renders at: its window, its back buffers and the targets sized from the output (the render size is a part of it).",
    "choices": [
     "5120x2160",
     "3840x2160",
     "5120x1440",
     "3840x1600",
     "3440x1440",
     "3840x1080",
     "2560x1440",
     "2560x1080",
     "1920x1080",
     "1664x936",
     "1280x720"
    ],
    "when": {
     "kind": "start",
     "why": "the title makes its window and back buffers at this size once, at start"
    },
    "env": "LEONIDA_RESOLUTION",
    "section": "picture"
   },
   {
    "key": "frame_rate",
    "label": "Frame-rate cap",
    "about": "Frames a second the title aims for: the frame interval it asks for and the least step of its game clock.",
    "choices": [
     "30",
     "40",
     "60",
     "unlimited"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LEONIDA_FRAME_RATE",
    "section": "picture"
   },
   {
    "key": "upscaler",
    "label": "Upscaler",
    "about": "What upscales the picture: NVIDIA DLSS, AMD FSR (FSR 4 on the AMD cards that have it, else FSR 3.1), DittoSR (its folder dittosr beside leonida.exe, or LEONIDA_DITTOSR_PATH) or Intel XeSS (made for Intel Arc, runs on every card; its libxess.dll in a xess folder beside leonida.exe, or LEONIDA_XESS_PATH), in place of the title's own, which renders at two thirds of the output size (off).",
    "choices": [
     "off",
     "dlss",
     "fsr",
     "dittosr",
     "xess"
    ],
    "when": {
     "kind": "reset"
    },
    "env": "LEONIDA_UPSCALER",
    "section": "picture"
   },
   {
    "key": "upscaler_mode",
    "label": "Upscaler mode",
    "about": "Render size while DLSS, FSR, DittoSR or XeSS upscales, each side as a part of the output's: native 1 (anti-aliasing alone), ultra quality 0.77, quality 0.667, balanced 0.58, performance 0.5, ultra performance 0.333, to the nearest multiple of 16 pixels.",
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
    "env": "LEONIDA_UPSCALER_SCALE",
    "section": "picture"
   },
   {
    "key": "upscaler_sharpening",
    "label": "Upscaler sharpening",
    "about": "Sharpening of the upscaled picture: FSR's own under FSR, NVIDIA Image Scaling's under DLSS and XeSS, none with the title's own upscaler. DittoSR sharpens by its own dittosr.ini (sharpness). The title's own sharpening never runs with an upscaler.",
    "choices": [
     "off",
     "0.05",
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
    "env": "LEONIDA_SHARPENING",
    "section": "picture"
   },
   {
    "key": "dlss_rr",
    "label": "DLSS Ray Reconstruction",
    "about": "NVIDIA DLSS Ray Reconstruction in place of DLSS's upscaling: one network upscales and cleans the ray-traced light, for less grain and fewer black dots in reflections and at night. Experimental. NVIDIA RTX cards with DLSS as the upscaler, and NVIDIA's nvngx_dlssd.dll beside nvngx_dlss.dll, which the game does not include; without it DLSS upscales as usual. Costs frame rate.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LEONIDA_DLSS_RR",
    "section": "picture"
   },
   {
    "key": "raw_reflections",
    "label": "Raw reflections",
    "about": "While DLSS Ray Reconstruction runs, the game sends a ray for every pixel that shows a reflection, leaves its own filters out, and Ray Reconstruction alone cleans the reflections: sharper ones on water, glass, wet ground and paint. Experimental. Does nothing without Ray Reconstruction. Costs frames a second and some of the card's memory. The game makes its reflections again when it changes: the picture stops for about a second. Game build 1.0.2.1 only.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LEONIDA_RR_RAW_REFLECTIONS",
    "section": "picture"
   },
   {
    "key": "frame_warp",
    "label": "Frame Warp (Reflex 2)",
    "about": "Turns the last picture to follow your latest camera move just before it is shown, so turning feels quicker. Experimental: screen edges and close objects may look stretched while turning. Needs an NVIDIA RTX card with DLSS and NVIDIA's nvngx_latewarp.dll, which the game does not include.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LEONIDA_FRAME_WARP",
    "section": "picture"
   },
   {
    "key": "neural_rendering",
    "label": "Neural rendering (DLSS 5)",
    "about": "NVIDIA DLSS Neural Rendering over the picture DLSS upscaled: it redraws light, surfaces and skin. GeForce RTX 50 cards with DLSS only, and NVIDIA's nvngx_dlssnr.dll is needed. It costs frame rate and about 1 GB of the card's memory.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LEONIDA_DLSS_NR",
    "section": "picture"
   },
   {
    "key": "frame_warp_reach",
    "label": "Frame Warp: reach",
    "about": "The most Frame Warp turns a frame, in degrees (less in third person, at the wheel and at low frame rates). Above 1.9 the edges of the screen look more stretched.",
    "choices": [
     "1.0",
     "1.5",
     "1.9",
     "2.5",
     "3.0",
     "4.0"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LEONIDA_FRAME_WARP_MAX_DEG",
    "section": "picture"
   },
   {
    "key": "hdr",
    "label": "HDR",
    "about": "HDR10 output. HDR has to be on for the display in Windows; without it the picture stays SDR.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title asks for HDR once, at the start"
    },
    "env": "LEONIDA_HDR",
    "section": "picture"
   },
   {
    "key": "hdr_brightness",
    "label": "HDR: picture brightness",
    "about": "Overall brightness of the picture in HDR. Highlights stay under the peak brightness. The title's default is 50.",
    "choices": [
     "0",
     "5",
     "10",
     "15",
     "20",
     "25",
     "30",
     "35",
     "40",
     "45",
     "50",
     "55",
     "60",
     "65",
     "70",
     "75",
     "80",
     "85",
     "90",
     "95",
     "100"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "hdr_peak_brightness",
    "label": "HDR: peak brightness",
    "about": "Brightest highlights in HDR, in nits: the display's peak brightness. At default the title's 1000, or the peak Windows gives for the display where that is less.",
    "choices": [
     "400",
     "500",
     "600",
     "700",
     "800",
     "900",
     "1000",
     "1100",
     "1200",
     "1300",
     "1400",
     "1500",
     "1600",
     "1700",
     "1800",
     "1900",
     "2000",
     "2500",
     "3000",
     "4000"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "hdr_black_level",
    "label": "HDR: black level",
    "about": "How dark the shadows get in HDR. Lower gives deeper blacks. The title's default is 50.",
    "choices": [
     "0",
     "5",
     "10",
     "15",
     "20",
     "25",
     "30",
     "35",
     "40",
     "45",
     "50",
     "55",
     "60",
     "65",
     "70",
     "75",
     "80",
     "85",
     "90",
     "95",
     "100"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "hdr_paper_white",
    "label": "HDR: interface brightness",
    "about": "Brightness of the interface, the title's menus and the layer's own in HDR, in nits. The default is 150.",
    "choices": [
     "80",
     "100",
     "120",
     "150",
     "180",
     "203",
     "250",
     "300",
     "400",
     "500"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LEONIDA_HDR_PAPER_WHITE",
    "section": "picture"
   },
   {
    "key": "hud_placement",
    "label": "HUD placement",
    "about": "On an ultrawide screen: the HUD, the menus and the HUD of the mini-games in its 16:9 middle or at its edges. The map, backgrounds and fades fill the screen either way. Left alone: at the edges up to 21:9, in the middle beyond.",
    "choices": [
     "centered",
     "screen edges"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LEONIDA_HUD_PLACEMENT",
    "section": "picture"
   },
   {
    "key": "hud_scale",
    "label": "HUD scale",
    "about": "On an ultrawide screen: the size of the interface (80% at least).",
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
    "env": "LEONIDA_HUD_SCALE",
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
    "env": "LEONIDA_EXPOSURE",
    "section": "picture"
   },
   {
    "key": "full_reflections",
    "label": "Reflections in full detail",
    "about": "Ray-traced reflections on water, glass, wet ground and paint are traced on the full grid at every quality level of the global illumination, as the game does at Ultra alone. Costs frames a second. Off by default. Game build 1.0.2.1 only.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "reset"
    },
    "env": "LEONIDA_FULL_REFLECTIONS",
    "section": "picture"
   },
   {
    "key": "depth_of_field",
    "label": "Depth of field",
    "about": "The game blurs what is out of focus, when you aim and in cutscenes. Off: everything stays in focus. On by default. Takes effect at the next start: the few shaders it concerns are then made again.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the game's shaders are translated with it once, at the start"
    },
    "env": "LEONIDA_DEPTH_OF_FIELD",
    "section": "picture"
   },
   {
    "key": "heat_haze",
    "label": "Heat haze",
    "about": "The air that shimmers in the heat, far away and above hot ground. Off: it stays still, the sky and the haze of the distance as they are. On by default. Takes effect at the next start: the few shaders it concerns are then made again.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the game's shaders are translated with it once, at the start"
    },
    "env": "LEONIDA_HEAT_HAZE",
    "section": "picture"
   },
   {
    "key": "crowd_density",
    "label": "People in the streets",
    "about": "How many passers-by the game puts in its streets, of its own number (0% to 150%), at once. Fewer spares the processor and the draws of a dense place. In an online session the host's setting is everybody's. Game build 1.0.2.1 only.",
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
    "env": "LEONIDA_CROWD_DENSITY",
    "section": "picture"
   },
   {
    "key": "traffic_density",
    "label": "Cars in the streets",
    "about": "How many cars the game has driving and parked, of its own number (0% to 150%), at once. Fewer spares the processor and the draws of a dense place. In an online session the host's setting is everybody's. Game build 1.0.2.1 only.",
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
    "env": "LEONIDA_TRAFFIC_DENSITY",
    "section": "picture"
   },
   {
    "key": "perf_alerts",
    "label": "Performance alerts",
    "about": "Auto: a word on the screen when a problem you can do something about lasts (the card's memory full, the memory it shares with the PC nearly gone, many shaders being prepared). Always: also what holds the frame rate, at all times. F11 puts it away. Off by default. At once.",
    "choices": [
     "off",
     "auto",
     "always"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LEONIDA_PERF_ALERTS",
    "section": "picture"
   },
   {
    "key": "texture_sharpness",
    "label": "Texture sharpness",
    "about": "How fine the game's textures are drawn while DLSS or FSR scales the picture up. Soft, the default: as fine as the output calls for. Full: one level finer still, as the game asks its own upscaler, which can make lit roads sparkle at night. Off: as fine as the smaller picture.",
    "choices": [
     "off",
     "soft",
     "full"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LEONIDA_SECONDARY_MIP_BIAS",
    "section": "picture"
   },
   {
    "key": "frame_generation",
    "label": "Frame generation",
    "about": "Pictures generated between the title's frames: one to five to each (2x to 6x; FSR and DittoSR make one). Needs DLSS, FSR, DittoSR or XeSS upscaling.",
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
    "env": "LEONIDA_FRAME_GENERATION",
    "section": "picture"
   },
   {
    "key": "frame_generator",
    "label": "Frame generator",
    "about": "What generates the pictures between the title's frames: NVIDIA DLSS frame generation, AMD FSR's, MVFG, the layer's own (any card, up to 6x), DittoSR's (its ini's frame_gen=1), or XeFG, Intel XeSS frame generation (its DLLs in a xess folder beside leonida.exe; chosen at start; 2x on NVIDIA and AMD cards, up to 4x on Intel Arc). Each works with each upscaler.",
    "choices": [
     "dlss",
     "fsr",
     "mvfg",
     "ditto",
     "xefg"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LEONIDA_FRAME_GENERATOR",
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
    "env": "LEONIDA_REFLEX",
    "section": "picture"
   },
   {
    "key": "texture_detail",
    "label": "Texture detail",
    "about": "Streamed textures one or two levels coarser than the title asks for, at every distance: each level down takes about three quarters off the nearest textures' memory on the card. For a card whose memory fills (the VRAM row of the panel, F3).",
    "choices": [
     "full",
     "1 level down",
     "2 levels down"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LEONIDA_TEXTURE_DETAIL",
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
    "env": "LEONIDA_CVV",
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
    "env": "LEONIDA_FIRST_PERSON",
    "section": "picture"
   },
   {
    "key": "first_person_fov",
    "label": "First-person field of view",
    "about": "How wide the first-person view sees, in degrees across a 16:9 picture (a wider screen sees more at the sides). Aiming keeps its zoom. At default the game's own, about 84. Game build 1.0.2.1 only.",
    "choices": [
     "70",
     "75",
     "80",
     "85",
     "90",
     "95",
     "100",
     "105",
     "110",
     "115",
     "120"
    ],
    "when": {
     "kind": "now"
    },
    "env": "LEONIDA_FIRST_PERSON_FOV",
    "section": "picture"
   },
   "scaling_mode",
   "taa",
   "motion_blur",
   "motion_blur_limit",
   "motion_blur_scale",
   "gamma",
   "sync_interval",
   "desired_fps",
   "directional_shadow_quality",
   "global_illumination_quality",
   "graphics_quality_preset",
   "lighting_quality",
   "local_shadow_quality",
   "mirror_quality",
   "particle_quality",
   "reflection_quality",
   "subsurface_scatter_quality",
   "tessellation",
   "texture_quality",
   "volumetrics_quality",
   "water_quality",
   "async_compute_enabled",
   "alpha_transmission",
   "bvh_quality",
   "damage_models_enabled",
   "decal_quality",
   "decoration_texture_shift",
   "deepsurface_quality",
   "directional_screen_space_shadow_quality",
   "fur_display_quality",
   "grass_lod",
   "hair_gpu_memory_budget",
   "hair_simulation_quality",
   "texture_distance_all",
   "texture_distance_high_mat",
   "texture_distance_medium_mat",
   "texture_distance_low_mat",
   "texture_distance_buildings",
   "texture_distance_objects",
   "texture_distance_hd_models",
   "texture_distance_lone_hd",
   "texture_distance_distant",
   "texture_distance_far_1",
   "texture_distance_far_2",
   "texture_distance_far_3",
   "texture_distance_far_4",
   "small_cull_threshold",
   "texture_upgrades_a_frame",
   "texture_streaming_quality",
   "lens_flares_screen_res_div_exponent",
   "people_texture_limit",
   "people_props_texture_limit",
   "pom_quality",
   "rt_directional_shadows",
   "rt_local_shadows",
   "rt_lod_light_shadows",
   "rt_dynamic_shadows",
   "shadow_alpha_shadow_quality",
   "shadow_grass_shadows",
   "shadow_soft_shadows",
   "sharpen_intensity",
   "ssro_sample_count",
   "transfer_queues_enabled",
   "tree_quality",
   "tree_tessellation_enabled",
   "imposter_quality",
   "vehicle_lod_bias",
   "vehicle_texture_limit",
   "vehicle_hd_count",
   "volumetrics_lighting_quality",
   "volumetrics_raymarch_resolution_unclamped",
   "water_lighting_quality",
   "water_reflection_res_x",
   "water_reflection_res_y",
   "water_reflection_ssr",
   "water_simulation_quality",
   "water_surface_wave_sim_quality",
   "water_tessellation_quality",
   "weapon_texture_limit",
   "world_height_shadow_quality",
   "map_msaa",
   "vrs_enabled",
   "timecycle_quality",
   "texture_level_bias"
  ]
 },
 "darner": {
  "version": "2026.12.30.01",
  "currentNames": true,
  "items": [
   {
    "key": "resolution",
    "label": "Resolution",
    "about": "Output size the title renders at: its window, its back buffers and the targets sized from the output (the render size is a part of it). Sizes wider or less wide than 16:9 change the title's own list of them.",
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
     "kind": "start",
     "why": "the title makes its window and back buffers at this size once, at start"
    },
    "env": "DARNER_RESOLUTION",
    "section": "picture"
   },
   {
    "key": "display_mode",
    "label": "Window mode",
    "about": "Borderless: fills the whole monitor with Direct Flip and instant Alt+Tab (default). Windowed: standard movable window with a frame. Alt+Enter toggles while playing.",
    "choices": [
     "borderless",
     "windowed"
    ],
    "when": {
     "kind": "now"
    },
    "env": "DARNER_DISPLAY_MODE",
    "section": "picture"
   },
   {
    "key": "hdr",
    "label": "HDR10",
    "about": "HDR10 output (BT.2020 PQ). Requires Windows HDR turned on for your display; falls back cleanly to SDR otherwise.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title queries HDR capability once at startup"
    },
    "env": "DARNER_HDR",
    "section": "picture"
   },
   {
    "key": "frame_rate",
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
    "env": "DARNER_FRAME_RATE",
    "section": "picture"
   },
   {
    "key": "upscaler",
    "label": "Upscaler",
    "about": "Game Default (TAAU) uses the game's upscaler. At 1920x1080 it renders at 1280x720. Select DLSS, FSR or XeSS to change the render scale.",
    "choices": [
     "off",
     "dlss",
     "fsr",
     "xess"
    ],
    "when": {
     "kind": "reset"
    },
    "env": "DARNER_UPSCALER",
    "section": "picture"
   },
   {
    "key": "upscaler_mode",
    "label": "Upscaler mode",
    "about": "Native uses DLAA with DLSS. Series S supports up to 2560x1440 (experimental). At 1920x1080, Quality renders at 1280x720.",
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
    "env": "DARNER_UPSCALER_SCALE",
    "section": "picture"
   },
   {
    "key": "upscaler_sharpening",
    "label": "Upscaler sharpening",
    "about": "Sharpening strength for the upscaled picture (off to 1.0): runs AMD RCAS or CAS under DLSS, FSR's own RCAS under FSR, none with the title's own upscaler.",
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
    "env": "DARNER_SHARPENING",
    "section": "picture"
   },
   {
    "key": "upscaler_sharpener",
    "label": "DLSS sharpener",
    "about": "Sharpening filter used with DLSS: AMD RCAS (anti-ringing + denoise, default), AMD CAS (contrast-adaptive micro-contrast) or NVIDIA Image Scaling (follows edges). Switches live.",
    "choices": [
     "rcas",
     "cas",
     "nis"
    ],
    "when": {
     "kind": "now"
    },
    "env": "DARNER_SHARPENER",
    "section": "picture"
   },
   {
    "key": "ray_reconstruction",
    "label": "Ray Reconstruction",
    "about": "Use DLSS to denoise ray-traced reflections and shadows. Requires nvngx_dlssd.dll. The title's spatial filters are configured at startup.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": "DARNER_RR",
    "section": "picture"
   },
   {
    "key": "dlss_preset",
    "label": "DLSS model",
    "about": "The model DLSS works with. Default: M, and K at native size, where M costs more of the card's time.",
    "choices": [
     "k",
     "j",
     "m",
     "l"
    ],
    "when": {
     "kind": "now"
    },
    "env": "DARNER_DLSS_PRESET",
    "section": "picture"
   },
   {
    "key": "neural_rendering",
    "label": "Neural Rendering (DLSS 5)",
    "about": "Off by default. Needs DLSS or FSR as the upscaler, a card and driver that have it, and NVIDIA's own nvngx_dlssnr.dll, which you put into the dlss folder.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": null,
    "section": "picture"
   },
   {
    "key": "neural_rendering_scale",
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
    "env": null,
    "section": "picture"
   },
   {
    "key": "hud_placement",
    "label": "HUD placement",
    "about": "Experimental: where the radar is on a picture wider than 16:9, beside the rest of the interface or at the screen's edge.",
    "choices": [
     "centered",
     "screen edges"
    ],
    "when": {
     "kind": "now"
    },
    "env": "DARNER_HUD_PLACEMENT",
    "section": "picture"
   },
   {
    "key": "hud_scale",
    "label": "HUD scale",
    "about": "Experimental: the size of the radar, which stays in the lower left corner. At 3840x2160, where the engine draws the interface into the picture itself, only if Frame Warp was on at the start.",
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
    "env": "DARNER_HUD_SCALE",
    "section": "picture"
   },
   {
    "key": "exposure",
    "label": "Exposure (EV)",
    "about": "Makes the finished picture brighter or darker, not the interface over it (-2.0 to +2.0 EV).",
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
    "env": "DARNER_EXPOSURE",
    "section": "picture"
   },
   {
    "key": "frame_generation",
    "label": "Frame generation",
    "about": "Pictures generated between the title's frames: one to five to each (2x to 6x with DLSS where the card can; FSR is 2x). Needs DLSS or FSR as the upscaler.",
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
    "env": "DARNER_FRAME_GENERATION",
    "section": "picture"
   },
   {
    "key": "frame_generator",
    "label": "Frame generator",
    "about": "What generates the pictures between the title's frames: NVIDIA DLSS frame generation (Streamline; RTX 40/50 or MFG-Unlocker), AMD FSR (2x on any card) or Intel XeSS (2x on any card, more on Intel's).",
    "choices": [
     "dlss",
     "fsr",
     "xess"
    ],
    "when": {
     "kind": "now"
    },
    "env": "DARNER_FRAME_GENERATOR",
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
    "env": "DARNER_REFLEX",
    "section": "picture"
   },
   {
    "key": "frame_warp",
    "label": "NVIDIA Frame Warp",
    "about": "Right before each picture is shown, it is turned a little to where the mouse or the stick looks by then, so a turn shows sooner. Needs an RTX card and NVIDIA's nvngx_latewarp.dll (your own copy, in dlss\\ beside the program). With DLSS frame generation the generated pictures follow. The edges a turn brings in show a mirror of the picture's edge.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": "DARNER_FRAME_WARP",
    "section": "picture"
   },
   {
    "key": "frame_warp_reach",
    "label": "Frame Warp reach",
    "about": "How far Frame Warp turns a picture at the most. Up to 1.9° NVIDIA's warp stays clean; more follows fast turns further but can leave holes and grain at the edges of things.",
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
    "env": "DARNER_FRAME_WARP_MAX_DEG",
    "section": "picture"
   },
   {
    "key": "nvapi_cvv",
    "label": "NVAPI CPU-Visible VRAM (CVV)",
    "about": "For an NVIDIA card with Resizable BAR where Windows has no memory of the card the processor writes (RTX 20, or Windows before 11 24H2): NVIDIA's driver gives it, which is faster than without. Changes nothing where Windows has it.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the card's memory is taken once, at the start"
    },
    "env": "DARNER_CVV",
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
    "env": "DARNER_TEXTURE_DETAIL",
    "section": "picture"
   },
   {
    "key": "depth_of_field",
    "label": "Depth of field",
    "about": "Off: no blur, everything stays in focus.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": "DARNER_DEPTH_OF_FIELD",
    "section": "picture"
   },
   {
    "key": "first_person",
    "label": "First-person view",
    "about": "Switches to the character's view on foot and while driving. F7 also toggles it. Game build b99f876b only.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": "DARNER_FIRST_PERSON",
    "section": "picture"
   },
   {
    "key": "first_person_fov",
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
    "env": null,
    "section": "picture"
   },
   {
    "key": "vignette",
    "label": "Vignette",
    "about": "Off: the corners of the picture are not darkened.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": "DARNER_VIGNETTE",
    "section": "picture"
   },
   {
    "key": "aim_vignette",
    "label": "Aim and speed vignette",
    "about": "Experimental, game build b99f876b only. Off: no dark vignette when aiming or moving fast; the exposure then stays as it is too.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title's code is patched for it once, before it runs"
    },
    "env": "DARNER_AIM_VIGNETTE",
    "section": "picture"
   },
   {
    "key": "dark_edges",
    "label": "Dark screen edges",
    "about": "Off: the top, the bottom and the sides of the picture are not darkened.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": "DARNER_DARK_EDGES",
    "section": "picture"
   },
   {
    "key": "heat_haze",
    "label": "Heat haze",
    "about": "Off: the air over hot ground does not shimmer.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "now"
    },
    "env": "DARNER_HEAT_HAZE",
    "section": "picture"
   },
   {
    "key": "ray_tracing",
    "label": "Ray tracing",
    "about": "Off: nothing is built for rays and they find nothing, which is faster; rooms are darker. Software is the same as hardware here.",
    "choices": [
     "hardware",
     "software",
     "off"
    ],
    "when": {
     "kind": "start",
     "why": "the title takes memory for what rays find when it loads it"
    },
    "env": "DARNER_RAY_TRACING",
    "section": "picture"
   },
   {
    "key": "crowd_density",
    "label": "Crowd density",
    "about": "Scales ambient pedestrian and scenario spawn density live (0% to 150%) to cut CPU AI and draw load (b99f876b).",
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
    "env": "DARNER_CROWD_DENSITY",
    "section": "picture"
   },
   {
    "key": "traffic_density",
    "label": "Traffic density",
    "about": "Scales road and parked vehicle spawn density live (0% to 150%) to cut CPU simulation and draw load (b99f876b).",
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
    "env": "DARNER_TRAFFIC_DENSITY",
    "section": "picture"
   },
   {
    "key": "scaling_mode",
    "label": "Render scale (title's)",
    "about": "How large the title draws for its own upscaler, as a part of the output size; DLSS and FSR have their own.",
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
    "env": null,
    "section": "picture"
   },
   "taa",
   "motion_blur",
   "motion_blur_limit",
   "motion_blur_scale",
   "gamma",
   "sync_interval",
   {
    "key": "panel_scale",
    "label": "Performance overlay size",
    "about": "Resize the F9 performance overlay and its text. Large sizes shrink to fit the screen.",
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
    "env": "DARNER_PANEL_SCALE",
    "section": "picture"
   },
   "desired_fps",
   "directional_shadow_quality",
   "global_illumination_quality",
   "graphics_quality_preset",
   "lighting_quality",
   "local_shadow_quality",
   "mirror_quality",
   "particle_quality",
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
     "kind": "start",
     "why": "at once it can crash"
    },
    "env": null,
    "section": "untested"
   },
   "subsurface_scatter_quality",
   "tessellation",
   "texture_quality",
   "volumetrics_quality",
   "water_quality",
   {
    "key": "async_compute_enabled",
    "label": "Asynchronous compute",
    "about": "Lets the title run work on its asynchronous compute queue.",
    "choices": [
     "off",
     "on"
    ],
    "when": {
     "kind": "start",
     "why": "the title's switch for the queue is set once, before it runs"
    },
    "env": null,
    "section": "untested"
   },
   "alpha_transmission",
   "bvh_quality",
   "damage_models_enabled",
   "decal_quality",
   "decoration_texture_shift",
   "deepsurface_quality",
   "directional_screen_space_shadow_quality",
   "fur_display_quality",
   "grass_lod",
   "hair_gpu_memory_budget",
   "hair_simulation_quality",
   "object_detail_distance",
   "texture_distance_all",
   "texture_distance_high_mat",
   "texture_distance_medium_mat",
   "texture_distance_low_mat",
   "texture_distance_buildings",
   "texture_distance_objects",
   "texture_distance_hd_models",
   "texture_distance_lone_hd",
   "texture_distance_distant",
   "texture_distance_far_1",
   "texture_distance_far_2",
   "texture_distance_far_3",
   "texture_distance_far_4",
   "small_cull_threshold",
   "texture_upgrades_a_frame",
   "texture_streaming_quality",
   "lens_flares_screen_res_div_exponent",
   "people_texture_limit",
   "people_props_texture_limit",
   "pom_quality",
   "rt_directional_shadows",
   {
    "key": "rt_local_shadows",
    "label": "Ray-traced local shadows",
    "about": "Ray-traced shadows of local lights. Above \"low\", shadows of street lamps can go missing at night.",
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
    "env": null,
    "section": "untested"
   },
   "rt_lod_light_shadows",
   "rt_dynamic_shadows",
   "shadow_alpha_shadow_quality",
   "shadow_alpha_tinted_shadows",
   "shadow_grass_shadows",
   "shadow_long_shadows",
   "shadow_particle_shadows",
   "shadow_soft_shadows",
   "sharpen_intensity",
   "ssro_sample_count",
   "transfer_queues_enabled",
   "tree_quality",
   "tree_tessellation_enabled",
   "imposter_quality",
   "vehicle_lod_bias",
   "vehicle_texture_limit",
   "vehicle_hd_count",
   "volumetrics_lighting_quality",
   "volumetrics_raymarch_resolution_unclamped",
   "water_lighting_quality",
   "water_reflection_res_x",
   "water_reflection_res_y",
   "water_reflection_ssr",
   "water_simulation_quality",
   "water_surface_wave_sim_quality",
   "water_tessellation_quality",
   "weapon_texture_limit",
   "world_height_shadow_quality",
   "map_msaa",
   "vrs_enabled",
   "timecycle_quality",
   "texture_level_bias"
  ]
 }
};
