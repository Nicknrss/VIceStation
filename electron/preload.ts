/**
 * Ponte segura entre o renderer e o main process.
 *
 * O preload roda em sandbox: só pode usar o módulo 'electron'. Por isso os nomes dos canais ficam
 * aqui e os tipos de shared/ são importados apenas como tipo (apagados na compilação).
 */
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import type { EffectiveTheme, ViceStationApi } from '../shared/types';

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
  readLogTail: lines => ipcRenderer.invoke('logs:tail', lines),
  openLogFolder: () => ipcRenderer.invoke('logs:open-folder'),
  showInFolder: file => ipcRenderer.invoke('shell:show-in-folder', file),
  log: (level, message) => ipcRenderer.send('log:write', level, message),
};

contextBridge.exposeInMainWorld('viceStation', api);
