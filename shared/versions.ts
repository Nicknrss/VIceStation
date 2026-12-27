/**
 * Funções puras de versão e escolha de build, usadas pelo main process e pela interface.
 */
import type { LarpPort, LarpRelease, LarpReleaseAsset, LarpVariant } from './types';

/**
 * A DELUXE do VIctory Bogdy ("v3.2.0-deluxe"): outro motor, só para Radeon RX 6000 ou mais nova. É uma linha à parte:
 * a versão comum nunca se atualiza para ela, nem ela para a comum; só a escolha do usuário troca uma pela outra.
 */
export const isDeluxe = (version: string | null | undefined): boolean => /-deluxe\b/i.test(version ?? '');

/** Release mais recente com build FULL para a variante pedida, do port pedido (LARP City por padrão). */
export function pickFull(
  releases: LarpRelease[],
  variant: LarpVariant,
  includePrereleases: boolean,
  port: LarpPort = 'larpcity',
  deluxe = false,
): { release: LarpRelease; asset: LarpReleaseAsset } | null {
  for (const release of releases) {
    if ((release.port ?? 'larpcity') !== port) continue;
    if (release.prerelease && !includePrereleases) continue;
    if (port === 'bogdy' && isDeluxe(release.tag) !== deluxe) continue;
    // Clancy: um pacote só para qualquer placa (universal).
    const asset = release.assets.find(a => a.kind === 'FULL' && (a.variant === variant || a.universal));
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
