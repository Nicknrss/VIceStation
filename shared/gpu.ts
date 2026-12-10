/**
 * PCs com placa integrada e dedicada (notebooks, Ryzen com gráfico, Intel Core Ultra): a placa que
 * importa para o LARP é sempre a dedicada. Esta regra única vale para a build baixada, a
 * recomendação, o diagnóstico e o que a tela mostra.
 */
import type { GpuDetails } from './types';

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

/** Integrada e dedicada juntas: o Windows pode rodar o jogo na integrada sem a preferência certa. */
export function isHybrid(gpus: GpuDetails[] | null | undefined): boolean {
  const list = gpus ?? [];
  return list.some(isIntegrated) && list.some(g => (g.vendor === 'NVIDIA' || g.vendor === 'AMD' || g.vendor === 'Intel') && !isIntegrated(g));
}
