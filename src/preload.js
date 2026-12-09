const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('viceStation', {
  getSystemTheme: () => ipcRenderer.invoke('theme:system'),
  getLocale: () => ipcRenderer.invoke('app:locale'),
  chooseGameExe: () => ipcRenderer.invoke('game:choose-exe'),
  inspectGameExe: file => ipcRenderer.invoke('game:inspect-exe', file),
  detectSystem: () => ipcRenderer.invoke('system:detect')
});
