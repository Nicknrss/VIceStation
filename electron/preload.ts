/**
 * Ponte segura entre o renderer e o main process.
 *
 * O preload roda em sandbox: só pode usar o módulo 'electron'. Por isso os nomes dos canais ficam
 * aqui e os tipos de shared/ são importados apenas como tipo (apagados na compilação).
 */
import { contextBridge, ipcRenderer, webUtils, type IpcRendererEvent } from 'electron';
import type { AppUpdateState, EffectiveTheme, GameStatus, InstallProgress, LarpAutoUpdateState, ViceStationApi } from '../shared/types';

const api: ViceStationApi = {
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: patch => ipcRenderer.invoke('settings:update', patch),
  importLegacy: data => ipcRenderer.invoke('settings:import-legacy', data),
  completeOnboarding: () => ipcRenderer.invoke('onboarding:complete'),
  resetOnboarding: () => ipcRenderer.invoke('onboarding:reset'),
  getEffectiveTheme: () => ipcRenderer.invoke('theme:effective'),
  onThemeChanged: cb => {
    const listener = (_e: IpcRendererEvent, theme: EffectiveTheme) => cb(theme);
    ipcRenderer.on('theme:changed', listener);
    return () => ipcRenderer.removeListener('theme:changed', listener);
  },
  chooseGameExe: () => ipcRenderer.invoke('game:choose-exe'),
  inspectGameExe: file => ipcRenderer.invoke('game:inspect-exe', file),
  detectSystem: () => ipcRenderer.invoke('system:detect'),
  chooseLarpDir: () => ipcRenderer.invoke('larp:choose-dir'),
  inspectLarp: dir => ipcRenderer.invoke('larp:inspect', dir),
  writeLarpOptions: options => ipcRenderer.invoke('larp:write-options', options),
  configureGameDir: () => ipcRenderer.invoke('game:configure'),
  launchGame: opts => ipcRenderer.invoke('game:launch', opts),
  stopGame: () => ipcRenderer.invoke('game:stop'),
  getGameStatus: () => ipcRenderer.invoke('game:status'),
  stopPreparing: how => ipcRenderer.invoke('game:stop-preparing', how),
  prepareNow: () => ipcRenderer.invoke('game:prepare'),
  getShaderStatus: () => ipcRenderer.invoke('game:shader-status'),
  testOverlay: () => ipcRenderer.invoke('overlay:test'),
  onGameStatus: cb => {
    const listener = (_e: IpcRendererEvent, s: GameStatus) => cb(s);
    ipcRenderer.on('game:status', listener);
    return () => ipcRenderer.removeListener('game:status', listener);
  },
  readPlayLog: lines => ipcRenderer.invoke('larp:play-log', lines),
  openPath: target => ipcRenderer.invoke('shell:open-path', target),
  listLarpReleases: force => ipcRenderer.invoke('larp:releases', force),
  cachedLarpReleases: () => ipcRenderer.invoke('larp:releases-cached'),
  chooseInstallDir: () => ipcRenderer.invoke('larp:choose-install-dir'),
  installLarp: request => ipcRenderer.invoke('larp:install', request),
  pickBuild: kind => ipcRenderer.invoke('import:pick', kind),
  importBuild: () => ipcRenderer.invoke('import:run'),
  pickBuildDir: () => ipcRenderer.invoke('import:dir'),
  cancelInstall: () => ipcRenderer.invoke('larp:install-cancel'),
  onInstallProgress: cb => {
    const listener = (_e: IpcRendererEvent, p: InstallProgress) => cb(p);
    ipcRenderer.on('larp:install-progress', listener);
    return () => ipcRenderer.removeListener('larp:install-progress', listener);
  },
  getAppUpdateState: () => ipcRenderer.invoke('app-update:state'),
  checkAppUpdate: () => ipcRenderer.invoke('app-update:check'),
  downloadAppUpdate: () => ipcRenderer.invoke('app-update:download'),
  installAppUpdate: () => ipcRenderer.invoke('app-update:install'),
  updateAndRestart: () => ipcRenderer.invoke('app-update:update-and-restart'),
  onAppUpdate: cb => {
    const listener = (_e: IpcRendererEvent, s: AppUpdateState) => cb(s);
    ipcRenderer.on('app-update:state', listener);
    return () => ipcRenderer.removeListener('app-update:state', listener);
  },
  openExternal: url => ipcRenderer.invoke('shell:open-external', url),
  listSaves: () => ipcRenderer.invoke('saves:list'),
  listBackups: () => ipcRenderer.invoke('backups:list'),
  createBackup: note => ipcRenderer.invoke('backups:create', note),
  restoreBackup: id => ipcRenderer.invoke('backups:restore', id),
  deleteBackup: id => ipcRenderer.invoke('backups:delete', id),
  chooseBackupDir: () => ipcRenderer.invoke('backups:choose-dir'),
  openBackupDir: () => ipcRenderer.invoke('backups:open-dir'),
  openSavesDir: () => ipcRenderer.invoke('saves:open-dir'),
  getControls: () => ipcRenderer.invoke('controls:get'),
  getInstallTarget: request => ipcRenderer.invoke('larp:install-target', request),
  getInstallDir: () => ipcRenderer.invoke('larp:install-dir'),
  getLarpAutoUpdate: () => ipcRenderer.invoke('larp:auto-update-state'),
  onLarpAutoUpdate: cb => {
    const listener = (_e: IpcRendererEvent, s: LarpAutoUpdateState) => cb(s);
    ipcRenderer.on('larp:auto-update', listener);
    return () => ipcRenderer.removeListener('larp:auto-update', listener);
  },
  larpUpdateNow: () => ipcRenderer.invoke('larp:update-now'),
  releaseLarpHold: () => ipcRenderer.invoke('larp:release-hold'),
  listLarpBackups: () => ipcRenderer.invoke('larp-backups:list'),
  restoreLarpBackup: id => ipcRenderer.invoke('larp-backups:restore', id),
  deleteLarpBackup: id => ipcRenderer.invoke('larp-backups:delete', id),
  exportSettings: () => ipcRenderer.invoke('transfer:export-settings'),
  importSettings: () => ipcRenderer.invoke('transfer:import-settings'),
  exportSaves: () => ipcRenderer.invoke('transfer:export-saves'),
  importSaves: kind => ipcRenderer.invoke('transfer:import-saves', kind),
  createSavesFolder: () => ipcRenderer.invoke('transfer:create-saves-folder'),
  getRecommendations: () => ipcRenderer.invoke('recommend:get'),
  applyRecommendations: keys => ipcRenderer.invoke('recommend:apply', keys),
  undoRecommendations: () => ipcRenderer.invoke('recommend:undo'),
  getAutoTune: () => ipcRenderer.invoke('autotune:get'),
  undoAutoTune: () => ipcRenderer.invoke('autotune:undo'),
  onAutoTuneApplied: cb => {
    const fn = (_e: IpcRendererEvent, entry: Parameters<typeof cb>[0]) => cb(entry);
    ipcRenderer.on('autotune:applied', fn);
    return () => ipcRenderer.removeListener('autotune:applied', fn);
  },
  getAchievements: () => ipcRenderer.invoke('achievements:get'),
  getPlayStats: () => ipcRenderer.invoke('stats:get'),
  getGameArt: () => ipcRenderer.invoke('game:art'),
  assignAchievement: (xboxId, id) => ipcRenderer.invoke('achievements:assign', xboxId, id),
  dismissAchievement: xboxId => ipcRenderer.invoke('achievements:dismiss', xboxId),
  scanAchievements: () => ipcRenderer.invoke('achievements:scan'),
  onAchievementsDetected: cb => {
    const fn = (_e: IpcRendererEvent, r: Parameters<typeof cb>[0]) => cb(r);
    ipcRenderer.on('achievements:detected', fn);
    return () => ipcRenderer.removeListener('achievements:detected', fn);
  },
  getCodex: () => ipcRenderer.invoke('codex:get'),
  checkCodex: now => ipcRenderer.invoke('codex:check', now === true),
  installCodex: () => ipcRenderer.invoke('codex:install'),
  openCodexWindow: (displayId, route) => ipcRenderer.invoke('codex:open-window', displayId, route),
  onCodexChanged: cb => {
    const fn = (_e: IpcRendererEvent, info: Parameters<typeof cb>[0]) => cb(info);
    ipcRenderer.on('codex:changed', fn);
    return () => ipcRenderer.removeListener('codex:changed', fn);
  },
  listDisplays: () => ipcRenderer.invoke('displays:list'),
  onDisplaysChanged: cb => {
    const fn = () => cb();
    ipcRenderer.on('displays:changed', fn);
    return () => ipcRenderer.removeListener('displays:changed', fn);
  },
  getConsole: profile => ipcRenderer.invoke('console:get', profile),
  getViceMenu: () => ipcRenderer.invoke('vicemenu:get'),
  checkViceMenu: force => ipcRenderer.invoke('vicemenu:check', force),
  updateViceMenu: () => ipcRenderer.invoke('vicemenu:update'),
  onViceMenu: cb => {
    const fn = (_e: unknown, s: Parameters<typeof cb>[0]) => cb(s);
    ipcRenderer.on('vicemenu:state', fn);
    return () => ipcRenderer.removeListener('vicemenu:state', fn);
  },
  setViceMenuPad: pad => ipcRenderer.invoke('vicemenu:set-pad', pad),
  viceMenuOpenFolder: () => ipcRenderer.invoke('vicemenu:open-folder'),
  onLarpFilesChanged: cb => {
    const listener = (_e: unknown, files: string[]) => cb(files);
    ipcRenderer.on('larp:files-changed', listener);
    return () => ipcRenderer.removeListener('larp:files-changed', listener);
  },
  setControls: patch => ipcRenderer.invoke('controls:set', patch),
  getGameSettings: () => ipcRenderer.invoke('game-settings:get'),
  setGameSettings: patch => ipcRenderer.invoke('game-settings:set', patch),
  resetGameSettings: () => ipcRenderer.invoke('game-settings:reset'),
  getVodkaLaunch: () => ipcRenderer.invoke('vodka-launch:get'),
  setVodkaLaunch: patch => ipcRenderer.invoke('vodka-launch:set', patch),
  getClancyLaunch: () => ipcRenderer.invoke('clancy-launch:get'),
  setClancyLaunch: patch => ipcRenderer.invoke('clancy-launch:set', patch),
  getBogdyLaunch: () => ipcRenderer.invoke('bogdy-launch:get'),
  setBogdyLaunch: patch => ipcRenderer.invoke('bogdy-launch:set', patch),
  getRenderMode: () => ipcRenderer.invoke('render-mode:get'),
  listInstalledPorts: () => ipcRenderer.invoke('ports:list'),
  useInstalledPort: dir => ipcRenderer.invoke('ports:use', dir),
  removeInstalledPort: dir => ipcRenderer.invoke('ports:remove', dir),
  getMods: force => ipcRenderer.invoke('mods:list', force),
  installMod: id => ipcRenderer.invoke('mods:install', id),
  getServers: () => ipcRenderer.invoke('servers:list'),
  joinServer: id => ipcRenderer.invoke('servers:join', id),
  openServerPage: id => ipcRenderer.invoke('servers:page', id),
  getHost: () => ipcRenderer.invoke('servers:host'),
  startHost: config => ipcRenderer.invoke('servers:host-start', config),
  stopHost: () => ipcRenderer.invoke('servers:host-stop'),
  openHostFolder: () => ipcRenderer.invoke('servers:host-folder'),
  importMods: (files, replace) => ipcRenderer.invoke('mods:import', files && files.map(f => webUtils.getPathForFile(f)), replace),
  countModUpdates: () => ipcRenderer.invoke('mods:updates'),
  openRadio: () => ipcRenderer.invoke('mods:radio'),
  setVise: on => ipcRenderer.invoke('mods:vise', on),
  removeMod: id => ipcRenderer.invoke('mods:remove', id),
  openModPage: id => ipcRenderer.invoke('mods:page', id),
  setRenderMode: mode => ipcRenderer.invoke('render-mode:set', mode),
  chooseRenderMode: (port, mode) => ipcRenderer.invoke('render-mode:choose', port, mode),
  getPerformance: () => ipcRenderer.invoke('performance:get'),
  installPortComponents: () => ipcRenderer.invoke('port:install-components'),
  getEditions: () => ipcRenderer.invoke('editions:get'),
  setEditions: patch => ipcRenderer.invoke('editions:set', patch),
  installEditionUnlocker: () => ipcRenderer.invoke('editions:install-unlocker'),
  removeEditionUnlocker: () => ipcRenderer.invoke('editions:remove-unlocker'),
  diagnoseLastExit: () => ipcRenderer.invoke('diagnosis:last'),
  symptomHelp: () => ipcRenderer.invoke('diagnosis:symptoms'),
  troubleshootChecks: () => ipcRenderer.invoke('diagnosis:checks'),
  scanGameLog: () => ipcRenderer.invoke('diagnosis:log'),
  runDiagnosisAction: id => ipcRenderer.invoke('diagnosis:action', id),
  getReport: () => ipcRenderer.invoke('report:get'),
  openReport: (what, withLog) => ipcRenderer.invoke('report:open', what, withLog),
  readLogTail: lines => ipcRenderer.invoke('logs:tail', lines),
  openLogFolder: () => ipcRenderer.invoke('logs:open-folder'),
  showInFolder: file => ipcRenderer.invoke('shell:show-in-folder', file),
  log: (level, message) => ipcRenderer.send('log:write', level, message),
};

contextBridge.exposeInMainWorld('viceStation', api);
