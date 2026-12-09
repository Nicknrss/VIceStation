/**
 * Atualização do próprio VIceStation via GitHub Releases (electron-updater).
 *
 * - Nada é baixado nem instalado sem o usuário pedir: autoDownload desligado.
 * - Depois de baixada, a atualização é instalada ao clicar "Reiniciar e atualizar" ou ao fechar o app.
 * - O instalador NSIS preserva %APPDATA%\vice-station (configurações e logs).
 * - Só funciona no app instalado; em desenvolvimento o estado é "unsupported".
 */
import { app } from 'electron';
import { autoUpdater, type UpdateInfo } from 'electron-updater';
import { APP_REPO, APP_VERSION, type AppUpdateState } from '../shared/types';
import { log } from './logger';

let state: AppUpdateState = { status: 'idle', currentVersion: APP_VERSION };
let listener: ((s: AppUpdateState) => void) | null = null;
let wired = false;

function set(next: Partial<AppUpdateState>): AppUpdateState {
  state = { ...state, ...next };
  listener?.(state);
  return state;
}

function notes(info: UpdateInfo): string {
  const n = info.releaseNotes;
  if (!n) return '';
  if (typeof n === 'string') return n.replace(/<[^>]+>/g, '').trim();
  return n.map(x => `${x.version}\n${(x.note ?? '').replace(/<[^>]+>/g, '')}`).join('\n\n');
}

function friendly(error: unknown): string {
  const msg = error instanceof Error ? error.message : String(error);
  if (/404|Cannot find latest|No published versions/i.test(msg)) return `Nenhuma versão publicada ainda em github.com/${APP_REPO.owner}/${APP_REPO.repo}.`;
  if (/ENOTFOUND|ETIMEDOUT|ECONNRESET|net::ERR_/i.test(msg)) return 'Sem conexão com o GitHub. Tente novamente mais tarde.';
  return msg.split('\n')[0].slice(0, 300);
}

function supported(): boolean {
  return app.isPackaged || process.env.VICE_STATION_UPDATER_DEV === '1';
}

function wire(): void {
  if (wired) return;
  wired = true;
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = false;
  autoUpdater.logger = {
    info: (m: unknown) => log('info', '[updater]', m),
    warn: (m: unknown) => log('warn', '[updater]', m),
    error: (m: unknown) => log('error', '[updater]', m),
    debug: () => {},
  };
  if (!app.isPackaged) autoUpdater.forceDevUpdateConfig = true;
  autoUpdater.on('checking-for-update', () => set({ status: 'checking', error: undefined }));
  autoUpdater.on('update-available', info =>
    set({ status: 'available', version: info.version, releaseNotes: notes(info), releaseDate: info.releaseDate, checkedAt: new Date().toISOString() }),
  );
  autoUpdater.on('update-not-available', () => set({ status: 'not-available', checkedAt: new Date().toISOString() }));
  autoUpdater.on('download-progress', p => set({ status: 'downloading', percent: Math.round(p.percent) }));
  autoUpdater.on('update-downloaded', info => set({ status: 'downloaded', version: info.version, percent: 100 }));
  autoUpdater.on('error', error => set({ status: 'error', error: friendly(error), checkedAt: new Date().toISOString() }));
}

export function onUpdateState(cb: (s: AppUpdateState) => void): void {
  listener = cb;
}

export function getUpdateState(): AppUpdateState {
  // Gancho exclusivo dos testes automatizados: simula uma versão nova publicada.
  const fake = process.env.VICE_STATION_TEST_APP_UPDATE_VERSION;
  if (fake) return { ...state, status: 'available', version: fake };
  return supported() ? state : { ...state, status: 'unsupported' };
}

export async function checkForUpdate(): Promise<AppUpdateState> {
  if (!supported()) return getUpdateState();
  wire();
  if (state.status === 'downloading' || state.status === 'downloaded') return state;
  try {
    await autoUpdater.checkForUpdates();
  } catch (error) {
    set({ status: 'error', error: friendly(error), checkedAt: new Date().toISOString() });
  }
  return state;
}

export async function downloadUpdate(): Promise<AppUpdateState> {
  if (!supported() || state.status !== 'available') return getUpdateState();
  set({ status: 'downloading', percent: 0 });
  try {
    await autoUpdater.downloadUpdate();
  } catch (error) {
    set({ status: 'error', error: friendly(error) });
  }
  return state;
}

export function installUpdate(): void {
  if (state.status !== 'downloaded') return;
  log('info', `Reiniciando para instalar o VIceStation ${state.version}.`);
  // isSilent=false: mostra o instalador; isForceRunAfter=true: reabre o app ao terminar.
  autoUpdater.quitAndInstall(false, true);
}
