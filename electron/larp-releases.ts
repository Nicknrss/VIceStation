/**
 * Consulta e interpretação das releases oficiais do LARP City no GitHub (larpcity/larp).
 *
 * Nomes dos pacotes observados nas releases (dez/2026):
 *   larp-v1.3.0-windows-FULL.zip                NVIDIA (build "padrão", sem sufixo de fabricante)
 *   larp-v1.3.0-amd-windows-amd-FULL.zip        AMD
 *   larp-v1.3.1-arc-rc.1-windows-arc-FULL.zip   Intel Arc (por enquanto só builds de teste)
 *   ...-linux-FULL.zip                          Linux/Proton (ignorado: o VIceStation é para Windows)
 *   ...-UPDATE.zip                              pacotes de atualização: nunca usados para instalar
 *
 * O nome do arquivo só escolhe o candidato; quem confirma fabricante e tipo é o BUILD.txt após extrair.
 * Este módulo não depende do Electron, para poder ser testado com node --test.
 */
import fs from 'node:fs';
import path from 'node:path';
import { APP_VERSION, LARP_REPO, type LarpRelease, type LarpReleaseAsset, type LarpReleasesResult, type LarpVariant } from '../shared/types';
import { T } from './i18n';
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
  if (!Array.isArray(raw)) throw new Error(T('Resposta inesperada da API do GitHub.'));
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

export const USER_AGENT = `VIceStation/${APP_VERSION}`;

const HEADERS = { Accept: 'application/vnd.github+json', 'User-Agent': USER_AGENT, 'X-GitHub-Api-Version': '2022-11-28' };

async function getJson(url: string, allow404 = false): Promise<unknown> {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(20000) });
  if (res.status === 403 || res.status === 429) throw new Error(T('Limite de consultas da API do GitHub atingido. Tente novamente em alguns minutos.'));
  if (allow404 && res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub respondeu ${res.status}.`);
  return res.json();
}

/** Tags de versão (v1.3.0, v1.3.1-rc.3), da mais nova para a mais antiga. Outras tags são ignoradas. */
export function versionTags(names: string[]): string[] {
  const parse = (t: string) => /^v(\d+)\.(\d+)\.(\d+)(?:-rc\.(\d+))?$/.exec(t);
  const key = (m: RegExpExecArray) => [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? Infinity : Number(m[4])];
  return names
    .map(n => ({ n, m: parse(n) }))
    .filter((x): x is { n: string; m: RegExpExecArray } => !!x.m)
    .sort((a, b) => {
      const ka = key(a.m);
      const kb = key(b.m);
      for (let i = 0; i < 4; i++) if (ka[i] !== kb[i]) return kb[i] - ka[i];
      return 0;
    })
    .map(x => x.n);
}

/** Quantas releases buscar uma a uma pelas tags quando a lista vem vazia. */
const TAG_LOOKUPS = 5;

/**
 * Busca as releases (até 50). Em caso de falha de rede devolve o último resultado salvo em cache,
 * para que as informações continuem acessíveis offline.
 *
 * Desde dez/2026 a lista /releases do larpcity/larp volta vazia, embora as releases continuem
 * publicadas (a página da tag e /releases/latest funcionam). Por isso também consulta
 * /releases/latest e, com a lista vazia, as tags de versão mais recentes, uma a uma.
 */
export async function fetchReleases(cacheFile: string): Promise<LarpReleasesResult> {
  try {
    const base = apiBase();
    const raw: GhRelease[] = [];
    const listed = await getJson(`${base}/releases?per_page=50`);
    if (!Array.isArray(listed)) throw new Error(T('Resposta inesperada da API do GitHub.'));
    raw.push(...(listed as GhRelease[]));
    const have = () => new Set(raw.map(r => r?.tag_name));
    const latest = (await getJson(`${base}/releases/latest`, true)) as GhRelease | null;
    if (latest && typeof latest.tag_name === 'string' && !have().has(latest.tag_name)) raw.push(latest);
    if (listed.length === 0) {
      const tags = (await getJson(`${base}/tags?per_page=50`, true)) as { name?: unknown }[] | null;
      const names = Array.isArray(tags) ? tags.map(t => t?.name).filter((n): n is string => typeof n === 'string') : [];
      for (const tag of versionTags(names).filter(t => !have().has(t)).slice(0, TAG_LOOKUPS)) {
        const r = (await getJson(`${base}/releases/tags/${encodeURIComponent(tag)}`, true)) as GhRelease | null;
        if (r && typeof r.tag_name === 'string') raw.push(r);
      }
    }
    const releases = parseReleases(raw);
    const result: LarpReleasesResult = { releases, fetchedAt: new Date().toISOString(), fromCache: false };
    try {
      fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
      fs.writeFileSync(cacheFile, JSON.stringify(result), 'utf8');
    } catch {
      /* cache é opcional */
    }
    return result;
  } catch (error) {
    const message = error instanceof Error ? (error.name === 'TimeoutError' ? T('Tempo esgotado ao consultar o GitHub.') : error.message) : String(error);
    try {
      const cached = JSON.parse(fs.readFileSync(cacheFile, 'utf8')) as LarpReleasesResult;
      return { ...cached, fromCache: true, error: message };
    } catch {
      return { releases: [], fetchedAt: null, fromCache: false, error: message };
    }
  }
}
