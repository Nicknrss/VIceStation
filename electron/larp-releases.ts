/**
 * Consulta e interpretação das releases oficiais do LARP City no GitHub (larpcity/larp).
 *
 * Nomes dos pacotes observados nas releases (dez/2026):
 *   larp-v1.3.0-windows-FULL.zip                NVIDIA (build "padrão", sem sufixo de fabricante)
 *   larp-v1.3.0-amd-windows-amd-FULL.zip        AMD
 *   larp-v1.3.1-arc-rc.1-windows-arc-FULL.zip   Intel Arc (por enquanto só builds de teste)
 *   ...-linux-FULL.zip                          Linux/Proton (ignorado: o Vice Station é para Windows)
 *   ...-UPDATE.zip                              pacotes de atualização: nunca usados para instalar
 *
 * O nome do arquivo só escolhe o candidato; quem confirma fabricante e tipo é o BUILD.txt após extrair.
 * Este módulo não depende do Electron, para poder ser testado com node --test.
 */
import fs from 'node:fs';
import path from 'node:path';
import { APP_VERSION, LARP_REPO, type LarpRelease, type LarpReleaseAsset, type LarpReleasesResult, type LarpVariant } from '../shared/types';
export { compareVersions, coreVersion, pickFull } from '../shared/versions';

const ASSET_RE = /-windows(?:-(amd|arc))?-(FULL|UPDATE)\.zip$/i;

interface GhAsset {
  name: string;
  size: number;
  browser_download_url: string;
  digest?: string | null;
}
interface GhRelease {
  tag_name: string;
  name: string | null;
  draft: boolean;
  prerelease: boolean;
  published_at: string | null;
  body: string | null;
  html_url: string;
  assets: GhAsset[];
}

export function parseAsset(a: GhAsset): LarpReleaseAsset | null {
  const m = ASSET_RE.exec(a.name);
  if (!m) return null;
  const suffix = m[1]?.toLowerCase();
  const variant: LarpVariant = suffix === 'amd' ? 'AMD' : suffix === 'arc' ? 'Intel' : 'NVIDIA';
  const digest = typeof a.digest === 'string' && /^sha256:[0-9a-f]{64}$/i.test(a.digest) ? a.digest.slice(7).toLowerCase() : null;
  return { name: a.name, size: a.size, url: a.browser_download_url, sha256: digest, variant, kind: m[2].toUpperCase() as 'FULL' | 'UPDATE' };
}

export function parseReleases(raw: unknown): LarpRelease[] {
  if (!Array.isArray(raw)) throw new Error('Resposta inesperada da API do GitHub.');
  return (raw as GhRelease[])
    .filter(r => r && !r.draft && typeof r.tag_name === 'string')
    .map(r => ({
      tag: r.tag_name,
      name: r.name || r.tag_name,
      prerelease: !!r.prerelease,
      publishedAt: r.published_at ?? '',
      body: r.body ?? '',
      htmlUrl: r.html_url,
      assets: (r.assets ?? []).map(parseAsset).filter((a): a is LarpReleaseAsset => !!a),
    }))
    .filter(r => r.assets.length > 0)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

/** Base da API: pode ser trocada nos testes automatizados por um servidor local. */
export function apiBase(): string {
  return process.env.VICE_STATION_LARP_API ?? `https://api.github.com/repos/${LARP_REPO.owner}/${LARP_REPO.repo}`;
}

export const USER_AGENT = `Vice-Station/${APP_VERSION}`;

/**
 * Busca as releases (até 50). Em caso de falha de rede devolve o último resultado salvo em cache,
 * para que as informações continuem acessíveis offline.
 */
export async function fetchReleases(cacheFile: string): Promise<LarpReleasesResult> {
  try {
    const res = await fetch(`${apiBase()}/releases?per_page=50`, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': USER_AGENT, 'X-GitHub-Api-Version': '2022-11-28' },
      signal: AbortSignal.timeout(20000),
    });
    if (res.status === 403 || res.status === 429) throw new Error('Limite de consultas da API do GitHub atingido. Tente novamente em alguns minutos.');
    if (!res.ok) throw new Error(`GitHub respondeu ${res.status}.`);
    const releases = parseReleases(await res.json());
    const result: LarpReleasesResult = { releases, fetchedAt: new Date().toISOString(), fromCache: false };
    try {
      fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
      fs.writeFileSync(cacheFile, JSON.stringify(result), 'utf8');
    } catch {
      /* cache é opcional */
    }
    return result;
  } catch (error) {
    const message = error instanceof Error ? (error.name === 'TimeoutError' ? 'Tempo esgotado ao consultar o GitHub.' : error.message) : String(error);
    try {
      const cached = JSON.parse(fs.readFileSync(cacheFile, 'utf8')) as LarpReleasesResult;
      return { ...cached, fromCache: true, error: message };
    } catch {
      return { releases: [], fetchedAt: null, fromCache: false, error: message };
    }
  }
}
