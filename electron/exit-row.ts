/**
 * "Sair do jogo" no menu de pausa, em todos os ports: o plugin VIceExit.asi (código em native/viceexit) entra na pasta de mods
 * do port e põe a linha abaixo de Configurações. Os textos vão num .ini ao lado, no idioma do VIceStation. Usa o mesmo ViceHook
 * do VIceMenu, mas não depende dele: cada um liga e desliga sozinho.
 *
 * Nada aqui impede o jogo de abrir: uma falha vira uma linha no registro.
 */
import fs from 'node:fs';
import path from 'node:path';
import { T } from './i18n';
import { log } from './logger';
import { viceMenuModsDir } from './vicemenu';

const ASI = 'VIceExit.asi';
const INI = 'VIceExit.ini';
const HOOK = 'ViceHook.dll';

/** Uma linha por texto, em UTF-8. O plugin recusa textos maiores que os do ViceHook (127, 500 e 63 bytes). */
export function exitRowIni(): string {
  const texts = {
    row: T('Sair do jogo'),
    heading: T('Sair do jogo?'),
    body: T('O que você fez depois do último save será perdido.'),
    yes: T('Sair'),
    no: T('Voltar'),
  };
  return Object.entries(texts).map(([k, v]) => `${k}=${v}\n`).join('');
}

const same = (a: string, b: string) => fs.existsSync(b) && fs.readFileSync(a).equals(fs.readFileSync(b));

/** Antes de abrir o jogo, depois do VIceMenu. `hook` é o ViceHook do VIceStation, para o port que ainda não tem nenhum. */
export function installExitRow(larpDir: string, source: string, hook: string): boolean {
  try {
    const mods = viceMenuModsDir(larpDir);
    fs.mkdirSync(mods, { recursive: true });
    const from = path.join(source, ASI);
    const to = path.join(mods, ASI);
    fs.writeFileSync(path.join(mods, INI), exitRowIni(), 'utf8');
    if (!fs.existsSync(path.join(mods, HOOK))) fs.copyFileSync(hook, path.join(mods, HOOK));
    if (!same(from, to)) {
      fs.copyFileSync(from, `${to}.new`);
      fs.renameSync(`${to}.new`, to);
    }
    return true;
  } catch (error) {
    log('warn', `"Sair do jogo" não entrou no menu de pausa em ${larpDir}:`, error instanceof Error ? error.message : error);
    return false;
  }
}

/** Antes do VIceMenu: é ele que tira o ViceHook quando nenhum plugin sobra. */
export function removeExitRow(larpDir: string): void {
  try {
    const mods = viceMenuModsDir(larpDir);
    for (const f of [ASI, INI]) fs.rmSync(path.join(mods, f), { force: true });
  } catch (error) {
    log('warn', `"Sair do jogo" não saiu de ${larpDir}:`, error instanceof Error ? error.message : error);
  }
}
