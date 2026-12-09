/**
 * Processo principal do Vice Station: ciclo de vida do app, janela, tema nativo e IPC.
 *
 * Segurança do renderer: contextIsolation, sandbox, sem nodeIntegration, navegação externa bloqueada
 * e cada handler IPC valida a origem da chamada.
 */
import { app, BrowserWindow, ipcMain, nativeTheme, shell, type IpcMainInvokeEvent } from 'electron';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { APP_VERSION, type AppInfo, type LegacyLocalData, type SettingsPatch, type ThemeMode } from '../shared/types';
import { chooseGameExe, inspectGameExe } from './game';
import { getLogFile, initLogger, log, readTail } from './logger';
import { importLegacy, loadSettings, updateSettings } from './settings';
import { detectSystem } from './system';

const isDev = process.argv.includes('--dev');
const DEV_URL = 'http://localhost:5173';

// Permite isolar os dados em testes automatizados sem tocar nas configurações reais do usuário.
if (process.env.VICE_STATION_USER_DATA) app.setPath('userData', process.env.VICE_STATION_USER_DATA);

let mainWindow: BrowserWindow | null = null;

/** Mica exige Windows 11 22H2 (build 22621) ou superior. */
function supportsMica(): boolean {
  if (process.platform !== 'win32') return false;
  const build = Number(os.release().split('.')[2] ?? 0);
  return build >= 22621;
}

function effectiveTheme(): 'light' | 'dark' {
  return nativeTheme.shouldUseDarkColors ? 'dark' : 'light';
}

function applyThemeMode(mode: ThemeMode): void {
  nativeTheme.themeSource = mode;
}

function isTrustedSender(event: IpcMainInvokeEvent | Electron.IpcMainEvent): boolean {
  const url = event.senderFrame?.url ?? '';
  return isDev ? url.startsWith(DEV_URL) : url.startsWith('file://');
}

/** Registra um handler com verificação de origem e log de erros. */
function handle<A extends unknown[], R>(channel: string, fn: (event: IpcMainInvokeEvent, ...args: A) => R | Promise<R>): void {
  ipcMain.handle(channel, async (event, ...args) => {
    if (!isTrustedSender(event)) {
      log('warn', `IPC ${channel} recusado: origem não confiável`, event.senderFrame?.url);
      throw new Error('Origem não autorizada');
    }
    try {
      return await fn(event, ...(args as A));
    } catch (error) {
      log('error', `IPC ${channel} falhou:`, error);
      throw error;
    }
  });
}

function registerIpc(): void {
  handle('app:info', (): AppInfo => ({
    version: APP_VERSION,
    platform: process.platform,
    locale: app.getLocale(),
    material: supportsMica() ? 'mica' : 'none',
    userDataPath: app.getPath('userData'),
    logFile: getLogFile(),
  }));

  handle('settings:get', () => loadSettings());
  handle('settings:update', (_e, patch: SettingsPatch) => {
    const next = updateSettings(patch ?? {});
    if (patch?.themeMode) applyThemeMode(next.themeMode);
    return next;
  });
  handle('settings:import-legacy', (_e, data: LegacyLocalData) => {
    const next = importLegacy(data ?? {});
    applyThemeMode(next.themeMode);
    return next;
  });
  handle('onboarding:complete', () => {
    const next = updateSettings({ onboarding: { completed: true, completedAt: new Date().toISOString(), appVersion: APP_VERSION } });
    log('info', 'Onboarding concluído.');
    return next;
  });
  handle('onboarding:reset', () => {
    log('info', 'Onboarding reiniciado pelo usuário.');
    return updateSettings({ onboarding: { completed: false, completedAt: null, appVersion: null } });
  });

  handle('theme:effective', () => effectiveTheme());

  handle('game:choose-exe', (event) => chooseGameExe(BrowserWindow.fromWebContents(event.sender), loadSettings().gameExePath));
  handle('game:inspect-exe', (_e, file: unknown) => inspectGameExe(file));

  handle('system:detect', async () => {
    try {
      return { ok: true, data: await detectSystem() };
    } catch (error) {
      log('error', 'Detecção do sistema falhou:', error);
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  });

  handle('logs:tail', (_e, lines: number) => readTail(Number(lines) || 200));
  handle('logs:open-folder', async () => {
    await shell.openPath(path.dirname(getLogFile()));
  });
  handle('shell:show-in-folder', (_e, file: unknown) => {
    if (typeof file === 'string' && path.isAbsolute(file)) shell.showItemInFolder(file);
  });

  ipcMain.on('log:write', (event, level: unknown, message: unknown) => {
    if (!isTrustedSender(event)) return;
    const lvl = level === 'error' || level === 'warn' ? level : 'info';
    log(lvl, '[renderer]', String(message).slice(0, 4000));
  });
}

function createWindow(): void {
  const mica = supportsMica();
  mainWindow = new BrowserWindow({
    width: 1240,
    height: 820,
    minWidth: 960,
    minHeight: 680,
    show: false,
    title: 'Vice Station',
    autoHideMenuBar: true,
    // Com Mica o fundo precisa ser transparente para o material aparecer; sem Mica usamos grafite opaco.
    backgroundColor: mica ? '#00000000' : effectiveTheme() === 'dark' ? '#202020' : '#f3f3f3',
    ...(mica ? { backgroundMaterial: 'mica' as const } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false,
    },
  });

  mainWindow.once('ready-to-show', () => mainWindow?.show());
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  // Só a própria página pode ser carregada (inclui o "Recarregar" da tela de erro); o resto é bloqueado.
  const appUrl = isDev ? DEV_URL : pathToFileURL(path.join(__dirname, '..', 'renderer', 'index.html')).href;
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(appUrl)) {
      event.preventDefault();
      log('warn', 'Navegação bloqueada:', url);
    }
  });
  mainWindow.webContents.on('render-process-gone', (_e, details) => log('error', 'Renderer encerrado:', details));
  mainWindow.webContents.on('preload-error', (_e, p, error) => log('error', 'Erro no preload', p, error));
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  if (isDev) void mainWindow.loadURL(DEV_URL);
  else void mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(() => {
    initLogger();
    log('info', `Vice Station ${APP_VERSION} iniciado · Electron ${process.versions.electron} · ${os.release()} · ${isDev ? 'dev' : 'produção'}`);
    applyThemeMode(loadSettings().themeMode);
    nativeTheme.on('updated', () => mainWindow?.webContents.send('theme:changed', effectiveTheme()));
    registerIpc();
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  process.on('uncaughtException', error => log('error', 'Exceção não tratada no main process:', error));
  process.on('unhandledRejection', reason => log('error', 'Promise rejeitada sem tratamento no main process:', reason));
  app.on('window-all-closed', () => app.quit());
}
