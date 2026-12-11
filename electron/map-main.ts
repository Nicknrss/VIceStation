/**
 * Mapa interativo no processo principal: IPC, imagem do mapa (protocolo vsmap://), janela do mapa em outro
 * monitor, lista de monitores, QR code e a segunda tela (celular pela rede local).
 */
import { app, BrowserWindow, dialog, net, protocol, screen, type BrowserWindowConstructorOptions, type IpcMainInvokeEvent } from 'electron';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import qrcode from 'qrcode-generator';
import type { DisplayInfo, MapAction, MapState, SecondScreenState } from '../shared/map';
import type { IpcResult } from '../shared/types';
import { T } from './i18n';
import { log } from './logger';
import { MapStore } from './map-store';
import { resourceDir } from './resources';
import { SecondScreen } from './second-screen';
import { loadSettings, updateSettings } from './settings';
import type { Rect } from './window-place';

type Handle = <A extends unknown[], R>(channel: string, fn: (event: IpcMainInvokeEvent, ...args: A) => R | Promise<R>) => void;

export interface MapMainDeps {
  handle: Handle;
  mainWindow(): BrowserWindow | null;
  /** Opções de janela do app (preload, sandbox, Mica…), para a janela do mapa ser igual. */
  windowOptions(): BrowserWindowConstructorOptions;
  /** Carrega o app numa janela (com o hash da tela) e aplica as travas de navegação. */
  loadApp(win: BrowserWindow, hash: string): void;
}

let store: MapStore | null = null;
let second: SecondScreen | null = null;
let mapWindow: BrowserWindow | null = null;

const sendAll = (channel: string, value: unknown) => {
  for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.webContents.send(channel, value);
};

export function mapStore(): MapStore {
  if (!store) throw new Error('Mapa não iniciado');
  return store;
}

/** Monitores do PC, com o do VIceStation marcado. */
export function listDisplays(appWin: BrowserWindow | null): DisplayInfo[] {
  const appDisplay = appWin && !appWin.isDestroyed() ? screen.getDisplayMatching(appWin.isMaximized() || appWin.isFullScreen() ? appWin.getBounds() : appWin.getNormalBounds()) : null;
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

/** Abre a janela do mapa (ou leva a que já existe) para um monitor, maximizada. null = monitor do VIceStation. */
export function openMapWindow(deps: MapMainDeps, displayId: number | null): void {
  const main = deps.mainWindow();
  const target =
    (displayId !== null && screen.getAllDisplays().find(d => d.id === displayId)) ||
    (main && !main.isDestroyed() ? screen.getDisplayMatching(main.getBounds()) : screen.getPrimaryDisplay());
  const area = target.workArea;
  if (!mapWindow || mapWindow.isDestroyed()) {
    mapWindow = new BrowserWindow({
      ...deps.windowOptions(),
      x: area.x + 40,
      y: area.y + 40,
      width: Math.min(1400, area.width - 80),
      height: Math.min(900, area.height - 80),
      minWidth: 480,
      minHeight: 360,
      title: `VIceStation · ${T('Mapa')}`,
    });
    mapWindow.once('ready-to-show', () => {
      mapWindow?.show();
      mapWindow?.maximize();
    });
    mapWindow.on('closed', () => {
      mapWindow = null;
    });
    deps.loadApp(mapWindow, 'map');
    log('info', `Janela do mapa aberta no monitor ${target.id} (${target.label || `${target.size.width}x${target.size.height}`})`);
    return;
  }
  if (mapWindow.isMaximized()) mapWindow.unmaximize();
  mapWindow.setBounds({ x: area.x + 40, y: area.y + 40, width: Math.min(1400, area.width - 80), height: Math.min(900, area.height - 80) });
  mapWindow.maximize();
  mapWindow.show();
  mapWindow.focus();
}

/** Liga a segunda tela se a opção estiver ligada e houver mapa (sem mapa, nada escuta na rede). */
async function syncSecondScreen(): Promise<SecondScreenState> {
  const s = second!;
  const want = loadSettings().secondScreen && !!mapStore().state().pack;
  if (want && !s.state().running) return s.start();
  if (!want && (s.state().running || s.state().enabled)) return s.stop();
  return s.state();
}

export function initMap(deps: MapMainDeps): void {
  const handle = deps.handle;
  store = new MapStore({
    userData: app.getPath('userData'),
    // VICE_STATION_MAP_DIR: só para os testes (sem mapa embutido, ou outro).
    bundledDir: process.env.VICE_STATION_MAP_DIR || resourceDir('map'),
    invalidMessage: detail => T('O pacote do mapa não é válido: {v0}', { v0: detail }),
  });
  second = new SecondScreen({
    store,
    staticDir: path.join(__dirname, '..', 'renderer'),
    locale: () => loadSettings().language,
    ports: process.env.VICE_STATION_SECOND_SCREEN_PORT ? [Number(process.env.VICE_STATION_SECOND_SCREEN_PORT)] : undefined,
    log: (level, msg) => log(level, msg),
  });
  store.onChange(s => sendAll('map:changed', s));
  second.onState(s => sendAll('second-screen:state', s));

  // Imagem do mapa para as janelas do app: vsmap://map/image (lida do pacote ativo a cada pedido).
  protocol.handle('vsmap', () => {
    const file = mapStore().imagePath();
    return file ? net.fetch(pathToFileURL(file).toString()) : new Response('', { status: 404 });
  });

  handle('map:get', (): MapState => mapStore().state());
  handle('map:action', (_e, action: MapAction): IpcResult<MapState> => {
    try {
      return { ok: true, data: mapStore().apply(action) };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  });
  handle('map:import', async (event, kind: 'folder' | 'zip'): Promise<IpcResult<MapState> | null> => {
    const win = BrowserWindow.fromWebContents(event.sender) ?? deps.mainWindow();
    const opts: Electron.OpenDialogOptions =
      kind === 'zip'
        ? { title: T('Escolha o pacote do mapa (.zip)'), properties: ['openFile'], filters: [{ name: 'ZIP', extensions: ['zip'] }] }
        : { title: T('Escolha a pasta do pacote do mapa (com map.json)'), properties: ['openDirectory'] };
    const forced = process.env.VICE_STATION_TEST_MAP_IMPORT;
    const picked = forced ? { canceled: false, filePaths: [forced] } : win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
    if (picked.canceled || !picked.filePaths[0]) return null;
    try {
      const state = await mapStore().importPack(picked.filePaths[0]);
      log('info', `Pacote do mapa importado: ${state.pack?.id} (${state.pack?.markers.length} marcadores)`);
      await syncSecondScreen();
      return { ok: true, data: state };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      log('warn', 'Importar pacote do mapa falhou:', message);
      return { ok: false, error: message };
    }
  });
  handle('map:remove-pack', async (): Promise<MapState> => {
    const s = mapStore().removeUserPack();
    await syncSecondScreen();
    return s;
  });
  handle('second-screen:get', (): SecondScreenState => second!.state());
  handle('second-screen:set', async (_e, enabled: boolean): Promise<SecondScreenState> => {
    updateSettings({ secondScreen: enabled === true });
    return syncSecondScreen();
  });
  handle('qr:svg', (_e, text: string): string => {
    if (typeof text !== 'string' || text.length > 300) throw new Error('Invalid text');
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    return qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  });
  handle('displays:list', (): DisplayInfo[] => listDisplays(deps.mainWindow()));
  handle('map:open-window', (_e, displayId: number | null) => openMapWindow(deps, Number.isInteger(displayId) ? displayId : null));

  screen.on('display-added', () => sendAll('displays:changed', null));
  screen.on('display-removed', () => sendAll('displays:changed', null));
  void syncSecondScreen();
}

/** Ao jogar: abre o mapa no monitor escolhido (se houver mapa e um monitor escolhido que exista). */
export function openMapForGame(deps: MapMainDeps): void {
  const id = loadSettings().mapMonitor;
  if (id === null || !store?.state().pack) return;
  if (!screen.getAllDisplays().some(d => d.id === id)) {
    log('warn', `Monitor do mapa (${id}) não existe mais: o mapa não abre sozinho.`);
    return;
  }
  openMapWindow(deps, id);
}

export function closeMapWindow(): void {
  if (mapWindow && !mapWindow.isDestroyed()) mapWindow.close();
}

export async function stopMap(): Promise<void> {
  await second?.stop();
}
