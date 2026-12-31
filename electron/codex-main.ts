/**
 * VIce Codex dentro do VIceStation.
 *
 * A tela do Codex roda numa origem própria (vicecodex://app), sem o preload do VIceStation: na aba, num quadro isolado; e
 * em janelas próprias (outro monitor, ou pequena por cima do jogo). Ela só fala com este arquivo, por pedidos a
 * vicecodex://app/__ipc/<comando>, os mesmos comandos do app do Codex. Quem lê o save é o motor (codex-engine.ts).
 */
import { app, BrowserWindow, dialog, protocol, screen, shell, type IpcMainInvokeEvent } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { CODEX_ORIGIN, codexLang, codexRoute, type CodexInfo } from '../shared/codex';
import type { DisplayInfo } from '../shared/displays';
import type { IpcResult } from '../shared/types';
import { CodexEngine } from './codex-engine';
import { importProgress } from './codex-progress';
import { checkCodex, codexSource, codexUpdate, downloadCodex } from './codex-update';
import { mainLocale } from './i18n';
import { log } from './logger';
import { resourceDir } from './resources';
import { loadSettings } from './settings';
import type { Rect } from './window-place';

type Handle = <A extends unknown[], R>(channel: string, fn: (event: IpcMainInvokeEvent, ...args: A) => R | Promise<R>) => void;
export interface CodexDeps {
  handle: Handle;
  mainWindow(): BrowserWindow | null;
}

const userData = () => app.getPath('userData');
const home = () => path.join(userData(), 'vicecodex', 'data');
// VICE_STATION_CODEX_DIR e VICE_STATION_CODEX_APPDATA: só para os testes.
const bundled = () => process.env.VICE_STATION_CODEX_DIR || path.join(resourceDir('codex'), 'app');
let source: { version: string; dir: string } | null = null;
const current = () => (source ??= codexSource(userData(), bundled()));

const sendAll = (channel: string, value: unknown) => {
  for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.webContents.send(channel, value);
};

// ---------- Avisos do motor para as telas do Codex: cada tela pergunta e a resposta espera haver novidade ----------
const events: { n: number; event: string; payload: unknown }[] = [];
let eventNo = 0;
let sleepers: (() => void)[] = [];
function emit(event: string, payload: unknown): void {
  events.push({ n: ++eventNo, event, payload });
  if (events.length > 200) events.shift();
  const wake = sleepers;
  sleepers = [];
  wake.forEach(f => f());
}
async function newsAfter(n: number): Promise<unknown> {
  if (n >= 0 && n >= eventNo) {
    await new Promise<void>(resolve => {
      sleepers.push(resolve);
      setTimeout(resolve, 25_000);
    });
  }
  return { n: eventNo, events: n < 0 ? [] : events.filter(e => e.n > n) };
}

const engine = new CodexEngine(() => {
  const standalone = process.env.VICE_STATION_CODEX_APPDATA || app.getPath('appData');
  if (importProgress(home(), userData(), path.join(standalone, 'io.github.nicknrss.vicecodex'))) log('info', 'Marcações do VIce Codex e do mapa trazidas.');
  return { app: current().dir, home: home(), station: userData(), images: path.join(userData(), 'vicecodex', 'images') };
}, emit);

// ---------- Janelas ----------
let full: BrowserWindow | null = null;
let mini: BrowserWindow | null = null;
const alive = (w: BrowserWindow | null): w is BrowserWindow => !!w && !w.isDestroyed();

function openView(view: 'window' | 'mini', route: string, options: Electron.BrowserWindowConstructorOptions): BrowserWindow {
  const w = new BrowserWindow({
    title: 'VIce Codex', autoHideMenuBar: true, backgroundColor: '#190f22', show: false,
    icon: path.join(__dirname, '..', '..', 'assets', 'icon-256.png'),
    ...options,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true, spellcheck: false },
  });
  w.webContents.setWindowOpenHandler(({ url }) => {
    openLink(url);
    return { action: 'deny' };
  });
  w.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(`${CODEX_ORIGIN}/`)) event.preventDefault();
  });
  w.once('ready-to-show', () => w.show());
  void w.loadURL(`${CODEX_ORIGIN}/index.html?view=${view}&${codexLang(mainLocale())}#/${route}`);
  return w;
}

/** Abre a janela do Codex (ou leva a que já existe) para um monitor, maximizada. null = monitor do VIceStation. */
export function openCodexWindow(deps: CodexDeps, displayId: number | null, route: string): void {
  const main = deps.mainWindow();
  const target = (displayId !== null && screen.getAllDisplays().find(d => d.id === displayId)) || (alive(main) ? screen.getDisplayMatching(main.getBounds()) : screen.getPrimaryDisplay());
  const a = target.workArea;
  const at = { x: a.x + 40, y: a.y + 40, width: Math.min(1400, a.width - 80), height: Math.min(900, a.height - 80) };
  if (!alive(full)) {
    full = openView('window', route, { ...at, minWidth: 360, minHeight: 480 });
    full.once('ready-to-show', () => full?.maximize());
    full.on('closed', () => (full = null));
    return;
  }
  if (full.isMaximized()) full.unmaximize();
  full.setBounds(at);
  full.maximize();
  full.show();
  full.focus();
}

/** A janela pequena, por cima do jogo, no canto do monitor em que o Codex está. */
function setMini(deps: CodexDeps, on: boolean): void {
  if (!on) return void (alive(mini) && mini.close());
  if (alive(mini)) return mini.show();
  const main = deps.mainWindow();
  const { workArea: a } = alive(main) ? screen.getDisplayMatching(main.getBounds()) : screen.getPrimaryDisplay();
  mini = openView('mini', 'mapa', { x: a.x + a.width - 424, y: a.y + 24, width: 400, height: Math.min(640, a.height - 48), minWidth: 320, minHeight: 420, frame: false, alwaysOnTop: true });
  mini.setAlwaysOnTop(true, 'screen-saver');
  mini.on('closed', () => (mini = null));
}

const openLink = (url: string) => {
  if (/^https:\/\//.test(url)) void shell.openExternal(url);
};

/**
 * "Levar para o site", como no app do Codex: os dados vão depois do #, que o navegador não envia a ninguém. O endereço é
 * longo demais para o Windows, então quem o abre é uma página temporária deste PC.
 */
async function takeToSite(data: string): Promise<void> {
  if (data.length > 2 << 20 || !/^[\w-]+$/.test(data)) throw new Error('dados inválidos');
  const file = path.join(userData(), 'vicecodex', 'site.html');
  await fs.promises.mkdir(path.dirname(file), { recursive: true });
  await fs.promises.writeFile(file, `<!doctype html><meta charset="utf-8"><title>VIce Codex</title><script>location.replace('https://vicecodex.github.io/#/trazer/${data}')</script>`);
  const error = await shell.openPath(file);
  if (error) throw new Error(error);
}

// ---------- Comandos da tela ----------
/** Vão direto ao motor. O resto ele nem recebe. */
const ENGINE = new Set(['get_state', 'search_saves', 'set_settings', 'console_start', 'console_pick', 'console_cancel', 'console_forget', 'store_get', 'store_put', 'phone_info', 'phone_set', 'fetch_text']);
let updating: Promise<string> | null = null;

async function command(deps: CodexDeps, cmd: string, args: Record<string, unknown>, view: string): Promise<unknown> {
  if (ENGINE.has(cmd)) return engine.ask(cmd, args);
  switch (cmd) {
    case 'plugin:app|version':
      return current().version;
    case 'plugin:opener|open_url':
      return openLink(String(args.url));
    case 'plugin:dialog|open': {
      const o = (args.options ?? {}) as { directory?: boolean; title?: string };
      const win = view === 'window' ? full : deps.mainWindow();
      const ask = { title: typeof o.title === 'string' ? o.title : undefined, properties: [o.directory ? ('openDirectory' as const) : ('openFile' as const)] };
      const r = alive(win) ? await dialog.showOpenDialog(win, ask) : await dialog.showOpenDialog(ask);
      return r.canceled ? null : r.filePaths[0];
    }
    // Só a janela pequena diz que está pequena; as outras abrem a pequena e continuam como estão.
    case 'overlay':
      if (typeof args.on === 'boolean') setMini(deps, args.on);
      return view === 'mini';
    // O Codex se vigia para se reabrir se travar; aqui quem cuida da tela é o VIceStation.
    case 'alive':
      return null;
    case 'take_to_site':
      return takeToSite(String(args.data));
    case 'check_update':
      return checkCodex(current().version, false).finally(announce);
    case 'install_update':
      return install();
    default:
      throw new Error(`comando desconhecido: ${cmd}`);
  }
}

const info = (): CodexInfo => {
  const { version } = current();
  const next = codexUpdate(version);
  return { version, update: next?.version ?? null, auto: !!next?.auto };
};
const announce = () => sendAll('codex:changed', info());

async function install(): Promise<string> {
  updating ??= downloadCodex(userData(), current().version, () => engine.stop()).finally(() => (updating = null));
  const version = await updating;
  source = null;
  for (const w of [full, mini]) if (alive(w)) w.webContents.reloadIgnoringCache();
  announce();
  return version;
}

// ---------- Protocolo ----------
const TYPES: Record<string, string> = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', webmanifest: 'application/json', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', woff2: 'font/woff2', txt: 'text/plain' };
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'";
const reply = (body: string | Uint8Array<ArrayBuffer> | null, type: string, extra: Record<string, string> = {}) => new Response(body, { headers: { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', ...extra } });
const none = (status = 404) => new Response('', { status });

async function serve(deps: CodexDeps, request: Request): Promise<Response> {
  const url = new URL(request.url);
  if (url.host !== 'app') return none();
  const p = url.pathname;
  if (p.startsWith('/__ipc/')) {
    if (request.method !== 'POST') return none(405);
    try {
      const args = (await request.json()) as Record<string, unknown>;
      const cmd = decodeURIComponent(p.slice(7));
      const out = cmd === 'events' ? await newsAfter(Number(args.after)) : await command(deps, cmd, args, url.searchParams.get('view') ?? '');
      return reply(JSON.stringify(out ?? null), 'application/json');
    } catch (error) {
      // 200 com a marca do erro: um 500 encheria o console por uma consulta sem internet.
      return reply(JSON.stringify(error instanceof Error ? error.message : String(error)), 'application/json', { 'X-Codex-Error': '1' });
    }
  }
  if (p === '/__shim.js') return reply((await Promise.all(['shim.js', 'pad.js'].map(f => fs.promises.readFile(path.join(resourceDir('codex'), f), 'utf8')))).join('\n'), TYPES.js);
  if (p === '/__art') {
    const file = await engine.ask<string | null>('game_art').catch(() => null);
    // A capa do VIceStation usa a arte como imagem: o navegador só aceita com um tipo de imagem.
    return reply(file ? await fs.promises.readFile(file) : null, file ? 'image/jpeg' : 'application/octet-stream');
  }
  if (p.startsWith('/__img/')) {
    try {
      const { file, mime } = await engine.ask<{ file: string; mime: string }>('image', { url: decodeURIComponent(p.slice(7)) });
      return reply(await fs.promises.readFile(file), mime, { 'Cache-Control': 'max-age=604800' });
    } catch {
      return none();
    }
  }
  // Os arquivos da tela: só nomes simples, nada de sair da pasta.
  const rel = p === '/' ? 'index.html' : p.slice(1);
  const type = TYPES[rel.split('.').pop()!.toLowerCase()];
  if (!type || !rel.split('/').every(s => /^[\w-][\w.-]*$/.test(s))) return none();
  try {
    const body = await fs.promises.readFile(path.join(current().dir, 'web', rel));
    if (rel === 'index.html') return reply(body.toString('utf8').replace('<head>', '<head><script src="./__shim.js"></script>'), type, { 'Content-Security-Policy': CSP });
    return reply(body, type, /^(assets|map\/tiles)\//.test(rel) ? { 'Cache-Control': 'max-age=86400' } : {});
  } catch {
    return none();
  }
}

// ---------- Monitores ----------
/** Monitores do PC, com o do VIceStation marcado. */
export function listDisplays(appWin: BrowserWindow | null): DisplayInfo[] {
  const appDisplay = alive(appWin) ? screen.getDisplayMatching(appWin.isMaximized() || appWin.isFullScreen() ? appWin.getBounds() : appWin.getNormalBounds()) : null;
  const primary = screen.getPrimaryDisplay();
  return screen.getAllDisplays().map(d => ({
    id: d.id,
    label: d.label || '',
    width: Math.round(d.size.width * d.scaleFactor),
    height: Math.round(d.size.height * d.scaleFactor),
    primary: d.id === primary.id,
    app: d.id === appDisplay?.id,
  }));
}

/** Retângulos de um monitor (em pixels reais do Windows), para levar a janela do jogo até ele. */
export function displayRects(id: number | null): { monitor: Rect; work: Rect } | null {
  if (id === null) return null;
  const d = screen.getAllDisplays().find(x => x.id === id);
  if (!d) return null;
  const physical = (r: Rect): Rect => (process.platform === 'win32' ? screen.dipToScreenRect(null, r) : r);
  return { monitor: physical(d.bounds), work: physical(d.workArea) };
}

export function initCodex(deps: CodexDeps): void {
  const handle = deps.handle;
  protocol.handle('vicecodex', request => serve(deps, request));
  handle('codex:get', (): CodexInfo => info());
  handle('codex:check', async (_e, now: unknown): Promise<CodexInfo> => {
    await checkCodex(current().version, now === true);
    announce();
    return info();
  });
  handle('codex:install', async (): Promise<IpcResult<string>> => {
    try {
      return { ok: true, data: await install() };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  });
  handle('codex:open-window', (_e, displayId: number | null, route: string) => openCodexWindow(deps, Number.isInteger(displayId) ? displayId : null, codexRoute(route)));
  handle('displays:list', (): DisplayInfo[] => listDisplays(deps.mainWindow()));
  screen.on('display-added', () => sendAll('displays:changed', null));
  screen.on('display-removed', () => sendAll('displays:changed', null));
  // O celular ligado no Codex continua valendo ao abrir o VIceStation: o motor o religa sozinho.
  try {
    if ((JSON.parse(fs.readFileSync(path.join(home(), 'phone.json'), 'utf8')) as { on?: boolean }).on) setTimeout(() => void engine.ask('phone_info').catch(() => undefined), 5000);
  } catch {
    /* nunca ligado */
  }
}

/** Ao jogar: abre o VIce Codex, no mapa, no monitor escolhido (se ainda existir). */
export function openCodexForGame(deps: CodexDeps): void {
  const id = loadSettings().mapMonitor;
  if (id === null) return;
  if (!screen.getAllDisplays().some(d => d.id === id)) {
    log('warn', `Monitor do VIce Codex (${id}) não existe mais: ele não abre sozinho.`);
    return;
  }
  openCodexWindow(deps, id, 'mapa');
}

export function closeCodexWindows(): void {
  for (const w of [full, mini]) if (alive(w)) w.close();
}
export const stopCodex = (): Promise<void> => engine.stop();
