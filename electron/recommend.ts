/**
 * Configuração recomendada do LARP City para esta máquina.
 *
 * Só usa o que o VIceStation sabe de verdade (placa, VRAM, RAM e resolução da tela) e só mexe em
 * ajustes cujo efeito o próprio LARP descreve (catálogo v1.3.0) ou que o guia de erros
 * (crashes.txt) recomenda contra falta de VRAM:
 *  - upscaler da marca da placa (DLSS na NVIDIA, FSR na AMD e nas outras);
 *  - modo do upscaler pela VRAM e pela resolução de saída;
 *  - resolução nativa da tela, quando o LARP tem essa opção;
 *  - detalhe das texturas um ou dois níveis abaixo nas placas de 8 GB ou menos;
 *  - NVIDIA Reflex ligado nas NVIDIA;
 *  - keep_graphics_pipelines só com 64 GB de RAM ou mais (o LARP diz isso);
 *  - perfil Series S e stream_budget no options.ini nas placas de até 12 GB (crashes.txt);
 *  - opções avançadas que gastam memória de vídeo (limites de textura, streaming, ray tracing,
 *    veículos em alto detalhe, reflexo da água) um degrau abaixo por faixa de VRAM, só nas placas
 *    de até 12 GB. Acima disso o padrão do jogo fica. O LARP marca essas opções como não testadas,
 *    então elas vêm desmarcadas e o usuário escolhe.
 * Nada é gravado aqui: a lista vai para a tela, e o usuário escolhe aplicar.
 */
import type { Profile, Recommendation, RecommendationInput } from '../shared/types';

/** Valores que o LARP usa quando o ajuste está no padrão (descrições do catálogo v1.3.0). */
const DEFAULTS: Record<string, string> = { texture_detail: 'full', keep_graphics_pipelines: 'off' };

const ORDER = ['3840x2160', '5120x1440', '3440x1440', '2560x1440', '1920x1080', '1664x936', '1280x720'];

function pickResolution(width: number, height: number): string | null {
  const exact = `${width}x${height}`;
  if (ORDER.includes(exact)) return exact;
  // A maior opção que cabe na tela e tem a mesma proporção.
  const ratio = width / height;
  const fit = ORDER.map(r => r.split('x').map(Number) as [number, number]).filter(([w, h]) => w <= width && h <= height && Math.abs(w / h - ratio) < 0.02);
  return fit.length ? `${fit[0][0]}x${fit[0][1]}` : null;
}

export function recommend(input: RecommendationInput): Recommendation[] {
  const out: Recommendation[] = [];
  const cur = input.settings;
  const add = (r: Omit<Recommendation, 'current' | 'done'> & { current: string }) =>
    out.push({ ...r, done: r.current === r.value || (r.current === 'default' && DEFAULTS[r.key] === r.value) });
  const setting = (key: string, value: string, reason: Recommendation['reason'], vars: Record<string, string | number> = {}, advanced = false) =>
    add({ target: 'settings', key, value, current: cur[key] ?? 'default', reason, vars, ...(advanced ? { advanced } : {}) });

  const vram = input.vramGB;
  const vendor = input.gpuVendor;
  const outHeight = input.display ? input.display.height : null;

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
  const height = resolution ? Number(resolution.split('x')[1]) : outHeight;

  // Modo do upscaler: mais resolução interna quando sobra VRAM e a saída não é 4K.
  if (vendor && vram !== null) {
    const tier = vram >= 16 ? 'high' : vram >= 10 ? 'mid' : 'low';
    const big = (height ?? 1080) >= 2160;
    const mid = (height ?? 1080) >= 1440;
    const mode =
      tier === 'high' ? (big ? 'balanced' : 'quality') : tier === 'mid' ? (big ? 'performance' : mid ? 'balanced' : 'quality') : big || mid ? 'performance' : 'balanced';
    setting('upscaler_mode', mode, 'upscalerMode', { vram, height: height ?? 1080 });
  }

  // Texturas: cada nível abaixo tira cerca de 3/4 da memória das texturas mais próximas.
  if (vram !== null) {
    const detail = vram <= 6 ? '2 levels down' : vram <= 8 ? '1 level down' : 'full';
    setting('texture_detail', detail, detail === 'full' ? 'texturesFull' : 'texturesLow', { vram });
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
    if (vram <= 12) {
      const budget = vram <= 6 ? '2000' : '2500';
      add({ target: 'options', key: 'stream_budget', value: budget, current: input.options.stream_budget ?? 'default', reason: 'streamBudget', vars: { vram, mb: budget } });
    }
  }
  // Avançadas: só onde a VRAM é curta (até 12 GB). Cada faixa desce um degrau.
  if (vram !== null && vram <= 12) {
    const level = vram <= 6 ? 'low' : vram <= 8 ? 'medium' : 'high';
    const adv = (key: string, value: string, reason: Recommendation['reason'], vars: Record<string, string | number> = {}) =>
      setting(key, value, reason, { vram, ...vars }, true);
    for (const key of ['texture_streaming_quality', 'people_texture_limit', 'people_props_texture_limit', 'vehicle_texture_limit', 'weapon_texture_limit', 'hair_gpu_memory_budget'])
      adv(key, level, 'advTextures');
    for (const key of ['bvh_quality', 'rt_directional_shadows', 'rt_local_shadows']) adv(key, vram <= 8 ? 'low' : 'medium', 'advRt');
    if (vram <= 8) adv('rt_dynamic_shadows', 'off', 'advRt');
    adv('vehicle_hd_count', vram <= 6 ? '2' : vram <= 8 ? '3' : '4', 'advVehicles');
    if (vram <= 8) {
      adv('water_reflection_res_x', '512', 'advWater');
      adv('water_reflection_res_y', '256', 'advWater');
    }
  }
  return out;
}
