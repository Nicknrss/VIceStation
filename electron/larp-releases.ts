/**
 * Consulta e interpretação das releases dos dois ports que o VIceStation instala:
 *
 *  - LARP City: desde dez/2026 publica em git.larpcity.xyz (Forgejo) — mas não só lá: a v1.3.1 oficial
 *    saiu no github.com/larpcity/larp enquanto o Forgejo parou na v1.3.1-rc.4. Por isso as duas fontes
 *    são consultadas a cada vez e unidas por tag (mergeReleases): nenhuma delas está sempre completa, e
 *    tratar o github.com só como reserva para quando o Forgejo falha escondia a versão nova. Uma única
 *    consulta à API JSON do Forgejo traz as 50 releases mais recentes, com notas e arquivos; o SHA-256
 *    vem das notas ou do SHA256SUMS.txt da release.
 *  - Vodka Continued (ids vodka e vodka-rdna; no lugar do VODKA, que o autor abandonou em dez/2026): git.gtahub.st e a
 *    reserva codefloe.com (Forgejo), unidos por tag. Um pacote por release, vodka-continued-win64.zip, o mesmo para
 *    NVIDIA RTX e AMD Radeon; o sha256 vem do SHA256SUMS.txt. A mesma consulta dá as releases dos dois ports. A tag
 *    vodka-continued-1.1.2 vira v1.1.2 aqui, para a comparação de versões e as telas serem as mesmas dos outros.
 *  - VIctory Bogdy (qualquer placa DX12 Ultimate): victorybogdy.xyz/git (site oficial) e git.gtahub.st (reserva),
 *    ambos pela API do Forgejo e unidos por tag;
 *    o repositório do github.com saiu do ar em dez/2026. O zip vem em partes (.zip.001, .002…), unidas aqui
 *    num arquivo só (joinZipParts) com o sha256 do zip inteiro, do SHA256SUMS.txt.
 *
 *  - LARP More Better (qualquer placa DX12 Ultimate): github.com e git.gtahub.st, com os mesmos arquivos, unidos
 *    por tag. Pacote: LarpMoreBetter-<versão>.zip; o -dropin-from-… só serve por cima de outra versão e fica de fora.
 *    Da 0.9.0 em diante o motor é outro (Nativo): cada release diz o motor dela em `mode`.
 *  - Suspect: github.com. Cada release traz os dois motores, que têm versões próprias (a v3.2.0 traz o Native 3.2.0 e o
 *    Classic 3.1.0): aqui ela vira uma release por motor, com a versão do nome do arquivo (splitSuspect).
 *  - Tequila (qualquer placa DX12 Ultimate): github.com. Pacote: tequila-win64.zip, com os dois motores.
 *  - Mandy (qualquer placa DX12 Ultimate): github.com. Pacote: mandy-win64.zip, com os dois motores.
 *  - Darner (só o motor nativo): Forgejo git.gtahub.st. Pacote: o próprio darner.exe, com o SHA-256 nas notas.
 *
 * A API do GitHub (api.github.com) não é usada: sem login ela limita a 60 consultas por hora.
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
import { APP_VERSION, LARP_FORGE, LARP_REPO, VODKA_FORGE, VODKA_MIRROR_FORGE, VODKA_REPO, CLANCY_REPO, BOGDY_FORGE, BOGDY_OLD_FORGE, BOGDY_REPO, BOGDY_MIRROR_FORGE, LMB_FORGE, LMB_REPO, BOGDY_MIRROR_REPO, SUSPECT_REPO, TEQUILA_REPO, MANDY_REPO, DARNER_REPO, DARNER_FORGE, type LarpPort, type LarpRelease, type LarpReleaseAsset, type LarpReleasesResult, type LarpVariant } from '../shared/types';
import { bogdyMode, lmbMode } from '../shared/render-mode';
import { T } from './i18n';
export { compareVersions, coreVersion, pickFull } from '../shared/versions';

const ASSET_RE = /-windows(?:-(amd|arc))?-(FULL|UPDATE)\.zip$/i;

interface GhAsset {
  name: string;
  size: number;
  browser_download_url: string;
  digest?: string | null;
  parts?: { url: string; size: number }[];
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

/**
 * O pacote do Vodka Continued: um só, para NVIDIA RTX e AMD Radeon. Os zips de teste do renderer nativo têm outro nome
 * e ficam de fora, como as releases de antes da mudança de nome (vodka-win64.zip).
 */
export const VODKA_ASSET = 'vodka-continued-win64.zip';
const VODKA_TAG_RE = /^vodka-continued-v?(?=\d)/i;
/** Release do Vodka Continued (nunca as do VODKA antigo, que podem estar na lista salva). */
const isContinuedRelease = (r: { htmlUrl: string }) => r.htmlUrl.includes(`/${VODKA_REPO.owner}/${VODKA_REPO.repo}/`);

/** O pacote do Clancy para Windows: Clancy-<versão>.zip, um só para AMD, NVIDIA e Intel Arc (o -linux.zip fica de fora). */
export const CLANCY_ASSET_RE = /^Clancy-v?\d+(?:\.\d+)*(?:-(?!linux)[0-9A-Za-z.]+)?\.zip$/i;

/**
 * Os pacotes do VIctory Bogdy. Até a V3.2, victory-bogdy-v<versão>-windows-x64….zip é o motor de sempre, para qualquer placa. O
 * motor nativo (bogdyMode) tem um pacote por fabricante: esse mesmo nome na V3.2 DELUXE e da V3.3 em diante, para Radeon, e
 * victory-bogdy-nvidia-<versão>-… da V1.1 em diante. A edição NVIDIA antiga (V1.0, motor de sempre) fica de fora.
 */
export const BOGDY_ASSET_RE = /^victory-bogdy-v?\d+(?:\.\d+)*[0-9A-Za-z._-]*-windows-x64[0-9A-Za-z._-]*\.zip$/i;

export const BOGDY_NVIDIA_ASSET_RE = /^victory-bogdy-nvidia-v?\d+(?:\.\d+)*[0-9A-Za-z._-]*-windows-x64[0-9A-Za-z._-]*\.zip$/i;

/** O pacote completo do LARP More Better: LarpMoreBetter-<versão>.zip, um só para qualquer placa. */
export const LMB_ASSET_RE = /^LarpMoreBetter-\d+(?:\.\d+)*(?:-(?!dropin)[0-9A-Za-z.]+)?\.zip$/i;

/** Os motores do Suspect: o Classic (Legacy) num zip e o Native num .exe só. O -source.zip fica de fora. */
export const SUSPECT_CLASSIC_RE = /^Suspect-Classic-(\d+\.\d+\.\d+(?:-(?!source)[0-9A-Za-z.]+)?)\.zip$/i;
export const SUSPECT_NATIVE_RE = /^Suspect-Native-(\d+\.\d+\.\d+(?:-(?!source)[0-9A-Za-z.]+)?)\.exe$/i;

export const TEQUILA_ASSET = 'tequila-win64.zip';
export const MANDY_ASSET = 'mandy-win64.zip';
export const DARNER_ASSET = 'darner.exe';

export function parseAsset(a: GhAsset, port: LarpPort = 'larpcity'): LarpReleaseAsset | null {
  const digest = typeof a.digest === 'string' && /^sha256:[0-9a-f]{64}$/i.test(a.digest) ? a.digest.slice(7).toLowerCase() : null;
  if (port === 'clancy') {
    if (!CLANCY_ASSET_RE.test(a.name) || /linux/i.test(a.name)) return null;
    return { name: a.name, size: a.size, url: a.browser_download_url, sha256: digest, variant: 'NVIDIA', kind: 'FULL', port, universal: true };
  }
  if (port === 'bogdy') {
    const nvidia = BOGDY_NVIDIA_ASSET_RE.test(a.name);
    const native = bogdyMode(a.name) === 'native';
    if (nvidia ? !native : !BOGDY_ASSET_RE.test(a.name)) return null;
    return { name: a.name, size: a.size, url: a.browser_download_url, sha256: digest, variant: nvidia ? 'NVIDIA' : 'AMD', kind: 'FULL', port, ...(native ? {} : { universal: true }), ...(a.parts ? { parts: a.parts } : {}) };
  }
  if (port === 'mandy' || port === 'darner') {
    if (a.name.toLowerCase() !== (port === 'mandy' ? MANDY_ASSET : DARNER_ASSET)) return null;
    return { name: a.name, size: a.size, url: a.browser_download_url, sha256: digest, variant: 'NVIDIA', kind: 'FULL', port, universal: true };
  }
  if (port === 'lmb' || port === 'tequila' || port === 'suspect') {
    const ours = port === 'lmb' ? LMB_ASSET_RE.test(a.name) : port === 'tequila' ? a.name.toLowerCase() === TEQUILA_ASSET : SUSPECT_CLASSIC_RE.test(a.name) || SUSPECT_NATIVE_RE.test(a.name);
    if (!ours) return null;
    return { name: a.name, size: a.size, url: a.browser_download_url, sha256: digest, variant: 'NVIDIA', kind: 'FULL', port, universal: true };
  }
  if (port === 'vodka') {
    if (a.name.toLowerCase() !== VODKA_ASSET) return null;
    return { name: a.name, size: a.size, url: a.browser_download_url, sha256: digest, variant: 'NVIDIA', kind: 'FULL', port };
  }
  if (port === 'vodka-rdna') {
    if (a.name.toLowerCase() !== VODKA_ASSET) return null;
    return { name: a.name, size: a.size, url: a.browser_download_url, sha256: digest, variant: 'AMD', kind: 'FULL', port };
  }
  const m = ASSET_RE.exec(a.name);
  if (!m) return null;
  const suffix = m[1]?.toLowerCase();
  const variant: LarpVariant = suffix === 'amd' ? 'AMD' : suffix === 'arc' ? 'Intel' : 'NVIDIA';
  return { name: a.name, size: a.size, url: a.browser_download_url, sha256: digest, variant, kind: m[2].toUpperCase() as 'FULL' | 'UPDATE', port };
}

export function parseReleases(raw: unknown, port: LarpPort = 'larpcity'): LarpRelease[] {
  if (!Array.isArray(raw)) throw new Error(T('Resposta inesperada do GitHub.'));
  const list = (raw as GhRelease[])
    .filter(r => r && !r.draft && typeof r.tag_name === 'string')
    .map(r => ({
      tag: port === 'vodka' || port === 'vodka-rdna' ? r.tag_name.replace(VODKA_TAG_RE, 'v') : r.tag_name,
      name: r.name || r.tag_name,
      prerelease: !!r.prerelease,
      publishedAt: r.published_at ?? '',
      body: r.body ?? '',
      htmlUrl: r.html_url,
      assets: (r.assets ?? []).map(a => parseAsset(a, port)).filter((a): a is LarpReleaseAsset => !!a),
      port,
      ...(port === 'lmb' ? { mode: lmbMode(r.tag_name) } : port === 'bogdy' ? { mode: bogdyMode(r.tag_name) } : {}),
    }))
    .filter(r => r.assets.length > 0)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  return port === 'suspect' ? splitSuspect(list) : list;
}

/**
 * Uma release do Suspect por motor, com a versão do próprio pacote. O mesmo Classic acompanha várias releases: vale a
 * primeira que o trouxe (a data em que ele saiu de verdade).
 */
function splitSuspect(list: LarpRelease[]): LarpRelease[] {
  const byKey = new Map<string, LarpRelease>();
  for (const r of list) {
    for (const asset of r.assets) {
      const native = SUSPECT_NATIVE_RE.exec(asset.name);
      const version = (native ?? SUSPECT_CLASSIC_RE.exec(asset.name))![1];
      const mode = native ? 'native' : 'legacy';
      // Da mais nova para a mais antiga: a última gravada é a mais antiga.
      byKey.set(`${mode}:${version}`, { ...r, tag: `v${version}`, name: `Suspect ${native ? 'Native' : 'Classic'} ${version}`, assets: [asset], mode });
    }
  }
  return [...byKey.values()].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

/**
 * Une as releases das duas fontes do mesmo port (Forgejo e github.com), por tag. A primeira fonte vence
 * nos metadados e na URL de cada arquivo; a segunda só completa o que falta (a release que só ela tem,
 * um arquivo que só ela publicou, o sha256 que a primeira não trouxe). Marcada de teste numa fonte e
 * estável na outra, vale como estável.
 */
export function mergeReleases(primary: LarpRelease[], secondary: LarpRelease[]): LarpRelease[] {
  const byTag = new Map<string, LarpRelease>();
  for (const r of [...primary, ...secondary]) {
    const cur = byTag.get(r.tag);
    if (!cur) {
      byTag.set(r.tag, { ...r, assets: r.assets.map(a => ({ ...a })) });
      continue;
    }
    cur.prerelease = cur.prerelease && r.prerelease;
    if (!cur.name) cur.name = r.name;
    if (!cur.body) cur.body = r.body;
    if (!cur.htmlUrl) cur.htmlUrl = r.htmlUrl;
    if (!cur.publishedAt) cur.publishedAt = r.publishedAt;
    for (const a of r.assets) {
      const own = cur.assets.find(x => x.name.toLowerCase() === a.name.toLowerCase());
      if (!own) cur.assets.push({ ...a });
      else {
        if (!own.sha256 && a.sha256) own.sha256 = a.sha256;
        if (!own.size && a.size) own.size = a.size;
        if (!own.url && a.url) own.url = a.url;
      }
    }
  }
  return [...byTag.values()].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

/**
 * Endereços consultados. Nos testes automatizados, servidores locais tomam o lugar dos sites:
 *   VICE_STATION_LARP_API    páginas no formato do github.com/larpcity/larp (uma das fontes do LARP City)
 *   VICE_STATION_LARP_FORGE  API do Forgejo do LARP City; com VICE_STATION_LARP_API e sem esta, o Forgejo
 *                            não é consultado (os testes antigos só imitam o github.com)
 *   VICE_STATION_VODKA_FORGE API do Forgejo do Vodka Continued (git.gtahub.st), para NVIDIA e AMD; com
 *                            VICE_STATION_LARP_API e sem esta, ele não é consultado (testes sem rede)
 *   VICE_STATION_VODKA_MIRROR API do Forgejo da reserva (codefloe.com); com VICE_STATION_VODKA_FORGE ou
 *                            VICE_STATION_LARP_API e sem esta, a reserva não é consultada
 *   VICE_STATION_CLANCY_API  páginas no formato do github.com/ka1qux/clancy-larp; com VICE_STATION_LARP_API
 *                            e sem esta, o Clancy não é consultado
 *   VICE_STATION_BOGDY_API   API do Forgejo do VIctory Bogdy (victorybogdy.xyz/git); com VICE_STATION_LARP_API e
 *                            sem esta, o VIctory Bogdy não é consultado
 *   VICE_STATION_BOGDY_MIRROR API do Forgejo da reserva do VIctory Bogdy (git.gtahub.st); com
 *                            VICE_STATION_BOGDY_API ou VICE_STATION_LARP_API e sem esta, a reserva não é consultada
 *   VICE_STATION_LMB_API     páginas no formato do github.com/larp-more-better; com VICE_STATION_LARP_API e sem esta,
 *                            não é consultado
 *   VICE_STATION_DARNER_FORGE API do Forgejo do Darner (git.gtahub.st); com VICE_STATION_LARP_API e sem esta, não é consultado
 *   VICE_STATION_SUSPECT_API, VICE_STATION_TEQUILA_API e VICE_STATION_MANDY_API: páginas no formato do github.com; com VICE_STATION_LARP_API e
 *                            sem elas, esses ports não são consultados
 *   VICE_STATION_LMB_FORGE   API do Forgejo do LARP More Better (git.gtahub.st); com VICE_STATION_LMB_API ou
 *                            VICE_STATION_LARP_API e sem esta, não é consultado
 */
const trim = (u: string) => u.replace(/\/+$/, '');
export function repoBase(): string {
  return trim(process.env.VICE_STATION_LARP_API ?? `https://github.com/${LARP_REPO.owner}/${LARP_REPO.repo}`);
}
export function forgeBase(): string | null {
  if (process.env.VICE_STATION_LARP_FORGE) return trim(process.env.VICE_STATION_LARP_FORGE);
  return process.env.VICE_STATION_LARP_API ? null : LARP_FORGE;
}
export function vodkaForgeBase(): string | null {
  if (process.env.VICE_STATION_VODKA_FORGE) return trim(process.env.VICE_STATION_VODKA_FORGE);
  return process.env.VICE_STATION_LARP_API ? null : VODKA_FORGE;
}
export function vodkaMirrorBase(): string | null {
  if (process.env.VICE_STATION_VODKA_MIRROR) return trim(process.env.VICE_STATION_VODKA_MIRROR);
  return process.env.VICE_STATION_VODKA_FORGE || process.env.VICE_STATION_LARP_API ? null : VODKA_MIRROR_FORGE;
}
/** Páginas públicas de cada port (links "Ver releases" e o que o VIceStation deixa abrir no navegador). */
export function clancyBase(): string | null {
  if (process.env.VICE_STATION_CLANCY_API) return trim(process.env.VICE_STATION_CLANCY_API);
  return process.env.VICE_STATION_LARP_API ? null : `https://github.com/${CLANCY_REPO.owner}/${CLANCY_REPO.repo}`;
}

export function bogdyBase(): string | null {
  if (process.env.VICE_STATION_BOGDY_API) return trim(process.env.VICE_STATION_BOGDY_API);
  return process.env.VICE_STATION_LARP_API ? null : BOGDY_FORGE;
}
export function bogdyMirrorBase(): string | null {
  if (process.env.VICE_STATION_BOGDY_MIRROR) return trim(process.env.VICE_STATION_BOGDY_MIRROR);
  return process.env.VICE_STATION_BOGDY_API || process.env.VICE_STATION_LARP_API ? null : BOGDY_MIRROR_FORGE;
}

export function lmbBase(): string | null {
  if (process.env.VICE_STATION_LMB_API) return trim(process.env.VICE_STATION_LMB_API);
  return process.env.VICE_STATION_LARP_API ? null : `https://github.com/${LMB_REPO.owner}/${LMB_REPO.repo}`;
}
export function lmbForgeBase(): string | null {
  if (process.env.VICE_STATION_LMB_FORGE) return trim(process.env.VICE_STATION_LMB_FORGE);
  return process.env.VICE_STATION_LMB_API || process.env.VICE_STATION_LARP_API ? null : LMB_FORGE;
}

export function suspectBase(): string | null {
  if (process.env.VICE_STATION_SUSPECT_API) return trim(process.env.VICE_STATION_SUSPECT_API);
  return process.env.VICE_STATION_LARP_API ? null : PORT_PAGES.suspect;
}
export function tequilaBase(): string | null {
  if (process.env.VICE_STATION_TEQUILA_API) return trim(process.env.VICE_STATION_TEQUILA_API);
  return process.env.VICE_STATION_LARP_API ? null : PORT_PAGES.tequila;
}

export function mandyBase(): string | null {
  if (process.env.VICE_STATION_MANDY_API) return trim(process.env.VICE_STATION_MANDY_API);
  return process.env.VICE_STATION_LARP_API ? null : PORT_PAGES.mandy;
}
export function darnerBase(): string | null {
  if (process.env.VICE_STATION_DARNER_FORGE) return trim(process.env.VICE_STATION_DARNER_FORGE);
  return process.env.VICE_STATION_LARP_API ? null : DARNER_FORGE;
}

export const PORT_PAGES: Record<Exclude<LarpPort, 'cnf'>, string> = {
  suspect: `https://github.com/${SUSPECT_REPO.owner}/${SUSPECT_REPO.repo}`,
  tequila: `https://github.com/${TEQUILA_REPO.owner}/${TEQUILA_REPO.repo}`,
  mandy: `https://github.com/${MANDY_REPO.owner}/${MANDY_REPO.repo}`,
  darner: `${DARNER_FORGE}/${DARNER_REPO.owner}/${DARNER_REPO.repo}`,
  lmb: `https://github.com/${LMB_REPO.owner}/${LMB_REPO.repo}`,
  bogdy: `${BOGDY_FORGE}/${BOGDY_REPO.owner}/${BOGDY_REPO.repo}`,
  clancy: `https://github.com/${CLANCY_REPO.owner}/${CLANCY_REPO.repo}`,
  larpcity: `${LARP_FORGE}/${LARP_REPO.owner}/${LARP_REPO.repo}`,
  vodka: `${VODKA_FORGE}/${VODKA_REPO.owner}/${VODKA_REPO.repo}`,
  'vodka-rdna': `${VODKA_FORGE}/${VODKA_REPO.owner}/${VODKA_REPO.repo}`,
};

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
 * Lê as releases pelas páginas comuns do github.com, sem a API:
 *   releases/latest                    redireciona para a tag da versão estável mais nova
 *   releases?page=1..3                 as 30 releases mais recentes (título, data, selo de teste, notas)
 *   releases/expanded_assets/<tag>     os arquivos de cada release, com o sha256 publicado
 *   releases/tag/<tag>                 título, data e notas da estável, se ela não estiver nas páginas
 * `web` guarda cada release já lida: nas consultas seguintes só a /latest e as 3 páginas são pedidas,
 * mais os arquivos das releases novas ou alteradas. `htmlBase` é o endereço público (links da tela).
 */
async function fetchGithubWeb(base: string, htmlBase: string, web: WebCache): Promise<{ raw: GhRelease[]; next: WebCache }> {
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
    // Cache sem nenhum arquivo não vale como leitura: uma resposta vazia transitória do
    // expanded_assets gravada aqui apagava a build FULL da tag até a data mudar ("Build FULL
    // não encontrada na release escolhida", raro e persistente). Vazio se relê na próxima vez.
    if (cached && cached.release.assets?.length && (!entry || cached.updated === entry.updated)) {
      next[tag] = cached;
      raw.push({ ...cached.release, prerelease: tag !== stable && cached.release.prerelease });
      continue;
    }
    const assetsHtml = await getText(`${base}/releases/expanded_assets/${encodeURIComponent(tag)}`, true);
    if (assetsHtml === null) continue;
    const assets = parseExpandedAssets(assetsHtml, base);
    if (!assets.length) {
      // Página sem arquivos: não grava o vazio; se já havia leitura boa, ela fica valendo.
      if (cached?.release.assets?.length) {
        next[tag] = cached;
        raw.push({ ...cached.release, prerelease: tag !== stable && cached.release.prerelease });
      }
      continue;
    }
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
      html_url: `${htmlBase}/releases/tag/${encodeURIComponent(tag)}`,
      assets,
    };
    next[tag] = { updated: entry?.updated ?? published ?? '', release };
    raw.push(release);
  }
  // Releases antigas que saíram das páginas continuam disponíveis pelo que já foi lido
  // (menos as leituras vazias, que se perdem de uma vez em vez de voltar para sempre).
  for (const [tag, c] of Object.entries(web)) {
    if (!next[tag] && !/linux/i.test(tag) && c.release.assets?.length) {
      next[tag] = c;
      raw.push({ ...c.release, prerelease: tag !== stable && isTest(tag, c.release.name ?? '') });
    }
  }
  return { raw, next };
}

/**
 * SHA-256 por nome de arquivo, de um texto com linhas "nome  HASH" ou "HASH  nome" (o SHA256SUMS.txt e
 * as notas das releases do LARP City usam as duas ordens). Nomes em minúsculas; hashes em minúsculas.
 */
export function hashesFromText(text: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    const hash = /\b([0-9a-f]{64})\b/i.exec(line)?.[1];
    const name = /([\w.+-]+\.(?:zip|exe))\b/i.exec(line)?.[1];
    if (hash && name && !out.has(name.toLowerCase())) out.set(name.toLowerCase(), hash.toLowerCase());
  }
  return out;
}

interface ForgeAsset {
  name: string;
  size: number;
  browser_download_url: string;
}
interface ForgeRelease {
  tag_name: string;
  name: string | null;
  draft: boolean;
  prerelease: boolean;
  published_at: string | null;
  body: string | null;
  html_url: string;
  assets: ForgeAsset[] | null;
}

/**
 * Junta "x.zip.001", "x.zip.002"… num arquivo só, "x.zip", com as partes em ordem. Com uma parte faltando no
 * meio (envio pela metade), o pacote não é oferecido. Se o zip inteiro também estiver publicado, vale ele.
 */
export function joinZipParts(assets: GhAsset[]): GhAsset[] {
  const out: GhAsset[] = [];
  const split = new Map<string, { n: number; asset: GhAsset }[]>();
  for (const a of assets) {
    const m = /^(.+\.zip)\.(\d{3})$/i.exec(a.name);
    if (m) split.set(m[1], [...(split.get(m[1]) ?? []), { n: Number(m[2]), asset: a }]);
    else out.push(a);
  }
  for (const [name, list] of split) {
    list.sort((a, b) => a.n - b.n);
    if (out.some(a => a.name.toLowerCase() === name.toLowerCase()) || list.some((p, i) => p.n !== i + 1)) continue;
    const parts = list.map(p => ({ url: p.asset.browser_download_url, size: p.asset.size }));
    out.push({ name, size: parts.reduce((t, p) => t + p.size, 0), browser_download_url: parts[0].url, parts });
  }
  return out;
}

/** Mensagens de erro da consulta, com o nome do site consultado. */
function forgeErrors(port: LarpPort): { busy: () => string; status: (v0: number) => string; unexpected: () => string } {
  if (port === 'bogdy')
    return {
      busy: () => T('O site do VIctory Bogdy pediu para esperar um pouco antes de consultar de novo. Tente novamente em alguns minutos.'),
      status: v0 => T('O site do VIctory Bogdy respondeu {v0}.', { v0 }),
      unexpected: () => T('Resposta inesperada do site do VIctory Bogdy.'),
    };
  if (port === 'lmb')
    return {
      busy: () => T('O site do LARP More Better pediu para esperar um pouco antes de consultar de novo. Tente novamente em alguns minutos.'),
      status: v0 => T('O site do LARP More Better respondeu {v0}.', { v0 }),
      unexpected: () => T('Resposta inesperada do site do LARP More Better.'),
    };
  if (port === 'vodka')
    return {
      busy: () => T('O site do Vodka Continued pediu para esperar um pouco antes de consultar de novo. Tente novamente em alguns minutos.'),
      status: v0 => T('O site do Vodka Continued respondeu {v0}.', { v0 }),
      unexpected: () => T('Resposta inesperada do site do Vodka Continued.'),
    };
  if (port === 'darner')
    return {
      busy: () => T('O site do {port} pediu para esperar um pouco antes de consultar de novo. Tente novamente em alguns minutos.', { port: 'Darner' }),
      status: v0 => T('O site do {port} respondeu {v0}.', { port: 'Darner', v0 }),
      unexpected: () => T('Resposta inesperada do site do {port}.', { port: 'Darner' }),
    };
  return {
    busy: () => T('O site do LARP City pediu para esperar um pouco antes de consultar de novo. Tente novamente em alguns minutos.'),
    status: v0 => T('O site do LARP City respondeu {v0}.', { v0 }),
    unexpected: () => T('Resposta inesperada do site do LARP City.'),
  };
}

/** O pacote que interessa numa release do Forgejo, por port. */
const forgeWanted = (port: LarpPort, name: string) =>
  port === 'darner' ? name.toLowerCase() === DARNER_ASSET : port === 'bogdy' ? BOGDY_ASSET_RE.test(name) : port === 'lmb' ? LMB_ASSET_RE.test(name) : port === 'vodka' || port === 'vodka-rdna' ? name.toLowerCase() === VODKA_ASSET : ASSET_RE.test(name) && /-FULL\.zip$/i.test(name);

/** Quantas releases a API do Forgejo devolve de uma vez (o máximo padrão do Forgejo é 50). */
export const FORGE_LIMIT = 50;

/**
 * Releases de um port pela API do Forgejo (LARP City: git.larpcity.xyz; Vodka Continued: git.gtahub.st e codefloe.com; VIctory Bogdy: victorybogdy.xyz/git e git.gtahub.st).
 * O Forgejo não publica o sha256 de cada arquivo: ele vem das notas da release ou, se faltar lá, do
 * SHA256SUMS.txt da própria release (guardado por tag, porque não muda). Sem hash, o pacote ainda é
 * validado pelo BUILD.txt depois de extraído (e o merge com o github.com completa o hash que faltar).
 */
async function fetchForge(
  base: string,
  sums: Record<string, Record<string, string>>,
  repo: { owner: string; repo: string },
  port: LarpPort,
): Promise<{ raw: GhRelease[]; sums: Record<string, Record<string, string>> }> {
  const res = await fetch(`${base}/api/v1/repos/${repo.owner}/${repo.repo}/releases?limit=${FORGE_LIMIT}`, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    signal: AbortSignal.timeout(20000),
  });
  const errors = forgeErrors(port);
  if (res.status === 429) throw new Error(errors.busy());
  if (!res.ok) throw new Error(errors.status(res.status));
  const list = (await res.json()) as ForgeRelease[];
  if (!Array.isArray(list)) throw new Error(errors.unexpected());
  const nextSums: Record<string, Record<string, string>> = {};
  const raw: GhRelease[] = [];
  for (const r of list) {
    if (!r || r.draft || typeof r.tag_name !== 'string' || /linux/i.test(r.tag_name)) continue;
    const assets: GhAsset[] = port === 'bogdy' ? joinZipParts(r.assets ?? []) : (r.assets ?? []);
    const wanted = assets.filter(a => forgeWanted(port, a.name));
    if (!wanted.length) continue;
    const hashes = hashesFromText(r.body ?? '');
    // VIctory Bogdy: o autor já trocou os arquivos de uma tag publicada; o hash é lido de novo, e o guardado só
    // vale se o SHA256SUMS.txt não responder.
    const addKnown = () => {
      for (const [name, hash] of Object.entries(sums[r.tag_name] ?? {})) if (!hashes.has(name)) hashes.set(name, hash);
    };
    if (port !== 'bogdy') addKnown();
    const sumsFile = assets.find(a => /^(LarpMoreBetter-.+\.)?(SHA256SUMS\.txt|sha256\.txt)$/i.test(a.name));
    if (sumsFile && wanted.some(a => !hashes.has(a.name.toLowerCase()))) {
      try {
        const sumsRes = await fetch(sumsFile.browser_download_url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(20000) });
        if (sumsRes.ok) for (const [name, hash] of hashesFromText(await sumsRes.text())) if (!hashes.has(name)) hashes.set(name, hash);
      } catch {
        /* sem o arquivo de hashes: o BUILD.txt ainda valida o pacote */
      }
    }
    addKnown();
    nextSums[r.tag_name] = Object.fromEntries(wanted.filter(a => hashes.has(a.name.toLowerCase())).map(a => [a.name.toLowerCase(), hashes.get(a.name.toLowerCase())!]));
    raw.push({
      tag_name: r.tag_name,
      name: r.name || r.tag_name,
      draft: false,
      prerelease: !!r.prerelease,
      published_at: r.published_at,
      body: r.body ?? '',
      html_url: r.html_url,
      assets: assets.map(a => {
        const h = hashes.get(a.name.toLowerCase());
        return { name: a.name, size: a.size, browser_download_url: a.browser_download_url, digest: h ? `sha256:${h}` : null, ...(a.parts ? { parts: a.parts } : {}) };
      }),
    });
  }
  return { raw, sums: nextSums };
}

const errorText = (error: unknown, timeout: string) =>
  error instanceof Error ? (error.name === 'TimeoutError' ? timeout : error.message) : String(error);

interface ReleaseCaches {
  /** Páginas do github.com já lidas: LARP City (reserva) e VODKA. */
  larpWeb?: WebCache;
  /** Até a 3.6.0: páginas do github.com do VODKA e do fork RDNA. Descartado. */
  vodkaWeb?: WebCache;
  /** Hashes do SHA256SUMS.txt das releases do Forgejo, por tag. */
  forgeSums?: Record<string, Record<string, string>>;
  /** Até a 3.6.0: hashes do espelho git.gtahub.st do VODKA. Descartado (outro servidor). */
  vodkaForgeSums?: Record<string, Record<string, string>>;
  /** Até a 3.6.1: hashes das releases do VODKA antigo (git.vodka.build). Descartado. */
  vodkaBuildSums?: Record<string, Record<string, string>>;
  /** Hashes do SHA256SUMS.txt das releases do Vodka Continued, por tag: site principal e reserva. */
  vodkaContinuedSums?: Record<string, Record<string, string>>;
  vodkaMirrorSums?: Record<string, Record<string, string>>;
  vodkaRdnaWeb?: WebCache;
  /** Páginas do github.com já lidas do Clancy. */
  clancyWeb?: WebCache;
  /** Hashes do SHA256SUMS.txt das releases do VIctory Bogdy, por tag. */
  bogdySums?: Record<string, Record<string, string>>;
  bogdyMirrorSums?: Record<string, Record<string, string>>;
  /** LARP More Better: páginas do github.com e hashes do Forgejo, por tag. */
  lmbWeb?: WebCache;
  lmbSums?: Record<string, Record<string, string>>;
  /** Hashes das notas das releases do Darner, por tag. */
  darnerSums?: Record<string, Record<string, string>>;
  /** Páginas do github.com já lidas do Suspect, do Tequila e do Mandy. */
  suspectWeb?: WebCache;
  tequilaWeb?: WebCache;
  mandyWeb?: WebCache;
  /** Até a 3.2.0: páginas do github.com do VIctory Bogdy (o repositório saiu de lá). Descartado. */
  bogdyWeb?: WebCache;
}

/**
 * Busca as releases dos dois ports. Cada um falha sozinho: sem resposta, vale o que foi lido na última
 * consulta daquele port (fromCache). O VODKA só é consultado quando há endereço para ele (fora dos testes).
 */
/** A última lista salva, sem ir à rede: a tela mostra todos os ports na hora e troca quando a consulta nova chega. */
export function cachedReleases(cacheFile: string): LarpReleasesResult | null {
  try {
    const previous = JSON.parse(fs.readFileSync(cacheFile, 'utf8')) as LarpReleasesResult;
    return Array.isArray(previous.releases) ? { ...previous, fromCache: true } : null;
  } catch {
    return null;
  }
}

export async function fetchReleases(cacheFile: string): Promise<LarpReleasesResult> {
  const webFile = path.join(path.dirname(cacheFile), 'larp-releases-web.json');
  let caches: ReleaseCaches = {};
  try {
    const parsed = JSON.parse(fs.readFileSync(webFile, 'utf8')) as ReleaseCaches & WebCache;
    // Até a 2.0.1 o arquivo era só o cache das páginas do github.com/larpcity/larp, por tag.
    caches =
      'larpWeb' in parsed || 'vodkaWeb' in parsed || 'forgeSums' in parsed || 'vodkaForgeSums' in parsed || 'vodkaBuildSums' in parsed || 'vodkaContinuedSums' in parsed || 'vodkaMirrorSums' in parsed || 'vodkaRdnaWeb' in parsed || 'clancyWeb' in parsed || 'bogdyWeb' in parsed || 'bogdySums' in parsed || 'lmbWeb' in parsed || 'lmbSums' in parsed || 'suspectWeb' in parsed || 'tequilaWeb' in parsed || 'mandyWeb' in parsed || 'darnerSums' in parsed
        ? parsed
        : { larpWeb: parsed as WebCache };
  } catch {
    /* sem cache ainda */
  }
  let previous: LarpReleasesResult | null = null;
  try {
    previous = JSON.parse(fs.readFileSync(cacheFile, 'utf8')) as LarpReleasesResult;
  } catch {
    /* primeira consulta */
  }
  const fromPrevious = (port: LarpPort) => (previous?.releases ?? []).filter(r => (r.port ?? 'larpcity') === port).map(r => ({ ...r, port }));
  const next: ReleaseCaches = { ...caches };
  delete next.bogdyWeb;
  // Até a 3.6.0 o VODKA vinha do github.com, do git.gtahub.st e do fork VGLALALA/vodka-rdna.
  delete next.vodkaWeb;
  delete next.vodkaRdnaWeb;
  delete next.vodkaForgeSums;
  delete next.vodkaBuildSums;

  // LARP City: as duas fontes são consultadas (em paralelo) e unidas por tag, com o github.com como fonte
  // principal (a tag repetida baixa de lá; o Forgejo completa releases e hashes que só ele tem). Nenhuma
  // está sempre completa — a v1.3.1 oficial saiu no github.com com o Forgejo ainda na rc.4 —, então quem
  // responde vale e quem falha só é erro quando nenhuma das duas responde.
  const forge = forgeBase();
  const fetchSource = async (run: () => Promise<LarpRelease[]>, timeout: string): Promise<{ list: LarpRelease[] | null; error?: string }> => {
    try {
      return { list: await run() };
    } catch (error) {
      return { list: null, error: errorText(error, timeout) };
    }
  };
  // Os cinco ports são consultados ao mesmo tempo: em sequência, a tela de Atualizações esperava um por um.
  const larpGroup = Promise.all([
    forge
      ? fetchSource(async () => {
          const r = await fetchForge(forge, caches.forgeSums ?? {}, LARP_REPO, 'larpcity');
          next.forgeSums = r.sums;
          return parseReleases(r.raw, 'larpcity');
        }, T('Tempo esgotado ao consultar o site do LARP City.'))
      : Promise.resolve({ list: null } as { list: LarpRelease[] | null; error?: string }),
    fetchSource(async () => {
      const r = await fetchGithubWeb(repoBase(), `https://github.com/${LARP_REPO.owner}/${LARP_REPO.repo}`, caches.larpWeb ?? {});
      next.larpWeb = r.next;
      return parseReleases(r.raw, 'larpcity');
    }, T('Tempo esgotado ao consultar o GitHub.')),
  ]);

  // Vodka Continued: site principal e reserva, unidos por tag. O mesmo zip serve à NVIDIA e à AMD, então a mesma
  // lista vira as releases dos dois ports.
  type SourceResult = { list: LarpRelease[] | null; error?: string };
  const vfb = vodkaForgeBase();
  const vmb = vodkaMirrorBase();
  const vodkaGroup: Promise<{ vodka: SourceResult; rdna: SourceResult }> = (async () => {
    const source = async (base: string | null, key: 'vodkaContinuedSums' | 'vodkaMirrorSums') => {
      let raw: GhRelease[] | null = null;
      if (!base) return { raw, error: undefined };
      const r = await fetchSource(async () => {
        const f = await fetchForge(base, caches[key] ?? {}, VODKA_REPO, 'vodka');
        next[key] = f.sums;
        raw = f.raw;
        return [];
      }, T('Tempo esgotado ao consultar o site do Vodka Continued.'));
      return { raw: raw as GhRelease[] | null, error: r.error };
    };
    const [main, mirror] = await Promise.all([source(vfb, 'vodkaContinuedSums'), source(vmb, 'vodkaMirrorSums')]);
    const listFor = (port: 'vodka' | 'vodka-rdna'): SourceResult => {
      const a = main.raw && parseReleases(main.raw, port);
      const b = mirror.raw && parseReleases(mirror.raw, port);
      const list = a && b ? mergeReleases(a, b) : (a ?? b);
      return list ? { list } : { list: null, error: main.error ?? mirror.error };
    };
    return { vodka: listFor('vodka'), rdna: listFor('vodka-rdna') };
  })();

  // Clancy: só o github.com (ka1qux/clancy-larp), páginas comuns como o VODKA RDNA.
  const cb = clancyBase();
  const clancyGroup = cb
    ? fetchSource(async () => {
        const r = await fetchGithubWeb(cb, `https://github.com/${CLANCY_REPO.owner}/${CLANCY_REPO.repo}`, caches.clancyWeb ?? {});
        next.clancyWeb = r.next;
        return parseReleases(r.raw, 'clancy');
      }, T('Tempo esgotado ao consultar o GitHub.'))
    : Promise.resolve({ list: null } as { list: LarpRelease[] | null; error?: string });

  // VIctory Bogdy: o site oficial (victorybogdy.xyz/git) e a reserva (git.gtahub.st), unidos por tag, com o oficial na
  // frente: é ele que tem as versões novas e entrega os arquivos sem redirecionar para outro domínio. A reserva só
  // completa o que faltar ou vale sozinha quando o oficial não responde. As tags launcher-v* não têm o pacote e
  // saem no filtro.
  const bb = bogdyBase();
  const bmb = bogdyMirrorBase();
  const none = Promise.resolve({ list: null } as { list: LarpRelease[] | null; error?: string });
  const bogdyGroup = Promise.all([
    bb
      ? fetchSource(async () => {
          const r = await fetchForge(bb, caches.bogdySums ?? {}, BOGDY_REPO, 'bogdy');
          next.bogdySums = r.sums;
          return parseReleases(r.raw, 'bogdy');
        }, T('Tempo esgotado ao consultar o site do VIctory Bogdy.'))
      : none,
    bmb
      ? fetchSource(async () => {
          const r = await fetchForge(bmb, caches.bogdyMirrorSums ?? {}, BOGDY_MIRROR_REPO, 'bogdy');
          next.bogdyMirrorSums = r.sums;
          return parseReleases(r.raw, 'bogdy');
        }, T('Tempo esgotado ao consultar o site do VIctory Bogdy.'))
      : none,
  ]);
  // LARP More Better: github.com (o sha256 de cada arquivo) e git.gtahub.st, com os mesmos pacotes.
  const lb = lmbBase();
  const lfb = lmbForgeBase();
  const lmbGroup = Promise.all([
    lb
      ? fetchSource(async () => {
          const r = await fetchGithubWeb(lb, `https://github.com/${LMB_REPO.owner}/${LMB_REPO.repo}`, caches.lmbWeb ?? {});
          next.lmbWeb = r.next;
          return parseReleases(r.raw, 'lmb');
        }, T('Tempo esgotado ao consultar o GitHub.'))
      : none,
    lfb
      ? fetchSource(async () => {
          const r = await fetchForge(lfb, caches.lmbSums ?? {}, LMB_REPO, 'lmb');
          next.lmbSums = r.sums;
          return parseReleases(r.raw, 'lmb');
        }, T('Tempo esgotado ao consultar o site do LARP More Better.'))
      : none,
  ]);
  // Suspect, Tequila e Mandy: só o github.com, como o Clancy.
  const githubOnly = (port: 'suspect' | 'tequila' | 'mandy', base: string | null, key: 'suspectWeb' | 'tequilaWeb' | 'mandyWeb') =>
    base
      ? fetchSource(async () => {
          const r = await fetchGithubWeb(base, PORT_PAGES[port], caches[key] ?? {});
          next[key] = r.next;
          return parseReleases(r.raw, port);
        }, T('Tempo esgotado ao consultar o GitHub.'))
      : none;
  const sb = suspectBase();
  const tb = tequilaBase();
  const mb = mandyBase();
  const db = darnerBase();
  const darnerGroup = db
    ? fetchSource(async () => {
        const r = await fetchForge(db, caches.darnerSums ?? {}, DARNER_REPO, 'darner');
        next.darnerSums = r.sums;
        return parseReleases(r.raw, 'darner');
      }, T('Tempo esgotado ao consultar o site do {port}.', { port: 'Darner' }))
    : none;
  const [[fromForge, fromGithub], { vodka: vodkaResult, rdna: vodkaRdnaResult }, clancyResult, [bogdyMain, bogdyMirror], [lmbGithub, lmbForge], suspectResult, tequilaResult, mandyResult, darnerResult] = await Promise.all([
    larpGroup,
    vodkaGroup,
    clancyGroup,
    bogdyGroup,
    lmbGroup,
    githubOnly('suspect', sb, 'suspectWeb'),
    githubOnly('tequila', tb, 'tequilaWeb'),
    githubOnly('mandy', mb, 'mandyWeb'),
    darnerGroup,
  ]);
  const larp =
    fromForge.list && fromGithub.list ? mergeReleases(fromGithub.list, fromForge.list) : (fromGithub.list ?? fromForge.list);
  const larpError = larp ? undefined : (fromForge.error ?? fromGithub.error);
  const vodka = vodkaResult.list;
  const vodkaError = vodka ? undefined : vodkaResult.error;
  const vodkaRdna = vodkaRdnaResult.list;
  const vodkaRdnaError = vodkaRdna ? undefined : vodkaRdnaResult.error;
  const clancy = clancyResult.list;
  const clancyError = clancy ? undefined : clancyResult.error;
  const bogdy =
    bogdyMain.list && bogdyMirror.list ? mergeReleases(bogdyMain.list, bogdyMirror.list) : (bogdyMain.list ?? bogdyMirror.list);
  const bogdyError = bogdy ? undefined : (bogdyMain.error ?? bogdyMirror.error);
  const lmb = lmbGithub.list && lmbForge.list ? mergeReleases(lmbGithub.list, lmbForge.list) : (lmbGithub.list ?? lmbForge.list);
  const lmbError = lmb ? undefined : (lmbGithub.error ?? lmbForge.error);
  const suspect = suspectResult.list;
  const suspectError = suspect ? undefined : suspectResult.error;
  const tequila = tequilaResult.list;
  const tequilaError = tequila ? undefined : tequilaResult.error;
  const mandy = mandyResult.list;
  const mandyError = mandy ? undefined : mandyResult.error;
  const darner = darnerResult.list;
  const darnerError = darner ? undefined : darnerResult.error;

  const releases = [
    ...(larp ?? fromPrevious('larpcity')),
    // Da lista salva só valem as releases do Vodka Continued: as do VODKA antigo não são mais oferecidas.
    ...(vodka ?? (vfb || vmb ? fromPrevious('vodka').filter(isContinuedRelease) : [])),
    ...(vodkaRdna ?? (vfb || vmb ? fromPrevious('vodka-rdna').filter(isContinuedRelease) : [])),
    ...(clancy ?? (cb ? fromPrevious('clancy') : [])),
    ...(bogdy ?? (bb || bmb ? fromPrevious('bogdy').filter(r => !r.htmlUrl.startsWith('https://github.com/') && !r.htmlUrl.startsWith(`${BOGDY_OLD_FORGE}/`)) : [])),
    // A lista salva por uma versão até a 3.7.1 não diz o motor de cada release.
    ...(lmb ?? (lb || lfb ? fromPrevious('lmb').map(r => ({ ...r, mode: lmbMode(r.tag) })) : [])),
    ...(suspect ?? (sb ? fromPrevious('suspect') : [])),
    ...(tequila ?? (tb ? fromPrevious('tequila') : [])),
    ...(mandy ?? (mb ? fromPrevious('mandy') : [])),
    ...(darner ?? (db ? fromPrevious('darner') : [])),
  ].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const fresh = !!larp;
  const result: LarpReleasesResult = {
    releases,
    fetchedAt: fresh ? new Date().toISOString() : (previous?.fetchedAt ?? null),
    fromCache: !fresh && !!previous,
    ...(larpError && !larp ? { error: larpError } : {}),
    ...(vodkaError ? { vodkaError } : {}),
    ...(vodkaRdnaError ? { vodkaRdnaError } : {}),
    ...(clancyError ? { clancyError } : {}),
    ...(bogdyError ? { bogdyError } : {}),
    ...(lmbError ? { lmbError } : {}),
    ...(suspectError ? { suspectError } : {}),
    ...(tequilaError ? { tequilaError } : {}),
    ...(mandyError ? { mandyError } : {}),
    ...(darnerError ? { darnerError } : {}),
  };
  if (fresh || vodka || vodkaRdna || clancy || bogdy || lmb || suspect || tequila || mandy || darner) {
    try {
      fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
      // O cache guarda o que veio de novo; o que falhou fica como estava.
      fs.writeFileSync(cacheFile, JSON.stringify({ ...result, fromCache: false, error: undefined, vodkaError: undefined, vodkaRdnaError: undefined, clancyError: undefined, bogdyError: undefined, lmbError: undefined, suspectError: undefined, tequilaError: undefined, mandyError: undefined, darnerError: undefined }), 'utf8');
      fs.writeFileSync(webFile, JSON.stringify(next), 'utf8');
    } catch {
      /* cache é opcional */
    }
  }
  return result;
}
