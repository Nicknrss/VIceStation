/** Aba Servidores: a lista ao vivo do PortWatch (portwatch-vi.xyz/api/servers/live) e o servidor próprio, com o VI:MP. */
export const SERVER_PLATFORMS = { fastermp: 'FasterMP', vimp: 'VI:MP', americasm: 'AmericasM', leonidamp: 'LeonidaMP' } as const;
export type ServerPlatform = keyof typeof SERVER_PLATFORMS;
export const SERVER_MODES = ['roleplay', 'freeroam', 'racing', 'pvp', 'coop'] as const;
export type ServerMode = (typeof SERVER_MODES)[number];

export interface GameServer {
  id: string;
  platform: ServerPlatform;
  name: string;
  text: string;
  players: number;
  max: number;
  peak: number;
  mode: ServerMode | null;
  langs: string[];
  access: 'password' | 'whitelist' | null;
  address: string | null;
  /** Só os dois formatos conhecidos: vimp://connect/… e https://americasm.tech/join/…. */
  link: string | null;
  icon: string | null;
}
export interface ServersInfo {
  updated: number;
  servers: GameServer[];
}
/** opened: o programa da plataforma foi chamado; missing: não está instalado; name/address: copiado para colar nele. */
export type JoinResult = 'opened' | 'missing' | 'name' | 'address';

export interface HostConfig {
  name: string;
  max: number;
  password: string;
  who: 'pc' | 'friends' | 'public';
  pvp: 'on' | 'opt-in' | 'off';
  world: boolean;
}
export const HOST_PORT = 7788;
export const DEFAULT_HOST: HostConfig = { name: 'VIceStation', max: 16, password: '', who: 'friends', pvp: 'opt-in', world: false };
export interface HostState {
  config: HostConfig;
  running: boolean;
  /** Fechou sem o usuário pedir. */
  crashed: boolean;
  address: string;
  players: string[];
  log: string[];
}

const HOST = /^[\w.-]{1,253}:\d{1,5}$/;
const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');
const count = (v: unknown): number => Math.max(0, Math.min(100000, Math.round(Number(v) || 0)));

/** Lê a lista sem confiar no formato. O mesmo endereço anunciado duas vezes entra uma vez. */
export function parseServers(raw: unknown): ServersInfo {
  const root = raw as { updated?: unknown; servers?: unknown };
  const out = new Map<string, GameServer>();
  for (const s of Array.isArray(root?.servers) ? (root.servers as Record<string, unknown>[]) : []) {
    const id = text(s?.id, 60);
    const name = text(s?.name, 90);
    const platform = String(s?.p) as ServerPlatform;
    if (!/^[\w-]+$/.test(id) || !name || !Object.hasOwn(SERVER_PLATFORMS, platform)) continue;
    const address = HOST.test(String(s.addr)) ? String(s.addr) : null;
    const join = String(s.join ?? '');
    const link = platform === 'vimp' && address ? `vimp://connect/${address}` : platform === 'americasm' && /^https:\/\/americasm\.tech\/join\/[\w-]+$/.test(join) ? join : null;
    if (!link && !address) continue;
    const server: GameServer = {
      id, platform, name, address, link,
      text: text(s.tagline, 200) || text(s.desc, 200),
      players: count(s.n), max: count(s.max), peak: count(s.peak),
      mode: SERVER_MODES.find(m => m === s.mode) ?? null,
      langs: Array.isArray(s.langs) ? s.langs.filter((l): l is string => typeof l === 'string' && /^[a-z]{2}$/.test(l)).slice(0, 4) : [],
      access: s.access === 'password' || s.access === 'whitelist' ? s.access : null,
      icon: /^\/api\/servers\/icons\/[0-9a-f]{64}\.\w{3,4}$/.test(String(s.icon)) ? String(s.icon) : null,
    };
    const key = `${platform} ${address ?? id}`;
    const had = out.get(key);
    if (!had || had.players < server.players) out.set(key, server);
  }
  return { updated: Number(root?.updated) || 0, servers: [...out.values()].sort((a, b) => b.players - a.players || b.peak - a.peak || a.name.localeCompare(b.name)) };
}

/** Confere o que veio da tela; nada que quebre a linha do server.cfg passa. */
export function cleanHost(raw: unknown): HostConfig {
  const c = (raw ?? {}) as Partial<HostConfig>;
  const plain = (v: unknown, max: number) => text(v, 200).replace(/["\\;#^]/g, '').trim().slice(0, max);
  return {
    name: plain(c.name, 64) || DEFAULT_HOST.name,
    max: Math.min(255, Math.max(1, Math.round(Number(c.max)) || DEFAULT_HOST.max)),
    password: plain(c.password, 64),
    who: c.who === 'pc' || c.who === 'public' ? c.who : 'friends',
    pvp: c.pvp === 'on' || c.pvp === 'off' ? c.pvp : 'opt-in',
    world: c.world === true,
  };
}

/** O server.cfg do pacote (que o usuário pode editar) com as escolhas da tela no lugar das linhas dele. */
export function hostCfg(base: string, c: HostConfig): string {
  const mine = /^\s*(endpoint_add_(udp|tcp)|(sets?|setr)?\s*(sv_hostname|sv_maxclients|sv_password|sv_master|vimp_pvp|vimp_worldsync))\b/i;
  const at = `${c.who === 'pc' ? '127.0.0.1' : '0.0.0.0'}:${HOST_PORT}`;
  return [
    `endpoint_add_udp "${at}"`, `endpoint_add_tcp "${at}"`, `set sv_hostname "${c.name}"`, `set sv_maxclients ${c.max}`,
    ...(c.password ? [`set sv_password "${c.password}"`] : []),
    `set sv_master ${c.who === 'public' ? 1 : 0}`, `set vimp_pvp "${c.pvp}"`, `set vimp_worldsync "${c.world ? 'on' : 'off'}"`,
    ...base.replace(/^\ufeff/, '').split(/\r?\n/).filter(l => !mine.test(l)),
  ].join('\n');
}
