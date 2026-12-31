/**
 * Configuração recomendada do LARP City para esta máquina.
 *
 * Usa o que o VIceStation sabe de verdade: a placa (nome, fabricante, VRAM), a RAM, a tela e,
 * quando existe, o desempenho medido pelo próprio LARP na última sessão (linhas de FPS do play.log).
 *
 * 1. A placa recebe um nível (fraca, média, forte) pelo modelo; sem modelo conhecido, pela VRAM.
 * 2. Ajustes principais: upscaler da marca, resolução da tela, modo do upscaler pelo nível,
 *    texturas pela VRAM, Reflex nas NVIDIA, pipelines só com 64 GB de RAM, perfil Series X/S e
 *    stream_budget pela VRAM (guia de erros).
 * 3. Meta de 60 quadros na tela: o jogo roda a 30 (frame_rate) e a geração de quadros 2x dobra para
 *    60. Só se a última sessão mediu 60 de verdade, com folga, o jogo roda a 60 sem geração.
 * 4. Opções avançadas: todas as de qualidade (Baixo/Médio/Alto/Ultra) vão para o nível da placa:
 *    fraca = Baixo, média = Médio, forte = Alto. Nunca Ultra. As mais pesadas (ray tracing,
 *    iluminação global, volumétricos, sombras suaves, simulações) ficam um degrau abaixo. Os limites
 *    de textura também respeitam a VRAM.
 * 5. rt_local_shadows fica sempre em Baixo: acima disso o LARP desenha blocos quadrados nas sombras
 *    das luzes locais (larpcity/larp#2806, aberta).
 * 6. Medição: se a última sessão rodou abaixo de 27 FPS com a placa acima de 90% e os ajustes já
 *    estavam no nível recomendado, desce um nível; se sobrou folga (placa abaixo de 65% e a meta
 *    atingida), sobe um, até Forte.
 * Nada é gravado aqui: a lista vai para a tela, e o usuário escolhe aplicar.
 */
import { currentKey, keyInPort, qualityKeysFor, settingsByKeyFor, type SettingsPort } from '../shared/larp/port-settings';
import type { GpuTier, Profile, Recommendation, RecommendationInput, RecommendationsInfo } from '../shared/types';

/** Valores que o LARP usa quando o ajuste está no padrão (descrições do catálogo v1.3.0). */
const DEFAULTS: Record<string, string> = { texture_detail: 'full', keep_graphics_pipelines: 'off', frame_generation: 'off' };

const ORDER = ['3840x2160', '5120x1440', '3440x1440', '2560x1440', '1920x1080', '1664x936', '1280x720'];
const LEVELS = ['low', 'medium', 'high', 'ultra'] as const;
type Level = (typeof LEVELS)[number];
const TIERS: GpuTier[] = ['weak', 'medium', 'strong'];
const TIER_LEVEL: Record<GpuTier, Level> = { weak: 'low', medium: 'medium', strong: 'high' };

/** Opções avançadas de qualidade (Baixo/Médio/Alto/Ultra) que o jogo de fato lê. */
export const ADVANCED_QUALITY_KEYS = qualityKeysFor('larpcity');

/** As que mais pesam na placa: um degrau abaixo do nível geral. */
const HEAVY = /^(rt_directional_shadows|bvh_quality|global_illumination_quality|volumetrics_quality|volumetrics_lighting_quality|shadow_soft_shadows|water_simulation_quality|water_surface_wave_sim_quality|hair_simulation_quality|fur_display_quality|subsurface_scatter_quality)$/;
/** Limites de textura: além do nível, a VRAM manda. */
const VRAM_BOUND = /^(texture_streaming_quality|people_texture_limit|people_props_texture_limit|vehicle_texture_limit|weapon_texture_limit|hair_gpu_memory_budget)$/;
/** Ray tracing de luzes distantes e de objetos em movimento: só nas fortes. */
const RT_TOGGLES = ['rt_dynamic_shadows', 'rt_lod_light_shadows'];

const down = (l: Level, n = 1): Level => LEVELS[Math.max(0, LEVELS.indexOf(l) - n)];
const minLevel = (a: Level, b: Level): Level => (LEVELS.indexOf(a) <= LEVELS.indexOf(b) ? a : b);

/** Nível da placa pelo modelo; sem modelo conhecido, pela VRAM. A VRAM também limita. */
export function gpuTier(name: string | null, vramGB: number | null): GpuTier | null {
  const n = (name ?? '').toUpperCase();
  let tier: GpuTier | null = null;
  if (/RTX\s*(5090|5080|4090|4080|5070\s*TI|4070\s*TI)|RX\s*(9070|7900|7800\s*XT|6950|6900)/.test(n)) tier = 'strong';
  else if (/RTX\s*(5070|4070|3090|3080|5060\s*TI|4060\s*TI|3070)|RX\s*(9060|7700|7600\s*XT|6800|6750|6700)|ARC\s*(B580|A770)/.test(n)) tier = 'medium';
  else if (/RTX|GTX|RX\s*\d|ARC/.test(n)) tier = 'weak';
  else if (vramGB !== null) tier = vramGB >= 16 ? 'strong' : vramGB >= 10 ? 'medium' : 'weak';
  if (!tier) return null;
  if (vramGB !== null && vramGB <= 6) return 'weak';
  if (vramGB !== null && vramGB <= 8 && tier === 'strong') return 'medium';
  return tier;
}

function pickResolution(width: number, height: number): string | null {
  const exact = `${width}x${height}`;
  if (ORDER.includes(exact)) return exact;
  // A maior opção que cabe na tela e tem a mesma proporção.
  const ratio = width / height;
  const fit = ORDER.map(r => r.split('x').map(Number) as [number, number]).filter(([w, h]) => w <= width && h <= height && Math.abs(w / h - ratio) < 0.02);
  return fit.length ? `${fit[0][0]}x${fit[0][1]}` : null;
}

/**
 * Geração de quadros DLSS: no LARP City, só nas RTX 40 e 50 (nas outras, a do FSR, que funciona com qualquer
 * upscaler). No VODKA, em toda RTX: ele traz o MFG-Unlocker, que libera a do DLSS nas RTX 20, 30 e 40.
 */
const dlssFg = (name: string | null, port?: string) => (port === 'vodka' ? /\bRTX\b/i : /RTX\s*(40|50)\d\d/i).test(name ?? '');

function build(input: RecommendationInput, tier: GpuTier | null): Recommendation[] {
  const out: Recommendation[] = [];
  const cur = input.settings;
  const port: SettingsPort = input.port ?? 'larpcity';
  const defs = settingsByKeyFor(port);
  // Clancy e VIctory Bogdy não têm options.ini: a taxa de quadros fica no settings.ini, e o orçamento de
  // streaming eles escolhem sozinhos pela placa.
  const hasOptions = port !== 'clancy' && port !== 'bogdy' && port !== 'bogdy-deluxe' && port !== 'bogdy-nvidia' && port !== 'lmb' && port !== 'suspect' && port !== 'suspect-native' && port !== 'tequila' && port !== 'mandy' && port !== 'darner';
  const frameRate = hasOptions ? input.options.frame_rate : cur.frame_rate === 'default' ? undefined : cur.frame_rate;
  const add = (r: Omit<Recommendation, 'current' | 'done'> & { current: string }) =>
    out.push({ ...r, done: r.current === r.value || (r.current === 'default' && DEFAULTS[r.key] === r.value) });
  // Só entra o que o port instalado oferece, com o nome que ele usa.
  const setting = (name: string, value: string, reason: Recommendation['reason'], vars: Record<string, string | number> = {}, advanced = false) => {
    const key = keyInPort(name, port);
    if (!defs[key]?.choices.includes(value)) return;
    add({ target: 'settings', key, value, current: cur[key] ?? 'default', reason, vars, ...(advanced ? { advanced } : {}) });
  };
  const setFrameRate = (value: string, reason: Recommendation['reason'], vars: Record<string, string | number>) => {
    if (hasOptions) add({ target: 'options', key: 'frame_rate', value, current: input.options.frame_rate ?? 'default', reason, vars });
    else setting('frame_rate', value, reason, vars);
  };

  const vram = input.vramGB;
  const vendor = input.gpuVendor;

  // Upscaler da marca.
  if (vendor === 'NVIDIA') setting('upscaler', 'dlss', 'upscalerNvidia');
  else if (vendor === 'AMD') setting('upscaler', 'fsr', 'upscalerAmd');
  else if (vendor === 'Intel') setting('upscaler', 'fsr', 'upscalerOther');

  // Resolução da tela.
  let resolution: string | null = null;
  if (input.display) {
    resolution = pickResolution(input.display.width, input.display.height);
    if (resolution) setting('resolution', resolution, 'resolution', { res: resolution });
  }
  const height = resolution ? Number(resolution.split('x')[1]) : (input.display?.height ?? 1080);

  // Modo do upscaler pelo nível da placa e pela resolução de saída.
  if (vendor && tier) {
    const big = height >= 2160;
    const mid = height >= 1440;
    const mode = tier === 'strong' ? (big ? 'balanced' : 'quality') : tier === 'medium' ? (big ? 'performance' : mid ? 'balanced' : 'quality') : big || mid ? 'performance' : 'balanced';
    setting('upscaler_mode', mode, 'upscalerMode', { vram: vram ?? '?', height });
  }

  // Texturas: cada nível abaixo tira cerca de 3/4 da memória das texturas mais próximas.
  if (vram !== null) {
    const detail = vram <= 6 ? '2 levels down' : vram <= 8 ? '1 level down' : 'full';
    setting('texture_detail', detail, detail === 'full' ? 'texturesFull' : 'texturesLow', { vram });
  }

  // 60 quadros na tela.
  if (vendor) {
    const perf = input.perf;
    const native60 = !!perf && perf.fps >= 57 && perf.busy < 85 && frameRate === '60';
    if (native60) {
      setFrameRate('60', 'fps60native', { fps: perf.fps });
      setting('frame_generation', 'off', 'fps60native', { fps: perf.fps });
    } else {
      const gen = vendor === 'NVIDIA' && dlssFg(input.gpuName, input.port) ? 'dlss' : 'fsr';
      setFrameRate('30', 'fg60', {});
      setting('frame_generation', '2x', 'fg60', {});
      setting('frame_generator', gen, 'fgGenerator', { gen: gen.toUpperCase() });
    }
  }

  if (vendor === 'NVIDIA') setting('reflex', 'on', 'reflex');

  // keep_graphics_pipelines: o LARP pede 64 GB de RAM ou mais.
  if (input.ramGB !== null) {
    if (input.ramGB >= 64) setting('keep_graphics_pipelines', 'on', 'pipelinesOn', { ram: input.ramGB });
    else if (cur.keep_graphics_pipelines === 'on') setting('keep_graphics_pipelines', 'off', 'pipelinesOff', { ram: input.ramGB });
  }

  // Memória de vídeo curta: perfil Series S e stream_budget (crashes.txt).
  if (vram !== null) {
    const profile: Profile = vram <= 12 ? 'series-s' : 'series-x';
    add({ target: 'profile', key: 'profile', value: profile, current: input.profile ?? 'series-x', reason: profile === 'series-s' ? 'seriesS' : 'seriesX', vars: { vram } });
    if (vram <= 12 && hasOptions) {
      const budget = vram <= 6 ? '2000' : '2500';
      add({ target: 'options', key: 'stream_budget', value: budget, current: input.options.stream_budget ?? 'default', reason: 'streamBudget', vars: { vram, mb: budget } });
    }
  }

  // Opções avançadas pelo nível da placa.
  if (tier) {
    const base = TIER_LEVEL[tier];
    const vramCap: Level = vram === null ? 'high' : vram <= 6 ? 'low' : vram <= 8 ? 'medium' : 'high';
    for (const own of qualityKeysFor(port)) {
      const key = currentKey(own);
      if (key === 'rt_local_shadows') {
        setting(key, 'low', 'advRtLocalBug', {}, true);
        continue;
      }
      let level = HEAVY.test(key) ? down(base) : base;
      if (VRAM_BOUND.test(key)) level = minLevel(level, vramCap);
      const reason = VRAM_BOUND.test(key) && level !== base ? 'advTextures' : HEAVY.test(key) ? 'advHeavy' : 'advTier';
      setting(key, level, reason, { tier: base, vram: vram ?? '?' }, true);
    }
    for (const key of RT_TOGGLES) setting(key, tier === 'strong' ? 'on' : 'off', 'advRt', { vram: vram ?? '?' }, true);
    if (vram !== null && vram <= 8) {
      setting('vehicle_hd_count', vram <= 6 ? '2' : '3', 'advVehicles', { vram }, true);
      setting('water_reflection_res_x', '512', 'advWater', { vram }, true);
      setting('water_reflection_res_y', '256', 'advWater', { vram }, true);
    }
  }
  return out;
}

/** Quanto dos ajustes avançados recomendados já está aplicado (0 a 1). */
function appliedShare(items: Recommendation[]): number {
  const adv = items.filter(i => i.advanced);
  return adv.length ? adv.filter(i => i.done).length / adv.length : 0;
}

export function recommendFull(input: RecommendationInput): Pick<RecommendationsInfo, 'items' | 'tier' | 'tierShift'> {
  const hwTier = input.gpuVendor || input.vramGB !== null ? gpuTier(input.gpuName, input.vramGB) : null;
  let items = build(input, hwTier);
  const perf = input.perf;
  if (!hwTier || !perf || appliedShare(items) < 0.7) return { items, tier: hwTier, tierShift: null };
  // Os ajustes recomendados já estão aplicados: a medição diz se dá para subir ou se precisa descer.
  const i = TIERS.indexOf(hwTier);
  const cap = Number(input.options.frame_rate ?? (input.port && !['larpcity', 'vodka', 'vodka-rdna'].includes(input.port) ? input.settings.frame_rate : undefined) ?? 30) || 30;
  let shift: 'down' | 'up' | null = null;
  if (perf.busy >= 90 && perf.fps < 0.9 * Math.min(cap, 30) && i > 0) shift = 'down';
  else if (perf.busy < 65 && perf.fps >= 0.95 * cap && i < TIERS.length - 1) shift = 'up';
  if (!shift) return { items, tier: hwTier, tierShift: null };
  const tier = TIERS[i + (shift === 'down' ? -1 : 1)];
  items = build(input, tier);
  return { items, tier, tierShift: shift };
}

/** Só a lista (compatível com os testes e chamadas antigas). */
export function recommend(input: RecommendationInput): Recommendation[] {
  return recommendFull(input).items;
}
