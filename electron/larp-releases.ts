/**
 * Consulta e interpretação das releases oficiais do LARP City no GitHub (larpcity/larp), pelas páginas
 * comuns do github.com (sem a API, que limita a 60 consultas por hora).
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
  if (!Array.isArray(raw)) throw new Error(T('Resposta inesperada do GitHub.'));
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

/**
 * Endereço do repositório no github.com. Pode ser trocado nos testes automatizados por um servidor local.
 * Não usamos a API (api.github.com): sem login ela aceita só 60 consultas por hora por IP, e cada
 * atualização da lista gastava várias. As páginas comuns do github.com não têm esse limite.
 */
export function repoBase(): string {
  return (process.env.VICE_STATION_LARP_API ?? `https://github.com/${LARP_REPO.owner}/${LARP_REPO.repo}`).replace(/\/+$/, '');
}

export const USER_AGENT = `VIceStation/${APP_VERSION}`;

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };
export const unescapeHtml = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e: string) =>
    e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : (ENTITIES[e.toLowerCase()] ?? m),
  );

async function getText(url: string, allow404 = false): Promise<string | null> {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/atom+xml' }, signal: AbortSignal.timeout(20000) });
  if (res.status === 429) throw new Error(T('O GitHub pediu para esperar um pouco antes de consultar de novo. Tente novamente em alguns minutos.'));
  if (allow404 && res.status === 404) return null;
  if (!res.ok) throw new Error(T('O GitHub respondeu {v0}.', { v0: res.status }));
  return res.text();
}

/** Tag da versão estável mais nova: github.com/.../releases/latest redireciona para a página dela. */
async function latestTag(base: string): Promise<string | null> {
  const res = await fetch(`${base}/releases/latest`, { headers: { 'User-Agent': USER_AGENT }, redirect: 'manual', signal: AbortSignal.timeout(20000) });
  const loc = res.headers.get('location');
  const m = loc ? /\/releases\/tag\/([^/?#]+)/.exec(loc) : null;
  return m ? decodeURIComponent(m[1]) : null;
}

/** Converte o HTML das notas para o markdown simples que a tela mostra (nada de HTML chega à página). */
export function htmlToNotes(html: string): string {
  const out = html
    .replace(/\r?\n/g, ' ')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_m, href: string, text: string) => `[${text}](${href})`)
    .replace(/<\/?(strong|b)\b[^>]*>/gi, '**')
    .replace(/<\/?code\b[^>]*>/gi, '`')
    .replace(/<h[1-6]\b[^>]*>/gi, '\n## ')
    .replace(/<\/h[1-6]>/gi, '\n')
    .replace(/<\/?(ul|ol)\b[^>]*>/gi, '\n')
    .replace(/<li\b[^>]*>/gi, '\n- ')
    .replace(/<blockquote\b[^>]*>/gi, '\n\u0001')
    .replace(/<\/blockquote>/gi, '\u0002\n')
    .replace(/<br\s*\/?>|<\/?(p|div|tr|pre)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '');
  // Citações: cada linha dentro ganha "> ".
  const quoted = out.replace(/\u0001([\s\S]*?)\u0002/g, (_m, inner: string) =>
    inner
      .split('\n')
      .filter(l => l.trim())
      .map(l => `> ${l.trim()}`)
      .join('\n'),
  );
  return unescapeHtml(quoted)
    .split('\n')
    .map(l => l.replace(/[ \t]+/g, ' ').trimEnd())
    .map(l => l.replace(/^ (?=\S)/, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

interface FeedEntry {
  tag: string;
  title: string;
  updated: string;
  notes: string;
}

/** Feed releases.atom: as releases mais recentes (o GitHub manda as 10 últimas), com título e notas. */
export function parseFeed(xml: string): FeedEntry[] {
  const out: FeedEntry[] = [];
  for (const m of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const e = m[1];
    const tag = /<link[^>]*href="[^"]*\/releases\/tag\/([^"/?#]+)"/.exec(e)?.[1] ?? /<id>[^<]*\/([^/<]+)<\/id>/.exec(e)?.[1];
    if (!tag) continue;
    const content = /<content[^>]*>([\s\S]*?)<\/content>/.exec(e)?.[1] ?? '';
    out.push({
      tag: decodeURIComponent(tag),
      title: unescapeHtml(/<title>([\s\S]*?)<\/title>/.exec(e)?.[1] ?? tag).trim(),
      updated: /<updated>([^<]+)<\/updated>/.exec(e)?.[1] ?? '',
      notes: htmlToNotes(unescapeHtml(content)),
    });
  }
  return out;
}

/** Quantas páginas de github.com/<repo>/releases são lidas (10 releases cada). */
export const RELEASE_PAGES = 3;

/** Conteúdo de um <div ...> até o </div> que o fecha (as notas podem ter divs dentro). */
function divContent(html: string, start: number): string {
  const open = html.indexOf('>', start) + 1;
  const re = /<div\b|<\/div>/gi;
  re.lastIndex = open;
  let depth = 1;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    depth += m[0].toLowerCase() === '</div>' ? -1 : 1;
    if (depth === 0) return html.slice(open, m.index);
  }
  return html.slice(open);
}

/**
 * Uma página de github.com/<repo>/releases?page=N: cada release vem numa <section id="release-<tag>">,
 * com título, data, o selo "Pre-release" e as notas. O feed releases.atom só traz as 10 últimas; com
 * várias builds de teste por fabricante, a mais recente de uma placa pode estar na página 2 ou 3.
 */
export function parseReleasesPage(html: string): (FeedEntry & { prerelease: boolean })[] {
  const out: (FeedEntry & { prerelease: boolean })[] = [];
  const parts = html.split(/<section\s+id="release-/i).slice(1);
  for (const part of parts) {
    const tag = /data-release-anchor="release-([^"]+)"/.exec(part)?.[1] ?? /^([^"]+)"/.exec(part)?.[1];
    if (!tag) continue;
    const title = unescapeHtml(/<h2 class="sr-only"[^>]*>([\s\S]*?)<\/h2>/i.exec(part)?.[1] ?? tag).trim();
    const updated = /<relative-time[^>]*datetime="([^"]+)"/i.exec(part)?.[1] ?? '';
    const md = /<div[^>]*class="markdown-body[^"]*"/i.exec(part);
    const notes = md ? htmlToNotes(divContent(part, md.index)) : '';
    out.push({ tag: unescapeHtml(tag), title, updated, notes, prerelease: /Label--warning[^>]*>\s*Pre-release/i.test(part) });
  }
  return out;
}

const UNITS: Record<string, number> = { BYTES: 1, BYTE: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3, TB: 1024 ** 4 };

/** Arquivos de uma release, da página releases/expanded_assets/<tag>: nome, endereço, sha256 e tamanho. */
export function parseExpandedAssets(html: string, base: string): GhAsset[] {
  const out: GhAsset[] = [];
  for (const m of html.matchAll(/<li\b[\s\S]*?<\/li>/gi)) {
    const li = m[0];
    const href = /href="([^"]*\/releases\/download\/[^"]+)"/.exec(li)?.[1];
    if (!href) continue;
    const url = new URL(unescapeHtml(href), base + '/').toString();
    const name = decodeURIComponent(url.split('/').pop() ?? '');
    const digest = /sha256:([0-9a-f]{64})/i.exec(li)?.[0] ?? null;
    const sz = />\s*([\d.,]+)\s*(Bytes?|KB|MB|GB|TB)\s*</i.exec(li);
    const size = sz ? Math.round(Number(sz[1].replace(/,/g, '')) * UNITS[sz[2].toUpperCase()]) : 0;
    out.push({ name, size, browser_download_url: url, digest });
  }
  return out;
}

/** Título e data da página da release (para a estável, que pode não estar no feed). */
export function parseTagPage(html: string): { title: string | null; published: string | null; notes: string } {
  const title = /<title>\s*Release ([\s\S]*?) · /.exec(html)?.[1] ?? null;
  const published = /<relative-time[^>]*datetime="([^"]+)"/.exec(html)?.[1] ?? null;
  let notes = '';
  const start = html.search(/<div[^>]*class="markdown-body[^"]*"[^>]*>/);
  if (start >= 0) {
    // Recorta a div das notas contando as divs internas.
    const re = /<\/?div\b[^>]*>/gi;
    re.lastIndex = start;
    let depth = 0;
    let end = html.length;
    for (let t = re.exec(html); t; t = re.exec(html)) {
      depth += t[0][1] === '/' ? -1 : 1;
      if (depth === 0) {
        end = t.index;
        break;
      }
    }
    notes = htmlToNotes(html.slice(html.indexOf('>', start) + 1, end));
  }
  return { title: title ? unescapeHtml(title).trim() : null, published, notes };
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

/** Releases já lidas, por tag. Os arquivos de uma release não mudam; o feed avisa quando ela muda. */
interface WebCache {
  [tag: string]: { updated: string; release: GhRelease };
}

const isTest = (tag: string, title: string) => /-rc\b|-rc\.|test/i.test(tag) || /\[test/i.test(title);

/**
 * Busca as releases pelas páginas comuns do github.com, sem a API:
 *   releases/latest                    redireciona para a tag da versão estável mais nova
 *   releases?page=1..3                 as 30 releases mais recentes (título, data, selo de teste, notas)
 *   releases/expanded_assets/<tag>     os arquivos de cada release, com o sha256 publicado
 *   releases/tag/<tag>                 título, data e notas da estável, se ela não estiver no feed
 * Cada release lida fica guardada; nas consultas seguintes só a /latest e as 3 páginas são pedidas,
 * mais os arquivos das releases novas ou alteradas. Em caso de falha de rede devolve o último resultado salvo.
 */
export async function fetchReleases(cacheFile: string): Promise<LarpReleasesResult> {
  const webFile = path.join(path.dirname(cacheFile), 'larp-releases-web.json');
  let web: WebCache = {};
  try {
    web = JSON.parse(fs.readFileSync(webFile, 'utf8')) as WebCache;
  } catch {
    /* sem cache ainda */
  }
  try {
    const base = repoBase();
    const pages = Array.from({ length: RELEASE_PAGES }, (_, i) => getText(`${base}/releases?page=${i + 1}`, true));
    const [stable, ...pageHtml] = await Promise.all([latestTag(base), ...pages]);
    // Uma tag repetida entre páginas (release publicada durante a leitura) conta uma vez só.
    const seen = new Set<string>();
    const feed = pageHtml.flatMap(h => parseReleasesPage(h ?? '')).filter(e => !seen.has(e.tag) && seen.add(e.tag));
    const preTag = new Map(feed.map(e => [e.tag, e.prerelease]));
    // Linux fica de fora: o VIceStation é para Windows.
    const wanted = new Map<string, FeedEntry | null>();
    for (const e of feed) if (!/linux/i.test(e.tag)) wanted.set(e.tag, e);
    if (stable && !wanted.has(stable)) wanted.set(stable, null);

    const next: WebCache = {};
    const raw: GhRelease[] = [];
    for (const [tag, entry] of wanted) {
      const cached = web[tag];
      if (cached && (!entry || cached.updated === entry.updated)) {
        next[tag] = cached;
        raw.push({ ...cached.release, prerelease: tag !== stable && cached.release.prerelease });
        continue;
      }
      const assetsHtml = await getText(`${base}/releases/expanded_assets/${encodeURIComponent(tag)}`, true);
      if (assetsHtml === null) continue;
      let title = entry?.title ?? null;
      let published = entry?.updated ?? null;
      let notes = entry?.notes ?? '';
      if (!entry) {
        const page = await getText(`${base}/releases/tag/${encodeURIComponent(tag)}`, true);
        if (page) ({ title, published, notes } = { ...parseTagPage(page) });
      }
      const release: GhRelease = {
        tag_name: tag,
        name: title || tag,
        draft: false,
        prerelease: tag !== stable && (preTag.get(tag) ?? isTest(tag, title ?? '')),
        published_at: published,
        body: notes,
        html_url: `https://github.com/${LARP_REPO.owner}/${LARP_REPO.repo}/releases/tag/${encodeURIComponent(tag)}`,
        assets: parseExpandedAssets(assetsHtml, base),
      };
      next[tag] = { updated: entry?.updated ?? published ?? '', release };
      raw.push(release);
    }
    // Releases antigas que saíram do feed continuam disponíveis pelo que já foi lido.
    for (const [tag, c] of Object.entries(web)) {
      if (!next[tag] && !/linux/i.test(tag)) {
        next[tag] = c;
        raw.push({ ...c.release, prerelease: tag !== stable && isTest(tag, c.release.name ?? '') });
      }
    }
    const releases = parseReleases(raw);
    const result: LarpReleasesResult = { releases, fetchedAt: new Date().toISOString(), fromCache: false };
    try {
      fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
      fs.writeFileSync(cacheFile, JSON.stringify(result), 'utf8');
      fs.writeFileSync(webFile, JSON.stringify(next), 'utf8');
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
