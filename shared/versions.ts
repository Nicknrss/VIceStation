/**
 * Funções puras de versão e escolha de build, usadas pelo main process e pela interface.
 */
import type { LarpRelease, LarpReleaseAsset, LarpVariant } from './types';

/** Release mais recente com build FULL para a variante pedida. */
export function pickFull(releases: LarpRelease[], variant: LarpVariant, includePrereleases: boolean): { release: LarpRelease; asset: LarpReleaseAsset } | null {
  for (const release of releases) {
    if (release.prerelease && !includePrereleases) continue;
    const asset = release.assets.find(a => a.kind === 'FULL' && a.variant === variant);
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

/** Compara versões semver simples (x.y.z[-pre.n]). Retorna <0, 0 ou >0. Pré-lançamento < estável. */
export function compareVersions(a: string, b: string): number {
  const parse = (v: string) => {
    const [main, pre] = coreVersion(v).split(/-(.*)/s, 2);
    return { nums: main.split('.').map(n => Number.parseInt(n, 10) || 0), pre: pre ?? '' };
  };
  const x = parse(a);
  const y = parse(b);
  for (let i = 0; i < 3; i++) {
    const d = (x.nums[i] ?? 0) - (y.nums[i] ?? 0);
    if (d) return d;
  }
  if (x.pre === y.pre) return 0;
  if (!x.pre) return 1;
  if (!y.pre) return -1;
  return x.pre.localeCompare(y.pre, undefined, { numeric: true });
}

