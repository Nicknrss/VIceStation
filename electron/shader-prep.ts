/**
 * O preparo dos shaders antes de abrir o jogo, com o andamento na tela do VIceStation.
 *
 * Quem prepara é o programa do próprio port, com o mesmo ambiente do jogo:
 *   Vodka Continued Legacy   vodka-continued.exe prepare-shaders "<jogo>" --console <console> [--pipelines]
 *   Vodka Continued Nativo   native\vodka-native.exe prepare "<jogo>" --hosted [--nvidia]
 *   Tequila                  tequila.exe prepare-shaders "<jogo>" [--pipelines | --native]
 *   Mandy                    leonida.exe first-start "<jogo>\game_scarlett_master.exe" (LEONIDA_NATIVE=1 no Nativo)
 * Todos escrevem "PROGRESS feito/total" no stdout, e o Mandy "@progress <etapa> feito total segundos". O Clancy Nativo tem o preparo dele (clancy-native.ts), o Suspect Nativo e o
 * Darner só preparam ao abrir (as linhas "step"), e os outros motores preparam dentro do jogo.
 *
 * O CNF não tem um programa de preparo: ver cnf-prep.ts.
 *
 * Um carimbo em cache\vicestation-shaders.json diz para o que o preparo serve. Limpar o cache apaga o carimbo junto.
 */
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { RenderMode } from '../shared/render-mode';
import type { GamePreparing, Profile, ShaderStatus } from '../shared/types';
import { larpPaths } from './larp';
import { mandyMode, mandyPrepareArgs, mandyProgress } from './mandy';
import { log } from './logger';
import { tequilaMode } from './tequila';
import { cnfAlreadyPlayed, type CnfPrep } from './cnf-prep';
import { cnfWithoutSaves } from './render-modes';
import { vodkaCompiled } from './vodka-stage';
import { isVodkaPort, readLauncherConfig, readLaunchOptions } from './vodka-bindings';

export interface PrepCard {
  name?: string | null;
  driver?: string | null;
}

/** O motor que dá para preparar antes de abrir; null nos ports que só preparam sozinhos. */
export function prepEngine(dir: string): RenderMode | null {
  const p = larpPaths(dir);
  if (p.port === 'tequila') return tequilaMode(dir);
  if (p.port === 'mandy') return mandyMode(dir);
  if (p.port === 'cnf') return cnfWithoutSaves(dir) ? null : 'native';
  if ((p.port === 'vodka' || p.port === 'vodka-rdna') && p.continued) return readLaunchOptions(dir).renderer === 'native' ? 'native' : 'legacy';
  return null;
}

/** Vale para o motor de sempre: rápido só traduz, completo também monta os pipelines. */
function prepMode(dir: string): string {
  if (larpPaths(dir).port === 'mandy') return 'full';
  if (larpPaths(dir).port !== 'tequila') return readLaunchOptions(dir).prepareMode;
  const launch = readLauncherConfig(dir).launch as Record<string, unknown> | undefined;
  return typeof launch?.prepareMode === 'string' ? launch.prepareMode : 'full';
}
const modeArgs = (mode: string) => (mode === 'fast' ? [] : mode === 'balanced' ? ['--prepare-mode', 'balanced'] : ['--pipelines']);

export function prepCommand(dir: string, gameDir: string, profile: Profile, play: { exe: string; env: NodeJS.ProcessEnv; args: string[] }): { exe: string; args: string[]; env: NodeJS.ProcessEnv } {
  const engine = prepEngine(dir);
  if (larpPaths(dir).port === 'mandy') return { ...play, args: mandyPrepareArgs(gameDir) };
  if (larpPaths(dir).port === 'tequila') return { ...play, args: ['prepare-shaders', gameDir, ...(engine === 'native' ? ['--native'] : modeArgs(prepMode(dir)))] };
  if (engine === 'native') return { ...play, args: ['prepare', gameDir, '--hosted', ...(play.args.includes('--nvidia') ? ['--nvidia'] : [])] };
  return { ...play, args: ['prepare-shaders', gameDir, '--console', profile === 'series-s' ? 'series-s' : 'series-x', ...modeArgs(prepMode(dir))] };
}

const mark = (file: string): string => {
  try {
    const s = fs.statSync(file);
    return `${s.size}-${Math.floor(s.mtimeMs / 1000)}`;
  } catch {
    return '0';
  }
};
const stampFile = (dir: string) => path.join(dir, 'cache', 'vicestation-shaders.json');
function readStamps(dir: string): Partial<Record<RenderMode, string>> {
  try {
    return JSON.parse(fs.readFileSync(stampFile(dir), 'utf8')) as Partial<Record<RenderMode, string>>;
  } catch {
    return {};
  }
}

function writeStamp(dir: string, engine: RenderMode, stamp: string): void {
  fs.mkdirSync(path.dirname(stampFile(dir)), { recursive: true });
  fs.writeFileSync(stampFile(dir), JSON.stringify({ ...readStamps(dir), [engine]: stamp }), 'utf8');
}

/** Para o que o preparo serve: esta versão do port, este jogo, esta placa e, no Legacy, também o driver, o console e o modo. */
export function prepStamp(dir: string, gameDir: string, profile: Profile, card: PrepCard): string {
  const p = larpPaths(dir);
  const native = prepEngine(dir) === 'native';
  const exe = native && isVodkaPort(p.port) ? p.nativeExe : p.larpExe;
  return [mark(exe), mark(path.join(gameDir, 'game_scarlett_master.exe')), card.name ?? '', ...(p.port === 'cnf' ? [card.driver ?? ''] : native ? [] : [card.driver ?? '', profile, prepMode(dir)])].join('|');
}

export function shadersReady(dir: string, gameDir: string, profile: Profile, card: PrepCard): boolean {
  const engine = prepEngine(dir);
  if (!engine) return false;
  const kept = readStamps(dir)[engine];
  // Quem já carregou a história nesta build tem tudo compilado, com ou sem o preparo daqui.
  if (!kept && larpPaths(dir).port === 'cnf') return cnfAlreadyPlayed(dir);
  // Nativo do Vodka Continued: o arquivo "current" é o que ele publica no fim. Sem ele, não há preparo, com ou sem carimbo;
  // com ele e sem carimbo, foi o launcher do port que preparou, e o próprio motor confere ao abrir.
  if (engine === 'native' && isVodkaPort(larpPaths(dir).port)) {
    if (!fs.existsSync(path.join(dir, 'cache', 'native', 'current'))) return false;
    if (!kept) return true;
  }
  return kept === prepStamp(dir, gameDir, profile, card);
}

/** O nativo do Vodka Continued: a primeira etapa é a daqui; as outras são feitas na abertura (vodka-stage.ts). */
export const isVodkaNative = (dir: string): boolean => prepEngine(dir) === 'native' && isVodkaPort(larpPaths(dir).port);

/** Como este port prepara os shaders, para a tela. */
export function shaderStatus(dir: string, gameDir: string | null, profile: Profile, card: PrepCard): ShaderStatus {
  const p = larpPaths(dir);
  const engine = prepEngine(dir);
  if (engine) return { how: 'before', ready: !!gameDir && shadersReady(dir, gameDir, profile, card) && (!isVodkaNative(dir) || vodkaCompiled(dir, card.driver)), port: p.port };
  return { how: p.port === 'darner' || (p.port === 'suspect' && p.mode === 'native') ? 'opening' : 'ingame', ready: false, port: p.port };
}

/** "PROGRESS 64/129", com ou sem "(step 1 of 2)" depois. */
export function prepProgress(line: string): { step: number; steps: number; done: number } | null {
  const mandy = mandyProgress(line);
  if (mandy) return mandy;
  const m = /^\s*PROGRESS (\d+)\/(\d+)\b/.exec(line);
  if (!m || !Number(m[2])) return null;
  const s = /\(step (\d+) of (\d+)\)/.exec(line);
  return { step: s ? Number(s[1]) : 1, steps: s ? Number(s[2]) : 1, done: Math.min(1, Number(m[1]) / Number(m[2])) };
}

export type PrepEnd = 'done' | 'skip' | 'cancel' | 'failed';
/** O programa do port está preparando, com o nome do jogo: não é o jogo aberto. */
export const prepRunning = (): boolean => !!current || !!cnf;
let cnf: { prep: CnfPrep; asked: 'skip' | 'cancel' | null } | null = null;

/** O preparo do CNF: o andamento vem dele, e o carimbo é o mesmo dos outros. */
export async function trackCnfPrep(dir: string, stamp: string, prep: CnfPrep): Promise<{ end: PrepEnd; why: string }> {
  cnf = { prep, asked: null };
  try {
    const r = await prep.done;
    if (r.ok) writeStamp(dir, 'native', stamp);
    log(r.ok || cnf.asked ? 'info' : 'warn', `CNF: preparo ${r.ok ? 'pronto' : cnf.asked ? `interrompido (${cnf.asked})` : `não terminou: ${r.why}`}.`);
    return { end: cnf.asked ?? (r.ok ? 'done' : 'failed'), why: r.why };
  } finally {
    cnf = null;
  }
}
let current: { child: ChildProcess; asked: 'skip' | 'cancel' | null } | null = null;

/** Para o preparo em andamento. O que já ficou pronto está no cache do port e serve da próxima vez. */
export function stopShaderPrep(how: 'skip' | 'cancel'): boolean {
  if (cnf) {
    cnf.asked = how;
    cnf.prep.stop();
    return true;
  }
  if (!current?.child.pid) return false;
  current.asked = how;
  // O programa abre outros para trabalhar: param todos, e só os deste preparo.
  execFile('taskkill.exe', ['/F', '/T', '/PID', String(current.child.pid)], { windowsHide: true }, () => undefined);
  return true;
}

export async function runShaderPrep(
  dir: string,
  o: { command: { exe: string; args: string[]; env: NodeJS.ProcessEnv }; stamp: string; onProgress(p: GamePreparing): void },
): Promise<{ end: PrepEnd; why: string }> {
  const engine = prepEngine(dir)!;
  const { logsDir } = larpPaths(dir);
  fs.mkdirSync(logsDir, { recursive: true });
  const out = fs.createWriteStream(path.join(logsDir, 'prepare.log'), { flags: 'w' });
  const last: string[] = [];
  let found = true;
  log('info', `Preparando os shaders: ${path.basename(o.command.exe)} ${o.command.args.join(' ')}`);
  o.onProgress({ step: 1, steps: 1, done: null });
  const code = await new Promise<number | null>(resolve => {
    const child = spawn(o.command.exe, o.command.args, { cwd: dir, env: o.command.env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    current = { child, asked: null };
    const reader = () => {
      let rest = '';
      return (chunk: Buffer) => {
        out.write(chunk);
        const lines = (rest + chunk.toString('utf8')).split(/\r?\n|\r/);
        rest = lines.pop() ?? '';
        for (const line of lines) {
          const p = prepProgress(line);
          if (p) o.onProgress(p);
          else if (line.trim()) {
            if (/no shader containers found/i.test(line)) found = false;
            last.push(line.trim());
            if (last.length > 20) last.shift();
          }
        }
      };
    };
    child.stdout?.on('data', reader());
    child.stderr?.on('data', reader());
    child.once('error', error => {
      last.push(error.message);
      resolve(-1);
    });
    child.once('close', resolve);
  });
  const asked = current?.asked ?? null;
  current = null;
  out.end();
  const why = last.at(-1) ?? `${code}`;
  if (asked) {
    log('info', `Preparo dos shaders interrompido pelo usuário (${asked}).`);
    return { end: asked, why };
  }
  if (code !== 0 || !found) {
    log('warn', `Preparo dos shaders não terminou (código ${code}): ${last.slice(-4).join(' | ')}`);
    return { end: 'failed', why };
  }
  writeStamp(dir, engine, o.stamp);
  log('info', 'Shaders preparados.');
  return { end: 'done', why };
}
