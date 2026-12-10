/**
 * Configuração e inicialização real do jogo através dos scripts oficiais do LARP City.
 *
 *   configure → powershell -File bin\configure.ps1 -GameDir "<pasta do jogo>"   (grava game-dir.txt)
 *   iniciar   → powershell -File bin\launch.ps1 [-SeriesS]                       (larp.exe run "<exe>" --execute)
 *
 * O launch.ps1 lê game-dir.txt e options.ini a cada inicialização e grava logs\play.log na pasta do LARP.
 */
import { spawn, execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';
import type { GameStatus, LaunchResult, Profile } from '../shared/types';
import { launchScriptFor, PS_WILDCARD } from './controls';
import fs from 'node:fs';
import { larpPaths } from './larp';
import { log } from './logger';

import { T } from './i18n';
const execFileAsync = promisify(execFile);
const PS_ARGS = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File'];
const GAME_PROCESSES = ['larp.exe', 'game_scarlett_master.exe'];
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

export async function getStatus(): Promise<GameStatus> {
  if (status.source === 'vice-station' && status.running) return status;
  const pid = await findRunningGame();
  if (pid && !status.running) setStatus({ running: true, source: 'external', pid, startedAt: null });
  else if (!pid && status.running && status.source === 'external') setStatus({ running: false, source: null, pid: null });
  return status;
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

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

export async function configureGameDir(larpDir: string, gameDir: string): Promise<LaunchResult> {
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
    return { ok: true, message: T('Pasta do jogo registrada no LARP: {v0}', { v0: gameDir }) };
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
    return { ok: true, message: T('Pasta do jogo registrada no LARP: {v0}', { v0: gameDir }) };
  } catch (error) {
    const e = error as { stderr?: string; message?: string };
    const detail = (e.stderr || e.message || String(error)).trim();
    log('error', 'configure.ps1 falhou:', detail);
    return { ok: false, message: T('O configure.ps1 do LARP falhou: {v0}', { v0: detail.split(/\r?\n/)[0] }) };
  }
}

export async function launch(larpDir: string, profile: Profile): Promise<LaunchResult> {
  const current = await getStatus();
  if (current.running) {
    return { ok: false, message: current.source === 'external' ? T('O jogo já está aberto (iniciado fora do VIceStation).') : T('O jogo já está em execução.') };
  }
  const { script, note: scriptNote } = await launchScriptFor(larpDir);
  const args = [...PS_ARGS, script, ...(profile === 'series-s' ? ['-SeriesS'] : [])];
  log('info', `Iniciando o jogo: ${path.basename(script)} ${profile === 'series-s' ? '-SeriesS' : ''} em ${larpDir}`);

  const child = spawn('powershell.exe', args, { cwd: larpDir, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  const started = Date.now();
  const output: string[] = [];
  const collect = (prefix: string) => (chunk: Buffer) => {
    for (const line of chunk.toString('utf8').split(/\r?\n/).filter(Boolean)) {
      output.push(line);
      log(prefix === 'err' ? 'warn' : 'info', `[launch.ps1] ${line}`);
    }
  };
  child.stdout.on('data', collect('out'));
  child.stderr.on('data', collect('err'));

  setStatus({ running: true, source: 'vice-station', pid: child.pid ?? null, startedAt: new Date(started).toISOString() });

  const exited = new Promise<number | null>(resolve => {
    child.on('error', error => {
      log('error', 'Falha ao iniciar o PowerShell:', error);
      output.push(error.message);
      resolve(-1);
    });
    child.on('exit', code => resolve(code));
  });

  void exited.then(code => {
    const durationSec = Math.round((Date.now() - started) / 1000);
    const stoppedByUser = stopRequested;
    stopRequested = false;
    log(code === 0 || stoppedByUser ? 'info' : 'warn', `Jogo encerrado: código ${code} após ${durationSec} s${stoppedByUser ? ' (parado pelo usuário)' : ''}`);
    setStatus({ running: false, source: null, pid: null, startedAt: null, lastExit: { code, at: new Date().toISOString(), durationSec, stoppedByUser } });
  });

  const early = await Promise.race([exited, new Promise<'running'>(r => setTimeout(() => r('running'), EARLY_FAILURE_MS))]);
  if (early === 'running') return { ok: true, message: T('Jogo iniciado. A primeira execução de uma versão nova monta o cache de shaders e pode levar de 30 a 60 minutos na tela inicial.') + (scriptNote ? ` ${scriptNote}` : '') };
  if (early === 0) return { ok: true, message: T('O launch.ps1 terminou sem erro.') };
  const reason = output.filter(l => !/^\s*(At |No |\+|CategoryInfo|FullyQualifiedErrorId)/.test(l)).slice(-3).join(' ') || T('código {v0}', { v0: early });
  return { ok: false, message: T('O LARP não iniciou: {v0}', { v0: reason }) };
}
