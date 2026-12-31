/**
 * O motor nativo do Clancy (3.0 em diante), como o Clancy Launcher o usa (apps/clancy-launcher/src/engine.rs).
 *
 * O pacote traz os dois motores na mesma pasta; `engine` no launcher.ini escolhe (native ou normal):
 *   normal (Legacy)   bin\clancy.exe roda o programa do console por um tradutor
 *   native            bin\native\clancy-game.exe, montado neste PC a partir dos arquivos do jogo
 *
 * Preparo, uma vez por versão, jogo e placa, antes de abrir:
 *   1. clancy-native.exe setup "<jogo>" <progresso> <carimbo> <versão>   monta o programa e as imagens (uns 3 GB livres)
 *   2. clancy-native.exe compile <progresso>                             prepara os gráficos; dá para pular
 * O andamento sai em data\logs\prepare-progress.txt; um arquivo prepare-stop ali pede para parar. Se a etapa 1 não
 * terminar (placa, espaço ou pedido do jogador), o jogo abre no Legacy desta vez, com o motivo.
 *
 * Os ajustes e os saves são os mesmos arquivos nos dois motores.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { RenderMode } from '../shared/render-mode';
import type { GamePreparing } from '../shared/types';
import { clancyCommand, readClancyIni, writeClancyIni } from './clancy';
import { T } from './i18n';
import { larpPaths } from './larp';
import { log } from './logger';

export const CLANCY_GAME_EXE = 'clancy-game.exe';
const MAKER = 'clancy-native.exe';
const LIBRARY = 'clancy_native.dll';
const folderOf = (dir: string) => path.join(dir, 'bin', 'native');
export const clancyNativeExe = (dir: string) => path.join(folderOf(dir), CLANCY_GAME_EXE);

/** Esta versão traz o motor nativo? */
export const clancyHasNative = (dir: string): boolean => [MAKER, LIBRARY, 'render.pipelines'].every(f => fs.existsSync(path.join(folderOf(dir), f)));

/** O motor em uso; null nas versões de um motor só. Sem escolha gravada, vale o de sempre. */
export function clancyMode(dir: string): RenderMode | null {
  if (!clancyHasNative(dir)) return null;
  return readClancyIni(dir).engine === 'native' ? 'native' : 'legacy';
}

export async function setClancyMode(dir: string, mode: RenderMode): Promise<void> {
  if (mode === 'native' && !clancyHasNative(dir)) throw new Error(T('Esta versão do Clancy não traz o motor nativo. Atualize o Clancy pela página Atualizações.'));
  await writeClancyIni(dir, { engine: mode === 'native' ? 'native' : 'normal' });
}

const fileMark = (file: string): string => {
  try {
    const s = fs.statSync(file);
    return `${s.size}-${Math.floor(s.mtimeMs / 1000)}`;
  } catch {
    return '0-0';
  }
};
const readText = (file: string): string => {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return '';
  }
};

/** Para o que o preparo serve: esta versão, estes arquivos, este jogo e (depois de um tab) esta placa. */
export function clancyStamp(dir: string, gameExe: string, version: string, card: string): string {
  const f = folderOf(dir);
  return `${version} ${fileMark(path.join(f, LIBRARY))} ${fileMark(path.join(f, MAKER))} ${fileMark(gameExe)}\t${card.trim()}`;
}
function sameStamp(kept: string, now: string): boolean {
  const [k, kCard] = kept.trimEnd().split('\t');
  const [n, nCard] = now.split('\t');
  return !!k && k === n && (!nCard || kCard === nCard);
}
export function clancyNativeReady(dir: string, stamp: string): boolean {
  const f = folderOf(dir);
  return fs.existsSync(path.join(f, CLANCY_GAME_EXE)) && fs.existsSync(path.join(f, 'render.pack')) && !fs.existsSync(path.join(f, 'render.pack.damaged')) && sameStamp(readText(path.join(f, 'ready.txt')), stamp);
}

/** "made\t10\ntotal\t40\nphase\tcompiling" → 0,25. Sem contagem (ainda listando), null. */
export function clancyProgress(text: string): number | null {
  const v = Object.fromEntries(text.split(/\r?\n/).map(l => l.split('\t')).filter(p => p.length === 2)) as Record<string, string>;
  const [made, total] = [Number(v.made), Number(v.total)];
  return v.phase === 'listing' || !(total > 0) || !(made >= 0) ? null : Math.min(1, made / total);
}

/** Por que a etapa 1 recusou, nas palavras do próprio motor. */
export function clancyRefusal(text: string): { kind: string; why: string } | null {
  const line = text.split(/\r?\n/).reverse().find(l => l.startsWith('refused\t'));
  const [, kind, ...why] = line?.split('\t') ?? [];
  return kind ? { kind, why: why.join(' ').trim() } : null;
}

/** O ambiente do jogo nativo, a partir do que o clancy.exe receberia (engine.rs › command). */
export function clancyNativeCommand(dir: string, base: { args: string[]; env: NodeJS.ProcessEnv }): { exe: string; args: string[]; env: NodeJS.ProcessEnv } {
  const env = { ...base.env };
  for (const k of ['CLANCY_SHADER_REPLACE', 'CLANCY_PIPELINES_ALL', 'CLANCY_PIPELINE_WAIT_MS', 'CLANCY_WEATHER_FIX']) delete env[k];
  for (const [from, to] of [['CLANCY_AUDIO_LOCK', 'CLANCY_AUDIO_HEAP_LOCK'], ['CLANCY_SHADER_THREADS', 'CLANCY_PRELOAD_JOBS']]) {
    if (env[from] !== undefined) env[to] ??= env[from];
    delete env[from];
  }
  const set = (k: string, v: string) => (env[k] ??= v);
  const after = (flag: string) => (base.args.includes(flag) ? base.args[base.args.indexOf(flag) + 1] : null);
  set('CLANCY_CONSOLE', after('--console') ?? 'series-x');
  set('CLANCY_HOME', dir);
  set('CLANCY_LOG_FILE', path.join(larpPaths(dir).logsDir, 'native.log'));
  set('CLANCY_CONTROLS_INI', path.join(dir, 'bin', 'controls.ini'));
  const budget = after('--stream-budget');
  if (budget) set('CLANCY_STREAM_BUDGET_MB', budget);
  if (readClancyIni(dir).vsync === 'on') set('CLANCY_NO_TEARING', '1');
  return { exe: clancyNativeExe(dir), args: [], env };
}

/** Os dois preparos feitos para esta versão, este jogo, esta placa e este driver. */
export function clancyPrepared(dir: string, gameDir: string, version: string, card: { name?: string | null; driver?: string | null }): boolean {
  const exe = path.join(gameDir, 'game_scarlett_master.exe');
  return clancyNativeReady(dir, clancyStamp(dir, exe, version, card.name ?? '')) && sameStamp(readText(path.join(folderOf(dir), 'compiled.txt')), clancyStamp(dir, exe, version, `${card.name ?? ''} / ${card.driver ?? ''}`));
}

let stopFile: string | null = null;
/** "Pular": pede ao preparo que guarde o que já fez e saia. */
export function skipClancyPreparing(): boolean {
  if (!stopFile) return false;
  fs.writeFileSync(stopFile, '');
  return true;
}

/** Deixa o motor nativo pronto. `fallback` é o motivo quando o jogo precisa abrir no Legacy desta vez. */
export async function prepareClancyNative(
  dir: string,
  o: { gameDir: string; version: string; card: string; driver: string; onProgress(p: GamePreparing | null): void },
): Promise<{ fallback: string | null }> {
  const folder = folderOf(dir);
  const told = path.join(dir, 'data', 'logs');
  const { logsDir } = larpPaths(dir);
  const gameExe = path.join(o.gameDir, 'game_scarlett_master.exe');
  const stamp = clancyStamp(dir, gameExe, o.version, o.card);
  const compiledStamp = clancyStamp(dir, gameExe, o.version, `${o.card} / ${o.driver}`);
  const compiled = () => sameStamp(readText(path.join(folder, 'compiled.txt')), compiledStamp);
  if (clancyNativeReady(dir, stamp) && compiled()) return { fallback: null };
  fs.mkdirSync(told, { recursive: true });
  fs.mkdirSync(logsDir, { recursive: true });

  const run = (step: 1 | 2, args: string[], env: NodeJS.ProcessEnv, logName: string) =>
    new Promise<{ code: number | null; skipped: boolean }>(resolve => {
      const progress = path.join(told, 'prepare-progress.txt');
      const stop = path.join(told, 'prepare-stop');
      for (const f of [progress, stop]) fs.rmSync(f, { force: true });
      const out = fs.openSync(path.join(logsDir, logName), 'w');
      // stdin aberto: se o VIceStation fechar, a etapa 2 termina junto, como no launcher do Clancy.
      const child = spawn(path.join(folder, MAKER), args, { cwd: folder, env, windowsHide: true, stdio: ['pipe', out, out] });
      stopFile = stop;
      const tell = () => o.onProgress({ step, steps: 2, done: clancyProgress(readText(progress)) });
      tell();
      const timer = setInterval(tell, 1000);
      const end = (code: number | null) => {
        clearInterval(timer);
        fs.closeSync(out);
        const skipped = fs.existsSync(stop);
        stopFile = null;
        for (const f of [progress, stop]) fs.rmSync(f, { force: true });
        resolve({ code, skipped });
      };
      child.once('error', error => {
        log('error', 'Clancy nativo: o preparo não abriu:', error);
        end(-1);
      });
      child.once('exit', end);
    });
  const clean: NodeJS.ProcessEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.toUpperCase().startsWith('CLANCY_')));

  try {
    if (!clancyNativeReady(dir, stamp)) {
      log('info', `Clancy nativo: preparando a partir de ${o.gameDir} (etapa 1 de 2).`);
      const r = await run(1, ['setup', gameExe, told, stamp, o.version], clean, 'native-setup.log');
      if (r.skipped) return { fallback: T('O preparo do motor nativo foi interrompido; o jogo abriu no Legacy desta vez.') };
      if (r.code !== 0 || !clancyNativeReady(dir, stamp)) {
        const why = clancyRefusal(readText(path.join(logsDir, 'native-setup.log')))?.why || 'logs\\native-setup.log';
        log('warn', `Clancy nativo não preparado (código ${r.code}): ${why}`);
        return { fallback: T('O motor nativo do Clancy não pôde ser preparado, e o jogo abriu no Legacy: {v0}', { v0: why }) };
      }
    }
    if (!compiled()) {
      log('info', 'Clancy nativo: preparando os gráficos (etapa 2 de 2).');
      const env = clancyNativeCommand(dir, clancyCommand(dir, o.gameDir, 'series-x', process.env, true, [])).env;
      const r = await run(2, ['compile', told], env, 'native-compile.log');
      if (r.code === 0 && !r.skipped) fs.writeFileSync(path.join(folder, 'compiled.txt'), compiledStamp);
      else log('warn', `Clancy nativo: gráficos incompletos (código ${r.code}${r.skipped ? ', pulado' : ''}); o jogo prepara o resto ao rodar.`);
    }
    return { fallback: null };
  } finally {
    o.onProgress(null);
  }
}
