/**
 * Mod menu (Z-ROX) no processo principal.
 *
 * O Z-ROX.exe vem com o VIceStation (resources\modmenu) e é copiado para <userData>\modmenu, porque o menu
 * escreve as configurações e o log ao lado do executável (Program Files não deixa). Lá ele guarda:
 *   Z-ROX settings.txt   configurações (editadas na aba Mod menu; o menu relê em segundos)
 *   Data\zrox.log        log do menu dentro do jogo (de onde vem a situação mostrada na aba)
 *
 * O Z-ROX.exe é um injetor: espera o jogo abrir no larp.exe e coloca o menu dentro dele. O VIceStation só
 * abre o executável (Injetar, --early ao jogar, --unload), sempre escondido: o mod menu é controlado pela aba
 * Mod menu (que edita o arquivo de configurações), nunca pela janela do Z-ROX. Não mexe no jogo por conta própria.
 */
import { app, BrowserWindow, shell, type IpcMainInvokeEvent } from 'electron';
import { spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { applyZroxPatch, parseZroxSettings, zroxLogStatus, type ModMenuState, type ZroxSettings } from '../shared/modmenu';
import { applyZroxTheme, ZROX_LANGUAGE } from '../shared/zroxTheme';
import { applyZroxRenames } from '../shared/zroxRename';
import type { IpcResult } from '../shared/types';
import { T } from './i18n';
import { log } from './logger';
import { resourceDir } from './resources';
import { loadSettings } from './settings';

type Handle = <A extends unknown[], R>(channel: string, fn: (event: IpcMainInvokeEvent, ...args: A) => R | Promise<R>) => void;

export interface ModMenuDeps {
  handle: Handle;
  /** Jogo aberto agora e desde quando (ISO). */
  gameStatus(): Promise<{ running: boolean; startedAt: string | null }>;
}

const EXE = 'Z-ROX.exe';
const SETTINGS = 'Z-ROX settings.txt';
let loader: ChildProcess | null = null;
let lastError: string | undefined;
let theme: ModMenuState['theme'] = 'off';
let checkedThisRun = false;

const installDir = () => process.env.VICE_STATION_MODMENU_DIR || path.join(app.getPath('userData'), 'modmenu');
const exePath = () => path.join(installDir(), EXE);
const settingsPath = () => path.join(installDir(), SETTINGS);

function sha256(data: Uint8Array | string): string | null {
  try {
    return crypto
      .createHash('sha256')
      .update(typeof data === 'string' ? fs.readFileSync(data) : data)
      .digest('hex');
  } catch {
    return null;
  }
}

function finishTheme(data: Uint8Array): Uint8Array {
  theme = 'on';
  return data;
}

/**
 * O executável a instalar: o que vem com o app, com o visual do VIceMenu no overlay do jogo (nome e cores),
 * se a opção estiver ligada e a versão do Z-ROX aceitar. Senão, o original, sem mudar nada.
 */
function wantedExe(bundled: string): Uint8Array {
  const original = fs.readFileSync(bundled);
  if (!loadSettings().modMenuTheme) {
    theme = 'off';
    return original;
  }
  try {
    const lang = zroxLanguage();
    const themed = applyZroxTheme(original, lang);
    // O nome VIceMenu também nos textos do menu e nas notificações; se esta versão não tiver as frases, só o visual.
    try {
      return finishTheme(applyZroxRenames(themed, lang));
    } catch (error) {
      log('warn', 'Mod menu: os textos não foram renomeados:', error instanceof Error ? error.message : String(error));
    }
    return finishTheme(themed);
  } catch (error) {
    theme = 'unsupported';
    log('warn', 'Mod menu: o visual do VIceMenu não se aplica a este Z-ROX.exe:', error instanceof Error ? error.message : String(error));
    return original;
  }
}

/** Instala o Z-ROX.exe (com o visual do VIceMenu) na pasta do usuário, se faltar ou se mudou. */
export function ensureModMenuInstalled(): boolean {
  const bundled = path.join(resourceDir('modmenu'), EXE);
  if (!fs.existsSync(bundled)) return fs.existsSync(exePath());
  let data: Uint8Array;
  try {
    data = wantedExe(bundled);
  } catch (error) {
    lastError = error instanceof Error ? error.message : String(error);
    return fs.existsSync(exePath());
  }
  const want = sha256(data);
  if (want && sha256(exePath()) === want) return true;
  try {
    fs.mkdirSync(installDir(), { recursive: true });
    const tmp = `${exePath()}.new`;
    fs.writeFileSync(tmp, data);
    fs.renameSync(tmp, exePath());
    log('info', `Mod menu (Z-ROX) instalado em ${installDir()}`);
    return true;
  } catch (error) {
    // Aberto agora (arquivo travado) ou removido pelo antivírus: usa o que houver.
    lastError = error instanceof Error ? error.message : String(error);
    log('warn', 'Instalar o mod menu falhou:', lastError);
    return fs.existsSync(exePath());
  }
}

async function state(deps: ModMenuDeps): Promise<ModMenuState> {
  // Primeira vez nesta sessão: instala ou atualiza (versão nova ou visual do VIceMenu); depois só confere.
  let installed: boolean;
  if (checkedThisRun && fs.existsSync(exePath())) installed = true;
  else {
    checkedThisRun = true;
    installed = ensureModMenuInstalled();
  }
  const game = await deps.gameStatus();
  let logText = '';
  let logNewer = false;
  const logFile = path.join(installDir(), 'Data', 'zrox.log');
  try {
    const st = fs.statSync(logFile);
    const started = game.startedAt ? Date.parse(game.startedAt) : NaN;
    logNewer = game.running && (Number.isNaN(started) || st.mtimeMs >= started - 5000);
    const fd = fs.openSync(logFile, 'r');
    try {
      const size = Math.min(st.size, 256 * 1024);
      const buf = Buffer.alloc(size);
      fs.readSync(fd, buf, 0, size, st.size - size);
      logText = buf.toString('utf8');
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    /* sem log ainda */
  }
  const status = zroxLogStatus(logText, game.running, logNewer);
  return {
    installed,
    dir: installed ? installDir() : null,
    settingsFound: fs.existsSync(settingsPath()),
    loaderRunning: !!loader && loader.exitCode === null && loader.signalCode === null,
    gameRunning: game.running,
    theme,
    inGame: status.inGame,
    logTail: status.tail,
    ...(installed ? {} : { error: T('O Z-ROX.exe não foi encontrado. O antivírus pode tê-lo removido: restaure-o e permita na quarentena, ou reinstale o VIceStation.') }),
    ...(installed && lastError ? { error: lastError } : {}),
  };
}

function broadcast(s: ModMenuState): void {
  for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.webContents.send('modmenu:state', s);
}

/** Abre o Z-ROX.exe com argumentos. O injetor (sem argumentos ou --early) fica registrado como "loader". */
function run(deps: ModMenuDeps, args: string[], track: boolean): IpcResult<null> {
  if (args[0] !== '--unload') adoptAppLanguage();
  if (!ensureModMenuInstalled()) return { ok: false, error: T('O Z-ROX.exe não foi encontrado. O antivírus pode tê-lo removido: restaure-o e permita na quarentena, ou reinstale o VIceStation.') };
  if (track && loader && loader.exitCode === null && loader.signalCode === null) return { ok: true, data: null };
  try {
    // windowsHide: a janela do Z-ROX não aparece; tudo é feito pela aba Mod menu.
    const child = spawn(exePath(), args, { cwd: installDir(), detached: true, stdio: 'ignore', windowsHide: true });
    child.on('error', error => {
      lastError = error.message;
      log('warn', 'Mod menu: o Z-ROX.exe não abriu:', error.message);
      void state(deps).then(broadcast);
    });
    child.on('exit', code => {
      log('info', `Mod menu: Z-ROX.exe ${args.join(' ') || '(injetar)'} terminou (${code})`);
      if (track && loader === child) loader = null;
      void state(deps).then(broadcast);
    });
    child.unref();
    if (track) loader = child;
    lastError = undefined;
    log('info', `Mod menu: Z-ROX.exe ${args.join(' ') || '(injetar)'} aberto`);
    void state(deps).then(broadcast);
    return { ok: true, data: null };
  } catch (error) {
    lastError = error instanceof Error ? error.message : String(error);
    return { ok: false, error: lastError };
  }
}

/** Idioma do menu: o do Z-ROX settings.txt; sem o arquivo, o do VIceStation. */
function zroxLanguage(): string {
  const v = readZroxSettings()?.entries.find(e => e.name === 'language')?.value;
  return v || ZROX_LANGUAGE[loadSettings().language] || 'en';
}

/** Grava o idioma do menu no Z-ROX settings.txt (o menu relê em segundos). Só se o arquivo já existe. */
function writeZroxLanguage(lang: string): boolean {
  const s = readZroxSettings();
  const entry = s?.entries.find(e => e.name === 'language');
  if (!s || !entry || entry.value === lang || !s.languages.includes(lang)) return false;
  try {
    const file = settingsPath();
    const next = applyZroxPatch(fs.readFileSync(file, 'utf8'), { language: lang });
    fs.writeFileSync(`${file}.tmp`, next, 'utf8');
    fs.renameSync(`${file}.tmp`, file);
    log('info', `Mod menu: idioma do menu = ${lang}`);
    return true;
  } catch (error) {
    log('warn', 'Mod menu: o idioma não foi gravado:', error instanceof Error ? error.message : String(error));
    return false;
  }
}

/** Menu ainda no inglês padrão e o VIceStation em outro idioma: passa para o do VIceStation. */
function adoptAppLanguage(): void {
  const want = ZROX_LANGUAGE[loadSettings().language] ?? 'en';
  if (want !== 'en' && readZroxSettings()?.entries.find(e => e.name === 'language')?.value === 'en') writeZroxLanguage(want);
}

function readZroxSettings(): ZroxSettings | null {
  try {
    return parseZroxSettings(fs.readFileSync(settingsPath(), 'utf8'));
  } catch {
    return null;
  }
}

let deps: ModMenuDeps | null = null;

export function initModMenu(d: ModMenuDeps): void {
  deps = d;
  const handle = d.handle;
  // O executável só é copiado quando a aba Mod menu abre ou o menu é usado: quem não usa o mod menu não
  // fica com um injetor na pasta de dados (e o antivírus não o analisa a cada abertura do app).

  handle('modmenu:get', () => state(d));
  handle('modmenu:inject', () => run(d, [], true));
  handle('modmenu:unload', () => run(d, ['--unload'], false));
  handle('modmenu:open-folder', async () => {
    ensureModMenuInstalled();
    await shell.openPath(installDir());
  });
  handle('modmenu:get-settings', (): ZroxSettings | null => readZroxSettings());
  handle('modmenu:set-settings', (_e, patch: Record<string, string>): IpcResult<ZroxSettings> => {
    try {
      if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw new Error('Invalid patch');
      const file = settingsPath();
      const text = fs.readFileSync(file, 'utf8');
      const next = applyZroxPatch(text, patch, m => new Error(T('Configuração do mod menu inválida: {v0}', { v0: m })));
      const tmp = `${file}.tmp`;
      fs.writeFileSync(tmp, next, 'utf8');
      fs.renameSync(tmp, file);
      log('info', `Mod menu: ${Object.keys(patch).length} configuração(ões) alterada(s)`);
      // Outro idioma: os textos fixos do overlay acompanham (valem na próxima vez que o menu entrar no jogo).
      if ('language' in patch) ensureModMenuInstalled();
      return { ok: true, data: parseZroxSettings(next) };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  });
}

/**
 * Ao jogar: se a opção estiver ligada, abre o injetor com --early (o menu entra antes das intros).
 * Só no LARP City: nos ports VODKA o processo muda (vodka.exe) e a entrada automática do injetor
 * pode fechar o jogo; neles, o menu só entra pelo botão da aba Mod menu.
 */
export function startModMenuForGame(port?: string): void {
  if (!deps || !loadSettings().modMenuAutoStart) return;
  if (port && port !== 'larpcity') {
    log('warn', `Mod menu: autostart desligado no port ${port} (o injetor pode fechar o jogo); use a aba Mod menu.`);
    return;
  }
  const r = run(deps, ['--early'], true);
  if (!r.ok) log('warn', 'Mod menu não iniciou com o jogo:', r.error);
}

/** Descarrega o menu do jogo aberto (ação do Diagnóstico quando o jogo fecha com o menu ativo). */
export function unloadModMenu(): IpcResult<null> {
  if (!deps) return { ok: false, error: T('O mod menu não foi inicializado.') };
  return run(deps, ['--unload'], false);
}

/** A opção do visual mudou: reinstala o executável (vale a partir da próxima vez que o menu entrar no jogo). */
export function modMenuThemeChanged(): void {
  ensureModMenuInstalled();
  if (deps) void state(deps).then(broadcast);
}

/** O idioma do VIceStation mudou: o menu e os textos do overlay vão junto. */
export function modMenuLanguageChanged(locale: string): void {
  const lang = ZROX_LANGUAGE[locale];
  if (lang) writeZroxLanguage(lang);
  if (fs.existsSync(exePath())) ensureModMenuInstalled();
  if (deps) void state(deps).then(broadcast);
}

/** Avisa as janelas quando o jogo abre ou fecha (a situação do menu muda). */
export function refreshModMenu(): void {
  if (deps) void state(deps).then(broadcast);
}
