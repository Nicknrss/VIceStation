/**
 * Seleção e verificação básica do executável do jogo (Game_Scarlett_Master.exe).
 * A verificação confirma nome, caminho real, tipo e tamanho mínimo; não comprova licença nem integridade.
 */
import { dialog, type BrowserWindow } from 'electron';
import fs from 'node:fs/promises';
import path from 'node:path';
import { GAME_EXE, type ExeResult } from '../shared/types';
import { log } from './logger';

import { T } from './i18n';
const sameName = (p: string) => path.basename(p).toLowerCase() === GAME_EXE.toLowerCase();

export async function chooseGameExe(win: BrowserWindow | null, currentPath: string | null): Promise<ExeResult | null> {
  // Gancho exclusivo dos testes automatizados: o diálogo nativo não pode ser controlado pelo Playwright.
  if (process.env.VICE_STATION_TEST_PICK_EXE) return inspectGameExe(process.env.VICE_STATION_TEST_PICK_EXE);
  const options: Electron.OpenDialogOptions = {
    title: `Selecione ${GAME_EXE}`,
    properties: ['openFile'],
    filters: [{ name: GAME_EXE, extensions: ['exe'] }],
    defaultPath: currentPath ? path.dirname(currentPath) : undefined,
  };
  const result = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options);
  if (result.canceled || !result.filePaths[0]) return null;
  return inspectGameExe(result.filePaths[0]);
}

export async function inspectGameExe(exePath: unknown): Promise<ExeResult> {
  if (typeof exePath !== 'string' || !path.isAbsolute(exePath)) return { ok: false, message: T('Caminho do executável inválido.') };
  if (!sameName(exePath)) return { ok: false, path: exePath, message: `Arquivo incorreto. Selecione exatamente ${GAME_EXE}.` };
  try {
    const canonical = await fs.realpath(exePath);
    const stat = await fs.stat(canonical);
    if (!stat.isFile() || stat.size < 1024) return { ok: false, path: canonical, message: T('O arquivo não parece ser um executável válido ou está vazio.') };
    if (!sameName(canonical)) return { ok: false, path: canonical, message: T('O caminho real do arquivo não corresponde ao executável esperado.') };
    log('info', 'Executável verificado:', canonical, `${stat.size} bytes`);
    return {
      ok: true,
      path: canonical,
      size: stat.size,
      message: T('{v0} localizado. Nome, caminho e existência foram verificados; a integridade completa não é validada.', { v0: GAME_EXE }),
    };
  } catch (error) {
    log('warn', 'Falha ao verificar executável:', exePath, error);
    return { ok: false, path: exePath, message: T('Não foi possível acessar o executável selecionado.') };
  }
}
