/**
 * Atualização do próprio VIceStation via GitHub Releases (electron-updater).
 *
 * - Nada é baixado nem instalado sem o usuário pedir: autoDownload desligado.
 * - "Atualizar e reiniciar" baixa e, ao terminar, reinicia o app para instalar; com o jogo aberto,
 *   espera ele fechar. Uma atualização já baixada também é instalada ao fechar o app.
 * - O instalador NSIS preserva %APPDATA%\vice-station (configurações e logs).
 * - Só funciona no app instalado; em desenvolvimento o estado é "unsupported".
 */
import { app } from 'electron';
import { autoUpdater, type UpdateInfo } from 'electron-updater';
import { APP_REPO, APP_VERSION, type AppUpdateState } from '../shared/types';
import { log } from './logger';

import { T } from './i18n';
// Gancho exclusivo dos testes automatizados: simula uma versão nova publicada e o download dela;
// no lugar de reiniciar, só registra no log.
const FAKE = process.env.VICE_STATION_TEST_APP_UPDATE_VERSION || null;

let state: AppUpdateState = FAKE ? { status: 'available', currentVersion: APP_VERSION, version: FAKE } : { status: 'idle', currentVersion: APP_VERSION };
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
  if (/404|Cannot find latest|No published versions/i.test(msg)) return T('Nenhuma versão publicada ainda em github.com/{v0}/{v1}.', { v0: APP_REPO.owner, v1: APP_REPO.repo });
  if (/ENOTFOUND|ETIMEDOUT|ECONNRESET|net::ERR_/i.test(msg)) return T('Sem conexão com o GitHub. Tente novamente mais tarde.');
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
  // A release publica só o Setup.exe e o latest.yml (sem .blockmap): baixar inteiro, sem tentar o diferencial e logar erro.
  autoUpdater.disableDifferentialDownload = true;
  autoUpdater.disableWebInstaller = true;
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
  if (FAKE) return state;
  return supported() ? state : { ...state, status: 'unsupported' };
}

export async function checkForUpdate(): Promise<AppUpdateState> {
  if (FAKE || !supported()) return getUpdateState();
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
  if (state.status !== 'downloaded' && state.status !== 'restarting') return;
  set({ status: 'restarting', waitingGame: false });
  log('info', `Reiniciando para instalar o VIceStation ${state.version}.`);
  if (FAKE) return;
  // isSilent=true: instala sem o assistente, na mesma pasta; isForceRunAfter=true: reabre o app ao terminar.
  autoUpdater.quitAndInstall(true, true);
}

let restartQueued = false;

/**
 * Baixa a versão nova e reinicia o app para instalar assim que o download termina. Com o jogo aberto,
 * a instalação espera ele fechar (fechar o VIceStation no meio do jogo não fecha o jogo, mas o
 * instalador não deve rodar enquanto o jogador está na partida).
 */
export async function updateAndRestart(gameRunning: () => Promise<boolean>): Promise<AppUpdateState> {
  if (!FAKE && !supported()) return getUpdateState();
  if (state.status === 'available') {
    if (FAKE) {
      set({ status: 'downloading', percent: 0 });
      await new Promise(r => setTimeout(r, 300));
      set({ status: 'downloaded', percent: 100 });
    } else {
      await downloadUpdate();
    }
  }
  if (state.status !== 'downloaded') return state;
  if (await gameRunning()) {
    restartQueued = true;
    return set({ waitingGame: true });
  }
  // Um instante para a tela mostrar "Reiniciando…".
  setTimeout(installUpdate, 1200);
  return set({ status: 'restarting' });
}

/** Chamado quando o jogo fecha: conclui um "Atualizar e reiniciar" que estava esperando. */
export function gameClosed(): void {
  if (!restartQueued || state.status !== 'downloaded') return;
  restartQueued = false;
  setTimeout(installUpdate, 1200);
}
