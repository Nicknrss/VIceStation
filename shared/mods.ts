/** Aba Mods: o catálogo público do PortWatch (portwatch-vi.xyz/data/mods.json), na forma que a tela usa. */
import type { LarpPort } from './types';
import { compareVersions } from './versions';

export const MOD_CATEGORIES = ['fun', 'menus', 'fixes', 'graphics', 'hooks', 'multiplayer', 'other'] as const;
export type ModCategory = (typeof MOD_CATEGORIES)[number];

export interface ModEntry {
  id: string;
  name: string;
  author: string;
  /** "dono/projeto" no GitHub; null quando o mod mora em outro site. */
  repo: string | null;
  /** Página do mod. */
  url: string;
  category: ModCategory;
  text: string;
  image: string | null;
  avatar: string | null;
  stars: number;
  likes: number;
  listedAt: string;
  /** Tag da release mais nova que o catálogo conhece. */
  tag: string | null;
  licence: string | null;
  /** Testes de jogadores, só nos ports que o VIceStation abre. */
  works: { port: LarpPort; yes: number; n: number }[];
  /** Fora do catálogo: importado pelo jogador, ou que saiu da lista. */
  local?: boolean;
}

/** VIceTubeRadio, do mesmo autor do VIceStation. Fica no alto da lista; a tag vem da release dele, quando houver. */
export const RADIO: ModEntry = { id: 'vicetuberadio', name: 'VIceTubeRadio', author: 'Nicknrss', repo: 'Nicknrss/VIceTubeRadio', url: 'https://github.com/Nicknrss/VIceTubeRadio', category: 'fun', text: '', image: 'https://github.com/Nicknrss/VIceTubeRadio', avatar: null, stars: 0, likes: 0, listedAt: '2026-12-30', tag: null, licence: 'MIT', works: [] };

export interface InstalledMod {
  id: string;
  name: string;
  tag: string;
  at: string;
  /** O port de onde o mod veio na troca, quando não foi instalado neste. */
  from?: string;
  /** A versão mais nova, quando a instalada ficou para trás. */
  update: string | null;
}

/** `next` é mais nova que `have`? As tags são livres ("v1.2", "mod-v1.0.2", "nightly"): sem número para comparar, basta ser outra. */
export function modNewer(next: string, have: string): boolean {
  if (next === have) return false;
  const [a, b] = [next, have].map(v => /\d.*$/.exec(v)?.[0].toLowerCase() ?? '');
  if (!a || !b) return true;
  const d = compareVersions(a, b);
  const plain = (v: string) => v.replace(/(\.0+)+$/, '');
  return d ? d > 0 : plain(a) !== plain(b);
}

/** O VISE, carregador de scripts: ausente, posto pelo VIceStation ou já na pasta por outro caminho. */
export interface ViseState {
  state: 'none' | 'ours' | 'other';
  version: string | null;
  /** A versão que o VIceStation traz, quando a que ele pôs é outra. */
  update: string | null;
  /** Por que não dá para instalar neste port. */
  blocked: string | null;
}

export interface ModsInfo {
  vise: ViseState | null;
  /** Da instalação que acabou de terminar: o VISE entrou junto; programas do pacote que ficaram de fora. */
  viseAdded?: boolean;
  skipped?: number;
  /** Nomes dos mods que acabaram de ser importados. */
  imported?: string[];
  updated: string | null;
  mods: ModEntry[];
  /** Sem internet: a última lista guardada. */
  offline: boolean;
  port: LarpPort | null;
  installed: InstalledMod[];
}

/** O nome de cada port no PortWatch. */
const BUILD_PORTS: Record<string, LarpPort[]> = {
  'vodka-continued': ['vodka', 'vodka-rdna'],
  'clancy-larp': ['clancy'],
  'victory-bogdy': ['bogdy'],
  'larp-more-better': ['lmb'],
  suspect: ['suspect'],
  tequila: ['tequila'],
  mandy: ['mandy'],
  darner: ['darner'],
};

const str = (v: unknown, max = 400): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const https = (v: unknown): string | null => {
  try {
    const u = new URL(String(v));
    return u.protocol === 'https:' ? u.toString() : null;
  } catch {
    return null;
  }
};
export const GITHUB_REPO = /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/;

/** Lê o catálogo sem confiar no formato: o que não serve fica de fora. Outros launchers e projetos fora do ar também. */
export function parseMods(raw: unknown): { updated: string | null; mods: ModEntry[] } {
  const root = raw as { updated?: unknown; mods?: unknown };
  const list = Array.isArray(root?.mods) ? (root.mods as Record<string, unknown>[]) : [];
  const seen = new Set<string>();
  const mods: ModEntry[] = [];
  for (const m of list) {
    const id = str(m?.id, 80);
    const name = str(m?.name, 90);
    if (!/^[\w.-]+$/.test(id) || !name || seen.has(id) || m.category === 'launchers' || m.repoDown) continue;
    const repoText = str(m.repo, 140);
    const gh = (m.gh ?? null) as Record<string, unknown> | null;
    if (gh?.archived) continue;
    const repo = !m.forge && GITHUB_REPO.test(repoText) ? repoText : null;
    const url = repo ? `https://github.com/${repo}` : https(m.repoUrl);
    if (!url) continue;
    seen.add(id);
    const works = new Map<LarpPort, { yes: number; n: number }>();
    for (const w of Array.isArray(m.works) ? (m.works as Record<string, unknown>[]) : [])
      for (const port of BUILD_PORTS[str(w?.build, 60)] ?? []) {
        const n = Number(w.n) || 0;
        const yes = Math.min(n, Number(w.yes) || 0);
        if (n > 0) works.set(port, { yes, n });
      }
    const release = gh?.release as { tag?: unknown } | null | undefined;
    mods.push({
      id,
      name,
      author: repoText.split('/')[0] || new URL(url).pathname.split('/')[1] || '',
      repo,
      url,
      category: (MOD_CATEGORIES as readonly unknown[]).includes(m.category) ? (m.category as ModCategory) : 'other',
      text: str(gh?.description) || str(gh?.lead),
      image: https(gh?.image),
      avatar: https(gh?.avatar),
      stars: Number(gh?.stars) || 0,
      likes: Number(m.likes) || 0,
      listedAt: str(m.listedAt, 40),
      tag: str(release?.tag, 120) || null,
      licence: str(gh?.licence, 40) || null,
      works: [...works].map(([port, w]) => ({ port, ...w })),
    });
  }
  return { updated: str(root?.updated, 40) || null, mods };
}

/** O que o VIceStation já faz, ou o motivo para preferir o VIceMenu. */
export type ModAdvice = 'menu' | 'achievements' | 'discord' | 'saves' | 'map' | 'intro';
const ADVICE: [ModAdvice, RegExp][] = [
  ['achievements', /achievement|troph(y|ies)|conquistas?\b|\blogros?\b/i],
  ['discord', /rich presence|discord.{0,14}(presence|rpc)|\brpc\b/i],
  ['saves', /\bsave (backup|manager)|\bbackups? (of|for|dos?) (your |seus? )?saves?\b/i],
  ['map', /second.?screen.{0,20}map|interactive map|live map/i],
  ['intro', /skip.{0,14}(intro|logo|legal)/i],
];
export function modAdvice(m: Pick<ModEntry, 'name' | 'text' | 'category'>): ModAdvice | null {
  if (m.category === 'menus') return 'menu';
  if (m.category === 'multiplayer') return null;
  return ADVICE.find(([, re]) => re.test(`${m.name} ${m.text}`))?.[0] ?? null;
}

export type ModVerdict = 'yes' | 'no' | 'unknown';
/** Funciona neste port? Pelo menos metade dos testes a favor; sem testes, não se sabe. */
export function modVerdict(mod: ModEntry, port: LarpPort | null): ModVerdict {
  const w = mod.works.find(x => x.port === port);
  return !w ? 'unknown' : w.yes * 2 >= w.n ? 'yes' : 'no';
}
