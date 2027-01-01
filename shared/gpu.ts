/**
 * PCs com placa integrada e dedicada (notebooks, Ryzen com gráfico, Intel Core Ultra): a placa que
 * importa para o LARP é sempre a dedicada. Esta regra única vale para a build baixada, a
 * recomendação, o diagnóstico e o que a tela mostra.
 */
import { portScore } from './fps-estimate';
import { bogdyNativeVendor } from './render-mode';
import type { GpuDetails, LarpPort, LarpVariant } from './types';

/** Integrada pelo nome; como reforço, AMD/Intel com 2 GB ou menos lidos do registro. */
export function isIntegrated(g: GpuDetails): boolean {
  const n = g.name;
  if (g.vendor === 'NVIDIA') return false;
  if (g.vendor === 'Intel') {
    // Arc dedicada tem modelo (A380, A770, B580…); "Intel(R) Arc(TM) Graphics" sem modelo é a do Core Ultra.
    if (/\barc\b/i.test(n)) return !/\b[AB]\d{3}\b/i.test(n);
    return true;
  }
  if (g.vendor === 'AMD') {
    if (/radeon(\(tm\))? graphics|vega \d+ graphics|radeon \d{3}M\b|radeon \d{4}S\b|radeon r\d graphics/i.test(n)) return true;
    if (/\b(RX|PRO W)\s?\d/i.test(n)) return false;
    return g.vramSource === 'registry' && g.vramGB !== null && g.vramGB <= 2;
  }
  return false;
}

/** A placa principal: a dedicada com mais memória; sem dedicada, a primeira integrada. */
export function primaryGpu(gpus: GpuDetails[] | null | undefined): GpuDetails | null {
  const list = (gpus ?? []).filter(g => g.vendor === 'NVIDIA' || g.vendor === 'AMD' || g.vendor === 'Intel');
  const dedicated = list.filter(g => !isIntegrated(g)).sort((a, b) => (b.vramGB ?? 0) - (a.vramGB ?? 0));
  return dedicated[0] ?? list[0] ?? null;
}

/** Uma build do LARP que dá para baixar neste PC: uma por fabricante de placa detectada. */
export interface BuildChoice {
  variant: LarpVariant;
  /** A placa daquele fabricante (a dedicada, se houver). */
  gpu: GpuDetails;
  integrated: boolean;
  /** A da placa principal (dedicada): a que o VIceStation indica. Nunca vem do processador. */
  recommended: boolean;
}

/** Builds possíveis, a recomendada primeiro. Com integrada e dedicada de fabricantes diferentes, são duas. */
export function buildChoices(gpus: GpuDetails[] | null | undefined): BuildChoice[] {
  const main = primaryGpu(gpus);
  const out: BuildChoice[] = [];
  for (const g of [main, ...(gpus ?? [])]) {
    if (!g || (g.vendor !== 'NVIDIA' && g.vendor !== 'AMD' && g.vendor !== 'Intel')) continue;
    if (out.some(c => c.variant === g.vendor)) continue;
    out.push({ variant: g.vendor, gpu: g, integrated: isIntegrated(g), recommended: g === main });
  }
  return out;
}

/**
 * A build a baixar: a escolhida pelo usuário em Atualizações, se ainda for uma das placas deste PC;
 * senão, a da placa principal (dedicada).
 */
export function chosenVariant(gpus: GpuDetails[] | null | undefined, chosen: LarpVariant | null | undefined): LarpVariant | null {
  const choices = buildChoices(gpus);
  if (chosen && choices.some(c => c.variant === chosen)) return chosen;
  return choices[0]?.variant ?? null;
}

/** Integrada e dedicada juntas: o Windows pode rodar o jogo na integrada sem a preferência certa. */
export function isHybrid(gpus: GpuDetails[] | null | undefined): boolean {
  const list = gpus ?? [];
  return list.some(isIntegrated) && list.some(g => (g.vendor === 'NVIDIA' || g.vendor === 'AMD' || g.vendor === 'Intel') && !isIntegrated(g));
}

/**
 * A placa tem o que o LARP exige? O LARP pede DirectX 12 Ultimate: mesh shaders e shader model 6.6
 * (SV_Barycentrics), ray tracing (DXR) e "enhanced barriers". A mensagem do próprio LARP cita como sem
 * suporte "GTX 10-series, RX 5000 / RDNA 1, Vega, many integrated GPUs"; o guia, GTX 10 e GTX 16; e uma
 * RX 580 é recusada por falta de enhanced barriers (log real). Pelo nome só se afirma o que é certo:
 * famílias sem DirectX 12 Ultimate. O resto é 'ok' (DX12 Ultimate) ou 'unknown'.
 */
export type GpuSupport = { status: 'ok' | 'unsupported' | 'unknown'; family: string | null };

const UNSUPPORTED: Array<[RegExp, string]> = [
  [/\bGeForce\s+GTX\s*16\d{2}/i, 'NVIDIA GeForce GTX 16'],
  [/\bGeForce\s+GTX\s*10\d{2}/i, 'NVIDIA GeForce GTX 10'],
  [/\bGeForce\s+(GTX|GT)\s*\d/i, 'NVIDIA GeForce GTX/GT'],
  [/\bTITAN\s*(X|XP|V)\b/i, 'NVIDIA TITAN (Pascal/Volta)'],
  [/\bQuadro\s+[KMP]\d/i, 'NVIDIA Quadro K/M/P'],
  [/\bRX\s*(4[5-9]0|5[0-9]0)\b/i, 'AMD Radeon RX 400/500 (Polaris)'],
  [/\bRX\s*5[3-7]\d{2}\b|\bPro\s+W5\d{3}\b|\bPro\s+5\d{3}M\b/i, 'AMD Radeon RX 5000 (RDNA 1)'],
  [/\bVega\b|\bRadeon\s+VII\b/i, 'AMD Radeon Vega'],
  [/\bR[579]\s*\d{3}\b|\bRadeon\s+HD\s*\d{4}\b/i, 'AMD Radeon R5/R7/R9/HD'],
  [/\b(UHD|HD|Iris)(\(R\))?\s*(Xe\s*)?Graphics\b/i, 'Intel UHD/Iris'],
];
const SUPPORTED = /\bRTX\b|\bRX\s*(6\d{3}|7\d{3}|9\d{3})\b|\bRadeon\s+(6[0-9]0M|7[0-9]0M|8[0-9]0[MS])\b|\bArc\b/i;

export function gpuSupport(g: Pick<GpuDetails, 'name'> | null | undefined): GpuSupport {
  if (!g?.name) return { status: 'unknown', family: null };
  for (const [re, family] of UNSUPPORTED) if (re.test(g.name)) return { status: 'unsupported', family };
  return { status: SUPPORTED.test(g.name) ? 'ok' : 'unknown', family: null };
}

/**
 * NVIDIA RTX (GeForce RTX 20 a 50, e as RTX profissionais, como "NVIDIA RTX A4000"): as placas do Vodka Nvidia.
 * O VODKA exige DirectX 12 Ultimate, que as GTX não têm; Radeon RDNA 2+ usa o Vodka AMD (isRdna), e Intel fica fora.
 */
export function isRtx(g: Pick<GpuDetails, 'vendor' | 'name'> | null | undefined): boolean {
  return !!g && g.vendor === 'NVIDIA' && /\bRTX\b/i.test(g.name);
}

/** Este PC pode usar o VODKA? Só se a build escolhida for a NVIDIA e essa placa for uma RTX. */
export function canUseVodka(gpus: GpuDetails[] | null | undefined, chosen?: LarpVariant | null): boolean {
  if (chosenVariant(gpus, chosen) !== 'NVIDIA') return false;
  const nvidia = buildChoices(gpus).find(c => c.variant === 'NVIDIA');
  return !!nvidia && isRtx(nvidia.gpu);
}

/**
 * Placa AMD dedicada com DirectX 12 Ultimate (RDNA 2 ou mais nova: RX 6000, 7000, 9000…): o Vodka AMD roda nela.
 * O VODKA oficial pede "AMD Radeon RX 6000+ (RDNA 2+)"; RX 400/500/5000 e Vega ficam fora, como no LARP City.
 * Integrada AMD ("Radeon Graphics") também: memória compartilhada não sustenta a compilação de shaders.
 */
export function isRdna(g: GpuDetails | null | undefined): boolean {
  return !!g && g.vendor === 'AMD' && !isIntegrated(g) && gpuSupport(g).status !== 'unsupported';
}

/** Este PC pode usar o VODKA RDNA? Só se a build escolhida for a AMD e essa placa for dedicada. */
export function canUseVodkaRdna(gpus: GpuDetails[] | null | undefined, chosen?: LarpVariant | null): boolean {
  if (chosenVariant(gpus, chosen) !== 'AMD') return false;
  const amd = buildChoices(gpus).find(c => c.variant === 'AMD');
  return !!amd && isRdna(amd.gpu);
}

/**
 * Este PC pode usar o Clancy? Um pacote só para qualquer fabricante: vale a placa da build escolhida, desde
 * que tenha DirectX 12 Ultimate. O Clancy aceita também as GTX 16 (README: "NVIDIA GTX 16 / RTX 20 or newer"),
 * que o LARP City recusa; GTX 10 e mais antigas, RX 400/500/5000, Vega e integradas Intel UHD ficam de fora.
 * Placa desconhecida pelo nome (nem certa nem recusada) é aceita: o próprio Clancy avisa se faltar recurso.
 */
export function canUseClancy(gpus: GpuDetails[] | null | undefined, chosen?: LarpVariant | null): boolean {
  const variant = chosenVariant(gpus, chosen);
  const g = buildChoices(gpus).find(c => c.variant === variant)?.gpu;
  if (!g) return false;
  if (g.vendor === 'NVIDIA' && /\bGTX\s*16\d{2}\b/i.test(g.name)) return true;
  return gpuSupport(g).status !== 'unsupported';
}

/** Placa da build escolhida com DirectX 12 Ultimate completo, sem a exceção das GTX 16 que o Clancy abre. */
function fullDx12(gpus: GpuDetails[] | null | undefined, chosen?: LarpVariant | null): boolean {
  const variant = chosenVariant(gpus, chosen);
  const g = buildChoices(gpus).find(c => c.variant === variant)?.gpu;
  return !!g && gpuSupport(g).status !== 'unsupported';
}

/**
 * Este PC pode usar o VIctory Bogdy? O Legacy é um pacote para qualquer placa com DirectX 12 Ultimate completo; o Nativo tem
 * uma edição para Radeon RX 6000 ou mais nova e outra para NVIDIA GTX 16 e RTX. Qual motor serve a qual placa: modeBlock.
 */
export function canUseBogdy(gpus: GpuDetails[] | null | undefined, chosen?: LarpVariant | null): boolean {
  const variant = chosenVariant(gpus, chosen);
  const g = buildChoices(gpus).find(c => c.variant === variant)?.gpu;
  return fullDx12(gpus, chosen) || (!!g && bogdyNativeVendor(g.name) !== null);
}

/** O LARP More Better: um pacote só para qualquer placa com DirectX 12 Ultimate completo. */
export const canUseLmb = fullDx12;

/**
 * O Tequila: um pacote só, feito para NVIDIA RTX; AMD Radeon e Intel Arc têm suporte inicial, segundo o autor. Exige
 * DirectX 12 Ultimate completo.
 */
export const canUseTequila = fullDx12;

/** O Mandy pede o DirectX 12 Ultimate completo (DXR 1.1, SM 6.6 e mesh shaders). */
export const canUseMandy = fullDx12;

/**
 * O Suspect: o motor Nativo roda em qualquer placa com DirectX 12 Ultimate; o Classic, só em NVIDIA, e aí aceita também
 * as GTX 16. Qual motor serve a qual placa: modeBlock, em shared/render-mode.ts.
 */
export const canUseSuspect = canUseClancy;

/** O Darner: qualquer placa com mesh shaders e SM 6.6, também as GTX 16. */
export const canUseDarner = canUseClancy;

export type GpuFamily = 'amd' | 'rtx' | 'gtx16' | 'intel';

/**
 * A ordem para o que o PortWatch não mede: o LARP City (atrás dos medidos), as GTX 16 e as Intel Arc, com relatos
 * de menos. Segue o suporte que cada autor declara. Um port que falte aqui vai para o fim.
 */
const FALLBACK: Record<GpuFamily, LarpPort[]> = {
  amd: ['larpcity', 'bogdy', 'clancy', 'vodka-rdna', 'suspect', 'lmb', 'darner', 'mandy', 'tequila'],
  rtx: ['tequila', 'larpcity', 'vodka', 'lmb', 'suspect', 'mandy', 'darner', 'bogdy', 'clancy'],
  gtx16: ['clancy', 'bogdy', 'suspect', 'darner', 'larpcity'],
  intel: ['larpcity', 'lmb', 'clancy', 'bogdy', 'suspect', 'darner', 'mandy', 'tequila'],
};

function cardFamily(gpus: GpuDetails[] | null | undefined, chosen?: LarpVariant | null): { gpu: GpuDetails; family: GpuFamily } | null {
  const variant = chosenVariant(gpus, chosen);
  const gpu = buildChoices(gpus).find(c => c.variant === variant)?.gpu;
  if (!gpu) return null;
  if (gpu.vendor === 'NVIDIA' && /\bGTX\s*16\d{2}\b/i.test(gpu.name)) return { gpu, family: 'gtx16' };
  if (gpuSupport(gpu).status === 'unsupported') return null;
  if (isRtx(gpu)) return { gpu, family: 'rtx' };
  return gpu.vendor === 'AMD' ? { gpu, family: 'amd' } : gpu.vendor === 'Intel' ? { gpu, family: 'intel' } : null;
}

/**
 * Os mesmos ports, do melhor ao pior resultado nesta placa: o FPS que os jogadores relataram ao PortWatch, com a parte dos
 * relatos em que o jogo chegou ao mundo aberto (portScore). Os sem medida vêm depois, na ordem de FALLBACK. Placa sem suporte ou
 * desconhecida: a ordem não muda.
 */
export function sortPorts<P extends LarpPort>(ports: P[], gpus: GpuDetails[] | null | undefined, chosen?: LarpVariant | null): P[] {
  const card = cardFamily(gpus, chosen);
  if (!card) return ports;
  const measured = card.family === 'amd' || card.family === 'rtx';
  const score = (p: LarpPort) => (measured ? portScore(p, card.gpu.name, card.gpu.vramGB) ?? 0 : 0);
  const place = (p: LarpPort) => FALLBACK[card.family].indexOf(p) + 1 || 99;
  return [...ports].sort((a, b) => score(b) - score(a) || place(a) - place(b));
}

/** O port indicado para a placa: o primeiro da ordem acima, entre os que rodam nela. */
export type BestPort = { port: LarpPort; family: GpuFamily };
export function bestPort(gpus: GpuDetails[] | null | undefined, chosen?: LarpVariant | null): BestPort | null {
  const card = cardFamily(gpus, chosen);
  return card ? { port: availablePorts(gpus, chosen)[0], family: card.family } : null;
}

/** Ports que rodam na placa da build escolhida, do mais ao menos indicado para ela. O LARP City vale sempre. */
export function availablePorts(gpus: GpuDetails[] | null | undefined, chosen?: LarpVariant | null): LarpPort[] {
  const out: LarpPort[] = ['larpcity'];
  if (canUseVodka(gpus, chosen)) out.push('vodka');
  if (canUseVodkaRdna(gpus, chosen)) out.push('vodka-rdna');
  if (canUseClancy(gpus, chosen)) out.push('clancy');
  if (canUseBogdy(gpus, chosen)) out.push('bogdy');
  if (canUseLmb(gpus, chosen)) out.push('lmb');
  if (canUseSuspect(gpus, chosen)) out.push('suspect');
  if (canUseTequila(gpus, chosen)) out.push('tequila');
  if (canUseMandy(gpus, chosen)) out.push('mandy');
  if (canUseDarner(gpus, chosen)) out.push('darner');
  return sortPorts(out, gpus, chosen);
}

/**
 * O port que vale neste PC: o escolhido em Atualizações (ou o da instalação atual) quando esse port roda na
 * placa da build escolhida; senão, sempre o LARP City, que tem builds para NVIDIA, AMD e Intel Arc.
 */
export function effectivePort(
  gpus: GpuDetails[] | null | undefined,
  chosenVendor: LarpVariant | null | undefined,
  chosenPort: LarpPort | null | undefined,
  installedPort?: LarpPort | null,
): LarpPort {
  const wanted = chosenPort ?? installedPort;
  // Só importado, nunca oferecido: vale para quem já o tem ou o escolheu.
  if (wanted === 'cnf' && installedPort === 'cnf') return 'cnf';
  if (wanted === 'vodka' && canUseVodka(gpus, chosenVendor)) return 'vodka';
  if (wanted === 'vodka-rdna' && canUseVodkaRdna(gpus, chosenVendor)) return 'vodka-rdna';
  if (wanted === 'clancy' && canUseClancy(gpus, chosenVendor)) return 'clancy';
  if (wanted === 'bogdy' && canUseBogdy(gpus, chosenVendor)) return 'bogdy';
  if (wanted === 'lmb' && canUseLmb(gpus, chosenVendor)) return 'lmb';
  if (wanted === 'suspect' && canUseSuspect(gpus, chosenVendor)) return 'suspect';
  if (wanted === 'tequila' && canUseTequila(gpus, chosenVendor)) return 'tequila';
  if (wanted === 'mandy' && canUseMandy(gpus, chosenVendor)) return 'mandy';
  if (wanted === 'darner' && canUseDarner(gpus, chosenVendor)) return 'darner';
  return 'larpcity';
}
