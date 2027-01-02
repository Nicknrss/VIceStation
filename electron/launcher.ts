/**
 * Configuração e inicialização real do jogo através dos scripts oficiais do LARP City.
 *
 *   configure → powershell -File bin\configure.ps1 -GameDir "<pasta do jogo>"   (grava game-dir.txt)
 *   iniciar   → powershell -File bin\launch.ps1 [-SeriesS]                       (larp.exe run "<exe>" --execute)
 *
 * O launch.ps1 lê game-dir.txt e options.ini a cada inicialização e grava logs\play.log na pasta do LARP.
 *
 * Vodka Continued: sem scripts; o vodka-continued.exe é aberto direto (vodka.ts monta comando e ambiente) e a saída dele vai
 * para logs\play.log, como no LARP City, para o Diagnóstico, o FPS e as conquistas lerem do mesmo lugar.
 *
 * Clancy: o bin\clancy.exe é aberto direto, como o Clancy Launcher faz (clancy.ts monta comando e ambiente):
 * stderr → logs\play.log, stdout → logs\play-out.log.
 *
 * Suspect, Tequila, Mandy e Darner: abertos direto (suspect.ts, tequila.ts, mandy.ts, darner.ts). Nos motores nativos, o programa aberto termina e o jogo segue
 * num outro, dentro de native\\ (native-game.ts).
 *
 * LARP More Better: "larp-launcher.exe --play", que abre o jogo sem janela própria e grava os logs dele (lmb.ts).
 */
import { spawn, execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';
import { PORT_NAMES, type ExitKind, type GamePreparing, type GameStatus, type LaunchResult, type Profile } from '../shared/types';
import { launchScriptFor, PS_WILDCARD } from './controls';
import fs from 'node:fs';
import os from 'node:os';
import { modeBlock } from '../shared/render-mode';
import { BOGDY_EXE, BOGDY_NVIDIA_EXE, DELUXE_EXE, isDeluxeDir, larpPaths, LMB_LAUNCHER, SUSPECT_CLASSIC_EXES, SUSPECT_NATIVE_EXE, TEQUILA_EXE, MANDY_EXE, MANDY_GAME_EXE, DARNER_EXE, CNF_EXE } from './larp';
import { installMandyRuntimes, mandyCommand, mandyFallback, mandyMode, mandyNativeLog } from './mandy';
import { cnfCommand, configureCnfGameDir } from './cnf';
import { proxyIsOurs } from './cnf-mods';
import { runCnfPrep } from './cnf-prep';
import { DARNER_WINDOW, darnerCommand, darnerStep, installDarnerParts } from './darner';
import { newestLog, SHARED_NAMES, stopPreparing, waitNativeGame, withoutHelpers } from './native-game';
import { configureSuspectGameDir, installSuspectParts, isSuspectNative, suspectClassicCommand, suspectNativeCommand, suspectStep } from './suspect';
import { configureTequilaGameDir, installTequilaRuntimes, tequilaCommand, tequilaComponents, tequilaMode } from './tequila';
import { configureVodkaGameDir, installOptional, installRuntimes, missingRuntimes, vodkaCommand, vodkaNvProfile } from './vodka';
import { readLaunchOptions } from './vodka-bindings';
import { clancyCommand, clancyComponents, configureClancyGameDir, installClancyRuntimes } from './clancy';
import { CLANCY_GAME_EXE, clancyNativeCommand } from './clancy-native';
import { bogdyCommand, configureBogdyGameDir, deluxeGameLog, NO_HOST, noteBogdyExit, prepareBogdyLaunch, type BogdyHost, type SlabState } from './bogdy';
import { configureLmbGameDir, prepareLmbLaunch } from './lmb';
import { prepCommand, prepEngine, prepProgress, prepStamp, runShaderPrep, prepRunning, shadersReady, trackCnfPrep, type PrepEnd } from './shader-prep';
import { followVodka, noteVodkaCompiled, WaitingWindow } from './vodka-stage';
import { log } from './logger';

import { T } from './i18n';
const execFileAsync = promisify(execFile);
const PS_ARGS = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File'];
/** VICE_STATION_TEST_GAME_PROCESSES (só nos testes) limita a lista: rodar a suíte não pode fechar um jogo aberto de verdade. */
const GAME_PROCESSES = process.env.VICE_STATION_TEST_GAME_PROCESSES?.split(',') ?? ['larp.exe', 'vodka-continued.exe', 'vodka.exe', 'vodka-native.exe', 'hustler.exe', 'clancy.exe', CLANCY_GAME_EXE, BOGDY_EXE, BOGDY_NVIDIA_EXE, DELUXE_EXE, 'larp-znver5.exe', ...SUSPECT_CLASSIC_EXES, 'suspect-classic-znver5.exe', SUSPECT_NATIVE_EXE, TEQUILA_EXE, MANDY_EXE, MANDY_GAME_EXE, DARNER_EXE, CNF_EXE, LMB_LAUNCHER, 'game_scarlett_master.exe'];
/** Tempo em que uma falha imediata do launch.ps1 (options.ini inválido, game-dir.txt ausente…) é reportada. */
const EARLY_FAILURE_MS = 5000;

let status: GameStatus = { running: false, source: null, pid: null, startedAt: null, lastExit: null };
/** true entre o pedido de Parar e o fim do processo: o fechamento não é um erro do jogo. */
let stopRequested = false;
const listeners = new Set<(s: GameStatus) => void>();

export function onStatusChange(cb: (s: GameStatus) => void): void {
  listeners.add(cb);
}

function setStatus(next: Partial<GameStatus>): void {
  status = { ...status, ...next };
  for (const cb of listeners) cb(status);
}

const prepListeners = new Set<(s: GameStatus) => void>();
export function onPreparing(cb: (s: GameStatus) => void): void {
  prepListeners.add(cb);
}
let prepStarted = '';
let prepToldAt = 0;
/**
 * O preparo antes de o jogo aparecer. Avisa à parte: quem escuta o estado do jogo reage ao fim de uma sessão, e o andamento
 * não é isso. No máximo um aviso por segundo, menos nas mudanças de etapa e de porcentagem.
 */
export function setPreparing(next: GamePreparing | null): void {
  const was = status.preparing ?? null;
  if (!next && !was) return;
  if (next && !was) prepStarted = new Date().toISOString();
  const pct = (p: GamePreparing | null) => (p?.done == null ? null : Math.floor(p.done * 100));
  if (next && was && next.step === was.step && next.steps === was.steps && pct(next) === pct(was) && Date.now() - prepToldAt < 1000) return;
  prepToldAt = Date.now();
  status = { ...status, preparing: next && { ...next, startedAt: prepStarted } };
  for (const cb of prepListeners) cb(status);
}
/** A janela de espera do motor aberto agora: "Abrir o jogo" e "Pular e jogar agora" são o Enter nela. */
let waitingWindow: WaitingWindow | null = null;
export function goOnVodka(): boolean {
  if (!waitingWindow || !status.preparing) return false;
  waitingWindow.order('go');
  return true;
}
export const isPreparing = (): boolean => !!status.preparing;

/** Procura o jogo aberto por fora do VIceStation (ou que continuou aberto após reiniciar o app). */
const findRunningGame = async (): Promise<number | null> => (await findGames())[0] ?? null;

/** Os processos do jogo. O ajudante que prepara os gráficos do motor nativo tem o mesmo nome, mas não é o jogo. */
async function findGames(): Promise<number[]> {
  const found: { pid: number; name: string }[] = [];
  try {
    const { stdout } = await execFileAsync('tasklist.exe', ['/FO', 'CSV', '/NH'], { windowsHide: true, timeout: 10000, maxBuffer: 8 * 1024 * 1024 });
    for (const line of stdout.split(/\r?\n/)) {
      const cols = line.split('","').map(c => c.replace(/^"|"$/g, ''));
      if (cols.length > 1 && GAME_PROCESSES.includes(cols[0].toLowerCase()) && Number(cols[1])) found.push({ pid: Number(cols[1]), name: cols[0].toLowerCase() });
    }
  } catch (error) {
    log('warn', 'Não foi possível listar processos (tasklist):', error);
  }
  const shared = found.filter(f => SHARED_NAMES.includes(f.name)).map(f => f.pid);
  const others = found.filter(f => !SHARED_NAMES.includes(f.name)).map(f => f.pid);
  return shared.length ? [...others, ...(await withoutHelpers(shared))] : others;
}

/** O jogo aberto por este VIceStation ainda está rodando? (o log dele passa por este processo) */
export const ownGameRunning = (): boolean => status.running && status.source === 'vice-station';

export async function getStatus(): Promise<GameStatus> {
  if ((status.source === 'vice-station' && status.running) || prepRunning()) return status;
  const pid = await findRunningGame();
  if (pid && !status.running) setStatus({ running: true, source: 'external', pid, startedAt: null });
  else if (!pid && status.running && status.source === 'external') setStatus({ running: false, source: null, pid: null });
  return status;
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

/** Linhas de encerramento pedido pelo usuário (janela fechada, quit, shutdown gracioso) no log. */
export const USER_CLOSE_RE = /window (closed|close requested|destroyed)|quit requested|exit requested|user (closed|quit|exit)|graceful shutdown|shutdown (requested|initiated|complete)|closing (the )?(game|window|application)|encerrado pelo usu[aá]rio|fechado pelo usu[aá]rio/i;

/**
 * Como o jogo terminou: parado pelo VIceStation, fechado pelo usuário ou erro.
 * Fechar pela janela (ou sair pelo menu) encerra com código 0 no LARP City e pode devolver
 * código de erro no teardown do VODKA; as linhas de encerramento no log distinguem os dois.
 */
export function classifyExit(code: number | null, stoppedByUser: boolean, logText: string): ExitKind {
  if (stoppedByUser) return 'stopped';
  if (USER_CLOSE_RE.test(logText.slice(-16384))) return 'user';
  if (code === 0) return 'user';
  return 'crash';
}

function logTailText(larpDir: string): string {
  try {
    const file = larpPaths(larpDir).playLog;
    const fd = fs.openSync(file, 'r');
    try {
      const size = fs.fstatSync(fd).size;
      const len = Math.min(size, 16384);
      const buf = Buffer.alloc(len);
      fs.readSync(fd, buf, 0, len, size - len);
      return buf.toString('utf8');
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    return '';
  }
}

/**
 * Fecha o jogo: primeiro pede para as janelas fecharem (como o X da janela), e só força
 * (taskkill /F /T) se ele continuar aberto depois de GRACE_MS. Funciona também com o jogo aberto por fora.
 */
export async function stopGame(): Promise<LaunchResult> {
  const current = await getStatus();
  if (!current.running) return { ok: true, message: T('O jogo não está aberto.') };
  stopRequested = current.source === 'vice-station';
  const targets = async () => (await findGames()).flatMap(pid => ['/PID', String(pid)]);
  const first = await targets();
  waitingWindow?.order('end');
  // Os motores nativos gravam o que prepararam antes de sair: pedem mais tempo.
  // O CNF fechado à força desliga a última opção de vídeo, achando que ela o derrubou: 20 s também.
  const GRACE_MS = nativeRunning ? 20000 : 8000;
  log('info', 'Parar o jogo: pedindo para fechar.');
  if (first.length) await execFileAsync('taskkill.exe', first, { windowsHide: true, timeout: 15000 }).catch(() => {});
  for (const end = Date.now() + GRACE_MS; Date.now() < end; await sleep(500)) {
    if (!(await findRunningGame())) break;
  }
  let forced = false;
  if (await findRunningGame()) {
    forced = true;
    log('warn', 'O jogo não fechou sozinho: forçando (taskkill /F /T).');
    await execFileAsync('taskkill.exe', ['/F', '/T', ...(await targets())], { windowsHide: true, timeout: 15000 }).catch(error => log('warn', 'taskkill /F:', error));
    for (const end = Date.now() + 10000; Date.now() < end && (await findRunningGame()); ) await sleep(500);
  }
  if (await findRunningGame()) {
    stopRequested = false;
    return { ok: false, message: T('Não foi possível fechar o jogo. Feche pela própria janela ou pelo Gerenciador de Tarefas.') };
  }
  if (current.source === 'external') setStatus({ running: false, source: null, pid: null, startedAt: null });
  return { ok: true, message: forced ? T('O jogo não respondeu ao pedido de fechar e foi encerrado à força.') : T('Jogo fechado.') };
}

/**
 * A DELUXE do VIctory Bogdy: o victory-amd.exe termina com o jogo já aberto, que segue num programa da pasta native\\ (e
 * pode reabrir pelo próprio menu). Espera o último fechar, como o PLAY_AMD.ps1 dela, e devolve o código dele.
 */
function waitDeluxeGame(dir: string): Promise<number> {
  const script = [
    '$folder = $env:VICESTATION_NATIVE',
    'function Find-Game { @(Get-Process | Where-Object { $_.Path -and $_.Path.StartsWith($folder, [StringComparison]::OrdinalIgnoreCase) }) }',
    '$code = 0',
    'while ($code -eq 0) {',
    '  $games = Find-Game',
    '  if (-not $games) { Start-Sleep -Seconds 4; $games = Find-Game; if (-not $games) { break } }',
    '  foreach ($g in $games) { [void]$g.Handle; $g.WaitForExit(); if ($null -ne $g.ExitCode -and $g.ExitCode -ne 0) { $code = $g.ExitCode } }',
    '}',
    'exit $code',
  ].join('\n');
  return new Promise(resolve => {
    const wait = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')], {
      windowsHide: true,
      stdio: 'ignore',
      env: { ...process.env, VICESTATION_NATIVE: `${path.join(dir, 'native')}\\` },
    });
    wait.on('error', error => {
      log('warn', 'VIctory Bogdy DELUXE: não foi possível acompanhar o jogo:', error);
      resolve(0);
    });
    wait.on('exit', code => resolve(code ?? 0));
  });
}

/** O jogo aberto por este VIceStation é um motor nativo do Suspect ou do Tequila. */
let nativeRunning = false;

export async function configureGameDir(larpDir: string, gameDir: string): Promise<LaunchResult> {
  // VODKA, VODKA RDNA e Clancy: não têm configure.ps1. O VIceStation grava o game-dir.txt e o arquivo do
  // launcher de cada um (launcher-config.json do VODKA, launcher.ini do Clancy).
  const port = larpPaths(larpDir).port;
  if (port !== 'larpcity') {
    if (!fs.existsSync(path.join(gameDir, 'game_scarlett_master.exe')) && !fs.existsSync(path.join(gameDir, 'Game_Scarlett_Master.exe'))) {
      return { ok: false, message: T('O game_scarlett_master.exe não está em {v0}.', { v0: gameDir }) };
    }
    try {
      if (port === 'bogdy') configureBogdyGameDir(larpDir, gameDir);
      else if (port === 'lmb') configureLmbGameDir(larpDir, gameDir);
      else if (port === 'suspect') configureSuspectGameDir(larpDir, gameDir);
      else if (port === 'tequila') await configureTequilaGameDir(larpDir, gameDir);
      else if (port === 'mandy' || port === 'darner') fs.writeFileSync(larpPaths(larpDir).gameDirTxt, gameDir, 'utf8');
      else if (port === 'cnf') configureCnfGameDir(larpDir, gameDir);
      else if (port === 'clancy') await configureClancyGameDir(larpDir, gameDir);
      else await configureVodkaGameDir(larpDir, gameDir);
    } catch (error) {
      return { ok: false, message: T('Não foi possível gravar o game-dir.txt: {v0}', { v0: error instanceof Error ? error.message : String(error) }) };
    }
    log('info', `${PORT_NAMES[port]}: pasta do jogo registrada: ${gameDir}`);
    return { ok: true, message: T('Pasta do jogo registrada no {port}: {v0}', { v0: gameDir }) };
  }
  // O configure.ps1 confere o jogo com Test-Path sem -LiteralPath: numa pasta com [ ] (ex.: "Jogo [GRUPO]")
  // os colchetes viram curinga e ele diz "no game_scarlett_master.exe" mesmo com o arquivo lá. Nesse caso o
  // VIceStation confere o arquivo e grava o game-dir.txt como o script faria (UTF-8 com BOM, uma linha).
  if (PS_WILDCARD.test(gameDir)) {
    if (!fs.existsSync(path.join(gameDir, 'game_scarlett_master.exe')) && !fs.existsSync(path.join(gameDir, 'Game_Scarlett_Master.exe'))) {
      return { ok: false, message: T('O game_scarlett_master.exe não está em {v0}.', { v0: gameDir }) };
    }
    try {
      fs.writeFileSync(larpPaths(larpDir).gameDirTxt, `\uFEFF${gameDir}\r\n`, 'utf8');
    } catch (error) {
      return { ok: false, message: T('Não foi possível gravar o game-dir.txt: {v0}', { v0: error instanceof Error ? error.message : String(error) }) };
    }
    log('info', `game-dir.txt gravado pelo VIceStation (pasta com [ ], que o configure.ps1 não aceita): ${gameDir}`);
    return { ok: true, message: T('Pasta do jogo registrada no {port}: {v0}', { v0: gameDir }) };
  }
  const script = larpPaths(larpDir).configurePs1;
  log('info', 'Executando configure.ps1 -GameDir', gameDir);
  try {
    const { stdout } = await execFileAsync('powershell.exe', [...PS_ARGS, script, '-GameDir', gameDir], {
      cwd: larpDir,
      windowsHide: true,
      timeout: 30000,
    });
    log('info', '[configure.ps1]', stdout.trim());
    return { ok: true, message: T('Pasta do jogo registrada no {port}: {v0}', { v0: gameDir }) };
  } catch (error) {
    const e = error as { stderr?: string; message?: string };
    const detail = (e.stderr || e.message || String(error)).trim();
    log('error', 'configure.ps1 falhou:', detail);
    return { ok: false, message: T('O configure.ps1 do {port} falhou: {v0}', { v0: detail.split(/\r?\n/)[0] }) };
  }
}

/** O launch.ps1 aceita -Intro (mostra a intro; sem ele, pula)? Pacotes antigos não têm o parâmetro. */
function acceptsIntro(script: string): boolean {
  try {
    return /\[switch\]\s*\$Intro\b/i.test(fs.readFileSync(script, 'utf8'));
  } catch {
    return false;
  }
}

export interface LaunchShape {
  skipIntro?: boolean;
  ownedIds?: string[];
  nvidia?: boolean;
  gpu?: { vendor?: string | null; name?: string | null; driver?: string | null };
  display?: { width: number; height: number } | null;
  language?: string;
  /** O xinput1_4.dll do preparo do CNF (native/viceprep). */
  cnfHelper?: string;
}

/** Prepara os shaders com o jogo fechado, nos ports que deixam. `null`: nada a fazer (já prontos, ou o port só prepara sozinho). */
export async function prepareShaders(larpDir: string, profile: Profile, { skipIntro = true, ownedIds = [], nvidia = false, gpu = {}, display = null, language, cnfHelper }: LaunchShape, tell: Partial<GamePreparing>, later = 0): Promise<{ end: PrepEnd; why: string } | null> {
  if (!prepEngine(larpDir)) return null;
  const { port } = larpPaths(larpDir);
  const ready = port === 'tequila' || port === 'mandy' || port === 'cnf' ? await prepareOwnLaunch(larpDir, gpu.vendor ?? null, nvidia) : await prepareVodkaLaunch(larpDir, gpu.name ?? null);
  if (!ready.ok) return { end: 'failed', why: ready.message };
  if (shadersReady(larpDir, ready.gameDir, profile, gpu)) return null;
  if (port === 'cnf') {
    if (!cnfHelper || !proxyIsOurs(larpDir)) return null;
    try {
      const prep = runCnfPrep(larpDir, { command: cnfCommand(larpDir, ready.gameDir, { skipIntro: true }), helper: cnfHelper, onProgress: p => setPreparing({ ...p, ...tell }) });
      return await trackCnfPrep(larpDir, prepStamp(larpDir, ready.gameDir, profile, gpu), prep);
    } finally {
      setPreparing(null);
    }
  }
  const play = port === 'mandy' ? mandyCommand(larpDir, ready.gameDir, { profile, skipIntro, ownedIds, language }) : port === 'tequila' ? tequilaCommand(larpDir, ready.gameDir, { profile, skipIntro, ownedIds, gpu, language }) : vodkaCommand(larpDir, ready.gameDir, profile, process.env, skipIntro, ownedIds, gpu, false, display);
  try {
    return await runShaderPrep(larpDir, { command: prepCommand(larpDir, ready.gameDir, profile, play), stamp: prepStamp(larpDir, ready.gameDir, profile, gpu), onProgress: p => setPreparing({ ...p, steps: p.steps + later, ...tell }) });
  } finally {
    setPreparing(null);
  }
}

export async function launch(
  larpDir: string,
  profile: Profile,
  {
    skipIntro = true,
    ownedIds = [],
    nvidia = false,
    host = NO_HOST,
    gpu = {},
    compat = false,
    ownToast = false,
    display = null,
    severalNvidia = false,
    language,
    clancyNative = false,
    vodkaPrep = null,
  }: {
    skipIntro?: boolean;
    ownedIds?: string[];
    nvidia?: boolean;
    host?: BogdyHost;
    gpu?: { vendor?: string | null; name?: string | null; driver?: string | null };
    compat?: boolean;
    /** O aviso de conquista do VIceStation vai aparecer (o do LMB, se houver, fica escondido). */
    ownToast?: boolean;
    /** Tamanho real do monitor em que o jogo vai abrir (resolução automática do Vodka Continued). */
    display?: { width: number; height: number } | null;
    /** Mais de uma placa NVIDIA no PC. */
    severalNvidia?: boolean;
    /** Idioma dos menus do port (Suspect, Tequila, Mandy e Darner). */
    language?: string;
    /** Clancy: o motor nativo, já preparado (clancy-native.ts). */
    clancyNative?: boolean;
    /** Vodka Continued nativo: o VIceStation mostra o resto do preparo no lugar do motor. `only`: fecha tudo quando terminar, sem jogar. */
    vodkaPrep?: { packed: boolean; only: boolean } | null;
  } = {},
): Promise<LaunchResult> {
  const current = await getStatus();
  if (current.running) {
    return { ok: false, message: current.source === 'external' ? T('O jogo já está aberto (iniciado fora do VIceStation).') : T('O jogo já está em execução.') };
  }
  const port = larpPaths(larpDir).port;
  const clancy = port === 'clancy';
  const bogdy = port === 'bogdy';
  const deluxe = bogdy && isDeluxeDir(larpDir);
  const lmb = port === 'lmb';
  const vodka = port === 'vodka' || port === 'vodka-rdna';
  const suspect = port === 'suspect';
  const tequila = port === 'tequila';
  const mandy = port === 'mandy';
  const darner = port === 'darner';
  const cnf = port === 'cnf';
  const mandyNative = mandy && mandyMode(larpDir) === 'native';
  /** O jogo que segue em native\\ depois que o programa aberto termina. */
  const nativeExe = suspect && isSuspectNative(larpDir) ? path.join(larpDir, 'native', SUSPECT_NATIVE_EXE) : tequila && tequilaMode(larpDir) === 'native' ? path.join(larpDir, 'native', TEQUILA_EXE) : darner ? path.join(larpDir, 'native', DARNER_EXE) : null;
  let child: ReturnType<typeof spawn>;
  let scriptNote: string | null = null;
  let playLog: fs.WriteStream | null = null;
  let outLog: fs.WriteStream | null = null;
  let slab: SlabState | null = null;
  let vodkaExe = '';
  let ownExe = '';
  let clancyExeName = 'clancy.exe';
  if (lmb) {
    const prepared = prepareLmbLaunch(larpDir, { profile, skipIntro, ownedIds, gpu, ownToast: ownToast && !compat });
    if (!prepared.ok) return prepared;
    scriptNote = prepared.note;
    log('info', `Iniciando o jogo pelo LARP More Better: ${[LMB_LAUNCHER, ...prepared.args].join(' ')} em ${larpDir}`);
    child = spawn(prepared.exe, prepared.args, { cwd: larpDir, env: prepared.env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  } else if (suspect || tequila || mandy || darner || cnf) {
    const prepared = await prepareOwnLaunch(larpDir, gpu.vendor ?? null, nvidia);
    if (!prepared.ok) return prepared;
    scriptNote = prepared.note;
    const o = { profile, skipIntro, ownedIds, gpu, ownToast: ownToast && !compat, severalNvidia, language };
    const { exe, args, env } = cnf ? cnfCommand(larpDir, prepared.gameDir, o) : mandy ? mandyCommand(larpDir, prepared.gameDir, o) : darner ? darnerCommand(larpDir, prepared.gameDir, o) : tequila ? tequilaCommand(larpDir, prepared.gameDir, o) : nativeExe ? suspectNativeCommand(larpDir, prepared.gameDir, o) : await suspectClassicCommand(larpDir, prepared.gameDir, o);
    ownExe = path.basename(exe);
    log('info', `Iniciando o jogo pelo ${PORT_NAMES[port]}${nativeExe || mandyNative ? ' (nativo)' : ''}: ${ownExe} ${args.join(' ')} em ${larpDir}`);
    fs.mkdirSync(larpPaths(larpDir).logsDir, { recursive: true });
    playLog = fs.createWriteStream(larpPaths(larpDir).playLog, { flags: 'w' });
    playLog.write(`VIceStation: ${new Date().toISOString()} ${ownExe} ${args.join(' ')}\r\n`);
    // O CNF obedece ao pedido de janela oculta e fecha ("no visible window to present to"). Ele não tem console para esconder.
    child = spawn(exe, args, { cwd: larpDir, env, windowsHide: !cnf, stdio: ['ignore', 'pipe', 'pipe'] });
  } else if (bogdy) {
    const prepared = await prepareBogdyLaunch(larpDir, host);
    if (!prepared.ok) return prepared;
    scriptNote = prepared.note;
    const { exe, args, env } = bogdyCommand(larpDir, prepared.gameDir, profile, process.env, { skipIntro, ownedIds, host, dred: prepared.dred, compat, slabOff: prepared.slabOff });
    if (!deluxe) slab = { forcedOff: prepared.slabOff, asked: env.BOGDY_COPY_SLAB_REUSE };
    log('info', `Iniciando o jogo pelo VIctory Bogdy: ${path.basename(larpPaths(larpDir).bogdyExe)} ${args.join(' ')} em ${larpDir}`);
    fs.mkdirSync(larpPaths(larpDir).logsDir, { recursive: true });
    playLog = fs.createWriteStream(larpPaths(larpDir).playLog, { flags: 'w' });
    playLog.write(`VIceStation: ${new Date().toISOString()} ${path.basename(larpPaths(larpDir).bogdyExe)} ${args.join(' ')}\r\n`);
    outLog = fs.createWriteStream(path.join(larpPaths(larpDir).logsDir, 'play-out.log'), { flags: 'w' });
    child = spawn(exe, args, { cwd: larpDir, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  } else if (clancy) {
    const prepared = await prepareClancyLaunch(larpDir, nvidia);
    if (!prepared.ok) return prepared;
    scriptNote = prepared.note;
    const usual = clancyCommand(larpDir, prepared.gameDir, profile, process.env, skipIntro, ownedIds);
    const { exe, args, env } = clancyNative ? clancyNativeCommand(larpDir, usual) : usual;
    clancyExeName = path.basename(exe);
    log('info', `Iniciando o jogo pelo Clancy: ${clancyExeName} ${args.join(' ')} em ${larpDir}`);
    fs.mkdirSync(larpPaths(larpDir).logsDir, { recursive: true });
    playLog = fs.createWriteStream(larpPaths(larpDir).playLog, { flags: 'w' });
    playLog.write(`VIceStation: ${new Date().toISOString()} ${clancyExeName} ${args.join(' ')}\r\n`);
    if (clancyNative) fs.rmSync(path.join(larpPaths(larpDir).logsDir, 'native.log'), { force: true });
    outLog = fs.createWriteStream(path.join(larpPaths(larpDir).logsDir, 'play-out.log'), { flags: 'w' });
    child = spawn(exe, args, { cwd: clancyNative ? path.dirname(exe) : larpDir, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  } else if (vodka) {
    const prepared = await prepareVodkaLaunch(larpDir, gpu.name ?? null);
    if (!prepared.ok) return prepared;
    scriptNote = prepared.note;
    const { exe, args, env } = vodkaCommand(larpDir, prepared.gameDir, profile, process.env, skipIntro, ownedIds, gpu, compat, display);
    vodkaExe = path.basename(exe);
    log('info', `Iniciando o jogo pelo ${PORT_NAMES[port]}: ${vodkaExe} ${args.join(' ')} em ${larpDir}`);
    // logs\play.log: o mesmo lugar do LARP City (o launch.ps1 grava lá). Cada abertura recomeça o arquivo.
    fs.mkdirSync(larpPaths(larpDir).logsDir, { recursive: true });
    playLog = fs.createWriteStream(larpPaths(larpDir).playLog, { flags: 'w' });
    playLog.write(`VIceStation: ${new Date().toISOString()} ${vodkaExe} ${args.join(' ')}\r\n`);
    child = spawn(exe, args, { cwd: larpDir, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  } else {
    const launchScript = await launchScriptFor(larpDir);
    scriptNote = launchScript.note;
    // O launch.ps1 pula a intro por padrão; -Intro a mantém. Num pacote sem o parâmetro, a intro segue pulada.
    const intro = !skipIntro && acceptsIntro(launchScript.script);
    if (!skipIntro && !intro) log('warn', 'Este launch.ps1 não tem -Intro: a intro continua pulada.');
    const extra = [...(profile === 'series-s' ? ['-SeriesS'] : []), ...(intro ? ['-Intro'] : [])];
    const args = [...PS_ARGS, launchScript.script, ...extra];
    log('info', `Iniciando o jogo: ${path.basename(launchScript.script)} ${extra.join(' ')} em ${larpDir}`);
    child = spawn('powershell.exe', args, { cwd: larpDir, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  }
  if (compat) log('info', 'Abertura compatível: sem VIceMenu, aviso de conquistas, janela movida nem variáveis extras do VIceStation.');
  const started = Date.now();
  nativeRunning = !!nativeExe || clancyNative || mandyNative || cnf;
  const vodkaNative = vodka && vodkaExe.toLowerCase() === 'vodka-native.exe';
  if (vodkaNative) nativeRunning = true;
  const waiting = vodkaNative && vodkaPrep ? new WaitingWindow(larpPaths(larpDir).nativeExe) : darner ? new WaitingWindow(larpPaths(larpDir).larpExe, DARNER_WINDOW) : null;
  waitingWindow = waiting;
  let compiled = false;
  /** Só preparar: com tudo pronto, o motor abriria o jogo em seguida. Fecha antes, e só o que este preparo abriu. */
  const finishOnly = () => {
    compiled = true;
    if (!vodkaPrep?.only || stopRequested || !child.pid) return;
    stopRequested = true;
    // O motor anota que terminou logo depois desta linha.
    setTimeout(() => execFile('taskkill.exe', ['/F', '/T', '/PID', String(child.pid)], { windowsHide: true }, () => undefined), 400);
  };
  const follow =
    waiting && vodkaPrep
      ? followVodka(vodkaPrep.packed, {
          show: v => {
            waiting.order(v ? 'hide' : 'show');
            setPreparing(v && { ...v, play: !vodkaPrep.only, canSkip: !vodkaPrep.only && !v.ask });
          },
          compiled: () => {
            noteVodkaCompiled(larpDir, gpu.driver);
            finishOnly();
          },
          game: () => {
            finishOnly();
            waiting.close();
          },
        })
      : null;
  const rest = { out: '', err: '' };
  /** O motor ainda pode preparar algo ao abrir (um ajuste mudou, ou é o Suspect Nativo): a tela mostra, e só dá para cancelar. */
  const own = { play: true, canSkip: false } as const;
  const output: string[] = [];
  const tag = lmb ? `[${LMB_LAUNCHER}]` : bogdy ? `[${path.basename(larpPaths(larpDir).bogdyExe)}]` : clancy ? `[${clancyExeName}]` : vodka ? `[${vodkaExe}]` : ownExe ? `[${ownExe}]` : '[launch.ps1]';
  const direct = vodka || clancy || bogdy || lmb || !!ownExe;
  let lastStep = '';
  const collect = (prefix: string) => (chunk: Buffer) => {
    // Clancy e VIctory Bogdy: só o stderr vai para o play.log (o stdout fica no play-out.log), como nos launchers deles.
    if ((clancy || bogdy) && prefix === 'out') outLog?.write(chunk);
    else playLog?.write(chunk);
    if (follow) {
      // Uma linha pode chegar em dois pedaços.
      const lines = (rest[prefix as 'out' | 'err'] + chunk.toString('utf8')).split(/\r?\n/);
      rest[prefix as 'out' | 'err'] = lines.pop() ?? '';
      lines.forEach(follow);
    }
    for (const line of chunk.toString('utf8').split(/\r?\n/).filter(Boolean)) {
      // O preparo do Suspect Nativo e do Darner escreve uma linha por andamento: no log do VIceStation, só a troca de etapa.
      const step = nativeExe && suspect ? suspectStep(line) : darner ? darnerStep(line) : null;
      if (step) {
        const name = `${step.step}/${step.steps}`;
        if (name !== lastStep) log('info', `${tag} preparo ${name}`);
        lastStep = name;
        // A janela dele só some depois que o andamento já chega aqui: sem ele, é ela que mostra.
        if (darner) waiting?.order('hide');
        const done = step.of > 0 ? Math.min(1, step.done / step.of) : null;
        setPreparing(step.step === step.steps && done === 1 ? null : { step: step.step, steps: step.steps, done, ...own });
        continue;
      }
      const fallback = mandyNative ? mandyFallback(line) : null;
      if (fallback) scriptNote = T('O motor nativo do {port} não abriu ({v0}). O jogo foi aberto no Legacy.', { port: 'Mandy', v0: fallback });
      if (vodkaNative || mandy || (nativeExe && tequila)) {
        const p = prepProgress(line);
        if (p) {
          setPreparing({ ...p, ...own });
          continue;
        }
        if (mandy && /native: the game begins/.test(line)) setPreparing(null);
        if (vodkaNative && line.trimEnd().endsWith('Preparing now.')) setPreparing({ step: 1, steps: 1, done: null, ...own });
        else if (vodkaNative && line.trim() === 'Starting the game.') setPreparing(null);
      }
      output.push(line);
      if (output.length > 200) output.shift();
      // O vodka.exe escreve muito (LARP_LOG=info): no log do VIceStation só o começo e os avisos.
      if (!direct || prefix === 'err' || output.length <= 40) log(prefix === 'err' ? 'warn' : 'info', `${tag} ${line}`);
    }
  };
  child.stdout?.on('data', collect('out'));
  child.stderr?.on('data', collect('err'));

  setStatus({ running: true, source: 'vice-station', pid: child.pid ?? null, startedAt: new Date(started).toISOString() });

  const exited = new Promise<number | null>(resolve => {
    child.on('error', error => {
      setPreparing(null);
      log('error', 'Falha ao iniciar o PowerShell:', error);
      output.push(error.message);
      resolve(-1);
    });
    child.on('exit', code => {
      waiting?.close();
      waitingWindow = null;
      setPreparing(null);
      playLog?.end();
      outLog?.end();
      // O jogo nativo do Clancy grava no próprio log; o Diagnóstico lê o play.log.
      if (clancyNative) {
        try {
          fs.appendFileSync(larpPaths(larpDir).playLog, fs.readFileSync(path.join(larpPaths(larpDir).logsDir, 'native.log')));
        } catch {
          /* fechou antes de criar o log */
        }
      }
      if (mandyNative) {
        try {
          const own = mandyNativeLog(larpDir);
          if (fs.statSync(own).mtimeMs >= started) fs.appendFileSync(larpPaths(larpDir).playLog, fs.readFileSync(own));
        } catch {
          /* o Legacy abriu no lugar, ou fechou antes de criar o log */
        }
      }
      if ((!deluxe && !nativeExe) || code !== 0) return resolve(code);
      void (nativeExe ? waitNativeGame(nativeExe) : waitDeluxeGame(larpDir)).then(gameCode => {
        const own = nativeExe ? newestLog(larpPaths(larpDir).logsDir, NATIVE_LOG, started) : deluxeGameLog(larpDir, started);
        try {
          if (own) fs.appendFileSync(larpPaths(larpDir).playLog, fs.readFileSync(own));
        } catch (error) {
          log('warn', `${PORT_NAMES[port]}: log do jogo não copiado para o play.log:`, error);
        }
        resolve(gameCode);
      });
    });
  });

  void exited.then(code => {
    const durationSec = Math.round((Date.now() - started) / 1000);
    const stoppedByUser = stopRequested;
    stopRequested = false;
    nativeRunning = false;
    const tail = `${output.join('\n')}\n${logTailText(larpDir)}`;
    const exitKind = classifyExit(code, stoppedByUser, tail);
    if (bogdy && !deluxe) noteBogdyExit(larpDir, code, tail, stoppedByUser, { vendor: host.vendor, slab });
    log(exitKind === 'crash' ? 'warn' : 'info', `Jogo encerrado (${exitKind}): código ${code} após ${durationSec} s`);
    setStatus({ running: false, source: null, pid: null, startedAt: null, lastExit: { code, at: new Date().toISOString(), durationSec, stoppedByUser, exitKind, compat, ...(vodkaPrep?.only ? { prepOnly: true, prepared: compiled } : {}) } });
  });

  if (vodkaPrep?.only) {
    const code = await exited;
    if (compiled) return { ok: true, message: T('Os shaders estão prontos.') };
    return { ok: false, message: code === 0 || status.lastExit?.stoppedByUser ? T('Preparo cancelado. O que já foi feito fica guardado, e a próxima vez continua daí.') : T('Os shaders não puderam ser preparados antes ({v0}); o jogo prepara ao abrir.', { v0: output.at(-1) ?? `${code}` }) };
  }
  const early = await Promise.race([exited, new Promise<'running'>(r => setTimeout(() => r('running'), EARLY_FAILURE_MS))]);
  if (early === 'running' && cnf) return { ok: true, message: T('Jogo iniciado.') };
  if (early === 'running') return { ok: true, message: T('Jogo iniciado. A primeira execução de uma versão nova monta o cache de shaders e pode levar de 30 a 60 minutos na tela inicial.') + (scriptNote ? ` ${scriptNote}` : '') };
  if (early === 0) return { ok: true, message: lmb || ownExe ? T('O {port} terminou sem erro.') : bogdy ? T('O VIctory Bogdy terminou sem erro.') : clancy ? T('O Clancy terminou sem erro.') : vodka ? T('O Vodka Continued terminou sem erro.') : T('O launch.ps1 terminou sem erro.') };
  // O CNF diz o motivo numa linha FATAL e segue escrevendo depois dela.
  const fatal = cnf ? output.find(l => /\bFATAL\b/.test(l) && !/\bstack:/.test(l))?.replace(/^.*\]\s*/, '') : null;
  const reason = fatal || output.filter(l => !/^\s*(At |No |\+|CategoryInfo|FullyQualifiedErrorId)/.test(l)).slice(-3).join(' ') || T('código {v0}', { v0: early });
  return { ok: false, message: bogdy ? T('O VIctory Bogdy não iniciou: {v0}', { v0: reason }) : clancy ? T('O Clancy não iniciou: {v0}', { v0: reason }) : vodka ? T('O Vodka Continued não iniciou: {v0}', { v0: reason }) : T('O {port} não iniciou: {v0}', { v0: reason }) };
}

/**
 * Antes de abrir o VODKA: pasta do jogo registrada, componentes baixados (se faltarem) e o perfil do
 * driver NVIDIA (shader heap). Este último precisa de administrador na primeira vez: o Diagnóstico faz.
 */
async function prepareVodkaLaunch(dir: string, gpuName: string | null): Promise<{ ok: true; gameDir: string; note: string | null } | { ok: false; message: string }> {
  const p = larpPaths(dir);
  let gameDir: string | null = null;
  try {
    gameDir = fs.readFileSync(p.gameDirTxt, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)[0].trim() || null;
  } catch {
    /* sem game-dir.txt */
  }
  if (!gameDir) return { ok: false, message: T('Selecione o executável do jogo em Meu jogo.') };
  if (p.continued && readLaunchOptions(dir).renderer === 'native') {
    const block = modeBlock(p.port, 'native', { name: gpuName }, Number(os.release().split('.')[2]) || null);
    if (block === 'gpu') return { ok: false, message: T('O motor nativo do Vodka Continued não roda nas Radeon RX 6000 e RX 7000. Volte para Legacy em Meu jogo.') };
    if (block === 'windows') return { ok: false, message: T('O motor nativo do Vodka Continued precisa do Windows 10 22H2 (build 19045) ou mais novo. Volte para Legacy em Meu jogo.') };
    if (!fs.existsSync(p.nativeExe)) return { ok: false, message: T('O motor nativo (native\\vodka-native.exe) não está na pasta. Reinstale o Vodka Continued pela página Atualizações ou volte para Legacy em Meu jogo.') };
  }
  if (missingRuntimes(dir).length) {
    try {
      await installRuntimes(dir);
    } catch (error) {
      return { ok: false, message: error instanceof Error ? error.message : String(error) };
    }
  } else await installOptional(dir);
  let note: string | null = null;
  // O perfil do driver NVIDIA (nvprofile) não se aplica à AMD.
  if (p.port === 'vodka') {
    const nv = await vodkaNvProfile(dir);
    if (nv === 2) {
      note = T('O perfil de shaders do driver NVIDIA para o vodka-continued.exe ainda não foi gravado (precisa de administrador): use o Diagnóstico se o jogo travar ou fechar.');
      log('warn', 'Vodka Continued: nvprofile pede administrador (código 2).');
    }
  }
  return { ok: true, gameDir, note };
}

/**
 * O log do jogo nativo: tequila-native.log (e as reaberturas -again2…) ou (suspect-native|darner)-play-<data>-native.log. O do
 * programa que o abriu e o da sessão anterior (-previous) não servem.
 */
const NATIVE_LOG = /^(?!.*-previous)(tequila|suspect-native-play-.*|darner-play-.*)-native[^\\]*(?<!pipelines)\.log$/i;

/** Antes de abrir o Suspect, o Tequila, o Mandy, o Darner ou o CNF: pasta do jogo registrada, componentes que faltam e o ajudante anterior parado. */
async function prepareOwnLaunch(dir: string, vendor: string | null, nvidia: boolean): Promise<{ ok: true; gameDir: string; note: string | null } | { ok: false; message: string }> {
  const p = larpPaths(dir);
  let gameDir: string | null = null;
  try {
    gameDir = fs.readFileSync(p.gameDirTxt, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)[0].trim() || null;
  } catch {
    /* sem game-dir.txt */
  }
  if (!gameDir) return { ok: false, message: T('Selecione o executável do jogo em Meu jogo.') };
  if (p.port === 'suspect' && modeBlock('suspect', p.mode ?? 'legacy', { vendor }, null) === 'nvidia') {
    return { ok: false, message: T('O Suspect Legacy (Classic) só funciona em placas NVIDIA. Com {v0}, use o Suspect Nativo.', { v0: vendor ?? '?' }) };
  }
  try {
    await stopPreparing(dir);
    const notes = p.port === 'mandy' ? await installMandyRuntimes(dir, nvidia) : p.port === 'darner' ? await installDarnerParts(dir, vendor) : p.port === 'suspect' ? await installSuspectParts(dir, vendor) : p.port === 'tequila' && tequilaComponents(dir, nvidia).some(c => !c.ok) ? await installTequilaRuntimes(dir, nvidia) : [];
    return { ok: true, gameDir, note: notes.join(' ') || null };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * Antes de abrir o Clancy: pasta do jogo registrada e componentes de terceiros (Direct3D 12 obrigatório;
 * FSR e, com NVIDIA, DLSS) baixados e conferidos, como o Clancy Launcher faz antes de jogar.
 */
async function prepareClancyLaunch(dir: string, nvidia: boolean): Promise<{ ok: true; gameDir: string; note: string | null } | { ok: false; message: string }> {
  const p = larpPaths(dir);
  let gameDir: string | null = null;
  try {
    gameDir = fs.readFileSync(p.gameDirTxt, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)[0].trim() || null;
  } catch {
    /* sem game-dir.txt */
  }
  if (!gameDir) return { ok: false, message: T('Selecione o executável do jogo em Meu jogo.') };
  let note: string | null = null;
  if (clancyComponents(dir, nvidia).some(c => !c.ok)) {
    try {
      const notes = await installClancyRuntimes(dir, nvidia);
      if (notes.length) note = notes.join(' ');
    } catch (error) {
      return { ok: false, message: error instanceof Error ? error.message : String(error) };
    }
  }
  if (process.env.VICE_STATION_TEST_CLANCY_RUNTIMES !== 'skip' && !fs.existsSync(p.d3d12Core)) {
    return { ok: false, message: T('Faltam componentes do Clancy (Direct3D 12 e FSR). O VIceStation baixa e confere cada um antes de jogar.') };
  }
  return { ok: true, gameDir, note };
}
