/**
 * Funções puras de versão e escolha de build, usadas pelo main process e pela interface.
 */
import { bogdyMode, type RenderMode } from './render-mode';
import type { LarpPort, LarpRelease, LarpReleaseAsset, LarpVariant } from './types';

/** O motor de uma release, nos ports com um pacote por motor. As listas guardadas por versões antigas do VIceStation não o trazem no VIctory Bogdy. */
export const releaseMode = (r: Pick<LarpRelease, 'port' | 'tag' | 'mode'>): RenderMode | undefined => r.mode ?? (r.port === 'bogdy' ? bogdyMode(r.tag) : undefined);

/** Release mais recente com build FULL para a variante pedida, do port pedido (LARP City por padrão). */
export function pickFull(
  releases: LarpRelease[],
  variant: LarpVariant,
  includePrereleases: boolean,
  port: LarpPort = 'larpcity',
  /** Só releases deste motor (ports com um pacote por motor). Sem ele, a mais nova de qualquer um. */
  mode: RenderMode | null = null,
): { release: LarpRelease; asset: LarpReleaseAsset } | null {
  for (const release of releases) {
    if ((release.port ?? 'larpcity') !== port) continue;
    if (release.prerelease && !includePrereleases) continue;
    const has = releaseMode(release);
    if (mode && has && has !== mode) continue;
    // Clancy: um pacote só para qualquer placa (universal).
    const asset = release.assets.find(a => a.kind === 'FULL' && (a.variant === variant || (a.universal && !(port === 'bogdy' && has === 'native'))));
    if (asset) return { release, asset };
  }
  return null;
}

/**
 * Versão comparável a partir de uma tag ou do BUILD.txt, sem o sufixo de fabricante:
 * "v1.3.0-amd" → "1.3.0"; "v1.3.1-amd-rc.1" → "1.3.1-rc.1"; "1.3.0-amd" → "1.3.0".
 */
export function coreVersion(v: string): string {
  return v
    .replace(/^v/i, '')
    .replace(/-(amd|arc|linux|nvidia)(?=-|$)/gi, '')
    .trim();
}

/** A versão como aparece na tela: "v1.3.0". Um port sem número de versão mostra o commit como ele é ("ee424ca0e9"). */
export function versionLabel(v: string): string {
  const bare = v.replace(/^v(?=\d)/i, '');
  return /^\d+\./.test(bare) ? `v${bare}` : bare;
}

/** Compara versões semver simples (x.y.z[-pre.n]). Retorna <0, 0 ou >0. Pré-lançamento < estável. */
export function compareVersions(a: string, b: string): number {
  const parse = (v: string) => {
    const [main, pre] = coreVersion(v).split(/-(.*)/s, 2);
    return { nums: main.split('.').map(n => Number.parseInt(n, 10) || 0), pre: pre ?? '' };
  };
  const x = parse(a);
  const y = parse(b);
  // Quatro partes: o Darner publica várias versões no mesmo dia (2026.12.30.01).
  for (let i = 0; i < 4; i++) {
    const d = (x.nums[i] ?? 0) - (y.nums[i] ?? 0);
    if (d) return d;
  }
  if (x.pre === y.pre) return 0;
  if (!x.pre) return 1;
  if (!y.pre) return -1;
  return x.pre.localeCompare(y.pre, undefined, { numeric: true });
}


/**
 * Entre as versões mais novas dos dois ports, qual saiu por último. As numerações são diferentes
 * (LARP City v1.3.x, VODKA v0.5.x), então "mais recente" é pela data de publicação.
 */
export function newestPort(picks: Partial<Record<LarpPort, { release: LarpRelease } | null>>): LarpPort | null {
  let best: LarpPort | null = null;
  let bestAt = '';
  for (const [port, pick] of Object.entries(picks) as [LarpPort, { release: LarpRelease } | null][]) {
    const at = pick?.release.publishedAt ?? '';
    if (pick && at > bestAt) {
      best = port;
      bestAt = at;
    }
  }
  return best;
}
