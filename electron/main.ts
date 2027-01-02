/**
 * Processo principal do VIceStation: ciclo de vida do app, janela, tema nativo e IPC.
 *
 * Segurança do renderer: contextIsolation, sandbox, sem nodeIntegration, navegação externa bloqueada
 * e cada handler IPC valida a origem da chamada.
 */
import { app, BrowserWindow, dialog, ipcMain, nativeTheme, Notification, powerMonitor, powerSaveBlocker, protocol, screen, shell, type BrowserWindowConstructorOptions, type IpcMainInvokeEvent } from 'electron';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import { APP_REPO, APP_VERSION, LARP_REPO, BOGDY_MIRROR_FORGE, BOGDY_MIRROR_REPO, LMB_FORGE, LMB_REPO, VODKA_MIRROR_FORGE, VODKA_REPO, type AppInfo, type ShaderStatus, type ClancyLaunchOptions, type EditionsResult, type EditionsState, type InstallDirChoice, type InstallRequest, type InstallTarget, type InstallTargetRequest, type InstallResult, type LarpInfo, type LarpVariant, type LarpOptionKey, type LaunchResult, type LegacyLocalData, type ImportPreview, isSelfManaged, isUniversalPort, PORT_BACKUP_DIRS, PORTS, portBuildName, type AutoTuneState, type Profile, type Recommendation, type RecommendationsInfo, type SettingsPatch, type ThemeMode } from '../shared/types';
import { chooseGameExe, inspectGameExe } from './game';
import { checkForUpdate, downloadUpdate, gameClosed, getUpdateState, installUpdate, onUpdateState, updateAndRestart } from './app-updater';
import { autoBackupBeforeLaunch, createBackup, deleteBackup, listBackups, restoreBackup, markSavesVersion, savesVersion } from './backups';
import { adoptVodkaBuild, hasPortExe, inspectLarp, installedBuild, larpPaths, readPlayLog, writePortBuild, larpExes, writeOptions } from './larp';
import { ARCHIVE_TYPES, inspectSource, type BuildSource, type FoundBuild } from './import-build';
import { installSuspectParts, readSuspectLaunch, suspectComponents, writeSuspectLaunch } from './suspect';
import { installMandyRuntimes, mandyComponents, readMandyLaunch, writeMandyLaunch } from './mandy';
import { darnerComponents, installDarnerParts, readDarnerLaunch, writeDarnerLaunch } from './darner';
import { installTequilaRuntimes, readTequilaLaunch, tequilaComponents, writeTequilaLaunch } from './tequila';
import { carrySaves, cnfWithoutSaves, currentMode, renderModeState, siblingDir, switchMode, type ModeContext } from './render-modes';
import { measuredFor, recordFps } from './fps-history';
import { communityFps, estimateFps, firstStartGB, packageGB, type PerformanceInfo, type PortPerformance } from '../shared/fps-estimate';
import { defaultMode, hasRenderModes, modeBlock, modeHasOwnFolder, RENDER_MODES, type RenderMode, type RenderModeChange, type RenderModeState } from '../shared/render-mode';
import { ensureLmbToml, finishLmbInstall, lmbCacheDirs, readLmbLaunch, writeLmbLaunch } from './lmb';
import { clancyComponents, clancyPatchToIni, installClancyRuntimes, readClancyLaunch, writeClancyIni } from './clancy';
import { bogdyBlockText, bogdyComponents, consoleFor, installBogdyRuntimes, readBogdyLaunch, finishBogdyInstall, writeBogdyLaunch, type BogdyHost } from './bogdy';
import { installRuntimes, parseCustomEnv, vodkaComponents } from './vodka';
import { VC_DLSS_PRESETS, VC_GAME_LANGUAGES, VC_INT8_MODES, VC_LIGHTBAR, VC_MIN_BUDGET_MB, VC_PREPARE_MODES, VC_RENDERERS, VC_RR_PRESETS, VC_TRIGGER_STRENGTHS } from '../shared/vodka/launch';
import { listSaves, titleDir } from './saves';
import { controlsAreExtended, readControls, validateControlsPatch, writeControls } from './controls';
import { readGameSettings, settingsFile, settingsPortOf, validatePatch, writeGameSettings } from './game-settings';
import { isVodkaPort, readLaunchOptions, syncLaunchOptions } from './vodka-bindings';
import { activeEditionIds, applyEditions, ensureEditions, inspectEditions, installUnlocker, removeUnlocker } from './editions';
import { ensureSavesFolder, exportSaves, exportSettingsTo, importSaves, importSettingsFrom, SETTINGS_EXPORT_NAME } from './transfer';
import { recommendFull } from './recommend';
import { readPerf } from './perf';
import { availablePorts, chosenVariant, isHybrid, primaryGpu } from '../shared/gpu';
import { backupConfig, decideAutoTune, entryFor, readAutoTune, restoreConfig, writeAutoTune, type SessionEnd } from './auto-tune';
import { assignXboxId, dismissPending, readAchievements } from './achievements';
import { archivePlayLog, rotatePlayLog, startAchievementWatch } from './achievement-watch';
import { AchievementOverlay, exclusiveFullscreen, overlayPayloads } from './overlay';
import { readGameArt } from './game-art';
import { startWindowPlacement, stopWindowPlacement, type Rect } from './window-place';
import { closeCodexWindows, displayRects, initCodex, openCodexForGame, stopCodex, type CodexDeps } from './codex-main';
import { installExitRow, removeExitRow } from './exit-row';
import { hookFor, syncCnfLoader } from './cnf-mods';
import { applyInputMode, inputModeKept, padConnected } from './input-mode';
import { padFromGame, prepareViceMenu, sendPadToGame, viceMenuState, viceMenuWasInGame, type ViceMenuPrepared } from './vicemenu';
import { checkViceMenu, downloadViceMenu, viceMenuSource, viceMenuUpdate } from './vicemenu-update';
import { CODEX_ORIGIN } from '../shared/codex';
import { normalizeViceMenuPad } from '../shared/vicemenu';
import { resourceDir } from './resources';

// A tela do VIce Codex (vicecodex://app) e as imagens dos mods: precisam ser registrados antes do app ficar pronto.
// vsmod://image/<id>: a imagem de um mod do catálogo, buscada e guardada pelo processo principal.
protocol.registerSchemesAsPrivileged(['vicecodex', 'vsmod'].map(scheme => ({ scheme, privileges: { standard: true, secure: true, supportFetchAPI: true } })));

/** Tamanho real (pixels físicos) do monitor principal. */
function primaryMonitorSize(): { width: number; height: number } {
  const d = screen.getPrimaryDisplay();
  const r = process.platform === 'win32' ? screen.dipToScreenRect(null, d.bounds) : d.bounds;
  return { width: r.width, height: r.height };
}

/** Monitor da janela do VIceStation (a posição normal, mesmo minimizada), em pixels reais. */
function appMonitor(win: BrowserWindow): { monitor: Rect; work: Rect } {
  const display = screen.getDisplayMatching(win.isFullScreen() || win.isMaximized() ? win.getBounds() : win.getNormalBounds());
  const physical = (r: Rect): Rect => (process.platform === 'win32' ? screen.dipToScreenRect(null, r) : r);
  return { monitor: physical(display.bounds), work: physical(display.workArea) };
}
import { rtPatch, safePatch } from '../shared/raytracing';
import { symptomHelp } from './symptoms';
import { VODKA_HEAP_MB, diagnose, gpuHighPerformance, isVodkaExe, nvHeapStatus, recommendedHeapMb, removeForeignShaders, runHagsOn, runNvProfile, runPagefileManaged, runZipLogs, setGpuHighPerformance, signedCode, systemChecks, type LastSession } from './diagnose';
import { cancelInstall, freeBytes, importBuild, installLarp, isInstalling, modeFolder } from './larp-install';
import { cachedReleases, fetchReleases, PORT_PAGES } from './larp-releases';
import { approveAndRun, getAutoUpdateState, runAutoUpdate, runCleanReinstall, type AutoUpdateDeps } from './larp-auto-update';
import * as larpBackups from './larp-backups';
import { configureGameDir, getStatus, goOnVodka, isPreparing, launch, onPreparing, onStatusChange, ownGameRunning, prepareShaders, setPreparing, stopGame } from './launcher';
import { shaderStatus, stopShaderPrep, isVodkaNative } from './shader-prep';
import { vodkaLater } from './vodka-stage';
import { pcChecks, readPcFacts, setBalancedPower, setGameModeOn } from './pc-checks';
import { prepareClancyNative, skipClancyPreparing, clancyPrepared } from './clancy-native';
import { getLogFile, initLogger, log, readTail } from './logger';
import { reportUrl, scrub, type ReportInfo } from '../shared/report';
import { scanLarpLogs } from './log-scan';
import { importLegacy, loadSettings, updateSettings } from './settings';
import { detectSystem } from './system';
import { findInstalled, listInstalledPorts, outsidePorts, same, trashPort } from './installed-ports';
import { ensureVise, removeVise } from './vise';
import { achievementImage, fetchAchievementImages } from './achievement-images';
import { hostFolder, hostState, joinServer, listServers, openServerPage, serverIcon, startHost, stopHost } from './servers';
import { bringMods, countUpdates, hasModRecord, hasMods, importMods, installMod, modImage, modsInfo, radioApp, removeMod } from './mods';

import { setMainDefaults, setMainLocale, T } from './i18n';
import { fillDaysFromLogs, readPlayStats, recordSession } from './play-stats';
import { startDiscordPresence, type DiscordPresence } from './discord-presence';
import { APP_ICON, refreshShortcutIcons } from './shortcut-icons';
import { sweepLeftovers } from './leftovers';
import { onReleaseLarpDir, releaseLarpDir } from './larp-locks';
import { ACHIEVEMENTS } from '../shared/achievements';
import { matchLocale } from '../shared/locale';
import { compareVersions, pickFull, releaseMode } from '../shared/versions';

// {port} e {backups} das mensagens: a build da pasta configurada agora (ex.: "Vodka AMD", "LARP City NVIDIA").
setMainDefaults(() => {
  const b = installedBuild(loadSettings().larpDir);
  return { port: b.name, backups: PORT_BACKUP_DIRS[b.port] };
});
const isDev = process.argv.includes('--dev');
const DEV_URL = 'http://localhost:5173';

// Testes: a janela fica fora de vista no runner e o Chromium freia os timers da página
// (a gravação de combinação de controle parava de andar). Só com a env dos testes.
if (process.env.VICE_STATION_TEST_DISABLE_THROTTLING) {
  app.commandLine.appendSwitch('disable-background-timer-throttling');
  app.commandLine.appendSwitch('disable-renderer-backgrounding');
}

// Pasta de dados fixa em %APPDATA%\vice-station, independente do nome exibido (productName "VIceStation"):
// trocar o nome do produto nunca pode mudar onde ficam configurações, logs e backups.
// Nos testes automatizados, VICE_STATION_USER_DATA isola os dados sem tocar nos reais do usuário.
app.setPath('userData', process.env.VICE_STATION_USER_DATA || path.join(app.getPath('appData'), 'vice-station'));

let mainWindow: BrowserWindow | null = null;
/** true quando o VIceStation foi minimizado por ter iniciado o jogo. */
let minimizedForGame = false;

function restoreAfterGame(): void {
  if (!minimizedForGame) return;
  minimizedForGame = false;
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isMinimized()) mainWindow.restore();
}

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

let achievementWatch: { scanNow: () => void; stop: () => void } | null = null;
/** Aviso de conquista sobre o jogo (overlay), criado uma vez e reutilizado. */
const achievementOverlay = new AchievementOverlay();
let discord: DiscordPresence | null = null;

/** Status do Discord conforme o jogo e a opção discordPresence: aberto mostra, fechado ou desligado limpa. */
async function refreshDiscord(): Promise<void> {
  if (!discord) return;
  const status = await getStatus();
  if (!status.running || !loadSettings().discordPresence) return discord.set(null);
  const unlocked = Object.keys(readAchievements(app.getPath('userData')).unlocked).length;
  discord.set({
    startedAt: status.startedAt,
    details: T('{v0} de {v1} conquistas', { v0: unlocked, v1: ACHIEVEMENTS.length }),
    largeText: T('Jogando pelo VIceStation'),
  });
}
/** Dependências da atualização do LARP, para o "Atualizar" do aviso. */
let larpUpdateDeps: AutoUpdateDeps | null = null;
const notified = new Set<string>();

/**
 * Aviso do Windows quando há versão nova e o VIceStation não está à vista (minimizado, atrás de outra
 * janela ou durante o jogo). Só no app instalado. Uma vez por versão. Clicar traz o VIceStation, que
 * mostra a pergunta "deseja atualizar?".
 */
function notifyUpdate(key: string, title: string, body: string): void {
  if (notified.has(key)) return;
  notified.add(key);
  if (!app.isPackaged || !Notification.isSupported() || (mainWindow?.isFocused() && mainWindow.isVisible() && !mainWindow.isMinimized())) return;
  const n = new Notification({ title, body, icon: path.join(__dirname, '..', '..', 'assets', 'icon-256.png') });
  n.on('click', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });
  n.show();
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
      throw new Error(T('Origem não autorizada'));
    }
    try {
      return await fn(event, ...(args as A));
    } catch (error) {
      log('error', `IPC ${channel} falhou:`, error);
      throw error;
    }
  });
}

/** O que a abertura do VIctory Bogdy precisa saber deste PC. */
function bogdyHost(): BogdyHost {
  const info = loadSettings().systemInfo;
  const gpu = primaryGpu(info?.gpuDetails);
  const d = screen.getPrimaryDisplay();
  return {
    vendor: gpu?.vendor ?? null,
    gpuName: gpu?.name ?? null,
    vramGB: gpu?.vramGB ?? null,
    ramGB: info?.ramGB ?? null,
    logicalCores: info?.logicalCores ?? null,
    hybrid: isHybrid(info?.gpuDetails),
    display: { width: Math.round(d.size.width * d.scaleFactor), height: Math.round(d.size.height * d.scaleFactor) },
  };
}

/** A placa principal, no formato que a abertura dos ports usa. */
const mainGpu = () => {
  const g = primaryGpu(loadSettings().systemInfo?.gpuDetails);
  return { vendor: g?.vendor ?? null, name: g?.name ?? null };
};

/** Depois de instalar um port com ajustes num .toml: Ajustes do jogo já mostram os valores certos para a placa. */
function finishPortInstall(dir: string, gameExe: string | null): void {
  const { port, mode } = larpPaths(dir);
  if (port === 'lmb') finishLmbInstall(dir, gameExe, mainGpu());
  if (port === 'suspect' && mode !== 'native') {
    try {
      ensureLmbToml(dir, mainGpu());
    } catch (error) {
      log('warn', 'Suspect: suspect.toml não preparado (a abertura tenta de novo):', error);
    }
  }
}

/** Console que o port vai usar: no VIctory Bogdy, o modo de imagem do settings.ini pode escolher outro. */
function realConsole(profile: Profile): Profile {
  const dir = loadSettings().larpDir;
  if (!dir || !fs.existsSync(dir) || larpPaths(dir).port !== 'bogdy') return profile;
  try {
    return consoleFor(readGameSettings(dir, null).values.picture_mode, profile);
  } catch {
    return profile;
  }
}

/** Trocado em Meu jogo no VIctory Bogdy: um modo de imagem do outro console deixaria a escolha sem efeito. */
async function clearPictureModeOf(profile: Profile): Promise<void> {
  const dir = loadSettings().larpDir;
  if (!dir || realConsole(profile) === profile || (await getStatus()).running) return;
  await writeGameSettings(dir, { picture_mode: 'default' });
}

// ---------- VIceMenu (plugin em todos os ports) ----------
let viceMenuLast: ViceMenuPrepared | null = null;
const menuSource = () => viceMenuSource(app.getPath('userData'), process.env.VICE_STATION_VICEMENU_DIR || resourceDir('vicemenu'));

/** O ViceHook que serve neste port (o CNF precisa de um mais novo). */
const hookFile = (dir: string) => hookFor(dir, path.join(menuSource().dir, 'ViceHook.dll'), resourceDir('vicehook'));

async function viceMenuInfo() {
  const s = loadSettings();
  const st = await getStatus();
  return { ...viceMenuState({ larpDir: s.larpDir, enabled: s.viceMenu, pad: s.viceMenuPad, game: { running: st.running, startedAt: st.startedAt }, last: viceMenuLast }), version: menuSource().version, update: viceMenuUpdate(app.getPath('userData')) };
}

async function broadcastViceMenu(): Promise<void> {
  const state = await viceMenuInfo();
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('vicemenu:state', state);
}

const portLabel = async (dir: string): Promise<string> => {
  const { build } = await inspectLarp(dir, null);
  return portBuildName(larpPaths(dir).port, build?.vendor ?? undefined);
};

/** Os mods do port que se deixa vão para o que passa a valer. Devolve o aviso dos que ninguém testou nele. */
async function takeMods(from: string, to: string): Promise<string> {
  try {
    const list = await bringMods(from, to, { hook: hookFile(to), userData: app.getPath('userData'), fromName: await portLabel(from) });
    return list.length ? T('Estes mods vieram junto e ainda não foram testados no {v0}: {v1}.', { v0: await portLabel(to), v1: list.join(', ') }) : '';
  } catch (error) {
    log('warn', `Mods não levados de ${from} para ${to}:`, error);
    return '';
  }
}

/** O CNF instalado antes da 4.1.1, ou aberto por fora: ainda sem os saves e os mods dos outros ports, vai buscá-los. */
async function catchUpCnf(dir: string): Promise<void> {
  if (larpPaths(dir).port !== 'cnf') return;
  const s = loadSettings();
  const needSaves = s.portCarrySaves && cnfWithoutSaves(dir);
  const needMods = !hasModRecord(dir);
  if (!needSaves && !needMods) return;
  try {
    const others = (await listInstalledPorts(dir)).filter(p => !p.current && p.port !== 'cnf').sort((a, b) => (b.savesAt ?? 0) - (a.savesAt ?? 0));
    if (needSaves && others[0]?.savesAt) await carrySaves(others[0].dir, dir, s.backupDir ?? path.join(app.getPath('userData'), 'backups'), T('Antes de trocar de port'));
    const withMods = needMods ? others.find(p => hasMods(p.dir)) : undefined;
    if (withMods) await takeMods(withMods.dir, dir);
  } catch (error) {
    log('warn', 'CNF: saves ou mods dos outros ports não trazidos:', error);
  }
}

/** Instala (ou tira) o menu no port; devolve o aviso para a mensagem de lançamento, vazio se deu certo. */
function installViceMenu(dir: string): string {
  const s = loadSettings();
  if (!s.exitRow) removeExitRow(dir);
  const r = prepareViceMenu({ larpDir: dir, source: menuSource().dir, hook: hookFile(dir), enabled: s.viceMenu, pad: s.viceMenuPad, locale: s.language });
  if (s.exitRow) installExitRow(dir, resourceDir('viceexit'), hookFile(dir));
  viceMenuLast = r;
  if (r.pad !== s.viceMenuPad) updateSettings({ viceMenuPad: r.pad });
  if (r.ok) return '';
  log('warn', `VIceMenu não instalado em ${dir}: ${r.problem}`, r.error ?? '');
  return ` ${
    r.problem === 'mods-off'
      ? T('O jogo abriu sem o VIceMenu: os mods estão desligados nos ajustes deste port.')
      : r.problem === 'missing'
        ? T('O jogo abriu sem o VIceMenu: falta um arquivo dele. O antivírus pode tê-lo removido: restaure-o da quarentena ou reinstale o VIceStation.')
        : T('O jogo abriu sem o VIceMenu: {v0}', { v0: r.error ?? '' })
  }`;
}

/** Ligado ou desligado na aba, ou outra pasta de jogo: já deixa o port como pedido (com o jogo fechado). */
async function applyViceMenu(): Promise<void> {
  const dir = loadSettings().larpDir;
  if (dir && fs.existsSync(dir) && !(await getStatus()).running) installViceMenu(dir);
  await broadcastViceMenu();
}

/** Até a 3.5.1 o VIceStation guardava aqui o menu clássico (Z-ROX.exe e os arquivos dele), que não existe mais. */
/** Anota de que versão o usuário veio. Antes da 4.0.0 isso não era guardado: vale a última que o registro mostra. */
function noteVersion(): void {
  const s = loadSettings();
  if (s.lastVersion === APP_VERSION && s.updatedFrom) return;
  // Quem já abriu esta versão antes de ela anotar a anterior: o registro ainda sabe de onde a pessoa veio.
  const before = (s.lastVersion === APP_VERSION ? null : s.lastVersion) ?? lastLoggedVersion() ?? s.onboarding.appVersion;
  updateSettings({ lastVersion: APP_VERSION, ...(before && before !== APP_VERSION ? { updatedFrom: before } : {}) });
}
function lastLoggedVersion(): string | null {
  for (const name of ['vice-station.log', 'vice-station.1.log']) {
    try {
      const hits = [...fs.readFileSync(path.join(app.getPath('userData'), 'logs', name), 'utf8').matchAll(/VIceStation (\d+\.\d+\.\d+) iniciado/g)].filter(h => h[1] !== APP_VERSION);
      if (hits.length) return hits[hits.length - 1][1];
    } catch {
      /* sem registro */
    }
  }
  return null;
}
/** Procura e apaga o que sobrou de instalações interrompidas, ao lado dos ports. */
async function sweepInstallLeftovers(): Promise<void> {
  const s = loadSettings();
  await sweepLeftovers([s.larpDir ? path.dirname(s.larpDir) : null, s.installParentDir], s.backupDir ?? path.join(app.getPath('userData'), 'backups')).catch(error => log('warn', 'Limpeza das sobras de instalação falhou:', error));
}
function removeOldModMenu(): void {
  const dir = path.join(app.getPath('userData'), 'modmenu');
  if (!['Z-ROX.exe', 'Z-ROX settings.txt'].some(f => fs.existsSync(path.join(dir, f)))) return;
  fs.rm(dir, { recursive: true, force: true }, error =>
    error ? log('warn', 'Pasta do menu clássico não apagada:', error.message) : log('info', 'Pasta do menu clássico (Z-ROX) apagada.'));
}

function adoptViceMenuPad(): void {
  const s = loadSettings();
  if (!s.viceMenu || !s.larpDir || !fs.existsSync(s.larpDir)) return;
  const pad = padFromGame(s.larpDir, s.viceMenuPad);
  if (!pad) return;
  updateSettings({ viceMenuPad: pad });
  log('info', `VIceMenu: atalho trocado dentro do jogo para ${pad}; vale em todos os ports.`);
  void broadcastViceMenu();
}

function registerIpc(): void {
  handle('app:info', (): AppInfo => ({
    version: APP_VERSION,
    platform: process.platform,
    locale: app.getLocale(),
    material: supportsMica() ? 'mica' : 'none',
    userDataPath: app.getPath('userData'),
    logFile: getLogFile(),
    quietNews: process.env.VICE_STATION_TEST_QUIET_NEWS === '1',
  }));

  handle('settings:get', () => loadSettings());
  handle('stats:get', () => {
    fillDaysFromLogs(app.getPath('userData'), path.dirname(getLogFile()));
    return readPlayStats(app.getPath('userData'));
  });
  handle('settings:update', async (_e, patch: SettingsPatch) => {
    if (patch?.profile) await clearPictureModeOf(patch.profile).catch(error => log('warn', 'Modo de imagem não ajustado ao console:', error));
    const next = updateSettings(patch ?? {});
    if (patch?.themeMode) applyThemeMode(next.themeMode);
    // Big Picture: tela cheia; ao sair, volta à janela.
    if (patch && 'bigPicture' in patch) mainWindow?.setFullScreen(next.bigPicture);
    if (patch && 'discordPresence' in patch) void refreshDiscord();
    if (patch && ('viceMenu' in patch || 'exitRow' in patch || 'larpDir' in patch)) void applyViceMenu();
    return next;
  });
  handle('console:get', (_e, value: unknown) => realConsole(value === 'series-s' ? 'series-s' : 'series-x'));
  handle('vicemenu:get', () => viceMenuInfo());
  handle('vicemenu:set-pad', async (_e, value: unknown) => {
    const pad = normalizeViceMenuPad(value);
    if (!pad) return { ok: false, error: T('Atalho inválido: use 2 ou 3 botões do controle.') };
    const s = updateSettings({ viceMenuPad: pad });
    try {
      if (s.viceMenu && s.larpDir && fs.existsSync(s.larpDir)) {
        if ((await getStatus()).running) sendPadToGame(s.larpDir, pad);
        else installViceMenu(s.larpDir);
      }
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
    return { ok: true, data: await viceMenuInfo() };
  });
  /** Sozinho, ao abrir e a cada 30 min; com `force`, pelo botão. O VIceMenu tem versões próprias, fora das do VIceStation. */
  handle('vicemenu:check', (_e, force: unknown) =>
    result(async () => {
      const next = await checkViceMenu(app.getPath('userData'), force === true);
      const s = loadSettings();
      if (next && s.viceMenu && !s.hideUpdateNotices) notifyUpdate(`vicemenu:${next}`, T('Nova versão do VIceMenu'), T('A versão {v0} está disponível. Abra o VIceStation para atualizar.', { v0: next }));
      return viceMenuInfo();
    }),
  );
  let menuUpdating: Promise<string> | null = null;
  handle('vicemenu:update', () =>
    result(async () => {
      menuUpdating ??= downloadViceMenu(app.getPath('userData')).finally(() => (menuUpdating = null));
      await menuUpdating;
      // Com o jogo aberto, entra na próxima abertura.
      await applyViceMenu();
      return viceMenuInfo();
    }),
  );
  handle('vicemenu:open-folder', async () => {
    const dir = (await viceMenuInfo()).dir;
    if (dir) await shell.openPath(dir);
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

  handle('game:art', () => readGameArt(loadSettings().gameExePath));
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
    // A escolhida em Atualizações; senão a dedicada, mesmo quando a integrada aparece antes na lista.
    // Sempre pela placa de vídeo, nunca pelo processador ("Ryzen … with Radeon Graphics").
    const s = loadSettings();
    return chosenVariant(s.systemInfo?.gpuDetails, s.larpBuildVendor);
  };
  const releasesCache = () => path.join(app.getPath('userData'), 'larp-releases.json');
  /** Há placa NVIDIA neste PC (o DLSS do Clancy só serve nela). */
  const hasNvidia = () => primaryGpu(loadSettings().systemInfo?.gpuDetails)?.vendor === 'NVIDIA';
  /** Junta à inspeção a lista de componentes de terceiros do port (o que Meu jogo mostra). */
  const withComponents = (info: LarpInfo): LarpInfo => {
    const port = info.build?.port ?? larpPaths(info.dir).port;
    if (port === 'clancy') return { ...info, components: clancyComponents(info.dir, hasNvidia()) };
    if (port === 'bogdy') return { ...info, components: bogdyComponents(info.dir, hasNvidia()) };
    if (port === 'suspect') return { ...info, components: suspectComponents(info.dir, mainGpu().vendor) };
    if (port === 'tequila') return { ...info, components: tequilaComponents(info.dir, hasNvidia()) };
    if (port === 'mandy') return { ...info, components: mandyComponents(info.dir, hasNvidia()) };
    if (port === 'darner') return { ...info, components: darnerComponents(info.dir, mainGpu().vendor) };
    if (isVodkaPort(port)) return { ...info, components: vodkaComponents(info.dir) };
    return info;
  };

  handle('larp:releases-cached', () => cachedReleases(releasesCache()));
  handle('larp:releases', (_e, force: unknown) => {
    void force;
    return fetchReleases(releasesCache());
  });
  handle('larp:choose-install-dir', async (event): Promise<InstallDirChoice | null> => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const s = loadSettings();
    const options: Electron.OpenDialogOptions = {
      title: T('Escolha onde instalar o LARP City'),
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
  // Atualizações vão para a própria pasta da instalação atual, sem perguntar de novo.
  handle('larp:install-dir', async (): Promise<InstallDirChoice | null> => {
    const s = loadSettings();
    const current = s.larpDir && fs.existsSync(path.join(s.larpDir, 'BUILD.txt')) ? s.larpDir : null;
    const dir = current ?? s.installParentDir ?? (s.larpDir ? path.dirname(s.larpDir) : null);
    if (!dir || !fs.existsSync(dir)) return null;
    return { dir, freeBytes: await freeBytes(dir) };
  });
  /**
   * Para onde vai uma instalação. O mesmo cálculo vale para o que a tela mostra e para o que é instalado.
   * - Atualização na pasta atual: a versão nova entra no lugar da instalada, e os saves vêm sempre junto.
   * - Outro port, outro motor ou outra build: vai para a pasta dele ("Vodka Continued", "Larp NVIDIA"…) ao lado da atual e leva
   *   os saves (opções, controles e cache são de cada port). A atual não é tocada. Se a pasta do outro motor já existe, ela é
   *   atualizada com o que era dela, e os saves mais novos vão depois.
   * - Um port já instalado que não está em uso (`updateDir`): na pasta dele, sem mudar qual está em uso.
   */
  const installPlan = async (req: InstallTargetRequest) => {
    const current = loadSettings().larpDir;
    const hasCurrent = !!current && fs.existsSync(path.join(current, 'BUILD.txt'));
    const updating = typeof req.updateDir === 'string' && !(current && same(req.updateDir, current)) ? await findInstalled(current, req.updateDir) : null;
    if (updating && (updating.port !== req.port || (updating.mode && req.mode && updating.mode !== req.mode))) throw new Error(T('Este port não está mais na pasta.'));
    const currentBuild = hasCurrent && req.replaceCurrent && !updating ? (await inspectLarp(current, null)).build : null;
    const currentVendor = currentBuild?.vendor ?? null;
    const portSwitch = !!currentBuild && (currentBuild.port ?? 'larpcity') !== req.port;
    const modeSwitch = !portSwitch && !!currentBuild?.mode && !!req.mode && currentBuild.mode !== req.mode;
    const other = modeSwitch ? siblingDir(current!, req.mode!) : null;
    const switching = portSwitch || modeSwitch || (!!currentVendor && !req.universal && currentVendor !== req.variant);
    const targetDir = updating?.dir ?? other ?? (req.replaceCurrent && hasCurrent && !switching ? current : null);
    const parentDir = outsidePorts(switching ? path.dirname(current!) : req.parentDir);
    return { current, currentBuild, currentVendor, portSwitch, modeSwitch, other, switching, parentDir, targetDir, updating };
  };
  handle('larp:install-target', async (_e, req: InstallTargetRequest): Promise<InstallTarget | null> => {
    if (!req || typeof req.parentDir !== 'string' || !path.isAbsolute(req.parentDir)) return null;
    try {
      const { targetDir, parentDir } = await installPlan(req);
      const dir = targetDir ?? modeFolder(parentDir, req.variant, req.port, req.mode ?? undefined);
      return { dir, freeBytes: await freeBytes(path.dirname(dir)), exists: hasPortExe(dir) || fs.existsSync(path.join(dir, 'BUILD.txt')) };
    } catch (error) {
      log('warn', 'Pasta de instalação não calculada:', error);
      return null;
    }
  });
  handle('larp:install', async (event, req: InstallRequest): Promise<InstallResult> => {
    if (isInstalling()) return { ok: false, message: T('Já existe uma instalação em andamento.') };
    if (isPreparing()) return { ok: false, message: T('O jogo está sendo preparado. Espere terminar ou cancele o preparo.') };
    if (!req || typeof req.parentDir !== 'string' || !path.isAbsolute(req.parentDir)) return { ok: false, message: T('Pasta de instalação inválida.') };
    // A release e o pacote são buscados de novo aqui: o renderer só informa qual escolheu.
    const releases = await fetchReleases(releasesCache());
    const release = releases.releases.find(r => r.tag === req.tag && (!req.port || (r.port ?? 'larpcity') === req.port) && r.assets.some(a => a.name === req.assetName));
    const asset = release?.assets.find(a => a.name === req.assetName && a.kind === 'FULL');
    if (!release || !asset) return { ok: false, message: releases.error ? T('Não foi possível consultar o GitHub: {v0}', { v0: releases.error }) : T('Build FULL não encontrada na release escolhida.') };
    const mode = releaseMode(release);
    if (asset.port === 'bogdy' && mode) {
      const { card, windowsBuild } = await modeContext();
      if (modeBlock('bogdy', mode, card, windowsBuild) || (mode === 'native' && card.vendor && card.vendor !== asset.variant)) return { ok: false, message: bogdyBlockText(mode) };
    }
    const { current, currentBuild, currentVendor, portSwitch, modeSwitch, other, switching, parentDir, targetDir, updating } = await installPlan({ ...req, port: asset.port, variant: asset.variant, universal: !!asset.universal, mode: mode ?? null });
    const migrateFrom = targetDir ?? (portSwitch && !loadSettings().portCarrySaves ? null : switching ? current : typeof req.migrateFrom === 'string' && path.isAbsolute(req.migrateFrom) ? req.migrateFrom : null);
    if (portSwitch) log('info', `Troca de port: ${portBuildName(currentBuild?.port, currentBuild?.vendor)} → ${portBuildName(asset.port, asset.variant)}, ao lado de ${current} (só os saves)`);
    else if (modeSwitch) log('info', `Troca de motor do ${portBuildName(asset.port, asset.variant)}: ${currentBuild!.mode} → ${mode}, ao lado de ${current}`);
    else if (switching) log('info', `Troca de build: ${portBuildName('larpcity', currentVendor)} → ${portBuildName('larpcity', asset.variant)}, ao lado de ${current}`);
    // Port diferente da pasta de origem (instalação nova com "trazer saves"): só os saves servem.
    const fromOtherPort = !!migrateFrom && fs.existsSync(migrateFrom) && larpPaths(migrateFrom).port !== asset.port;
    // Anotada antes de atualizar: a data\ leva a anotação para a versão nova.
    if (current && currentBuild) markSavesVersion(current, savesVersion(current, currentBuild.version ?? null, backupDir()));
    const result = await installLarp({
      asset,
      version: release.tag,
      parentDir,
      targetDir,
      migrateFrom,
      migrateMode: portSwitch || (modeSwitch && !other) || fromOtherPort ? 'saves-only' : 'full',
      mode,
      detectedVendor: gpuVendor(),
      nvidia: hasNvidia(),
      cardVendor: mainGpu().vendor,
      onProgress: p => event.sender.send('larp:install-progress', p),
    });
    if (result.ok && result.larpDir) {
      // Versão anterior à mais recente (Atualizações → Baixar esta versão): as atualizações ficam paradas nela.
      const s = loadSettings();
      const newest = pickFull(releases.releases, asset.variant, s.includePrereleases, asset.port, mode);
      const older = !!newest && compareVersions(newest.release.tag, release.tag) > 0;
      if (!updating) updateSettings({ larpDir: result.larpDir, larpHoldVersion: older ? release.tag : null, larpPort: asset.port, ...(mode ? { portModes: { ...s.portModes, [asset.port]: mode } } : {}) });
      // Vodka Continued e Tequila: os dois motores vêm no mesmo pacote, e a instalação nova abre no escolhido antes de baixar.
      const ctx = await modeContext();
      const wanted = s.portModes?.[asset.port] ?? defaultMode(asset.port, ctx.card, ctx.windowsBuild);
      if (!targetDir && !modeHasOwnFolder(asset.port) && wanted && currentMode(result.larpDir) !== wanted) {
        await switchMode(result.larpDir, wanted, ctx, backupDir()).catch(error => log('warn', 'Motor escolhido não gravado na instalação nova:', error));
      }
      if (other) await carrySaves(current!, result.larpDir, backupDir()).catch(error => log('warn', 'Saves não levados na troca de motor:', error));
      if (current && !updating && !same(current, result.larpDir)) {
        const note = await takeMods(current, result.larpDir);
        if (note) result.message += ` ${note}`;
      }
      if (asset.port === 'bogdy') finishBogdyInstall(result.larpDir, s.gameExePath, bogdyHost());
      finishPortInstall(result.larpDir, s.gameExePath);
      if (older) log('info', `Versão anterior do ${portBuildName(asset.port, asset.variant)} instalada a pedido (${release.tag}); atualizações paradas nela até o usuário liberar.`);
      // Atualizado na mesma pasta: as novidades da versão aparecem em seguida.
      if (targetDir && targetDir === current && currentBuild && compareVersions(release.tag, currentBuild.version ?? '') > 0) updateSettings({ portNews: { port: asset.port, version: release.tag } });
      if (req.removeOld === true && current && !updating && !same(current, result.larpDir) && larpPaths(current).port !== asset.port) {
        try {
          await trashPort({ ...(await findInstalled(current, current)), current: false }, backupDir());
        } catch (error) {
          log('warn', 'Port anterior não removido:', error);
          result.message += ` ${T('O port anterior continua na pasta: {v0}', { v0: error instanceof Error ? error.message : String(error) })}`;
        }
      }
      if (larpUpdateDeps) void runAutoUpdate(larpUpdateDeps);
    }
    return result;
  });
  handle('larp:install-cancel', () => cancelInstall());

  // ---------- Importar uma build do usuário (arquivo ou pasta) ----------
  /** O que o import:pick mostrou por último: é só isso que o import:run importa. */
  let toImport: { src: BuildSource; file: string; parentDir: string; inPlace: boolean; chosen: boolean } | null = null;
  /** Para onde vai: no lugar deste mesmo port, se ele já estiver instalado (em uso ou não); senão, na pasta dele, ao lado dos outros. */
  const importPlan = async (found: FoundBuild, parentDir: string, chosen = false) => {
    const s = loadSettings();
    // Na pasta que o jogador escolheu: a instalação que houver noutro lugar fica como está.
    if (chosen) {
      const current = s.larpDir && fs.existsSync(s.larpDir) ? s.larpDir : null;
      const dir = modeFolder(parentDir, found.vendor, found.port, found.mode ?? undefined);
      const targetDir = hasPortExe(dir) ? dir : null;
      const portSwitch = !!current && larpPaths(current).port !== found.port;
      return { parentDir, targetDir, switching: !!current && !same(current, dir), portSwitch, dir };
    }
    const mine = s.larpDir ? (await listInstalledPorts(s.larpDir)).find(p => p.port === found.port && p.name === found.name && (!modeHasOwnFolder(p.port) || p.mode === found.mode)) : undefined;
    const plan = await installPlan({ port: found.port, variant: found.vendor, universal: isUniversalPort(found.port), mode: found.mode, parentDir, replaceCurrent: true, updateDir: mine && !mine.current ? mine.dir : undefined });
    return { ...plan, dir: plan.targetDir ?? modeFolder(plan.parentDir, found.vendor, found.port, found.mode ?? undefined) };
  };
  handle('import:pick', (event, kind: unknown) =>
    result(async (): Promise<ImportPreview | null> => {
      toImport = null;
      if (isInstalling()) throw new Error(T('Já existe uma instalação em andamento.'));
      const folder = kind === 'folder';
      const win = BrowserWindow.fromWebContents(event.sender);
      const options: Electron.OpenDialogOptions = folder ? { title: T('Escolha a pasta da build'), properties: ['openDirectory'] } : { title: T('Escolha o arquivo da build'), properties: ['openFile'], filters: [{ name: '.zip, .7z, .rar', extensions: ARCHIVE_TYPES }] };
      const file = process.env.VICE_STATION_TEST_PICK_BUILD || (win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)).filePaths[0];
      if (!file) return null;
      const card = gpuVendor();
      const src = await inspectSource(file, folder ? 'folder' : 'archive', card);
      const s = loadSettings();
      // Sem nenhum port ainda: uma pasta pode ficar onde está; para um arquivo, pergunta onde.
      let parentDir = s.larpDir && fs.existsSync(s.larpDir) ? path.dirname(s.larpDir) : s.installParentDir && fs.existsSync(s.installParentDir) ? s.installParentDir : src.root ? path.dirname(src.root) : null;
      if (!parentDir) {
        const where: Electron.OpenDialogOptions = { title: T('Escolha onde instalar o LARP City'), properties: ['openDirectory', 'createDirectory'], defaultPath: path.dirname(file) };
        parentDir = process.env.VICE_STATION_TEST_PICK_INSTALL_DIR || (win ? await dialog.showOpenDialog(win, where) : await dialog.showOpenDialog(where)).filePaths[0] || null;
        if (!parentDir) return null;
        updateSettings({ installParentDir: parentDir });
      }
      return importPreview(src, file, parentDir, false);
    }),
  );
  /** O que a tela mostra antes de importar; é isto que o import:run faz. */
  const importPreview = async (src: BuildSource, file: string, parent: string, chosen: boolean): Promise<ImportPreview> => {
    const card = gpuVendor();
    const parentDir = outsidePorts(parent);
    const inPlace = !!src.root && same(path.dirname(src.root), parentDir);
    const { dir } = inPlace ? { dir: src.root! } : await importPlan(src, parentDir, chosen);
    const old = !inPlace && hasPortExe(dir) ? ((await inspectLarp(dir, null)).build?.version ?? '?') : null;
    const warnings = src.port === 'larpcity' && card && src.vendor !== card ? [T('Esta é uma build {v0}, mas a placa de vídeo detectada é {v1}. Use a build FULL {v2}.', { v0: src.vendor, v1: card, v2: card })] : [];
    toImport = { src, file, parentDir, inPlace, chosen };
    log('info', `Importar build: ${file} é ${src.name} ${src.version ?? '?'}; vai para ${dir}${inPlace ? ' (já está lá)' : ''}.`);
    return { source: path.basename(file), kind: src.kind, port: src.port, name: src.name, version: src.version, mode: src.mode, bytes: src.bytes, dir, freeBytes: await freeBytes(path.dirname(dir)), replaces: old, inPlace, warnings };
  };
  handle('import:dir', event =>
    result(async (): Promise<ImportPreview | null> => {
      const now = toImport;
      if (!now) throw new Error(T('Escolha a build de novo.'));
      if (isInstalling()) throw new Error(T('Já existe uma instalação em andamento.'));
      const win = BrowserWindow.fromWebContents(event.sender);
      const options: Electron.OpenDialogOptions = { title: T('Escolha onde instalar o {v0}', { v0: now.src.name }), properties: ['openDirectory', 'createDirectory'], defaultPath: now.parentDir };
      const picked = process.env.VICE_STATION_TEST_PICK_INSTALL_DIR || (win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)).filePaths[0];
      return picked ? importPreview(now.src, now.file, picked, true) : null;
    }),
  );
  handle('import:run', async (event): Promise<InstallResult> => {
    const picked = toImport;
    if (!picked) return { ok: false, message: T('Escolha a build de novo.') };
    if (isInstalling()) return { ok: false, message: T('Já existe uma instalação em andamento.') };
    try {
      await ensureGameClosed();
    } catch (error) {
      return { ok: false, message: error instanceof Error ? error.message : String(error) };
    }
    const before = loadSettings();
    const current = before.larpDir && fs.existsSync(before.larpDir) ? before.larpDir : null;
    if (current) markSavesVersion(current, savesVersion(current, (await inspectLarp(current, null)).build?.version ?? null, backupDir()));
    let found: FoundBuild = picked.src;
    let done: InstallResult;
    if (picked.inPlace) {
      const dir = picked.src.root!;
      if (found.port !== 'larpcity' && !fs.existsSync(path.join(dir, 'BUILD.txt'))) await writePortBuild(dir, found.port, found.version ?? '').catch(error => log('warn', 'Não foi possível gravar o BUILD.txt do port:', error));
      const info = await inspectLarp(dir, gpuVendor());
      done = info.ok ? { ok: true, larpDir: dir, message: T('{v0} pronto para jogar em {v1}.', { v0: found.name, v1: dir }) } : { ok: false, message: info.problems.join(' ') };
    } else {
      done = await importBuild(picked.src, {
        parentDir: picked.parentDir,
        card: gpuVendor(),
        onProgress: p => event.sender.send('larp:install-progress', p),
        plan: async f => {
          found = f;
          const { parentDir, targetDir, switching, portSwitch } = await importPlan(f, picked.parentDir, picked.chosen);
          // Como numa instalação: a versão nova leva tudo do mesmo port; um port novo, só os saves.
          const migrateFrom = targetDir ?? (portSwitch && !before.portCarrySaves ? null : switching ? current : null);
          const samePort = !!migrateFrom && larpPaths(migrateFrom).port === f.port && !portSwitch;
          return { parentDir, targetDir, migrateFrom, migrateMode: samePort ? 'full' : 'saves-only', mode: f.mode ?? undefined, detectedVendor: gpuVendor(), nvidia: hasNvidia(), cardVendor: mainGpu().vendor };
        },
      });
    }
    if (!done.ok || !done.larpDir) return done;
    toImport = null;
    const dir = done.larpDir;
    const s = loadSettings();
    if (current && !same(current, dir) && s.portCarrySaves) await carrySaves(current, dir, backupDir(), T('Antes de trocar de port')).catch(error => log('warn', 'Saves não levados para a build importada:', error));
    // Há uma versão publicada mais nova: a importada fica, até o usuário liberar as atualizações.
    const newest = pickFull((await cachedReleases(releasesCache()))?.releases ?? [], found.vendor, s.includePrereleases, found.port, found.mode);
    const hold = newest && found.version && compareVersions(newest.release.tag, found.version) > 0 ? found.version : null;
    const note = current ? await takeMods(current, dir) : '';
    if (note) done.message += ` ${note}`;
    // Noutra pasta: os ports das duas continuam na lista.
    const parents = [...s.portParents, ...(current ? [path.dirname(current)] : []), path.dirname(dir)];
    updateSettings({ portParents: parents.filter((d, i) => parents.findIndex(x => same(x, d)) === i), larpDir: dir, larpPort: found.port, larpHoldVersion: hold, ...(found.mode ? { portModes: { ...s.portModes, [found.port]: found.mode } } : {}) });
    if (found.port === 'bogdy') finishBogdyInstall(dir, s.gameExePath, bogdyHost());
    finishPortInstall(dir, s.gameExePath);
    return done;
  });
  handle('larp:release-hold', async () => {
    updateSettings({ larpHoldVersion: null });
    log('info', `Atualizações do ${installedBuild(loadSettings().larpDir).name} liberadas de novo.`);
    if (larpUpdateDeps) void runAutoUpdate(larpUpdateDeps);
    return loadSettings();
  });
  handle('larp:auto-update-state', () => getAutoUpdateState());
  handle('larp:update-now', async () => (larpUpdateDeps ? approveAndRun(larpUpdateDeps) : getAutoUpdateState()));
  handle('larp-backups:list', () => larpBackups.listBackups(loadSettings().larpDir));
  handle('larp-backups:delete', (_e, id: unknown) => result(async () => (await larpBackups.deleteBackup(loadSettings().larpDir, id), null)));
  handle('larp-backups:restore', (_e, id: unknown) =>
    result(async () => {
      const dir = loadSettings().larpDir;
      if (!dir || !fs.existsSync(path.join(dir, 'BUILD.txt'))) throw new Error(T('Nenhuma instalação do {port} configurada.'));
      if (isInstalling() || getAutoUpdateState().status === 'installing') throw new Error(T('Já existe uma instalação em andamento.'));
      if ((await getStatus()).running) throw new Error(T('Feche o jogo antes de restaurar outra versão do {port}.'));
      const r = await larpBackups.restoreBackup(dir, id);
      // A cópia pode ser do outro motor: vale o que ficou na pasta.
      const { port, mode } = larpPaths(dir);
      if (mode) updateSettings({ portModes: { ...loadSettings().portModes, [port]: mode } });
      return r.version ?? '?';
    }),
  );

  handle('app-update:state', () => getUpdateState());
  handle('app-update:check', () => checkForUpdate());
  handle('app-update:download', () => downloadUpdate());
  handle('app-update:install', () => installUpdate());
  handle('app-update:update-and-restart', () => updateAndRestart(async () => isPreparing() || (await getStatus()).running));
  handle('shell:open-external', async (_e, url: unknown) => {
    // Só links do GitHub dos dois projetos e dos sites próprios deles (Forgejo do LARP City, do VIctory Bogdy e do Vodka Continued).
    const allowed = [
      `https://github.com/${APP_REPO.owner}/${APP_REPO.repo}`,
      `https://github.com/${LARP_REPO.owner}/${LARP_REPO.repo}`,
      PORT_PAGES.larpcity,
      PORT_PAGES.vodka,
      `${VODKA_MIRROR_FORGE}/${VODKA_REPO.owner}/${VODKA_REPO.repo}`,
      'https://vimp.app',
      PORT_PAGES.clancy,
      PORT_PAGES.bogdy,
      PORT_PAGES.lmb,
      PORT_PAGES.suspect,
      PORT_PAGES.tequila,
      PORT_PAGES.mandy,
      PORT_PAGES.darner,
      `${LMB_FORGE}/${LMB_REPO.owner}/${LMB_REPO.repo}`,
      `${BOGDY_MIRROR_FORGE}/${BOGDY_MIRROR_REPO.owner}/${BOGDY_MIRROR_REPO.repo}`,
    ];
    if (typeof url === 'string' && allowed.some(a => url === a || url.startsWith(a + '/'))) await shell.openExternal(url);
  });

  handle('larp:choose-dir', async (event): Promise<LarpInfo | null> => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const current = loadSettings().larpDir;
    const options: Electron.OpenDialogOptions = { title: T('Selecione a pasta do LARP City (a que contém BUILD.txt)'), properties: ['openDirectory'], defaultPath: current ?? undefined };
    // Gancho exclusivo dos testes automatizados (o diálogo nativo não é automatizável).
    const picked = process.env.VICE_STATION_TEST_PICK_LARP
      ? process.env.VICE_STATION_TEST_PICK_LARP
      : (win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)).filePaths[0];
    if (!picked) return null;
    let info = await inspectLarp(picked, gpuVendor());
    // VODKA/RDNA ou Clancy extraído à mão (sem BUILD.txt): o VIceStation grava o dele, com a versão do
    // CHANGELOG.md (VODKA) ou do VERSION (Clancy), para a integridade do executável ser conferida depois.
    if (info.ok && info.build?.port && info.build.port !== 'larpcity' && info.build.version && !fs.existsSync(path.join(info.dir, 'BUILD.txt'))) {
      try {
        await writePortBuild(info.dir, info.build.port, info.build.version);
        info = await inspectLarp(info.dir, gpuVendor());
      } catch (error) {
        log('warn', 'Não foi possível gravar o BUILD.txt do port:', error);
      }
    }
    info = withComponents(info);
    log(info.ok ? 'info' : 'warn', `Pasta do ${portBuildName(info.build?.port, info.build?.vendor)} inspecionada:`, info.dir, info.build?.title ?? '(sem BUILD.txt)', 'integridade', info.integrity, info.problems);
    if (info.ok) updateSettings({ larpDir: info.dir, larpPort: info.build?.port ?? 'larpcity' });
    return info;
  });
  handle('larp:inspect', async (_e, dir: unknown) => {
    if (typeof dir !== 'string' || !path.isAbsolute(dir)) throw new Error(T('Caminho inválido.'));
    return withComponents(await inspectLarp(dir, gpuVendor()));
  });
  handle('larp:write-options', async (_e, patch: Partial<Record<LarpOptionKey, string>>) => {
    const dir = loadSettings().larpDir;
    if (!dir) throw new Error(T('A pasta do {port} não está configurada.'));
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
    if (!s.larpDir) return { ok: false, message: T('Selecione a pasta do {port} em Meu jogo.') };
    if (!s.gameExePath || !fs.existsSync(s.gameExePath)) return { ok: false, message: T('O executável do jogo (Game_Scarlett_Master.exe) não foi encontrado. Selecione-o em Meu jogo.') };
    const gameDir = path.dirname(s.gameExePath);
    const info = await inspectLarp(s.larpDir, gpuVendor());
    if (!force && info.gameDir && path.resolve(info.gameDir).toLowerCase() === gameDir.toLowerCase()) return { ok: true, message: T('game-dir.txt já está correto.') };
    return configureGameDir(info.dir, gameDir);
  }

  handle('game:configure', () => ensureGameDir(true));
  /** O que o usuário pediu na tela do preparo em andamento. */
  let prepAsked: 'skip' | 'cancel' | null = null;
  handle('game:stop-preparing', (_e, how: unknown) => {
    if (how !== 'skip' && how !== 'cancel') return false;
    prepAsked = how;
    if (how === 'skip' && goOnVodka()) return true;
    return skipClancyPreparing() || stopShaderPrep(how);
  });
  app.on('before-quit', () => {
    if (isPreparing() && !skipClancyPreparing()) stopShaderPrep('cancel');
  });
  const PREP_CANCELLED = () => T('Preparo cancelado. O que já foi feito fica guardado, e a próxima vez continua daí.');
  const prepCard = () => {
    const gpu = primaryGpu(loadSettings().systemInfo?.gpuDetails);
    return { ...mainGpu(), driver: gpu?.driver ?? null };
  };
  const prepShape = () => {
    const s = loadSettings();
    return { skipIntro: s.skipIntro, ownedIds: activeEditionIds({ ultimate: s.editionUltimate, vintage: s.editionVintage }), nvidia: hasNvidia(), gpu: prepCard(), display: displayRects(s.gameMonitor)?.monitor ?? primaryMonitorSize(), language: s.language, cnfHelper: path.join(resourceDir('viceprep'), 'xinput1_4.dll') };
  };
  const clancyPrep = (dir: string, version: string | null | undefined, play: boolean) => {
    const card = prepCard();
    return prepareClancyNative(dir, { gameDir: path.dirname(loadSettings().gameExePath!), version: version ?? '?', card: card.name ?? '', driver: card.driver ?? '', onProgress: p => setPreparing(p && { ...p, play, canSkip: play }) });
  };
  /** O preparo do CNF abre o jogo de verdade, com o save carregado. */
  const backupBeforePrep = async (dir: string, version: string | null) => {
    await autoBackupBeforeLaunch({ dir: backupDir(), larpDir: dir, larpVersion: version, containers: listSaves(dir).containers.length, keep: loadSettings().autoBackupKeep }).catch(error => log('warn', 'Backup antes do preparo falhou:', error));
  };
  handle('game:shader-status', async (): Promise<ShaderStatus | null> => {
    const s = loadSettings();
    if (!s.larpDir || !fs.existsSync(s.larpDir)) return null;
    const gameDir = s.gameExePath ? path.dirname(s.gameExePath) : null;
    if (larpPaths(s.larpDir).port === 'clancy' && currentMode(s.larpDir) === 'native' && gameDir) return { how: 'before', ready: clancyPrepared(s.larpDir, gameDir, (await inspectLarp(s.larpDir, gpuVendor())).build?.version ?? '?', prepCard()), port: 'clancy' };
    return shaderStatus(s.larpDir, gameDir, s.profile ?? 'series-x', prepCard());
  });
  handle('game:prepare', async (): Promise<LaunchResult> => {
    const s = loadSettings();
    if (!s.larpDir || !s.gameExePath || !fs.existsSync(s.gameExePath)) return { ok: false, message: T('Selecione o executável do jogo em Meu jogo.') };
    if (isInstalling()) return { ok: false, message: T('Já existe uma instalação em andamento.') };
    if (isPreparing()) return { ok: false, message: T('O jogo está sendo preparado. Espere terminar ou cancele o preparo.') };
    if ((await getStatus()).running) return { ok: false, message: T('Feche o jogo antes: os saves podem estar sendo gravados.') };
    const configured = await ensureGameDir(false);
    if (!configured.ok) return configured;
    const info = await inspectLarp(s.larpDir, gpuVendor());
    if (!info.ok) return { ok: false, message: info.problems.join(' ') };
    prepAsked = null;
    if (info.build?.port === 'clancy' && currentMode(info.dir) === 'native') {
      const r = await clancyPrep(info.dir, info.build.version, false);
      return prepAsked ? { ok: false, message: PREP_CANCELLED() } : r.fallback ? { ok: false, message: r.fallback } : { ok: true, message: T('Os shaders estão prontos.') };
    }
    if (shaderStatus(info.dir, path.dirname(s.gameExePath), s.profile ?? 'series-x', prepCard()).how !== 'before') return { ok: false, message: T('Este port prepara os shaders dentro do jogo.') };
    if (isVodkaNative(info.dir)) return launchGame({ prepareOnly: true, ignoreVendorMismatch: true });
    if (info.build?.port === 'cnf') await backupBeforePrep(info.dir, info.build.version ?? null);
    const r = await prepareShaders(info.dir, s.profile ?? 'series-x', prepShape(), { play: false, canSkip: false });
    if (r?.end === 'failed') return { ok: false, message: T('Os shaders não puderam ser preparados antes ({v0}); o jogo prepara ao abrir.', { v0: r.why }) };
    return r && r.end !== 'done' ? { ok: false, message: PREP_CANCELLED() } : { ok: true, message: T('Os shaders estão prontos.') };
  });
  // Aviso de conquista de teste: dá tempo de voltar ao jogo e diz se ele está em tela cheia exclusiva, que cobre qualquer janela.
  handle('overlay:test', async () => {
    const before = achievementOverlay.lastShown;
    await new Promise(r => setTimeout(r, Number(process.env.VICE_STATION_TEST_OVERLAY_MS) || 5000));
    achievementOverlay.show(overlayPayloads({ newly: ['just-like-paradise'] }));
    await new Promise(r => setTimeout(r, 1000));
    if (achievementOverlay.lastShown === before) return 'failed';
    return (await exclusiveFullscreen()) ? 'exclusive' : 'shown';
  });
  handle('game:stop', async () => {
    restoreAfterGame();
    return stopGame();
  });
  /** Grava "alto desempenho" na preferência de GPU do Windows para cada executável que ainda não tem. */
  const ensureDedicatedGpu = async (exes: (string | null | undefined)[]) => {
    for (const exe of exes) {
      if (!exe || !fs.existsSync(exe)) continue;
      try {
        if (await gpuHighPerformance(exe)) continue;
        await setGpuHighPerformance(exe);
        log('info', `Preferência de GPU de alto desempenho gravada para ${exe} (PC com placa integrada e dedicada).`);
      } catch (error) {
        log('warn', `Não foi possível gravar a preferência de GPU para ${exe}:`, error);
      }
    }
  };
  handle('game:launch', (_e, opts: { ignoreVendorMismatch?: boolean; compat?: boolean } | undefined) => launchGame({ ignoreVendorMismatch: opts?.ignoreVendorMismatch === true, compat: opts?.compat === true }));
  /** `prepareOnly`: o Vodka Continued nativo só termina de preparar abrindo; fecha antes de o jogo começar. */
  async function launchGame(opts: { ignoreVendorMismatch?: boolean; compat?: boolean; prepareOnly?: boolean }): Promise<LaunchResult> {
    const only = opts.prepareOnly === true;
    const s = loadSettings();
    // Abertura compatível (opção em Configurações, ou só desta vez depois de o jogo fechar sozinho): como o
    // launcher do próprio port abriria, sem os extras do VIceStation.
    const compat = !only && (opts.compat === true || s.compatLaunch);
    if (!s.larpDir) return { ok: false, message: T('Selecione a pasta do {port} em Meu jogo.') };
    if (isInstalling()) return { ok: false, message: T('O {port} está sendo atualizado. Espere terminar para jogar.') };
    if (isPreparing()) return { ok: false, message: T('O jogo está sendo preparado. Espere terminar ou cancele o preparo.') };
    const info = await inspectLarp(s.larpDir, gpuVendor());
    await adoptVodkaBuild(info);
    if (!info.ok) return { ok: false, message: info.problems.join(' ') };
    const vendor = gpuVendor();
    if (!opts.ignoreVendorMismatch && vendor && info.build?.vendor && vendor !== info.build.vendor) {
      return { ok: false, message: `vendor-mismatch:${info.build.vendor}:${vendor}` };
    }
    const configured = await ensureGameDir(false);
    if (!configured.ok) return configured;
    if (!(await getStatus()).running) await catchUpCnf(info.dir);
    // Pacotes de edição do Xbox ligados: regrava durables.txt/user.env (inclusive após atualizar
    // o port) e completa o desbloqueio se faltar. Falha não impede o jogo; só deixa o aviso.
    let editionsNote = '';
    if ((s.editionUltimate || s.editionVintage) && !isSelfManaged(info.build?.port)) {
      try {
        const ensured = await ensureEditions(info.dir, { ultimate: s.editionUltimate, vintage: s.editionVintage });
        if (ensured.note) editionsNote = ` ${ensured.note}`;
      } catch (error) {
        log('warn', 'Não foi possível gravar os pacotes de edição antes de jogar:', error);
      }
    }
    // Clancy nativo: o preparo vem antes de tudo, com o VIceStation à vista mostrando o andamento.
    let clancyNative = false;
    let vodkaPrep: { packed: boolean; only: boolean } | null = null;
    let nativeNote = '';
    if (info.build?.port === 'clancy' && currentMode(info.dir) === 'native' && !(await getStatus()).running) {
      prepAsked = null;
      const r = await clancyPrep(info.dir, info.build.version, true);
      if ((prepAsked as string | null) === 'cancel') return { ok: false, message: PREP_CANCELLED() };
      clancyNative = !r.fallback;
      if (r.fallback) nativeNote = ` ${r.fallback}`;
    } else if ((s.prepareShaders || only) && !compat && !(await getStatus()).running) {
      // Vodka Continued e Tequila: o jogo só abre com os shaders prontos, a não ser que o usuário pule.
      const cnf = info.build?.port === 'cnf';
      const native = currentMode(info.dir) === 'native' && !cnf;
      if (cnf) await backupBeforePrep(info.dir, info.build?.version ?? null);
      const r = await prepareShaders(info.dir, s.profile ?? 'series-x', prepShape(), { play: !only, canSkip: !native }, isVodkaNative(info.dir) ? vodkaLater(info.dir) : 0);
      if (isVodkaNative(info.dir)) vodkaPrep = { packed: r?.end === 'done', only };
      if (r?.end === 'cancel') return { ok: false, message: PREP_CANCELLED() };
      if (r?.end === 'skip') nativeNote = ` ${T('Preparo pulado: o jogo prepara o resto ao rodar.')}`;
      if (r?.end === 'failed') nativeNote = ` ${T('Os shaders não puderam ser preparados antes ({v0}); o jogo prepara ao abrir.', { v0: r.why })}`;
    }
    // Backup automático dos saves antes de jogar (só se mudaram desde o último). Falha não impede o jogo.
    let backupNote = '';
    // Nos motores nativos o backup é sempre feito, como no launcher do Vodka Continued.
    const native = currentMode(info.dir) === 'native';
    if ((s.autoBackupBeforeLaunch || native) && !(await getStatus()).running) {
      try {
        await autoBackupBeforeLaunch({ dir: backupDir(), larpDir: info.dir, larpVersion: info.build?.version ?? null, containers: listSaves(info.dir).containers.length, keep: s.autoBackupKeep });
      } catch (error) {
        log('warn', 'Backup automático antes de jogar falhou:', error);
        backupNote = T(' Atenção: o backup automático dos saves falhou ({v0}).', { v0: error instanceof Error ? error.message : String(error) });
      }
    }
    // Daqui em diante os saves são desta versão.
    markSavesVersion(info.dir, info.build?.version ?? null);
    // Integrada + dedicada: garante que o Windows rode o jogo na dedicada (preferência por usuário).
    if (s.preferDedicatedGpu && isHybrid(s.systemInfo?.gpuDetails)) await ensureDedicatedGpu([...larpExes(info.dir), s.gameExePath]);
    // Monitor do jogo (pixels reais do Windows), anotado antes de minimizar: o escolhido na Visão geral;
    // senão, o do VIceStation (opção de Configurações).
    const placement = displayRects(s.gameMonitor) ?? (s.gameOnAppMonitor && mainWindow && !mainWindow.isDestroyed() ? appMonitor(mainWindow) : null);
    // O mesmo monitor em pixels lógicos, para o aviso de conquista aparecer onde o jogo está.
    const gameDisplay =
      (s.gameMonitor !== null && screen.getAllDisplays().find(d => d.id === s.gameMonitor)) ||
      (s.gameOnAppMonitor && mainWindow && !mainWindow.isDestroyed() ? screen.getDisplayMatching(mainWindow.getNormalBounds()) : null);
    achievementOverlay.setDisplay(gameDisplay || null);
    // Sai da frente do jogo assim que ele é disparado; volta se ele falhar logo no início.
    const minimize = !only && s.minimizeOnLaunch && !!mainWindow && !mainWindow.isDestroyed();
    if (minimize) {
      minimizedForGame = true;
      mainWindow!.minimize();
    }
    // Antes de abrir (o log gira/trunca): varre o que a sessão anterior deixou e guarda o log
    // anterior como play.log.prev — conquista antiga não se perde na troca de sessão.
    try {
      achievementWatch?.scanNow();
      archivePlayLog(info.dir);
      rotatePlayLog(info.dir);
    } catch (error) {
      log('warn', 'Varredura de conquistas antes de jogar falhou:', error);
    }
    // VIceMenu na pasta de mods do port, com o atalho e o idioma do VIceStation. Se falhar, o jogo abre sem ele.
    // Na abertura compatível o VIceMenu sai da pasta de mods (volta na próxima abertura normal).
    let menuNote = '';
    if (!(await getStatus()).running) {
      if (compat) {
        removeExitRow(info.dir);
        viceMenuLast = prepareViceMenu({ larpDir: info.dir, source: menuSource().dir, hook: hookFile(info.dir), enabled: false, pad: s.viceMenuPad, locale: s.language });
      } else menuNote = installViceMenu(info.dir);
      if (!syncCnfLoader(info.dir, resourceDir('vicehook')) && !compat) log('warn', 'CNF: aberto sem os mods.');
      // Controle ou mouse, como o jogador escolheu para todos os ports. Falha não impede o jogo.
      if (s.inputMode !== 'port' || inputModeKept(app.getPath('userData'))) {
        await applyInputMode(info.dir, s.inputMode, s.inputMode !== 'port' && (await padConnected()), app.getPath('userData')).catch(error => log('warn', 'Escolha entre controle e mouse não gravada no port:', error));
      }
    }
    const result = await launch(info.dir, s.profile ?? 'series-x', { skipIntro: s.skipIntro, ownedIds: activeEditionIds({ ultimate: s.editionUltimate, vintage: s.editionVintage }), nvidia: hasNvidia(), host: bogdyHost(), gpu: prepCard(), compat, ownToast: s.achievementOverlay, display: placement?.monitor ?? primaryMonitorSize(), severalNvidia: (s.systemInfo?.gpuDetails ?? []).filter(g => g.vendor === 'NVIDIA').length > 1, language: s.language, clancyNative, vodkaPrep });
    if (only) return result;
    if (minimize && !result.ok) restoreAfterGame();
    if (result.ok) openCodexForGame(codexDeps);
    if (result.ok && s.achievementOverlay && !compat) achievementOverlay.prepare(gameDisplay);
    if (result.ok && placement && !compat) startWindowPlacement(path.join(app.getPath('userData'), 'scripts'), placement.monitor, placement.work, { names: larpExes(info.dir).map(f => path.basename(f)) });
    const notes = nativeNote + backupNote + editionsNote + menuNote;
    return notes && result.ok ? { ...result, message: result.message + notes } : result;
  }

  // ---------- Saves e backups ----------
  const defaultBackupDir = () => path.join(app.getPath('userData'), 'backups');
  const backupDir = () => loadSettings().backupDir ?? defaultBackupDir();
  const backupsInfo = () => {
    const s = loadSettings();
    const port = s.larpDir && fs.existsSync(s.larpDir) ? larpPaths(s.larpDir).port : (s.larpPort ?? undefined);
    return listBackups(backupDir(), !s.backupDir, port);
  };
  const larpContext = async () => {
    const s = loadSettings();
    if (!s.larpDir) throw new Error(T('Configure a pasta do {port} em Meu jogo.'));
    const info = await inspectLarp(s.larpDir, gpuVendor());
    return { dir: info.dir, version: info.build?.version ?? null };
  };
  /** O CNF só se ajusta no menu dele, e guarda os saves noutro formato: aqui, só os ports do formato do LARP City. */
  const ensureManaged = (dir: string) => {
    if (isSelfManaged(larpPaths(dir).port)) throw new Error(T('O {port} não aceita isto pelo VIceStation: use o menu do próprio jogo (F11).'));
  };
  const ensureGameClosed = async () => {
    if (isPreparing()) throw new Error(T('O jogo está sendo preparado. Espere terminar ou cancele o preparo.'));
    if ((await getStatus()).running) throw new Error(T('Feche o jogo antes: os saves podem estar sendo gravados.'));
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
    const options: Electron.OpenDialogOptions = { title: T('Pasta dos backups de saves'), properties: ['openDirectory', 'createDirectory'], defaultPath: backupDir() };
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
  // ---------- Ajustes do jogo (settings.ini do LARP, os mesmos do F10) ----------
  handle('game-settings:get', async () => {
    const s = loadSettings();
    if (!s.larpDir) return null;
    const ctx = await larpContext();
    watchLarpFiles(ctx.dir);
    return readGameSettings(ctx.dir, ctx.version);
  });
  handle('game-settings:set', (_e, patch: unknown) =>
    result(async () => {
      await ensureGameClosed();
      const ctx = await larpContext();
      ensureManaged(ctx.dir);
      const port = settingsPortOf(ctx.dir);
      const valid = validatePatch(patch, port);
      await writeGameSettings(ctx.dir, valid);
      if (port === 'clancy' && (valid.weather_fix === 'on' || valid.weather_fix === 'off')) await writeClancyIni(ctx.dir, { weather_fix: valid.weather_fix });
      return readGameSettings(ctx.dir, ctx.version);
    }),
  );
  handle('game-settings:reset', () =>
    result(async () => {
      await ensureGameClosed();
      const ctx = await larpContext();
      ensureManaged(ctx.dir);
      const current = readGameSettings(ctx.dir, ctx.version);
      const patch = Object.fromEntries(Object.keys(current.values).filter(k => !current.unknownKeys.includes(k) && current.values[k] !== 'default').map(k => [k, 'default']));
      if (Object.keys(patch).length) await writeGameSettings(ctx.dir, patch);
      return readGameSettings(ctx.dir, ctx.version);
    }),
  );

  // ---------- Opções de abertura do launcher do VODKA (launcher-config.json) ----------
  const LAUNCH_BOOL = new Set(['skipIntro', 'ultimateEdition', 'viceCityPack', 'lazyPipelines', 'perfOverlay', 'hidePipelineBanner', 'autoMinimize', 'ultrawide', 'disableNativeMods', 'allowTearing', 'vsync', 'asyncCompute', 'weatherFix', 'rainFix', 'resizableBar', 'noLetterbox', 'steadierSound', 'gpuCrashDiagnostics', 'dsTriggers', 'dsHaptics', 'useMfgUnlocker', 'pathTracing']);
  const LAUNCH_NUM = new Set(['streamBudget', 'cardBudget', 'keptMipsMb', 'mipBias', 'subrenderWorkers', 'dstorageCacheGb']);
  const LAUNCH_STR = new Set(['console', 'resolution', 'dlssPreset', 'dlssInt8', 'rt', 'prepareMode', 'gameLanguage', 'dsInput', 'dsTriggerStrength', 'dsLightbar', 'mfgUnlocker', 'renderer', 'rrPreset', 'customEnv']);
  // O launcher do Vodka Continued troca pelo padrão o que não conhece: aqui já não entra.
  const LAUNCH_CHOICES: Record<string, readonly string[]> = { renderer: VC_RENDERERS, dlssPreset: VC_DLSS_PRESETS, rrPreset: VC_RR_PRESETS, dlssInt8: VC_INT8_MODES, rt: ['hardware'], prepareMode: VC_PREPARE_MODES, gameLanguage: VC_GAME_LANGUAGES, dsTriggerStrength: VC_TRIGGER_STRENGTHS, dsLightbar: VC_LIGHTBAR };
  handle('vodka-launch:get', () =>
    result(async () => {
      const ctx = await larpContext();
      return isVodkaPort(larpPaths(ctx.dir).port) ? readLaunchOptions(ctx.dir) : null;
    }),
  );
  handle('vodka-launch:set', (_e, patch: unknown) =>
    result(async () => {
      await ensureGameClosed();
      const ctx = await larpContext();
      if (!isVodkaPort(larpPaths(ctx.dir).port)) throw new Error(T('Ajustes inválidos.'));
      if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw new Error(T('Ajustes inválidos.'));
      const { continued } = larpPaths(ctx.dir);
      const launchPatch: Record<string, unknown> = {};
      const pathsPatch: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(patch as Record<string, unknown>)) {
        if (LAUNCH_BOOL.has(k)) {
          if (typeof v !== 'boolean') throw new Error(T('Valor inválido para {v0}: {v1}.', { v0: k, v1: String(v) }));
          launchPatch[k] = v;
        } else if (LAUNCH_NUM.has(k)) {
          if (v !== null && (typeof v !== 'number' || !Number.isFinite(v))) throw new Error(T('Valor inválido para {v0}: {v1}.', { v0: k, v1: String(v) }));
          if (continued && v !== null && (k === 'streamBudget' || k === 'cardBudget') && v < VC_MIN_BUDGET_MB) throw new Error(T('Valor inválido para {v0}: {v1}.', { v0: k, v1: String(v) }));
          launchPatch[k] = v;
        } else if (LAUNCH_STR.has(k)) {
          if (typeof v !== 'string' || v.length > (k === 'customEnv' ? 2000 : 200)) throw new Error(T('Valor inválido para {v0}: {v1}.', { v0: k, v1: String(v) }));
          if (continued && LAUNCH_CHOICES[k] && !LAUNCH_CHOICES[k].includes(v)) throw new Error(T('Valor inválido para {v0}: {v1}.', { v0: k, v1: v }));
          if (k === 'customEnv') {
            const env = parseCustomEnv(v);
            if ('error' in env) throw new Error(env.error === 'managed' ? T('{v0} já é controlada por uma opção: mude a opção em vez da variável.', { v0: env.name }) : T('Variável extra inválida: "{v0}". Use LARP_NOME=valor, uma vez cada, separadas por ponto e vírgula.', { v0: env.name }));
          }
          launchPatch[k] = v;
        } else if (k === 'modsDir' || k === 'shaderReplace') {
          if (typeof v !== 'string' || v.length > 400) throw new Error(T('Valor inválido para {v0}: {v1}.', { v0: k, v1: String(v) }));
          pathsPatch[k] = v;
        } else throw new Error(T('Ajuste desconhecido: {v0}.', { v0: k }));
      }
      await syncLaunchOptions(ctx.dir, { launch: launchPatch, paths: pathsPatch });
      if (typeof patch === 'object' && patch !== null && 'resolution' in patch) {
        await writeGameSettings(ctx.dir, validatePatch({ resolution: (patch as { resolution: string }).resolution }, larpPaths(ctx.dir).port));
      }
      const consolePick = (patch as { console?: unknown }).console;
      if (consolePick === 'series-x' || consolePick === 'series-s') updateSettings({ profile: consolePick });
      return readLaunchOptions(ctx.dir);
    }),
  );

  // ---------- Clancy: opções de abertura (launcher.ini, as mesmas do Clancy Launcher) ----------
  handle('clancy-launch:get', () =>
    result(async () => {
      const ctx = await larpContext();
      return larpPaths(ctx.dir).port === 'clancy' ? readClancyLaunch(ctx.dir) : null;
    }),
  );
  handle('clancy-launch:set', (_e, patch: unknown) =>
    result(async () => {
      await ensureGameClosed();
      const ctx = await larpContext();
      if (larpPaths(ctx.dir).port !== 'clancy') throw new Error(T('Ajustes inválidos.'));
      if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw new Error(T('Ajustes inválidos.'));
      const known = new Set(['windowMode', 'screenSize', 'weatherFix', 'rtOmm', 'priority', 'mmcss', 'mods', 'evenPacing', 'pipelinesAll', 'metrics', 'audioLock', 'streamBudget', 'fsrVersion', 'extra']);
      for (const k of Object.keys(patch)) if (!known.has(k)) throw new Error(T('Ajuste desconhecido: {v0}.', { v0: k }));
      const values = clancyPatchToIni(patch as Partial<ClancyLaunchOptions>);
      await writeClancyIni(ctx.dir, values);
      // A mesma opção existe nos Ajustes do jogo (settings.ini), que vence: as duas mostram a última escolha.
      if (values.weather_fix) await writeGameSettings(ctx.dir, { weather_fix: values.weather_fix });
      log('info', `launcher.ini do Clancy atualizado (${Object.entries(values).map(([k, v]) => `${k}=${v}`).join(', ')}).`);
      return readClancyLaunch(ctx.dir);
    }),
  );
  // ---------- VIctory Bogdy (vicestation-bogdy.json) LARP More Better, Suspect e Tequila: opções de abertura ----------
  handle('bogdy-launch:get', () =>
    result(async () => {
      const ctx = await larpContext();
      const port = larpPaths(ctx.dir).port;
      return port === 'bogdy' ? readBogdyLaunch(ctx.dir) : port === 'lmb' ? readLmbLaunch(ctx.dir) : port === 'suspect' ? readSuspectLaunch(ctx.dir) : port === 'tequila' ? readTequilaLaunch(ctx.dir) : port === 'mandy' ? readMandyLaunch(ctx.dir) : port === 'darner' ? readDarnerLaunch(ctx.dir) : null;
    }),
  );
  handle('bogdy-launch:set', (_e, patch: unknown) =>
    result(async () => {
      await ensureGameClosed();
      const ctx = await larpContext();
      if (larpPaths(ctx.dir).port === 'lmb') return writeLmbLaunch(ctx.dir, patch);
      if (larpPaths(ctx.dir).port === 'suspect') return writeSuspectLaunch(ctx.dir, patch);
      if (larpPaths(ctx.dir).port === 'tequila') return writeTequilaLaunch(ctx.dir, patch);
      if (larpPaths(ctx.dir).port === 'mandy') return writeMandyLaunch(ctx.dir, patch);
      if (larpPaths(ctx.dir).port === 'darner') return writeDarnerLaunch(ctx.dir, patch);
      if (larpPaths(ctx.dir).port !== 'bogdy') throw new Error(T('Ajustes inválidos.'));
      return writeBogdyLaunch(ctx.dir, patch);
    }),
  );
  /** stream_budget no lugar em que cada port o guarda. */
  const writeStreamBudget = async (dir: string, mb: number | null): Promise<void> => {
    const port = larpPaths(dir).port;
    if (port === 'bogdy') await writeBogdyLaunch(dir, { streamBudget: mb });
    else if (port === 'lmb') writeLmbLaunch(dir, { streamBudget: mb });
    else if (port === 'suspect') writeSuspectLaunch(dir, { streamBudget: mb });
    else if (port === 'tequila') await writeTequilaLaunch(dir, { streamBudget: mb });
    else if (port === 'mandy') writeMandyLaunch(dir, { streamBudget: mb });
    else if (port === 'darner') return;
    else if (port === 'clancy') await writeClancyIni(dir, clancyPatchToIni({ streamBudget: mb }));
    else await writeOptions(dir, { stream_budget: mb === null ? 'default' : String(mb) });
  };
  // ---------- Nativo × Legacy ----------
  const modeContext = async (): Promise<ModeContext> => ({
    card: mainGpu(),
    windowsBuild: Number(os.release().split('.')[2]) || null,
    vendor: gpuVendor(),
    releases: (await cachedReleases(releasesCache()))?.releases ?? [],
    includePrereleases: loadSettings().includePrereleases,
  });
  handle('render-mode:get', async (): Promise<RenderModeState | null> => {
    const s = loadSettings();
    return s.larpDir && fs.existsSync(s.larpDir) ? renderModeState(s.larpDir, await modeContext()) : null;
  });
  handle('render-mode:set', (_e, mode: unknown) =>
    result(async (): Promise<RenderModeChange> => {
      if (!RENDER_MODES.includes(mode as RenderMode)) throw new Error(T('Ajustes inválidos.'));
      await ensureGameClosed();
      if (isInstalling()) throw new Error(T('Já existe uma instalação em andamento.'));
      const s = loadSettings();
      if (!s.larpDir) throw new Error(T('A pasta do {port} não está configurada.'));
      const ctx = await modeContext();
      const { port } = larpPaths(s.larpDir);
      const changed = await switchMode(s.larpDir, mode as RenderMode, ctx, backupDir());
      const dir = changed.dir ?? s.larpDir;
      if (dir !== s.larpDir) await takeMods(s.larpDir, dir);
      // Trocar de pasta solta a versão anterior escolhida: ela valia para a outra.
      updateSettings({ larpDir: dir, larpPort: port, portModes: { ...s.portModes, [port]: mode as RenderMode }, ...(dir !== s.larpDir ? { larpHoldVersion: null } : {}) });
      log('info', `${installedBuild(dir).name}: ${mode === 'native' ? 'Nativo' : 'Legacy'}${changed.dir ? ` em ${dir}` : ' (falta instalar)'}.`);
      return { state: await renderModeState(dir, ctx), needsInstall: !changed.dir, savesCopied: changed.savesCopied };
    }),
  );
  handle('ports:list', async () => {
    const s = loadSettings();
    const { releases, vendor } = await modeContext();
    return (await listInstalledPorts(s.larpDir)).map(p => {
      // Cada pasta compara com a versão mais nova do mesmo port e do mesmo motor.
      const newest = pickFull(releases, vendor ?? 'NVIDIA', s.includePrereleases, p.port, p.mode)?.release.tag;
      return { ...p, update: newest && p.version && compareVersions(newest, p.version) > 0 ? newest : null };
    });
  });
  handle('ports:use', (_e, dir: unknown) =>
    result(async () => {
      await ensureGameClosed();
      if (isInstalling()) throw new Error(T('Já existe uma instalação em andamento.'));
      const s = loadSettings();
      const to = await findInstalled(s.larpDir, dir);
      if (to.current) return { savesCopied: false };
      const savesCopied = s.portCarrySaves && (await carrySaves(s.larpDir!, to.dir, backupDir(), T('Antes de trocar de port')));
      const modsNote = await takeMods(s.larpDir!, to.dir);
      updateSettings({ larpDir: to.dir, larpPort: to.port, larpHoldVersion: null, ...(to.mode ? { portModes: { ...s.portModes, [to.port]: to.mode } } : {}) });
      finishPortInstall(to.dir, s.gameExePath);
      log('info', `Port em uso: ${to.name} em ${to.dir}.`);
      // O port que passou a valer pode ter versão nova: procura já, sem segurar a troca.
      if (larpUpdateDeps) void runAutoUpdate(larpUpdateDeps);
      return { savesCopied, modsNote };
    }),
  );
  handle('ports:remove', (_e, dir: unknown) =>
    result(async () => {
      await ensureGameClosed();
      if (isInstalling()) throw new Error(T('Já existe uma instalação em andamento.'));
      const s = loadSettings();
      const p = await findInstalled(s.larpDir, dir);
      if (p.current) {
        // O port em uso: antes de sair, passa a vez ao que tem o save mais novo. Sem outro port, fica anotado onde ele estava.
        const next = (await listInstalledPorts(s.larpDir)).filter(x => !x.current).sort((a, b) => (b.savesAt ?? 0) - (a.savesAt ?? 0))[0];
        if (next && s.portCarrySaves) await carrySaves(p.dir, next.dir, backupDir(), T('Antes de trocar de port'));
        if (next) await takeMods(p.dir, next.dir);
        updateSettings({ larpDir: next?.dir ?? null, larpHoldVersion: null, installParentDir: path.dirname(p.dir), ...(next ? { larpPort: next.port, ...(next.mode ? { portModes: { ...s.portModes, [next.port]: next.mode } } : {}) } : {}) });
        try {
          await releaseLarpDir();
          await trashPort({ ...p, current: false }, backupDir());
        } catch (error) {
          updateSettings({ larpDir: p.dir, larpPort: p.port, larpHoldVersion: s.larpHoldVersion, portModes: s.portModes });
          throw error;
        }
        if (next) finishPortInstall(next.dir, s.gameExePath);
        return null;
      }
      await trashPort(p, backupDir());
      return null;
    }),
  );
  const mods = (force = false) => modsInfo(app.getPath('userData'), loadSettings().larpDir, force);
  const modsTarget = async (id: unknown): Promise<{ dir: string; id: string }> => {
    const dir = loadSettings().larpDir;
    if (typeof id !== 'string') throw new Error(T('Ajustes inválidos.'));
    if (!dir || !fs.existsSync(dir)) throw new Error(T('A pasta do {port} não está configurada.'));
    await ensureGameClosed();
    if (isInstalling()) throw new Error(T('Já existe uma instalação em andamento.'));
    return { dir, id };
  };
  /** Mods do próprio jogador: os arquivos soltos na tela ou, sem eles, os escolhidos na janela do Windows. */
  handle('mods:import', (_e, dropped: unknown, replace: unknown) =>
    result(async () => {
      const { dir } = await modsTarget('import');
      const old = typeof replace === 'string' ? replace : undefined;
      let paths = Array.isArray(dropped) ? dropped.filter((p): p is string => typeof p === 'string' && path.isAbsolute(p)) : [];
      if (!Array.isArray(dropped)) {
        const options: Electron.OpenDialogOptions = { title: T('Escolha o mod'), properties: old ? ['openFile'] : ['openFile', 'multiSelections'], filters: [{ name: 'Mods', extensions: ['zip', '7z', 'rar', 'asi', 'luau', 'dll', 'ini', 'json', 'toml'] }] };
        const win = mainWindow;
        paths = process.env.VICE_STATION_TEST_PICK_MOD ? [process.env.VICE_STATION_TEST_PICK_MOD] : (win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)).filePaths;
      }
      if (!paths.length) return null;
      const done = await importMods({ larpDir: dir, hook: hookFile(dir), paths, replace: old });
      return { ...(await mods()), ...done };
    }),
  );
  handle('mods:radio', () =>
    result(async () => {
      const dir = loadSettings().larpDir;
      const failed = dir ? await shell.openPath(radioApp(dir)) : '';
      if (failed) throw new Error(failed);
      return null;
    }),
  );
  handle('mods:updates', () => countUpdates(app.getPath('userData'), loadSettings().larpDir).catch(() => 0));
  handle('mods:list', (_e, force: unknown) => result(() => mods(force === true)));
  handle('mods:install', (_e, id: unknown) =>
    result(async () => {
      const to = await modsTarget(id);
      const done = await installMod({ userData: app.getPath('userData'), larpDir: to.dir, hook: hookFile(to.dir), id: to.id, vendor: gpuVendor() });
      return { ...(await mods()), ...done };
    }),
  );
  /** O VISE sozinho, para quem coloca os próprios scripts. */
  handle('mods:vise', (_e, on: unknown) =>
    result(async () => {
      const { dir } = await modsTarget('vise');
      if (on === true) await ensureVise(dir);
      else removeVise(dir);
      return mods();
    }),
  );
  handle('mods:remove', (_e, id: unknown) =>
    result(async () => {
      const from = await modsTarget(id);
      removeMod(from.dir, from.id);
      return mods();
    }),
  );
  handle('servers:list', () => result(() => listServers()));
  handle('servers:join', (_e, id: unknown) => result(() => joinServer(id)));
  handle('servers:page', (_e, id: unknown) => openServerPage(id));
  handle('servers:host', () => hostState());
  handle('servers:host-start', (_e, config: unknown) => result(() => startHost(config)));
  handle('servers:host-stop', () =>
    result(async () => {
      stopHost();
      return hostState();
    }),
  );
  handle('servers:host-folder', async () => void (await shell.openPath(hostFolder())));
  protocol.handle('vsmod', async request => {
    const { host, pathname } = new URL(request.url);
    if (host === 'server' || host === 'achievement') {
      const id = decodeURIComponent(pathname.slice(1));
      const icon = await (host === 'server' ? serverIcon(id) : achievementImage(id));
      return icon ? new Response(new Uint8Array(icon), { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'max-age=3600' } }) : new Response(null, { status: 204 });
    }
    const image = await modImage(app.getPath('userData'), host === 'avatar' ? 'avatar' : 'image', decodeURIComponent(pathname.slice(1)), path.join(resourceDir('radio'), 'logo.png'));
    return image ? new Response(new Uint8Array(image.body), { headers: { 'Content-Type': image.type, 'Cache-Control': 'max-age=86400' } }) : new Response(null, { status: 204 });
  });
  handle('mods:page', async (_e, id: unknown) => {
    // O endereço vem do catálogo já conferido (sempre https), nunca da tela.
    const mod = (await mods()).mods.find(m => m.id === id);
    if (mod?.url) await shell.openExternal(mod.url);
  });
  /** Motor de uma instalação nova, escolhido antes de baixar. */
  handle('render-mode:choose', (_e, port: unknown, mode: unknown) => {
    const p = PORTS.find(x => x === port);
    if (!p || !hasRenderModes(p) || !RENDER_MODES.includes(mode as RenderMode)) throw new Error(T('Ajustes inválidos.'));
    return updateSettings({ portModes: { ...loadSettings().portModes, [p]: mode as RenderMode } });
  });
  // ---------- FPS esperado e espaço em disco, por port e motor ----------
  handle('performance:get', async (): Promise<PerformanceInfo> => {
    const s = loadSettings();
    const ctx = await modeContext();
    const gpu = primaryGpu(s.systemInfo?.gpuDetails);
    const dir = s.larpDir && fs.existsSync(s.larpDir) ? s.larpDir : null;
    const info = dir ? await inspectLarp(dir, null) : null;
    const here = dir && info?.ok ? larpPaths(dir).port : null;
    const hereMode = dir && here ? currentMode(dir) : null;
    const forced = process.env.VICE_STATION_TEST_DISPLAY?.split('x').map(Number);
    let display = forced?.length === 2 ? { width: forced[0], height: forced[1] } : primaryMonitorSize();
    try {
      const picked = /^(\d{3,5})x(\d{3,5})$/.exec(dir ? (readGameSettings(dir, null).values.resolution ?? '') : '');
      if (picked) display = { width: Number(picked[1]), height: Number(picked[2]) };
    } catch {
      /* sem ajustes legíveis: a tela */
    }
    const parent = dir ? path.dirname(dir) : s.installParentDir;
    const free = parent && fs.existsSync(parent) ? await freeBytes(parent) : null;
    const freeGB = free === null ? null : free / 1024 ** 3;
    const items: PortPerformance[] = [];
    for (const port of availablePorts(s.systemInfo?.gpuDetails, s.larpBuildVendor)) {
      for (const mode of hasRenderModes(port) ? RENDER_MODES : [null]) {
        if (mode && modeBlock(port, mode, ctx.card, ctx.windowsBuild)) continue;
        const pick = pickFull(ctx.releases, ctx.vendor ?? 'NVIDIA', ctx.includePrereleases, port, mode);
        // Pacote do mesmo motor já aqui: a primeira abertura (o cache) já ocupou o que ia ocupar.
        const used = here === port && (!mode || mode === hereMode) && !!dir && fs.existsSync(path.join(dir, 'cache'));
        const need = firstStartGB(port, mode);
        const needGB = used ? 5 : Math.ceil(need.gb + (here === port && (!mode || mode === hereMode) ? 0 : packageGB(pick?.asset.size ?? 0)));
        items.push({
          port,
          mode,
          fps: estimateFps(port, mode, { gpuName: gpu?.name ?? null, vendor: gpu?.vendor ?? null, vramGB: gpu?.vramGB ?? null, display, profile: s.profile }),
          measured: measuredFor(app.getPath('userData'), port, mode),
          installed: used,
          needGB,
          needPublished: used || need.published,
          freeGB: freeGB === null ? null : Math.floor(freeGB),
          enough: freeGB === null ? null : freeGB >= needGB,
        });
      }
    }
    return { gpuName: gpu?.name ?? null, display, profile: s.profile, community: communityFps(gpu?.name, gpu?.vramGB), items };
  });
  // ---------- Componentes de terceiros do port ----------
  handle('port:install-components', () =>
    result(async () => {
      await ensureGameClosed();
      const s = loadSettings();
      if (!s.larpDir) throw new Error(T('A pasta do {port} não está configurada.'));
      const port = larpPaths(s.larpDir).port;
      if (port === 'clancy') {
        const notes = await installClancyRuntimes(s.larpDir, hasNvidia());
        for (const n of notes) log('warn', n);
      } else if (port === 'bogdy') {
        for (const n of await installBogdyRuntimes(s.larpDir, hasNvidia())) log('warn', n);
      } else if (port === 'suspect') {
        for (const n of await installSuspectParts(s.larpDir, mainGpu().vendor)) log('warn', n);
      } else if (port === 'tequila') {
        for (const n of await installTequilaRuntimes(s.larpDir, hasNvidia())) log('warn', n);
      } else if (port === 'mandy') {
        for (const n of await installMandyRuntimes(s.larpDir, hasNvidia())) log('warn', n);
      } else if (port === 'darner') {
        for (const n of await installDarnerParts(s.larpDir, mainGpu().vendor)) log('warn', n);
      } else if (isVodkaPort(port)) await installRuntimes(s.larpDir);
      return withComponents(await inspectLarp(s.larpDir, gpuVendor()));
    }),
  );

  // ---------- Pacotes de edição do Xbox (Ultimate/Vintage comprados, habilitados no PC) ----------
  const editionsResult = async (fn: (dir: string) => Promise<EditionsState>): Promise<EditionsResult> => {
    const s = loadSettings();
    if (!s.larpDir) throw new Error(T('A pasta do {port} não está configurada.'));
    const ctx = await larpContext();
    ensureManaged(ctx.dir);
    const state = await fn(ctx.dir);
    return { state, settings: loadSettings() };
  };
  handle('editions:get', () =>
    result(async () => {
      const s = loadSettings();
      const choice = { ultimate: s.editionUltimate, vintage: s.editionVintage };
      if (!s.larpDir) return { dir: null, choice, activeIds: [], extraIds: [], unlockerInstalled: false, hasProxyDll: false, hasDurablesDll: false, hasDurablesTxt: false };
      const ctx = await larpContext();
      return inspectEditions(ctx.dir, choice);
    }),
  );
  handle('editions:set', (_e, patch: unknown) =>
    result(async () => {
      const p = (patch && typeof patch === 'object' ? patch : {}) as { ultimate?: unknown; vintage?: unknown };
      const s = loadSettings();
      const choice = {
        ultimate: typeof p.ultimate === 'boolean' ? p.ultimate : s.editionUltimate,
        vintage: typeof p.vintage === 'boolean' ? p.vintage : s.editionVintage,
      };
      updateSettings({ editionUltimate: choice.ultimate, editionVintage: choice.vintage });
      return editionsResult(dir => applyEditions(dir, choice));
    }),
  );
  handle('editions:install-unlocker', () =>
    result(async () => {
      await ensureGameClosed();
      const s = loadSettings();
      const choice = { ultimate: s.editionUltimate, vintage: s.editionVintage };
      return editionsResult(async dir => {
        await installUnlocker(dir);
        return applyEditions(dir, choice);
      });
    }),
  );
  handle('editions:remove-unlocker', () =>
    result(async () => {
      await ensureGameClosed();
      return editionsResult(async dir => {
        await removeUnlocker(dir);
        const s = loadSettings();
        return inspectEditions(dir, { ultimate: s.editionUltimate, vintage: s.editionVintage });
      });
    }),
  );

  // ---------- Arquivos que o F10 grava: avisa a interface quando mudam (inclusive com o jogo aberto) ----------
  const WATCHED = new Set(['settings.ini', 'lmb.toml', 'suspect.toml', 'controls.ini', 'menu_style.ini']);
  let watchedDir: string | null = null;
  let watchers: fs.FSWatcher[] = [];
  let changeTimer: NodeJS.Timeout | null = null;
  const changed = new Set<string>();
  const watchLarpFiles = (larpDir: string) => {
    if (watchedDir === larpDir) return;
    for (const w of watchers) w.close();
    watchers = [];
    watchedDir = larpDir;
    for (const dir of [larpDir, titleDir(larpDir)]) {
      try {
        const w = fs.watch(dir, (_event, name) => {
          const file = String(name ?? '').toLowerCase();
          if (!WATCHED.has(file)) return;
          // No LARP More Better os ajustes ficam no lmb.toml: para a tela, é a mesma mudança.
          changed.add(file === 'lmb.toml' || file === 'suspect.toml' ? 'settings.ini' : file);
          if (changeTimer) clearTimeout(changeTimer);
          changeTimer = setTimeout(() => {
            const files = [...changed];
            changed.clear();
            mainWindow?.webContents.send('larp:files-changed', files);
          }, 400);
        });
        w.on('error', () => w.close());
        watchers.push(w);
      } catch {
        /* pasta ainda não existe (o LARP cria data\7952987A na primeira execução) */
      }
    }
  };
  app.on('before-quit', () => watchers.forEach(w => w.close()));
  // Antes de renomear a pasta do LARP (atualização, reinstalação, restaurar saves): a vigia em data\7952987A
  // impede o Windows de renomear a pasta (EPERM). Ela volta na próxima vez que a página pedir os arquivos.
  onReleaseLarpDir(() => {
    for (const w of watchers) w.close();
    watchers = [];
    watchedDir = null;
  });

  // ---------- Controles (controls.ini e menu_style.ini do LARP) ----------
  handle('controls:get', async () => {
    if (!loadSettings().larpDir) return null;
    const ctx = await larpContext();
    watchLarpFiles(ctx.dir);
    return readControls(ctx.dir);
  });
  handle('controls:set', (_e, patch: unknown) =>
    result(async () => {
      await ensureGameClosed();
      const ctx = await larpContext();
      ensureManaged(ctx.dir);
      await writeControls(ctx.dir, validateControlsPatch(patch, larpPaths(ctx.dir).port, controlsAreExtended(ctx.dir)));
      return readControls(ctx.dir);
    }),
  );

  // ---------- Importar e exportar (configurações e saves) ----------
  const pickSave = async (event: IpcMainInvokeEvent, title: string, defaultName: string, ext: { name: string; extensions: string[] }) => {
    if (process.env.VICE_STATION_TEST_SAVE_PATH) return process.env.VICE_STATION_TEST_SAVE_PATH;
    const win = BrowserWindow.fromWebContents(event.sender);
    const options: Electron.SaveDialogOptions = { title, defaultPath: path.join(app.getPath('documents'), defaultName), filters: [ext] };
    const r = win ? await dialog.showSaveDialog(win, options) : await dialog.showSaveDialog(options);
    return r.canceled ? null : r.filePath ?? null;
  };
  const pickOpen = async (event: IpcMainInvokeEvent, title: string, props: ('openFile' | 'openDirectory')[], filters?: Electron.FileFilter[]) => {
    if (process.env.VICE_STATION_TEST_OPEN_PATH) return process.env.VICE_STATION_TEST_OPEN_PATH;
    const win = BrowserWindow.fromWebContents(event.sender);
    const options: Electron.OpenDialogOptions = { title, properties: props, filters, defaultPath: app.getPath('documents') };
    const r = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options);
    return r.filePaths[0] ?? null;
  };
  const stamp = () => new Date().toISOString().slice(0, 10);

  handle('transfer:export-settings', event =>
    result(async () => {
      const ctx = await larpContext();
      ensureManaged(ctx.dir);
      const dest = await pickSave(event, T('Exportar configurações do {port}'), SETTINGS_EXPORT_NAME, { name: T('Configurações do {port} (.ini)'), extensions: ['ini'] });
      if (!dest) return null;
      await exportSettingsTo(ctx.dir, dest);
      return dest;
    }),
  );
  handle('transfer:import-settings', event =>
    result(async () => {
      await ensureGameClosed();
      const ctx = await larpContext();
      ensureManaged(ctx.dir);
      const file = await pickOpen(event, T('Importar configurações do {port}'), ['openFile'], [{ name: T('Configurações do {port} (.ini)'), extensions: ['ini', 'txt'] }]);
      if (!file) return null;
      return importSettingsFrom(ctx.dir, file);
    }),
  );
  handle('transfer:export-saves', event =>
    result(async () => {
      await ensureGameClosed();
      const ctx = await larpContext();
      ensureManaged(ctx.dir);
      const dest = await pickSave(event, T('Exportar saves do {port}'), `LARP-saves-${stamp()}.zip`, { name: 'Saves (.zip)', extensions: ['zip'] });
      if (!dest) return null;
      await exportSaves(ctx.dir, dest);
      return dest;
    }),
  );
  handle('transfer:import-saves', (event, kind: unknown) =>
    result(async () => {
      await ensureGameClosed();
      const ctx = await larpContext();
      ensureManaged(ctx.dir);
      const source =
        kind === 'folder'
          ? await pickOpen(event, T('Importar saves: escolha a pasta (7952987A, saves ou a que contém as duas)'), ['openDirectory'])
          : await pickOpen(event, 'Importar saves (.zip)', ['openFile'], [{ name: 'Saves (.zip)', extensions: ['zip'] }]);
      if (!source) return null;
      const r = await importSaves({ larpDir: ctx.dir, source, backupsDir: backupDir(), larpVersion: ctx.version, containers: listSaves(ctx.dir).containers.length });
      return { parts: r.parts, safetyBackup: r.safetyBackup?.id ?? null, warning: r.warning };
    }),
  );
  handle('transfer:create-saves-folder', () =>
    result(async () => {
      const ctx = await larpContext();
      ensureManaged(ctx.dir);
      return ensureSavesFolder(ctx.dir);
    }),
  );

  // ---------- Configuração recomendada para esta máquina ----------
  const recommendations = async (): Promise<RecommendationsInfo> => {
    const s = loadSettings();
    const ctx = await larpContext();
    const info = await inspectLarp(ctx.dir, gpuVendor());
    // A placa principal: a dedicada com mais VRAM (a integrada nunca conta, se houver dedicada).
    const gpu = primaryGpu(s.systemInfo?.gpuDetails);
    const d = screen.getPrimaryDisplay();
    const width = Math.round(d.size.width * d.scaleFactor);
    const height = Math.round(d.size.height * d.scaleFactor);
    const forced = process.env.VICE_STATION_TEST_DISPLAY?.split('x').map(Number);
    const input = {
      gpuName: gpu?.name ?? null,
      gpuVendor: gpu && (gpu.vendor === 'NVIDIA' || gpu.vendor === 'AMD' || gpu.vendor === 'Intel') ? gpu.vendor : null,
      vramGB: gpu?.vramGB ?? null,
      ramGB: s.systemInfo?.ramGB ?? null,
      display: forced?.length === 2 ? { width: forced[0], height: forced[1] } : width && height ? { width, height } : null,
      settings: readGameSettings(ctx.dir, ctx.version).values,
      options: info.options ?? {},
      profile: s.profile,
      perf: readPerf(ctx.dir),
      port: settingsPortOf(ctx.dir),
    };
    const full = recommendFull(input);
    return { input, ...full, ...(isSelfManaged(info.build?.port) ? { items: [] } : {}), canUndo: !!recommendUndo()?.stamp };
  };
  handle('recommend:get', () => result(recommendations));
  handle('achievements:get', () => readAchievements(app.getPath('userData')));
  handle('achievements:assign', (_e, xboxId: unknown, id: unknown) => result(async () => {
    const r = assignXboxId(app.getPath('userData'), String(xboxId), String(id));
    // O que estava pendente (desbloqueado antes, sem mapa) agora conta: avisa sobre o jogo também.
    if (loadSettings().achievementOverlay) achievementOverlay.show(overlayPayloads(r));
    return r;
  }));
  handle('achievements:dismiss', (_e, xboxId: unknown) => result(async () => dismissPending(app.getPath('userData'), String(xboxId))));
  handle('achievements:scan', () => {
    achievementWatch?.scanNow();
    return readAchievements(app.getPath('userData'));
  });
  const applyItems = async (dir: string, chosen: Recommendation[]) => {
    const settingsPatch: Record<string, string> = {};
    const optionsPatch: Record<string, string> = {};
    for (const i of chosen) {
      if (i.target === 'settings') settingsPatch[i.key] = i.value;
      else if (i.target === 'options') optionsPatch[i.key] = i.value;
      else if (i.target === 'profile') updateSettings({ profile: i.value as 'series-x' | 'series-s' });
    }
    if (Object.keys(optionsPatch).length) await writeOptions(dir, optionsPatch);
    if (Object.keys(settingsPatch).length) await writeGameSettings(dir, validatePatch(settingsPatch, settingsPortOf(dir)));
  };
  /** A cópia dos ajustes de antes da última vez que o recomendado foi aplicado. */
  const undoFile = path.join(app.getPath('userData'), 'recommend-undo.json');
  function recommendUndo(): { stamp: string; dir: string } | null {
    try {
      const j = JSON.parse(fs.readFileSync(undoFile, 'utf8')) as { stamp: string; dir: string };
      return j.dir === loadSettings().larpDir && fs.existsSync(path.join(app.getPath('userData'), 'auto-tune-backups', j.stamp, 'backup.json')) ? j : null;
    } catch {
      return null;
    }
  }
  handle('recommend:undo', () =>
    result(async () => {
      await ensureGameClosed();
      const kept = recommendUndo();
      if (!kept) throw new Error(T('Não há ajustes recomendados para desfazer.'));
      const profile = restoreConfig(app.getPath('userData'), kept.stamp);
      if (profile) updateSettings({ profile });
      fs.rmSync(undoFile, { force: true });
      log('info', `Configuração recomendada desfeita (cópia ${kept.stamp}).`);
      return recommendations();
    }),
  );
  handle('recommend:apply', (_e, keys: unknown) =>
    result(async () => {
      await ensureGameClosed();
      if (!Array.isArray(keys) || !keys.every(k => typeof k === 'string')) throw new Error(T('Seleção inválida.'));
      const ctx = await larpContext();
      // Recalcula aqui: o renderer só diz quais itens quer.
      const { items } = await recommendations();
      const chosen = items.filter(i => keys.includes(`${i.target}:${i.key}`) && !i.done);
      if (chosen.length) {
        const stamp = backupConfig(app.getPath('userData'), { settings: settingsFile(ctx.dir), options: larpPaths(ctx.dir).options }, loadSettings().profile);
        fs.writeFileSync(undoFile, JSON.stringify({ stamp, dir: loadSettings().larpDir }), 'utf8');
      }
      await applyItems(ctx.dir, chosen);
      log('info', `Configuração recomendada aplicada: ${chosen.map(i => `${i.key}=${i.value}`).join(', ') || 'nada'}.`);
      return recommendations();
    }),
  );

  // ---------- Ajuste automático ao fechar o jogo (opcional) ----------
  const userData = app.getPath('userData');
  const autoTune = async (exit: SessionEnd) => {
    if (!loadSettings().autoTune || (await getStatus()).running) return;
    try {
      const info = await recommendations();
      const state = readAutoTune(userData);
      const d = decideAutoTune(info, exit, state);
      if ('skip' in d) {
        log('info', `Ajuste automático: nada mudou (${d.skip}).`);
        return;
      }
      const ctx = await larpContext();
      const backup = backupConfig(userData, { settings: settingsFile(ctx.dir), options: larpPaths(ctx.dir).options }, loadSettings().profile);
      await applyItems(ctx.dir, d.items);
      const entry = entryFor(info, d.items, backup);
      writeAutoTune(userData, { last: entry, lastShift: info.tierShift ?? state.lastShift });
      log('info', `Ajuste automático (${entry.fps} FPS, placa ${entry.busy}%): ${entry.changes.map(c => `${c.key}=${c.to}`).join(', ')}. Cópia: ${backup}.`);
      mainWindow?.webContents.send('autotune:applied', entry);
    } catch (error) {
      log('warn', 'Ajuste automático falhou:', error);
    }
  };
  onStatusChange(status => {
    const exit = status.lastExit;
    if (!status.running && exit) setTimeout(() => void autoTune({ at: exit.at, durationSec: exit.durationSec, code: exit.code, stoppedByUser: exit.stoppedByUser }), 1500);
  });
  handle('autotune:get', () => readAutoTune(userData));
  handle('autotune:undo', () =>
    result(async () => {
      await ensureGameClosed();
      const state = readAutoTune(userData);
      if (!state.last || state.last.undone) throw new Error(T('Não há ajuste automático para desfazer.'));
      const profile = restoreConfig(userData, state.last.backup);
      updateSettings({ autoTune: false, ...(profile ? { profile } : {}) });
      const next: AutoTuneState = { last: { ...state.last, undone: true }, lastShift: null };
      writeAutoTune(userData, next);
      log('info', `Ajuste automático desfeito (cópia ${state.last.backup}); ajuste automático desligado.`);
      return next;
    }),
  );

  // ---------- Diagnóstico de erros ----------
  const lastSession = (): LastSession | null => {
    try {
      const j = JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'last-session.json'), 'utf8')) as LastSession;
      return typeof j.larpDir === 'string' && typeof j.at === 'string' ? j : null;
    } catch {
      return null;
    }
  };
  handle('diagnosis:last', async () => {
    const session = lastSession();
    if (!session || !fs.existsSync(session.larpDir)) return null;
    const s = loadSettings();
    const gpu = primaryGpu(s.systemInfo?.gpuDetails);
    const info = await inspectLarp(session.larpDir, gpuVendor());
    return diagnose({
      session,
      gpuVendor: gpuVendor(),
      gpuName: gpu?.name ?? null,
      vramGB: gpu?.vramGB ?? null,
      buildVendor: info.build?.vendor ?? null,
      profile: s.profile,
      gameExePath: s.gameExePath,
      gpuHighPerformance: await gpuHighPerformance(larpPaths(session.larpDir).larpExe),
      nvHeapMb: gpu?.vendor === 'NVIDIA' ? (await nvHeapStatus(larpPaths(session.larpDir).larpExe)).mb : null,
      port: info.build?.port ?? 'larpcity',
      viceMenuInGame: viceMenuWasInGame(session.larpDir, Date.parse(session.at) - session.durationSec * 1000 - 60_000),
      viceMenu: s.viceMenu,
    });
  });
  handle('diagnosis:log', async () => {
    const s = loadSettings();
    if (!s.larpDir || !fs.existsSync(s.larpDir)) return null;
    return scanLarpLogs(s.larpDir);
  });
  handle('diagnosis:symptoms', async () => {
    const s = loadSettings();
    if (!s.larpDir || !fs.existsSync(s.larpDir)) return [];
    const ctx = await larpContext();
    return symptomHelp({
      port: settingsPortOf(ctx.dir),
      values: readGameSettings(ctx.dir, null).values,
      profile: s.profile,
      viceMenu: s.viceMenu,
      gpuHighPerformance: isHybrid(s.systemInfo?.gpuDetails) ? await gpuHighPerformance(larpPaths(ctx.dir).larpExe) : null,
    });
  });
  handle('diagnosis:checks', async () => {
    const s = loadSettings();
    if (!s.larpDir) return [];
    const ctx = await larpContext();
    const [known, facts] = await Promise.all([
      systemChecks({ larpDir: ctx.dir, gpus: s.systemInfo?.gpuDetails ?? [], profile: s.profile, gameExePath: s.gameExePath, ramGB: s.systemInfo?.ramGB ?? null }),
      readPcFacts([ctx.dir, s.gameExePath ?? ''], powerMonitor.isOnBatteryPower()),
    ]);
    return [...known, ...pcChecks(facts)];
  });
  handle('diagnosis:action', (_e, id: unknown) =>
    result(async (): Promise<string> => {
      const s = loadSettings();
      const ctx = await larpContext();
      const exe = larpPaths(ctx.dir).larpExe;
      switch (id) {
        case 'series-s':
          updateSettings({ profile: 'series-s' });
          return T('Perfil Series S selecionado.');
        case 'stream-budget-2500':
        case 'stream-budget-2000': {
          await ensureGameClosed();
          const mb = id === 'stream-budget-2500' ? '2500' : '2000';
          await writeStreamBudget(ctx.dir, Number(mb));
          return T('stream_budget = {v0} gravado.', { v0: mb });
        }
        case 'rt-off':
        case 'safe-graphics': {
          await ensureGameClosed();
          const port = settingsPortOf(ctx.dir);
          await writeGameSettings(ctx.dir, id === 'rt-off' ? rtPatch(port, 'off') : safePatch(port));
          return id === 'rt-off' ? T('Ray tracing no nível mais leve do {port}. Vale na próxima vez que você jogar.') : T('Modo estável aplicado no {port}. Vale na próxima vez que você jogar.');
        }
        case 'rt-local-low':
          await ensureGameClosed();
          await writeGameSettings(ctx.dir, { rt_local_shadows: 'low' });
          return T('rt_local_shadows = low gravado no settings.ini. Reinicie o jogo para valer.');
        case 'stream-budget-default':
          await writeStreamBudget(ctx.dir, null);
          return T('stream_budget = {v0} gravado.', { v0: 'default' });
        case 'upscaler-mode-default':
          await ensureGameClosed();
          await writeGameSettings(ctx.dir, { upscaler_mode: 'default' });
          return T('Modo do upscaler de volta ao padrão do jogo.');
        case 'reset-resolution':
          await ensureGameClosed();
          await writeGameSettings(ctx.dir, { resolution: 'default' });
          return T('Resolução de volta ao padrão do jogo.');
        case 'clear-cache': {
          await ensureGameClosed();
          // O LARP More Better guarda o cache no perfil do Windows; os outros, na pasta do port.
          const caches = [path.join(ctx.dir, 'cache'), path.join(ctx.dir, 'cache-deluxe'), ...(larpPaths(ctx.dir).port === 'lmb' ? lmbCacheDirs() : [])].filter(c => fs.existsSync(c));
          if (!caches.length) return T('Não havia cache de shaders para limpar.');
          for (const cache of caches) await fs.promises.rm(cache, { recursive: true, force: true });
          log('info', `Cache de shaders apagado a pedido do usuário: ${caches.join(', ')}`);
          return T('Cache de shaders apagado. A próxima abertura monta o cache de novo.');
        }
        case 'gpu-high-performance':
          await ensureDedicatedGpu([...larpExes(ctx.dir), s.gameExePath]);
          return ['suspect', 'tequila', 'mandy', 'darner'].includes(larpPaths(ctx.dir).port) ? T('O Windows vai usar a GPU de alto desempenho para o {v0}.', { v0: path.basename(exe) }) : larpPaths(ctx.dir).port === 'lmb' ? T('O Windows vai usar a GPU de alto desempenho para o larp.exe.') : larpPaths(ctx.dir).port === 'bogdy' ? T('O Windows vai usar a GPU de alto desempenho para o victory-amd.exe.') : larpPaths(ctx.dir).port === 'clancy' ? T('O Windows vai usar a GPU de alto desempenho para o clancy.exe.') : larpPaths(ctx.dir).port !== 'larpcity' ? T('O Windows vai usar a GPU de alto desempenho para o vodka-continued.exe.') : T('O Windows vai usar a GPU de alto desempenho para o larp.exe.');
        case 'nv-profile': {
          const gpu = s.systemInfo?.gpuDetails.find(g => g.vendor === 'NVIDIA');
          if (!gpu) throw new Error('Nenhuma placa NVIDIA detectada.');
          const mb = ['lmb', 'suspect', 'darner'].includes(larpPaths(ctx.dir).port) ? VODKA_HEAP_MB : recommendedHeapMb(gpu.vramGB);
          const out = await runNvProfile(exe, mb);
          log('info', `nv-profile --mb ${mb}: ${out}`);
          return `Shader heap NVIDIA configurado: ${out}`;
        }
        case 'zip-logs': {
          const zip = await runZipLogs(exe, ctx.dir);
          if (zip) shell.showItemInFolder(zip);
          if (zip) return T('Pacote de logs criado: {v0}', { v0: zip });
          return isVodkaExe(exe) || ['suspect', 'tequila', 'mandy', 'darner'].includes(larpPaths(ctx.dir).port)
            ? T('Não foi possível gerar o pacote de logs.')
            : T('O larp.exe zip-logs terminou, mas o pacote não foi encontrado.');
        }
        case 'reinstall-larp': {
          if (!larpUpdateDeps) throw new Error(T('Ação desconhecida.'));
          const st = await runCleanReinstall(larpUpdateDeps);
          return T('Reinstalação do {port} {v0} iniciada. O andamento aparece no topo da página e em Atualizações.', { v0: st.version ?? '' });
        }
        case 'disable-vicemenu':
          // O teste é sem nenhum plugin do VIceStation no jogo.
          updateSettings({ viceMenu: false, exitRow: false });
          await applyViceMenu();
          return T('VIceMenu desligado. Jogue uma sessão sem o menu para testar.');
        case 'pagefile-system-managed':
          await runPagefileManaged();
          return T('Pagefile no automático. Reinicie o Windows para valer.');
        case 'hags-on':
          await runHagsOn();
          return T('HAGS ligado. Reinicie o Windows para valer.');
        case 'power-balanced':
          await setBalancedPower();
          return T('Plano de energia Equilibrado em uso.');
        case 'game-mode-on':
          await setGameModeOn();
          return T('Modo de Jogo ligado.');
        case 'open-display-settings':
          await shell.openExternal('ms-settings:display-advanced');
          return '';
        case 'open-driver-page':
          await shell.openExternal('https://www.nvidia.com/drivers');
          return '';
        case 'remove-foreign-shaders': {
          await ensureGameClosed();
          const removed = removeForeignShaders(ctx.dir);
          return removed ? T('Arquivos estrangeiros removidos da pasta shader-replace: {v0}.', { v0: removed }) : T('Nenhum arquivo estrangeiro encontrado na pasta shader-replace.');
        }
        case 'disable-mfg-unlocker':
          await ensureGameClosed();
          await syncLaunchOptions(ctx.dir, { launch: { useMfgUnlocker: false } });
          return T('MFG Unlocker desligado no launcher-config do Vodka Continued.');
        case 'enable-test-builds':
          updateSettings({ includePrereleases: true });
          return T('Builds de teste ativadas.');
        case 'open-logs': {
          const dir = larpPaths(ctx.dir).logsDir;
          if (fs.existsSync(dir)) await shell.openPath(dir);
          return '';
        }
        case 'open-game-folder':
          if (s.gameExePath) await shell.openPath(path.dirname(s.gameExePath));
          return '';
        default:
          throw new Error(T('Ação desconhecida.'));
      }
    }),
  );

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

  /** Relatar um problema: o log inteiro passa por scrub() antes de sair do PC, e só sai quando o jogador envia. */
  const report = async (): Promise<ReportInfo> => {
    const s = loadSettings();
    const pc = s.systemInfo;
    const build = s.larpDir ? await inspectLarp(s.larpDir, gpuVendor()).then(i => i.build, () => null) : null;
    const session = lastSession();
    const names = [os.userInfo().username, path.basename(os.homedir()), os.hostname()];
    return {
      version: app.getVersion(),
      larp: s.larpDir && build ? scrub(`${[build.title, currentMode(s.larpDir)].filter(Boolean).join(', ')}${session ? `, exit ${session.code}` : ''}`, names) : '',
      system: pc ? scrub([`${pc.osName} ${pc.osVersion} (${pc.osBuild})`, pc.gpu, pc.cpuName, pc.ram].filter(Boolean).join(', '), names) : `Windows ${os.release()}`,
      log: scrub(readTail(60), names),
    };
  };
  handle('report:get', () => report());
  handle('report:open', async (_e, what: unknown, withLog: unknown) => {
    const text = typeof what === 'string' ? what.slice(0, 3000) : '';
    const info = await report();
    await shell.openExternal(reportUrl(withLog === true ? info : { ...info, log: '' }, text.trim().split(/\n|(?<=[.!?])\s/)[0].slice(0, 90), text));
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

/** Opções comuns às janelas do app (principal e mapa): preload, sandbox, Mica. */
function windowOptions(): BrowserWindowConstructorOptions {
  const mica = supportsMica();
  return {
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
      // Sem freio de timers com a janela minimizada/oculta: a gravação de combinação de controle
      // e as sondagens do app (jogo, conquistas) não podem parar só porque o jogo está na frente.
      backgroundThrottling: false,
    },
  };
}

/** Carrega o app na janela e trava a navegação para fora dele. */
function loadApp(win: BrowserWindow): void {
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  // Só a própria página pode ser carregada (inclui o "Recarregar" da tela de erro); o resto é bloqueado.
  const appUrl = isDev ? DEV_URL : pathToFileURL(path.join(__dirname, '..', 'renderer', 'index.html')).href;
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(appUrl)) {
      event.preventDefault();
      log('warn', 'Navegação bloqueada:', url);
    }
  });
  // O quadro do VIce Codex não sai da origem dele.
  win.webContents.on('will-frame-navigate', details => {
    if (!details.isMainFrame && !details.url.startsWith(`${CODEX_ORIGIN}/`)) details.preventDefault();
  });
  win.webContents.on('render-process-gone', (_e, details) => log('error', 'Renderer encerrado:', details));
  win.webContents.on('preload-error', (_e, p, error) => log('error', 'Erro no preload', p, error));
  if (isDev) void win.loadURL(DEV_URL);
  else void win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
}

const codexDeps: CodexDeps = { handle, mainWindow: () => mainWindow };

/** Encerra o processo quando não resta janela principal. */
function quitWithoutWindow(): void {
  achievementOverlay.destroy();
  app.quit();
}

function createWindow(): void {
  mainWindow = new BrowserWindow({ ...windowOptions(), width: 1240, height: 820, minWidth: 960, minHeight: 680 });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
    if (loadSettings().bigPicture) mainWindow?.setFullScreen(true);
  });
  // Big Picture fica sempre em tela cheia: se algo tirar a janela dela (F11, Win+Seta, voltar de
  // minimizado depois do jogo), ela volta. Só sai do Big Picture pelo próprio app.
  const keepFullScreen = () => {
    const w = mainWindow;
    if (!w || w.isDestroyed() || w.isMinimized() || !loadSettings().bigPicture) return;
    if (!w.isFullScreen()) setTimeout(() => !w.isDestroyed() && !w.isMinimized() && loadSettings().bigPicture && w.setFullScreen(true), 150);
  };
  mainWindow.on('leave-full-screen', keepFullScreen);
  mainWindow.on('restore', keepFullScreen);
  mainWindow.on('show', keepFullScreen);
  mainWindow.on('focus', keepFullScreen);
  mainWindow.on('closed', () => {
    mainWindow = null;
    // Fechar o VIceStation fecha também as janelas do Codex.
    closeCodexWindows();
    // O aviso de conquista fica escondido e reaproveitado: vivo, ele impedia o window-all-closed, e o processo
    // sem janela segurava a trava de instância única (o app não abria de novo).
    if (!ownGameRunning()) quitWithoutWindow();
  });
  loadApp(mainWindow);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  let leaving = false;
  app.on('will-quit', () => (leaving = true));
  app.on('second-instance', () => {
    if (!app.isReady()) return;
    // Aberto de novo enquanto este processo termina: ele se reabre ao sair, menos quando sai para se atualizar.
    if (leaving) return ['downloaded', 'restarting'].includes(getUpdateState().status) ? undefined : app.relaunch();
    // Sem a janela principal (algo manteve o processo vivo, como o jogo aberto por ele): abre outra.
    if (!mainWindow || mainWindow.isDestroyed()) return createWindow();
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });

  /** Atualização automática do LARP: ao abrir, a cada 6 horas e quando o jogo fecha com uma versão nova pendente. */
  function startLarpAutoUpdate() {
    const deps: AutoUpdateDeps = {
      settings: () => loadSettings(),
      releasesCache: path.join(app.getPath('userData'), 'larp-releases.json'),
      detectedVendor: () => {
        const s = loadSettings();
        return chosenVariant(s.systemInfo?.gpuDetails, s.larpBuildVendor);
      },
      cardVendor: () => mainGpu().vendor,
      gameRunning: async () => isPreparing() || (await getStatus()).running,
      beforeInstall: (larpDir, version) => markSavesVersion(larpDir, savesVersion(larpDir, version, loadSettings().backupDir ?? path.join(app.getPath('userData'), 'backups'))),
      onInstalled: (larpDir, updatedTo) => {
        const s = updateSettings({ larpDir, ...(updatedTo ? { portNews: { port: larpPaths(larpDir).port, version: updatedTo } } : {}) });
        if (larpPaths(larpDir).port === 'bogdy') finishBogdyInstall(larpDir, s.gameExePath, bogdyHost());
        finishPortInstall(larpDir, s.gameExePath);
      },
      onState: s => {
        mainWindow?.webContents.send('larp:auto-update', s);
        if (s.status === 'available' && s.version && !loadSettings().hideUpdateNotices) notifyUpdate(`larp:${s.version}`, T('Nova atualização do {port} encontrada'), T('A versão {v0} está disponível. Abra o VIceStation para atualizar.', { v0: s.version }));
      },
      onProgress: p => mainWindow?.webContents.send('larp:install-progress', p),
    };
    larpUpdateDeps = deps;
    const delay = Number(process.env.VICE_STATION_LARP_AUTO_UPDATE_DELAY_MS ?? 8000);
    setTimeout(() => void runAutoUpdate(deps), Number.isFinite(delay) ? delay : 8000);
    setInterval(() => void runAutoUpdate(deps), 6 * 60 * 60 * 1000);
    onStatusChange(status => {
      if (!status.running && getAutoUpdateState().status === 'waiting-game') setTimeout(() => void runAutoUpdate(deps), 5000);
    });
  }

  app.whenReady().then(() => {
    initLogger();
    // Necessário para os avisos do Windows saírem com o nome e o ícone do VIceStation (mesmo appId do instalador).
    if (process.platform === 'win32') app.setAppUserModelId('com.vicestation.desktop');
    if (app.isPackaged && process.platform === 'win32') refreshShortcutIcons(app.getPath('appData'), process.execPath, path.join(process.resourcesPath, APP_ICON));
    noteVersion();
    log('info', `VIceStation ${APP_VERSION} iniciado · Electron ${process.versions.electron} · ${os.release()} · ${isDev ? 'dev' : 'produção'}`);
    applyThemeMode(loadSettings().themeMode);
    {
      // Idioma das mensagens do processo principal (app.getLocale só é confiável depois do ready).
      const s = loadSettings();
      setMainLocale(s.languageChosen ? s.language : matchLocale(app.getLocale()));
    }
    nativeTheme.on('updated', () => mainWindow?.webContents.send('theme:changed', effectiveTheme()));
    // O preparo: o PC não dorme no meio e, se o próprio motor prepara ao abrir, o VIceStation volta à vista até o jogo aparecer.
    let awake: number | null = null;
    let shownForPrep = false;
    onPreparing(status => {
      mainWindow?.webContents.send('game:status', status);
      if (status.preparing && awake === null) awake = powerSaveBlocker.start('prevent-app-suspension');
      if (!status.preparing && awake !== null) {
        powerSaveBlocker.stop(awake);
        awake = null;
      }
      const win = mainWindow && !mainWindow.isDestroyed() ? mainWindow : null;
      if (status.preparing && status.running && minimizedForGame && win?.isMinimized()) {
        win.restore();
        shownForPrep = true;
      } else if (!status.preparing && shownForPrep) {
        shownForPrep = false;
        if (status.running && minimizedForGame) win?.minimize();
      }
    });
    onStatusChange(status => {
      mainWindow?.webContents.send('game:status', status);
      // Guarda a última sessão iniciada pelo VIceStation para o diagnóstico (sobrevive a reiniciar o app).
      const larpDir = loadSettings().larpDir;
      if (!status.running && status.lastExit && !status.lastExit.stoppedByUser && status.lastExit.exitKind !== 'user' && larpDir) {
        const session: LastSession = { code: signedCode(status.lastExit.code), at: status.lastExit.at, durationSec: status.lastExit.durationSec, larpDir };
        try {
          fs.writeFileSync(path.join(app.getPath('userData'), 'last-session.json'), JSON.stringify(session), 'utf8');
        } catch (error) {
          log('warn', 'Não foi possível guardar a última sessão:', error);
        }
      } else if (!status.running && status.lastExit?.exitKind === 'user' && larpDir) {
        // Fechado pelo usuário: guarda marcada para o Diagnóstico saber que não foi erro
        // (cobre o caso de o app reabrir e reler a sessão, e jogos abertos por fora do VIceStation).
        const session: LastSession = { code: signedCode(status.lastExit.code), at: status.lastExit.at, durationSec: status.lastExit.durationSec, larpDir, userClosed: true };
        try {
          fs.writeFileSync(path.join(app.getPath('userData'), 'last-session.json'), JSON.stringify(session), 'utf8');
        } catch (error) {
          log('warn', 'Não foi possível guardar a última sessão:', error);
        }
      }
      if (!status.running && status.lastExit && !status.lastExit.prepOnly) {
        try {
          recordSession(app.getPath('userData'), status.lastExit.at, status.lastExit.durationSec);
        } catch (error) {
          log('warn', 'Não foi possível guardar o tempo de jogo:', error);
        }
      }
      // Fim da sessão: volta a mostrar o VIceStation com o resultado (e o diagnóstico, se houve erro).
      if (!status.running && status.lastExit) restoreAfterGame();
      if (!status.running) gameClosed();
      if (!status.running && status.lastExit && !mainWindow) setTimeout(() => !mainWindow && !ownGameRunning() && quitWithoutWindow(), 2500);
    });
    onUpdateState(state => {
      mainWindow?.webContents.send('app-update:state', state);
      if (state.status === 'available' && state.version && !loadSettings().hideUpdateNotices) notifyUpdate(`app:${state.version}`, T('Nova atualização do VIceStation encontrada'), T('A versão {v0} está disponível. Abra o VIceStation para atualizar.', { v0: state.version }));
    });
    // Conquistas automáticas: lê o play.log enquanto o jogo roda, ao fechar e ao abrir o app.
    // A leitura ao abrir e ao jogar de novo recupera o que passou batido (save com o app fechado).
    let gameIsRunning = false;
    achievementWatch = startAchievementWatch({
      larpDir: () => loadSettings().larpDir,
      userData: app.getPath('userData'),
      gameRunning: () => gameIsRunning,
      emit: r => {
        mainWindow?.webContents.send('achievements:detected', r);
        void refreshDiscord();
        // Sobre o jogo: sempre que o aviso interno pode não estar à vista. A janela sem foco conta: nos motores nativos o
        // programa que abre o jogo termina antes dele, e aí só o som chegava.
        if (loadSettings().achievementOverlay && (gameIsRunning || !mainWindow || mainWindow.isMinimized() || !mainWindow.isFocused())) {
          achievementOverlay.show(overlayPayloads({ newly: r.newly.slice(-3) }));
        }
      },
      intervalMs: Number(process.env.VICE_STATION_ACH_SCAN_MS) || 4000,
    });
    discord = startDiscordPresence();
    app.on('before-quit', stopHost);
    app.on('before-quit', () => discord?.stop());
    app.on('before-quit', () => achievementOverlay.destroy());
    app.on('before-quit', () => void stopCodex());
    onStatusChange(status => {
      gameIsRunning = status.running;
      void refreshDiscord();
      if (!status.running) stopWindowPlacement();
      const playedDir = loadSettings().larpDir;
      if (!status.running && status.lastExit && playedDir) recordFps(app.getPath('userData'), playedDir, currentMode(playedDir));
      // O atalho trocado dentro do jogo passa a valer em todos os ports.
      if (!status.running) setTimeout(adoptViceMenuPad, 1500);
      void broadcastViceMenu();
      // Ao jogar de novo, relê o arquivo do save: o que foi desbloqueado sem o app aberto entra aqui.
      if (status.running) setTimeout(() => achievementWatch?.scanNow(), 2000);
      if (!status.running) setTimeout(() => achievementWatch?.scanNow(), 1500);
    });
    registerIpc();
    // A sessão jogada antes desta abertura (ou por fora do VIceStation) também conta.
    const lastDir = loadSettings().larpDir;
    if (lastDir && fs.existsSync(lastDir)) recordFps(app.getPath('userData'), lastDir, currentMode(lastDir));
    removeOldModMenu();
    void sweepInstallLeftovers();
    void getStatus().then(st => {
      const { larpDir } = loadSettings();
      if (!st.running && larpDir && fs.existsSync(larpDir)) return catchUpCnf(larpDir);
    });
    setTimeout(() => void fetchAchievementImages(), 8000);
    initCodex(codexDeps);
    createWindow();
    // Procura atualização do VIceStation alguns segundos depois de abrir (só no app instalado e se permitido).
    if (loadSettings().autoCheckAppUpdates) setTimeout(() => void checkForUpdate(), 6000);
    startLarpAutoUpdate();
    // Cópias do LARP vencidas (mais de 30 dias) ou além das 2 mais novas.
    void larpBackups.pruneBackups(loadSettings().larpDir).catch(error => log('warn', `Limpeza das cópias do ${installedBuild(loadSettings().larpDir).name} falhou:`, error));
    // O que o jogo reportou desde a última vez que o VIceStation esteve aberto.
    setTimeout(() => achievementWatch?.scanNow(), 3000);
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  process.on('uncaughtException', error => log('error', 'Exceção não tratada no main process:', error));
  process.on('unhandledRejection', reason => log('error', 'Promise rejeitada sem tratamento no main process:', reason));
  // Fechado com o jogo aberto por ele: segue em segundo plano (o log e as conquistas passam por aqui) e encerra
  // junto com o jogo. Abrir o VIceStation de novo nesse meio-tempo traz a janela de volta (second-instance).
  app.on('window-all-closed', () => {
    if (!ownGameRunning()) app.quit();
  });
}
