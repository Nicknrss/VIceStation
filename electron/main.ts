/**
 * Processo principal do VIceStation: ciclo de vida do app, janela, tema nativo e IPC.
 *
 * Segurança do renderer: contextIsolation, sandbox, sem nodeIntegration, navegação externa bloqueada
 * e cada handler IPC valida a origem da chamada.
 */
import { app, BrowserWindow, dialog, ipcMain, nativeTheme, shell, type IpcMainInvokeEvent } from 'electron';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import { APP_REPO, APP_VERSION, LARP_REPO, type AppInfo, type InstallDirChoice, type InstallRequest, type InstallResult, type LarpInfo, type LarpVariant, type LarpOptionKey, type LaunchResult, type LegacyLocalData, type SettingsPatch, type ThemeMode } from '../shared/types';
import { chooseGameExe, inspectGameExe } from './game';
import { checkForUpdate, downloadUpdate, getUpdateState, installUpdate, onUpdateState } from './app-updater';
import { autoBackupBeforeLaunch, createBackup, deleteBackup, listBackups, restoreBackup } from './backups';
import { inspectLarp, larpPaths, readPlayLog, writeOptions } from './larp';
import { listSaves, titleDir } from './saves';
import { cancelInstall, freeBytes, installLarp, isInstalling } from './larp-install';
import { fetchReleases } from './larp-releases';
import { configureGameDir, getStatus, launch, onStatusChange } from './launcher';
import { getLogFile, initLogger, log, readTail } from './logger';
import { importLegacy, loadSettings, updateSettings } from './settings';
import { detectSystem } from './system';

const isDev = process.argv.includes('--dev');
const DEV_URL = 'http://localhost:5173';

// Pasta de dados fixa em %APPDATA%\vice-station, independente do nome exibido (productName "VIceStation"):
// trocar o nome do produto nunca pode mudar onde ficam configurações, logs e backups.
// Nos testes automatizados, VICE_STATION_USER_DATA isola os dados sem tocar nos reais do usuário.
app.setPath('userData', process.env.VICE_STATION_USER_DATA || path.join(app.getPath('appData'), 'vice-station'));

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

  const gpuVendor = (): LarpVariant | null => {
    const v = loadSettings().systemInfo?.gpuDetails.find(g => g.vendor === 'AMD' || g.vendor === 'NVIDIA')?.vendor ?? loadSettings().systemInfo?.gpuDetails.find(g => g.vendor === 'Intel')?.vendor;
    return v === 'AMD' || v === 'NVIDIA' || v === 'Intel' ? v : null;
  };
  const releasesCache = () => path.join(app.getPath('userData'), 'larp-releases.json');

  handle('larp:releases', (_e, force: unknown) => {
    void force;
    return fetchReleases(releasesCache());
  });
  handle('larp:choose-install-dir', async (event): Promise<InstallDirChoice | null> => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const s = loadSettings();
    const options: Electron.OpenDialogOptions = {
      title: 'Escolha onde instalar o LARP City',
      properties: ['openDirectory', 'createDirectory'],
      defaultPath: s.installParentDir ?? (s.larpDir ? path.dirname(s.larpDir) : undefined),
    };
    const picked = process.env.VICE_STATION_TEST_PICK_INSTALL_DIR
      ? process.env.VICE_STATION_TEST_PICK_INSTALL_DIR
      : (win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)).filePaths[0];
    if (!picked) return null;
    updateSettings({ installParentDir: picked });
    return { dir: picked, freeBytes: await freeBytes(picked) };
  });
  handle('larp:install', async (event, req: InstallRequest): Promise<InstallResult> => {
    if (isInstalling()) return { ok: false, message: 'Já existe uma instalação em andamento.' };
    if (!req || typeof req.parentDir !== 'string' || !path.isAbsolute(req.parentDir)) return { ok: false, message: 'Pasta de instalação inválida.' };
    // A release e o pacote são buscados de novo aqui: o renderer só informa qual escolheu.
    const releases = await fetchReleases(releasesCache());
    const release = releases.releases.find(r => r.tag === req.tag);
    const asset = release?.assets.find(a => a.name === req.assetName && a.kind === 'FULL');
    if (!release || !asset) return { ok: false, message: releases.error ? `Não foi possível consultar o GitHub: ${releases.error}` : 'Build FULL não encontrada na release escolhida.' };
    const migrateFrom = typeof req.migrateFrom === 'string' && path.isAbsolute(req.migrateFrom) ? req.migrateFrom : null;
    const result = await installLarp({
      asset,
      version: release.tag,
      parentDir: req.parentDir,
      migrateFrom,
      detectedVendor: gpuVendor(),
      onProgress: p => event.sender.send('larp:install-progress', p),
    });
    if (result.ok && result.larpDir) updateSettings({ larpDir: result.larpDir });
    return result;
  });
  handle('larp:install-cancel', () => cancelInstall());

  handle('app-update:state', () => getUpdateState());
  handle('app-update:check', () => checkForUpdate());
  handle('app-update:download', () => downloadUpdate());
  handle('app-update:install', () => installUpdate());
  handle('shell:open-external', async (_e, url: unknown) => {
    // Só links do GitHub dos dois projetos.
    const allowed = [`https://github.com/${APP_REPO.owner}/${APP_REPO.repo}`, `https://github.com/${LARP_REPO.owner}/${LARP_REPO.repo}`];
    if (typeof url === 'string' && allowed.some(a => url === a || url.startsWith(a + '/'))) await shell.openExternal(url);
  });

  handle('larp:choose-dir', async (event): Promise<LarpInfo | null> => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const current = loadSettings().larpDir;
    const options: Electron.OpenDialogOptions = { title: 'Selecione a pasta do LARP City (a que contém BUILD.txt)', properties: ['openDirectory'], defaultPath: current ?? undefined };
    // Gancho exclusivo dos testes automatizados (o diálogo nativo não é automatizável).
    const picked = process.env.VICE_STATION_TEST_PICK_LARP
      ? process.env.VICE_STATION_TEST_PICK_LARP
      : (win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)).filePaths[0];
    if (!picked) return null;
    const info = await inspectLarp(picked, gpuVendor());
    log(info.ok ? 'info' : 'warn', 'Pasta do LARP inspecionada:', info.dir, info.build?.title ?? '(sem BUILD.txt)', 'integridade', info.integrity, info.problems);
    if (info.ok) updateSettings({ larpDir: info.dir });
    return info;
  });
  handle('larp:inspect', (_e, dir: unknown) => {
    if (typeof dir !== 'string' || !path.isAbsolute(dir)) throw new Error('Caminho inválido.');
    return inspectLarp(dir, gpuVendor());
  });
  handle('larp:write-options', async (_e, patch: Partial<Record<LarpOptionKey, string>>) => {
    const dir = loadSettings().larpDir;
    if (!dir) throw new Error('A pasta do LARP City não está configurada.');
    await writeOptions(dir, patch ?? {});
    log('info', 'options.ini atualizado:', patch);
    return inspectLarp(dir, gpuVendor());
  });
  handle('larp:play-log', (_e, lines: number) => {
    const dir = loadSettings().larpDir;
    return dir ? readPlayLog(dir, Number(lines) || 60) : '';
  });

  /** Garante que game-dir.txt aponta para a pasta do executável escolhido; roda configure.ps1 se preciso. */
  async function ensureGameDir(force: boolean): Promise<LaunchResult> {
    const s = loadSettings();
    if (!s.larpDir) return { ok: false, message: 'Selecione a pasta do LARP City em Meu jogo.' };
    if (!s.gameExePath || !fs.existsSync(s.gameExePath)) return { ok: false, message: 'O executável do jogo (Game_Scarlett_Master.exe) não foi encontrado. Selecione-o em Meu jogo.' };
    const gameDir = path.dirname(s.gameExePath);
    const info = await inspectLarp(s.larpDir, gpuVendor());
    if (!force && info.gameDir && path.resolve(info.gameDir).toLowerCase() === gameDir.toLowerCase()) return { ok: true, message: 'game-dir.txt já está correto.' };
    return configureGameDir(info.dir, gameDir);
  }

  handle('game:configure', () => ensureGameDir(true));
  handle('game:launch', async (_e, opts: { ignoreVendorMismatch?: boolean } | undefined): Promise<LaunchResult> => {
    const s = loadSettings();
    if (!s.larpDir) return { ok: false, message: 'Selecione a pasta do LARP City em Meu jogo.' };
    const info = await inspectLarp(s.larpDir, gpuVendor());
    if (!info.ok) return { ok: false, message: info.problems.join(' ') };
    const vendor = gpuVendor();
    if (!opts?.ignoreVendorMismatch && vendor && info.build?.vendor && vendor !== info.build.vendor) {
      return { ok: false, message: `vendor-mismatch:${info.build.vendor}:${vendor}` };
    }
    const configured = await ensureGameDir(false);
    if (!configured.ok) return configured;
    // Backup automático dos saves antes de jogar (só se mudaram desde o último). Falha não impede o jogo.
    let backupNote = '';
    if (s.autoBackupBeforeLaunch && !(await getStatus()).running) {
      try {
        await autoBackupBeforeLaunch({ dir: backupDir(), larpDir: info.dir, larpVersion: info.build?.version ?? null, containers: listSaves(info.dir).containers.length, keep: s.autoBackupKeep });
      } catch (error) {
        log('warn', 'Backup automático antes de jogar falhou:', error);
        backupNote = ` Atenção: o backup automático dos saves falhou (${error instanceof Error ? error.message : String(error)}).`;
      }
    }
    const result = await launch(info.dir, s.profile ?? 'series-x');
    return backupNote && result.ok ? { ...result, message: result.message + backupNote } : result;
  });

  // ---------- Saves e backups ----------
  const defaultBackupDir = () => path.join(app.getPath('userData'), 'backups');
  const backupDir = () => loadSettings().backupDir ?? defaultBackupDir();
  const backupsInfo = () => listBackups(backupDir(), !loadSettings().backupDir);
  const larpContext = async () => {
    const s = loadSettings();
    if (!s.larpDir) throw new Error('Configure a pasta do LARP City em Meu jogo.');
    const info = await inspectLarp(s.larpDir, gpuVendor());
    return { dir: info.dir, version: info.build?.version ?? null };
  };
  const ensureGameClosed = async () => {
    if ((await getStatus()).running) throw new Error('Feche o jogo antes: os saves podem estar sendo gravados.');
  };
  const result = async <T>(fn: () => Promise<T>) => {
    try {
      return { ok: true, data: await fn() };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  };

  handle('saves:list', async () => {
    const s = loadSettings();
    if (!s.larpDir) return null;
    const ctx = await larpContext();
    return listSaves(ctx.dir);
  });
  handle('backups:list', () => backupsInfo());
  handle('backups:create', (_e, note: unknown) =>
    result(async () => {
      await ensureGameClosed();
      const ctx = await larpContext();
      return createBackup({ dir: backupDir(), larpDir: ctx.dir, larpVersion: ctx.version, reason: 'manual', note: typeof note === 'string' ? note : '', containers: listSaves(ctx.dir).containers.length });
    }),
  );
  handle('backups:restore', (_e, id: unknown) =>
    result(async () => {
      await ensureGameClosed();
      const ctx = await larpContext();
      return restoreBackup({ dir: backupDir(), id: String(id), larpDir: ctx.dir, larpVersion: ctx.version, containers: listSaves(ctx.dir).containers.length });
    }),
  );
  handle('backups:delete', (_e, id: unknown) => result(() => deleteBackup(backupDir(), String(id))));
  handle('backups:choose-dir', async event => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const options: Electron.OpenDialogOptions = { title: 'Pasta dos backups de saves', properties: ['openDirectory', 'createDirectory'], defaultPath: backupDir() };
    const picked = process.env.VICE_STATION_TEST_PICK_BACKUP_DIR || (win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)).filePaths[0];
    if (!picked) return null;
    // Escolher a pasta padrão de novo volta ao modo padrão.
    updateSettings({ backupDir: path.resolve(picked) === path.resolve(defaultBackupDir()) ? null : picked });
    return result(() => backupsInfo());
  });
  handle('backups:open-dir', async () => {
    const dir = backupDir();
    fs.mkdirSync(dir, { recursive: true });
    await shell.openPath(dir);
  });
  handle('saves:open-dir', async () => {
    const s = loadSettings();
    if (!s.larpDir) return;
    const ctx = await larpContext();
    const dir = fs.existsSync(titleDir(ctx.dir)) ? titleDir(ctx.dir) : path.join(ctx.dir, 'data');
    if (fs.existsSync(dir)) await shell.openPath(dir);
  });
  handle('game:status', () => getStatus());

  handle('shell:open-path', async (_e, target: unknown) => {
    const s = loadSettings();
    const dir = target === 'larp' ? s.larpDir : target === 'game' && s.gameExePath ? path.dirname(s.gameExePath) : target === 'logs-larp' && s.larpDir ? larpPaths(s.larpDir).logsDir : null;
    if (dir && fs.existsSync(dir)) await shell.openPath(dir);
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
    title: 'VIceStation',
    icon: path.join(__dirname, '..', '..', 'assets', 'icon-256.png'),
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
    log('info', `VIceStation ${APP_VERSION} iniciado · Electron ${process.versions.electron} · ${os.release()} · ${isDev ? 'dev' : 'produção'}`);
    applyThemeMode(loadSettings().themeMode);
    nativeTheme.on('updated', () => mainWindow?.webContents.send('theme:changed', effectiveTheme()));
    onStatusChange(status => mainWindow?.webContents.send('game:status', status));
    onUpdateState(state => mainWindow?.webContents.send('app-update:state', state));
    registerIpc();
    createWindow();
    // Procura atualização do VIceStation alguns segundos depois de abrir (só no app instalado e se permitido).
    if (loadSettings().autoCheckAppUpdates) setTimeout(() => void checkForUpdate(), 6000);
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  process.on('uncaughtException', error => log('error', 'Exceção não tratada no main process:', error));
  process.on('unhandledRejection', reason => log('error', 'Promise rejeitada sem tratamento no main process:', reason));
  app.on('window-all-closed', () => app.quit());
}
