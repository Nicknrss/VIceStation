/**
 * Aba Servidores: a lista ao vivo e o servidor próprio. O servidor é o dedicado do VI:MP (github.com/VI-MP/VI-MP, GPL-3.0), com
 * versão e SHA-256 fixados; fica nos dados do VIceStation, sem tocar no port nem no jogo, e só roda enquanto o app está aberto.
 */
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { app, clipboard, shell } from 'electron';
import { cleanHost, DEFAULT_HOST, HOST_PORT, hostCfg, parseServers, type HostConfig, type HostState, type JoinResult, type ServersInfo } from '../shared/servers';
import { T } from './i18n';
import { USER_AGENT } from './larp-releases';
import { log } from './logger';
import { fetchToFile } from './net-download';

const run = promisify(execFile);
const base = () => process.env.VICE_STATION_SERVERS_URL || 'https://portwatch-vi.xyz';
const VERSION = '0.3.9';
const URL_ZIP = `https://github.com/VI-MP/VI-MP/releases/download/v${VERSION}/VI-MP-server-v${VERSION}-win64.zip`;
const SHA256 = 'c85ad95b0c0cd7214a90aaecc2ead5fae7bc15791c57cd5d8c440c29910f4115';

let memory: { at: number; info: ServersInfo } | null = null;
export async function listServers(): Promise<ServersInfo> {
  // O próprio PortWatch guarda a resposta por 10 s.
  if (memory && Date.now() - memory.at < 10_000) return memory.info;
  try {
    const res = await fetch(`${base()}/api/servers/live`, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = await res.text();
    if (body.length > 20e6) throw new Error('lista grande demais');
    memory = { at: Date.now(), info: parseServers(JSON.parse(body)) };
    return memory.info;
  } catch (error) {
    log('warn', `Lista de servidores indisponível: ${error instanceof Error ? error.message : String(error)}`);
    throw new Error(T('Não foi possível carregar os servidores. Confira a internet e tente de novo.'));
  }
}

const icons = new Map<string, Buffer | null>();
export async function serverIcon(id: string): Promise<Buffer | null> {
  const icon = memory?.info.servers.find(s => s.id === id)?.icon;
  if (!icon) return null;
  if (!icons.has(icon)) {
    const res = await fetch(`${base()}${icon}`, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(15000) }).catch(() => null);
    const body = res?.ok ? Buffer.from(await res.arrayBuffer()) : null;
    icons.set(icon, body && body.length < 2e6 && body.subarray(0, 4).toString('latin1') === '\x89PNG' ? body : null);
  }
  return icons.get(icon) ?? null;
}

const find = async (id: unknown) => {
  const s = (await listServers()).servers.find(x => x.id === id);
  if (!s) throw new Error(T('Este servidor não está mais no ar.'));
  return s;
};
export async function joinServer(id: unknown): Promise<JoinResult> {
  const s = await find(id);
  if (s.link) {
    if (s.platform === 'vimp' && !app.getApplicationNameForProtocol('vimp://')) return 'missing';
    await shell.openExternal(s.link);
    return 'opened';
  }
  const byName = s.platform === 'fastermp';
  clipboard.writeText(byName ? s.name : s.address!);
  return byName ? 'name' : 'address';
}
export async function openServerPage(id: unknown): Promise<void> {
  await shell.openExternal(`https://portwatch-vi.xyz/servers/#s/${(await find(id)).id}`);
}

// ---------- Servidor próprio ----------
let child: ChildProcess | null = null;
let starting: Promise<void> | null = null;
let crashed = false;
let lines: string[] = [];
const root = () => path.join(app.getPath('userData'), 'vimp-server');
const dir = () => path.join(root(), VERSION);
const configFile = () => path.join(root(), 'vicestation.json');
export const hostFolder = () => path.join(dir(), 'server');

function readConfig(): HostConfig {
  try {
    return cleanHost(JSON.parse(fs.readFileSync(configFile(), 'utf8')));
  } catch {
    return DEFAULT_HOST;
  }
}

/** O endereço deste PC na rede de casa; as placas virtuais ficam por último. */
function lanAddress(): string {
  const all = Object.entries(os.networkInterfaces()).flatMap(([name, list]) => (list ?? []).filter(i => i.family === 'IPv4' && !i.internal && !i.address.startsWith('169.254.')).map(i => ({ virtual: /virtual|vethernet|vmware|docker|wsl|hyper-v/i.test(name), address: i.address })));
  return all.sort((a, b) => Number(a.virtual) - Number(b.virtual))[0]?.address ?? '127.0.0.1';
}

async function playersHere(): Promise<string[]> {
  if (!child) return [];
  try {
    const list = (await (await fetch(`http://127.0.0.1:${HOST_PORT}/players.json`, { signal: AbortSignal.timeout(1500) })).json()) as { name?: unknown }[];
    return Array.isArray(list) ? list.map(p => String(p?.name ?? '').slice(0, 60)).filter(Boolean).slice(0, 255) : [];
  } catch {
    return [];
  }
}

export async function hostState(): Promise<HostState> {
  const config = readConfig();
  return { config, running: !!child, crashed, address: `${config.who === 'pc' ? '127.0.0.1' : lanAddress()}:${HOST_PORT}`, players: await playersHere(), log: lines.slice(-60) };
}

async function install(): Promise<void> {
  if (fs.existsSync(path.join(dir(), 'vimp-server.exe'))) return;
  const temp = await fsp.mkdtemp(path.join(os.tmpdir(), 'vicestation-vimp-'));
  try {
    const zip = path.join(temp, 's.zip');
    const test = process.env.VICE_STATION_TEST_VIMP_ZIP;
    if (test) await fsp.copyFile(test, zip);
    else {
      await fetchToFile(URL_ZIP, zip, { signal: AbortSignal.timeout(10 * 60_000) });
      if (crypto.createHash('sha256').update(await fsp.readFile(zip)).digest('hex') !== SHA256) throw new Error(T('O arquivo baixado não confere com o publicado (SHA-256). Nada foi instalado.'));
    }
    await fsp.mkdir(root(), { recursive: true });
    const fresh = `${dir()}.new`;
    await fsp.rm(fresh, { recursive: true, force: true });
    await fsp.mkdir(fresh);
    await run(path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe'), ['-xf', zip, '-C', fresh, '--strip-components', '1'], { windowsHide: true, timeout: 5 * 60_000 });
    await fsp.rename(fresh, dir());
    log('info', `Servidor do VI:MP ${VERSION} instalado nos dados do VIceStation.`);
  } finally {
    await fsp.rm(temp, { recursive: true, force: true }).catch(() => undefined);
  }
}

async function start(config: HostConfig): Promise<void> {
  await install();
  await fsp.writeFile(configFile(), JSON.stringify(config, null, 2), 'utf8');
  const cfg = path.join(hostFolder(), 'vicestation.cfg');
  await fsp.writeFile(cfg, hostCfg(await fsp.readFile(path.join(hostFolder(), 'server.cfg'), 'utf8'), config), 'utf8');
  lines = [];
  crashed = false;
  const fake = process.env.VICE_STATION_TEST_VIMP_RUN;
  const [exe, ...args] = fake ? (JSON.parse(fake) as string[]) : [path.join(dir(), 'vimp-server.exe')];
  const p = spawn(exe, [...args, '--cfg', path.join('server', 'vicestation.cfg')], { cwd: dir(), windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
  child = p;
  const read = (b: Buffer) => {
    for (const l of b.toString('utf8').split(/\r?\n/)) if (l.trim()) lines.push(l.replace(/\x1b\[[0-9;]*m/g, '').slice(0, 300));
    lines = lines.slice(-200);
  };
  p.stdout!.on('data', read);
  p.stderr!.on('data', read);
  const gone = (why: string) => {
    if (child !== p) return;
    child = null;
    crashed = true;
    log('warn', `O servidor próprio fechou sozinho (${why}).`);
  };
  p.once('error', e => (lines.push(e.message), gone(e.message)));
  p.once('exit', code => gone(`código ${code}`));
  log('info', `Servidor próprio aberto (${config.who}, porta ${HOST_PORT}).`);
  // Porta ocupada ou arquivo errado fecham logo: a tela já volta sabendo.
  await new Promise(r => setTimeout(r, 900));
}

export async function startHost(raw: unknown): Promise<HostState> {
  if (!child) {
    starting ??= start(cleanHost(raw)).finally(() => (starting = null));
    await starting;
  }
  return hostState();
}
export function stopHost(): void {
  const p = child;
  child = null;
  crashed = false;
  if (!p) return;
  p.kill();
  log('info', 'Servidor próprio fechado.');
}
