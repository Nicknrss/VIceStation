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
 * LARP More Better: "larp-launcher.exe --play", que abre o jogo sem janela própria e grava os logs dele (lmb.ts).
 */
import { spawn, execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';
import { PORT_NAMES, type ExitKind, type GameStatus, type LaunchResult, type Profile } from '../shared/types';
import { launchScriptFor, PS_WILDCARD } from './controls';
import fs from 'node:fs';
import os from 'node:os';
import { BOGDY_EXE, DELUXE_EXE, isDeluxeDir, larpPaths, LMB_LAUNCHER } from './larp';
import { configureVodkaGameDir, installOptional, installRuntimes, missingRuntimes, vodkaCommand, vodkaNvProfile } from './vodka';
import { readLaunchOptions } from './vodka-bindings';
import { nativeRendererBlock } from '../shared/vodka/launch';
import { clancyCommand, clancyComponents, configureClancyGameDir, installClancyRuntimes } from './clancy';
import { bogdyCommand, configureBogdyGameDir, deluxeGameLog, NO_HOST, noteBogdyExit, prepareBogdyLaunch, type BogdyHost, type SlabState } from './bogdy';
import { configureLmbGameDir, prepareLmbLaunch } from './lmb';
import { log } from './logger';

import { T } from './i18n';
const execFileAsync = promisify(execFile);
const PS_ARGS = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File'];
/** VICE_STATION_TEST_GAME_PROCESSES (só nos testes) limita a lista: rodar a suíte não pode fechar um jogo aberto de verdade. */
const GAME_PROCESSES = process.env.VICE_STATION_TEST_GAME_PROCESSES?.split(',') ?? ['larp.exe', 'vodka-continued.exe', 'vodka.exe', 'vodka-native.exe', 'hustler.exe', 'clancy.exe', BOGDY_EXE, DELUXE_EXE, 'larp-znver5.exe', LMB_LAUNCHER, 'game_scarlett_master.exe'];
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

/** Procura o jogo aberto por fora do VIceStation (ou que continuou aberto após reiniciar o app). */
async function findRunningGame(): Promise<number | null> {
  try {
    const { stdout } = await execFileAsync('tasklist.exe', ['/FO', 'CSV', '/NH'], { windowsHide: true, timeout: 10000, maxBuffer: 8 * 1024 * 1024 });
    for (const line of stdout.split(/\r?\n/)) {
      const cols = line.split('","').map(c => c.replace(/^"|"$/g, ''));
      if (cols.length > 1 && GAME_PROCESSES.includes(cols[0].toLowerCase())) return Number(cols[1]) || null;
    }
  } catch (error) {
    log('warn', 'Não foi possível listar processos (tasklist):', error);
  }
  return null;
}

/** O jogo aberto por este VIceStation ainda está rodando? (o log dele passa por este processo) */
export const ownGameRunning = (): boolean => status.running && status.source === 'vice-station';

export async function getStatus(): Promise<GameStatus> {
  if (status.source === 'vice-station' && status.running) return status;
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
  const GRACE_MS = 8000;
  const current = await getStatus();
  if (!current.running) return { ok: true, message: T('O jogo não está aberto.') };
  stopRequested = current.source === 'vice-station';
  const images = GAME_PROCESSES.flatMap(name => ['/IM', name]);
  log('info', 'Parar o jogo: pedindo para fechar.');
  await execFileAsync('taskkill.exe', images, { windowsHide: true, timeout: 15000 }).catch(() => {});
  for (const end = Date.now() + GRACE_MS; Date.now() < end; await sleep(500)) {
    if (!(await findRunningGame())) break;
  }
  let forced = false;
  if (await findRunningGame()) {
    forced = true;
    log('warn', 'O jogo não fechou sozinho: forçando (taskkill /F /T).');
    await execFileAsync('taskkill.exe', ['/F', '/T', ...images], { windowsHide: true, timeout: 15000 }).catch(error => log('warn', 'taskkill /F:', error));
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
  }: {
    skipIntro?: boolean;
    ownedIds?: string[];
    nvidia?: boolean;
    host?: BogdyHost;
    gpu?: { vendor?: string | null; name?: string | null };
    compat?: boolean;
    /** O aviso de conquista do VIceStation vai aparecer (o do LMB, se houver, fica escondido). */
    ownToast?: boolean;
    /** Tamanho real do monitor em que o jogo vai abrir (resolução automática do Vodka Continued). */
    display?: { width: number; height: number } | null;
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
  let child: ReturnType<typeof spawn>;
  let scriptNote: string | null = null;
  let playLog: fs.WriteStream | null = null;
  let outLog: fs.WriteStream | null = null;
  let slab: SlabState | null = null;
  let vodkaExe = '';
  if (lmb) {
    const prepared = prepareLmbLaunch(larpDir, { profile, skipIntro, ownedIds, gpu, ownToast: ownToast && !compat });
    if (!prepared.ok) return prepared;
    log('info', `Iniciando o jogo pelo LARP More Better: ${LMB_LAUNCHER} --play em ${larpDir}`);
    child = spawn(prepared.exe, prepared.args, { cwd: larpDir, env: prepared.env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  } else if (bogdy) {
    const prepared = await prepareBogdyLaunch(larpDir, host);
    if (!prepared.ok) return prepared;
    scriptNote = prepared.note;
    const { exe, args, env } = bogdyCommand(larpDir, prepared.gameDir, profile, process.env, { skipIntro, ownedIds, host, dred: prepared.dred, compat, slabOff: prepared.slabOff });
    if (!deluxe) slab = { forcedOff: prepared.slabOff, asked: env.BOGDY_COPY_SLAB_REUSE };
    log('info', `Iniciando o jogo pelo VIctory Bogdy: ${BOGDY_EXE} ${args.join(' ')} em ${larpDir}`);
    fs.mkdirSync(larpPaths(larpDir).logsDir, { recursive: true });
    playLog = fs.createWriteStream(larpPaths(larpDir).playLog, { flags: 'w' });
    playLog.write(`VIceStation: ${new Date().toISOString()} ${BOGDY_EXE} ${args.join(' ')}\r\n`);
    outLog = fs.createWriteStream(path.join(larpPaths(larpDir).logsDir, 'play-out.log'), { flags: 'w' });
    child = spawn(exe, args, { cwd: larpDir, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  } else if (clancy) {
    const prepared = await prepareClancyLaunch(larpDir, nvidia);
    if (!prepared.ok) return prepared;
    scriptNote = prepared.note;
    const { exe, args, env } = clancyCommand(larpDir, prepared.gameDir, profile, process.env, skipIntro, ownedIds);
    log('info', `Iniciando o jogo pelo Clancy: clancy.exe ${args.join(' ')} em ${larpDir}`);
    fs.mkdirSync(larpPaths(larpDir).logsDir, { recursive: true });
    playLog = fs.createWriteStream(larpPaths(larpDir).playLog, { flags: 'w' });
    playLog.write(`VIceStation: ${new Date().toISOString()} clancy.exe ${args.join(' ')}\r\n`);
    outLog = fs.createWriteStream(path.join(larpPaths(larpDir).logsDir, 'play-out.log'), { flags: 'w' });
    child = spawn(exe, args, { cwd: larpDir, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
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
  const output: string[] = [];
  const tag = lmb ? `[${LMB_LAUNCHER}]` : bogdy ? `[${BOGDY_EXE}]` : clancy ? '[clancy.exe]' : vodka ? `[${vodkaExe}]` : '[launch.ps1]';
  const direct = vodka || clancy || bogdy || lmb;
  const collect = (prefix: string) => (chunk: Buffer) => {
    // Clancy e VIctory Bogdy: só o stderr vai para o play.log (o stdout fica no play-out.log), como nos launchers deles.
    if ((clancy || bogdy) && prefix === 'out') outLog?.write(chunk);
    else playLog?.write(chunk);
    for (const line of chunk.toString('utf8').split(/\r?\n/).filter(Boolean)) {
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
      log('error', 'Falha ao iniciar o PowerShell:', error);
      output.push(error.message);
      resolve(-1);
    });
    child.on('exit', code => {
      playLog?.end();
      outLog?.end();
      if (!deluxe || code !== 0) return resolve(code);
      void waitDeluxeGame(larpDir).then(gameCode => {
        const own = deluxeGameLog(larpDir, started);
        try {
          if (own) fs.appendFileSync(larpPaths(larpDir).playLog, fs.readFileSync(own));
        } catch (error) {
          log('warn', 'VIctory Bogdy DELUXE: log do jogo não copiado para o play.log:', error);
        }
        resolve(gameCode);
      });
    });
  });

  void exited.then(code => {
    const durationSec = Math.round((Date.now() - started) / 1000);
    const stoppedByUser = stopRequested;
    stopRequested = false;
    const tail = `${output.join('\n')}\n${logTailText(larpDir)}`;
    const exitKind = classifyExit(code, stoppedByUser, tail);
    if (bogdy && !deluxe) noteBogdyExit(larpDir, code, tail, stoppedByUser, { vendor: host.vendor, slab });
    log(exitKind === 'crash' ? 'warn' : 'info', `Jogo encerrado (${exitKind}): código ${code} após ${durationSec} s`);
    setStatus({ running: false, source: null, pid: null, startedAt: null, lastExit: { code, at: new Date().toISOString(), durationSec, stoppedByUser, exitKind, compat } });
  });

  const early = await Promise.race([exited, new Promise<'running'>(r => setTimeout(() => r('running'), EARLY_FAILURE_MS))]);
  if (early === 'running') return { ok: true, message: T('Jogo iniciado. A primeira execução de uma versão nova monta o cache de shaders e pode levar de 30 a 60 minutos na tela inicial.') + (scriptNote ? ` ${scriptNote}` : '') };
  if (early === 0) return { ok: true, message: lmb ? T('O {port} terminou sem erro.') : bogdy ? T('O VIctory Bogdy terminou sem erro.') : clancy ? T('O Clancy terminou sem erro.') : vodka ? T('O Vodka Continued terminou sem erro.') : T('O launch.ps1 terminou sem erro.') };
  const reason = output.filter(l => !/^\s*(At |No |\+|CategoryInfo|FullyQualifiedErrorId)/.test(l)).slice(-3).join(' ') || T('código {v0}', { v0: early });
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
    const block = nativeRendererBlock(gpuName, Number(os.release().split('.')[2]) || null);
    if (block === 'gpu') return { ok: false, message: T('O renderer nativo do Vodka Continued não roda nas Radeon RX 6000: ele trava ao abrir. Volte o Renderer para Normal em Ajustes do jogo.') };
    if (block === 'windows') return { ok: false, message: T('O renderer nativo do Vodka Continued precisa do Windows 11 24H2 (build 26100) ou mais novo. Volte o Renderer para Normal em Ajustes do jogo.') };
    if (!fs.existsSync(p.nativeExe)) return { ok: false, message: T('O renderer nativo (native\\vodka-native.exe) não está na pasta. Reinstale o Vodka Continued pela página Atualizações ou volte o Renderer para Normal.') };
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
