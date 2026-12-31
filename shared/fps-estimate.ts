/**
 * FPS esperado neste PC e espaço em disco de cada port, no Nativo e no Legacy.
 *
 * O FPS vem dos relatos de jogadores ao PortWatch (portwatch-data.ts): os da mesma placa, puxados para o que a força dela prevê
 * quando são poucos. O LARP City não tem relatos lá, e vale a conta dos outros ports com um desconto. A tela diz que é uma
 * estimativa, e mostra o que o próprio jogo mediu neste PC quando há uma sessão registrada.
 *
 * Força de cada placa: relativa à RTX 3070 (= 1), aproximada, em jogos com ray tracing. O FPS cresce menos que ela
 * (PORTWATCH_EXPONENT): o processador também limita.
 *
 * Só funções puras: usado pelo processo principal, pela interface e pelos testes.
 */
import { PORTWATCH_ALL, PORTWATCH_CARDS, PORTWATCH_EXPONENT, PORTWATCH_PORTS, type BrandResult, type WatchedPort } from './portwatch-data';
import type { RenderMode } from './render-mode';
import type { LarpPort, Profile } from './types';

/** O mais específico primeiro. */
const CARDS: [RegExp, number][] = (
  [
    ['RTX 5090', 3.3], ['RTX 5080', 2.25], ['RTX 5070 TI', 1.95], ['RTX 5070', 1.55], ['RTX 5060 TI', 1.2], ['RTX 5060', 1], ['RTX 5050', 0.7],
    ['RTX 4090', 2.7], ['RTX 4080', 2.1], ['RTX 4070 TI SUPER', 1.75], ['RTX 4070 TI', 1.6], ['RTX 4070 SUPER', 1.6], ['RTX 4070', 1.35], ['RTX 4060 TI', 1.03], ['RTX 4060', 0.85], ['RTX 4050', 0.65],
    ['RTX 3090 TI', 1.6], ['RTX 3090', 1.47], ['RTX 3080 TI', 1.45], ['RTX 3080', 1.3], ['RTX 3070 TI', 1.07], ['RTX 3070', 1], ['RTX 3060 TI', 0.9], ['RTX 3060', 0.75], ['RTX 3050', 0.5],
    ['RTX 2080 TI', 1], ['RTX 2080 SUPER', 0.9], ['RTX 2080', 0.86], ['RTX 2070 SUPER', 0.8], ['RTX 2070', 0.72], ['RTX 2060 SUPER', 0.68], ['RTX 2060', 0.6],
    ['GTX 1660 TI', 0.48], ['GTX 1660 SUPER', 0.47], ['GTX 1660', 0.43], ['GTX 1650 SUPER', 0.4], ['GTX 1650', 0.3],
    ['RX 9070 XT', 1.8], ['RX 9070 GRE', 1.4], ['RX 9070', 1.6], ['RX 9060 XT', 1.05],
    ['RX 7900 XTX', 1.85], ['RX 7900 XT', 1.6], ['RX 7900 GRE', 1.35], ['RX 7800 XT', 1.25], ['RX 7700 XT', 1.1], ['RX 7600 XT', 0.75], ['RX 7600', 0.7],
    ['RX 6950 XT', 1.35], ['RX 6900 XT', 1.25], ['RX 6800 XT', 1.15], ['RX 6800', 1], ['RX 6750 XT', 0.85], ['RX 6700 XT', 0.8], ['RX 6700', 0.75], ['RX 6650 XT', 0.67], ['RX 6600 XT', 0.65], ['RX 6600', 0.55],
    ['ARC B580', 0.8], ['ARC B570', 0.7], ['ARC A770', 0.68], ['ARC A750', 0.6],
  ] as [string, number][]
).map(([name, power]) => [new RegExp(`\\b${name.replace(/ /g, '\\s*')}\\b`, 'i'), power]);

/** A força da placa, ou null se o modelo não é conhecido (nada é estimado pela VRAM). */
export function cardPower(name: string | null | undefined): number | null {
  const n = (name ?? '').replace(/\((TM|R)\)/gi, ' ').replace(/\s+/g, ' ');
  const power = CARDS.find(([re]) => re.test(n))?.[1];
  if (!power) return null;
  // As de notebook têm o mesmo nome com menos potência ("RTX 4070 Laptop GPU", "RX 7600M XT" não casa acima).
  return /laptop|mobile|max-q/i.test(n) ? power * 0.75 : power;
}

/** As placas do PortWatch com este nome: a de memória igual primeiro ("RTX 5060 TI 16GB"), depois a sem o tamanho. */
function watched<T>(table: Record<string, T>, name: string | null | undefined, vramGB?: number | null): T | null {
  const m = /\b((?:RTX|GTX|RX)\s*\d{4})((?:\s*(?:TI|SUPER|XTX|XT|GRE))*)\b/i.exec(name ?? '');
  if (!m) return null;
  const laptop = /laptop|mobile|max-q/i.test(name ?? '');
  const model = `${m[1]}${m[2]}`.toUpperCase().replace(/\s+/g, ' ').replace(/(RTX|GTX|RX) ?(\d)/, '$1 $2');
  if (laptop) return table[`${model} LAPTOP`] ?? null;
  return (vramGB ? table[`${model} ${Math.round(vramGB)}GB`] : undefined) ?? table[model] ?? null;
}

export interface CommunityFps {
  fps: number;
  tests: number;
}
/** O que os jogadores relataram com esta placa, em todos os ports juntos. */
export function communityFps(name: string | null | undefined, vramGB?: number | null): CommunityFps | null {
  const hit = watched(PORTWATCH_ALL, name, vramGB);
  return hit ? { fps: hit[0], tests: hit[1] } : null;
}

const WATCHED: Partial<Record<LarpPort, WatchedPort>> = { vodka: 'vodka', 'vodka-rdna': 'vodka', clancy: 'clancy', bogdy: 'bogdy', lmb: 'lmb', suspect: 'suspect', tequila: 'tequila', mandy: 'mandy', darner: 'darner' };
const brandResult = (port: LarpPort, name: string | null | undefined): BrandResult | null => {
  const p = WATCHED[port];
  const brand = /\bRX\b/i.test(name ?? '') ? 'amd' : /\bRTX\b/i.test(name ?? '') ? 'nvidia' : null;
  return (p && brand && PORTWATCH_PORTS[p]?.[brand]) || null;
};

/** Os relatos deste port com exatamente esta placa. */
export function portReports(port: LarpPort, name: string | null | undefined, vramGB?: number | null): CommunityFps | null {
  const p = WATCHED[port];
  const hit = p ? watched(PORTWATCH_CARDS, name, vramGB)?.[p] : null;
  return hit ? { fps: hit[0], tests: hit[1] } : null;
}

/** Quantos relatos da mesma placa pesam tanto quanto a previsão pela marca. */
const PRIOR_TESTS = 5;
/** FPS do port nesta placa nas condições do PortWatch (1440p), ou null sem relatos dele em placas da marca. */
function watchedFps(port: LarpPort, name: string | null | undefined, vramGB?: number | null): number | null {
  const power = cardPower(name);
  const brand = brandResult(port, name);
  if (!power || !brand) return null;
  const expected = brand.fps * power ** PORTWATCH_EXPONENT;
  const own = portReports(port, name, vramGB);
  return own ? Math.exp((own.tests * Math.log(own.fps) + PRIOR_TESTS * Math.log(expected)) / (own.tests + PRIOR_TESTS)) : expected;
}

/** A nota que ordena os ports: o FPS vezes a parte dos relatos em que o jogo chegou ao mundo aberto. */
export function portScore(port: LarpPort, name: string | null | undefined, vramGB?: number | null): number | null {
  const fps = watchedFps(port, name, vramGB);
  return fps === null ? null : fps * brandResult(port, name)!.reached;
}

/** FPS a partir do qual a nota não sobe mais. */
const FULL_FPS = 60;
/**
 * Nota de 0 a 100 do port nesta placa: metade pela parte dos relatos em que o jogo chegou ao mundo aberto, metade pelo FPS
 * esperado (o meio da faixa, até 60). null sem relatos do port em placas da marca.
 */
export function portCompat(port: LarpPort, name: string | null | undefined, fps: FpsRange | null): number | null {
  const brand = brandResult(port, name);
  if (!brand || !fps?.published) return null;
  return Math.round(100 * brand.reached * (0.5 + 0.5 * Math.min(1, (fps.low + fps.high) / 2 / FULL_FPS)));
}

/** Sem relatos (o LARP City, ou um port novo numa das marcas): a mediana dos outros ports com este desconto. */
const UNWATCHED = 0.8;
/** O peso da resolução da tela com o upscaler em Qualidade. */
function resolutionFactor(width: number, height: number): number {
  const mp = (width * height) / 1e6;
  const points: [number, number][] = [[0.92, 1.12], [2.07, 1], [3.69, 0.85], [4.95, 0.81], [8.29, 0.78]];
  if (mp <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    if (mp <= x1) return y0 + ((mp - x0) / (x1 - x0)) * (y1 - y0);
  }
  return points[points.length - 1][1] * (8.29 / mp);
}

/** Pouca VRAM derruba o jogo mais que a placa em si. */
function vramFactor(vramGB: number | null | undefined, mp: number): number {
  if (!vramGB) return 1;
  if (vramGB <= 6.5) return mp > 3 ? 0.6 : 0.75;
  if (vramGB <= 8.5) return mp > 6 ? 0.85 : mp > 3 ? 0.93 : 1;
  return 1;
}

export interface FpsInput {
  gpuName: string | null;
  vendor: string | null;
  vramGB: number | null;
  /** Tamanho do jogo: a resolução escolhida ou a da tela. */
  display: { width: number; height: number } | null;
  profile: Profile | null;
}
export interface FpsRange {
  low: number;
  high: number;
  /** Há relatos deste port em placas desta marca; sem eles, a conta vem dos outros ports. */
  published: boolean;
}

export function estimateFps(port: LarpPort, mode: RenderMode | null, i: FpsInput): FpsRange | null {
  const power = cardPower(i.gpuName);
  if (!power || !i.display) return null;
  const mp = (i.display.width * i.display.height) / 1e6;
  const brand = brandResult(port, i.gpuName);
  let fps = watchedFps(port, i.gpuName, i.vramGB);
  if (fps === null) {
    const others = (Object.keys(WATCHED) as LarpPort[]).map(p => watchedFps(p, i.gpuName, i.vramGB)).filter((n): n is number => n !== null).sort((a, b) => a - b);
    // Marca sem relatos (GTX 16, Intel Arc): o nível das RTX, pela força da placa.
    fps = (others[Math.floor(others.length / 2)] ?? PORTWATCH_PORTS.vodka!.nvidia!.fps * power ** PORTWATCH_EXPONENT) * UNWATCHED;
  }
  // Os relatos são em 1440p, com a VRAM que a placa tem.
  fps *= (resolutionFactor(i.display.width, i.display.height) * vramFactor(i.vramGB, mp)) / (resolutionFactor(2560, 1440) * vramFactor(i.vramGB, 3.69));
  // Series S: 61 contra 42–50 na mesma placa, em 1440p (Vodka Continued).
  if (i.profile === 'series-s') fps *= 1.3;
  // No voo de teste do Vodka Continued o nativo ficou uns 3% à frente; nos outros não há comparação publicada.
  if ((port === 'vodka' || port === 'vodka-rdna') && mode === 'legacy') fps *= 0.97;
  const published = !!brand;
  const [down, up] = brand ? [brand.low, brand.high] : [0.7, 1.35];
  // Daí para cima, quem limita é o processador.
  const cap = (n: number) => Math.min(i.profile === 'series-s' ? 95 : 80, n);
  const round = (n: number) => Math.max(5, Math.round(n / 5) * 5);
  const low = round(cap(fps * down));
  return { low, high: Math.max(low + 5, round(cap(fps * up))), published };
}

export interface DiskNeed {
  gb: number;
  /** O número vem do autor do port; senão, é o tamanho comum do cache na família. */
  published: boolean;
}

/** O que a primeira abertura ocupa, além do pacote: cache de shaders e, no Nativo, os arquivos preparados. */
export function firstStartGB(port: LarpPort, mode: RenderMode | null): DiskNeed {
  if (port === 'lmb' && mode === 'native') return { gb: 65, published: true };
  // 1,8 GB do motor e até 20 GB de texturas abertas conforme se joga.
  if (port === 'clancy' && mode === 'native') return { gb: 22, published: true };
  if ((port === 'tequila' || port === 'mandy') && mode === 'native') return { gb: 11, published: true };
  if (port === 'suspect' && mode === 'legacy') return { gb: 10, published: true };
  if (port === 'bogdy' && mode === 'native') return { gb: 12, published: true };
  // Só o cache do DirectStorage do nativo vai a 15 GB.
  if ((port === 'vodka' || port === 'vodka-rdna') && mode === 'native') return { gb: 20, published: false };
  return { gb: 10, published: false };
}

/** Pacote baixado + extraído, em GB (a mesma folga que a instalação confere). */
export const packageGB = (assetBytes: number): number => (assetBytes * 4 + 512 * 1024 ** 2) / 1024 ** 3;

/** Um motor de um port neste PC. */
export interface PortPerformance {
  port: LarpPort;
  /** null nos ports de um motor só. */
  mode: RenderMode | null;
  fps: FpsRange | null;
  /** O que o jogo mediu neste PC, nas últimas sessões com este port e motor. */
  measured: { fps: number; at: string | null } | null;
  /** Já instalado: só o espaço para o jogo seguir usando o cache. */
  installed: boolean;
  /** Espaço que ainda precisa estar livre. */
  needGB: number;
  needPublished: boolean;
  freeGB: number | null;
  enough: boolean | null;
}
export interface PerformanceInfo {
  gpuName: string | null;
  display: { width: number; height: number } | null;
  profile: Profile | null;
  /** O que a comunidade mediu com esta placa, em todos os ports juntos. */
  community: CommunityFps | null;
  items: PortPerformance[];
}
