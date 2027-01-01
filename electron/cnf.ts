/**
 * CNF: um port nativo que não tem página de releases. O pacote (cnf-<commit>.7z) traz tudo, para qualquer placa:
 *   bin\cnf.exe "<jogo>\game_scarlett_master.exe" [argumentos do jogo]
 *   CNF_LOG_DIR = onde ele grava os próprios logs
 *
 * Ajustes, controles, importação de saves e o perfil do console ficam no menu do jogo (F11). Os dados ficam em
 * %LOCALAPPDATA%\cnf, os mesmos para toda build do CNF neste PC: trocar de build não move saves. O formato dos saves é
 * outro (GameSave + PersistentLocalStorage), e por isso não passam entre ele e os outros ports.
 *
 * As variáveis CNF_* herdadas do sistema são tiradas.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { larpPaths } from './larp';

const GAME_EXE = 'game_scarlett_master.exe';

/** Onde o CNF guarda os dados. Ele mesmo pergunta ao Windows, e a variável LOCALAPPDATA não muda isso. */
export const cnfDataDir = (): string => process.env.VICE_STATION_TEST_CNF_DATA ?? path.join(process.env.LOCALAPPDATA ?? path.join(os.homedir(), 'AppData', 'Local'), 'cnf');

/** O que é do jogador lá dentro. O resto são caches, que passam de 20 GB e o jogo refaz. */
export const CNF_USER_PARTS = ['GameSave', 'PersistentLocalStorage', 'settings.ini'];

/** A pasta do jogo, no game-dir.txt do VIceStation e no arquivo que o configure.cmd do CNF usa (vale também para o launch.cmd dele). */
export function configureCnfGameDir(dir: string, gameDir: string): void {
  fs.writeFileSync(larpPaths(dir).gameDirTxt, gameDir, 'utf8');
  fs.mkdirSync(cnfDataDir(), { recursive: true });
  fs.writeFileSync(path.join(cnfDataDir(), 'game.txt'), `${path.join(gameDir, GAME_EXE)}\r\n`, 'utf8');
}

export function cnfCommand(dir: string, gameDir: string, o: { skipIntro: boolean }, env: NodeJS.ProcessEnv = process.env): { exe: string; args: string[]; env: NodeJS.ProcessEnv } {
  const p = larpPaths(dir);
  return {
    exe: p.larpExe,
    args: [path.join(gameDir, GAME_EXE), ...(o.skipIntro ? ['-skipToIIS'] : [])],
    env: { ...Object.fromEntries(Object.entries(env).filter(([k]) => !/^CNF_/i.test(k))), CNF_LOG_DIR: p.logsDir },
  };
}
