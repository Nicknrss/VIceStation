/**
 * Darner (git.gtahub.st/TrustNo1/Darner, 2026.12.30): um .exe só, para qualquer placa com mesh shaders, e só com o motor
 * nativo (o autor tirou o "Classic" na 2026.12.25). Ele cria o jogo em native\ na primeira abertura:
 *   darner.exe run "<jogo>\game_scarlett_master.exe" --execute --console series-x|series-s
 *   DARNER_HOME = pasta do port; o jogo é native\darner.exe (native-game.ts)
 *   Bibliotecas da NVIDIA, AMD e Intel: "darner.exe get-dlss|get-fsr|get-xess", que as baixa e confere.
 *
 * As variáveis DARNER_* herdadas do sistema são tiradas.
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import type { BogdyLaunchOptions, PortComponent, Profile } from '../shared/types';
import { T } from './i18n';
import { larpPaths } from './larp';
import { log } from './logger';
import { defaultVodkaBindings, formatVodkaBindings, readVodkaBindings } from './vodka-bindings';

const execFileAsync = promisify(execFile);
const GAME_EXE = 'game_scarlett_master.exe';
export const DARNER_LAUNCH_FILE = 'vicestation-darner.json';
/** O que passa de uma versão para a seguinte, além de data\ e game-dir.txt. A native\ não: o motor a refaz. */
export const DARNER_KEEP = [DARNER_LAUNCH_FILE, 'bindings.ini', 'mods', 'nvidia-sdk', 'amd-fidelityfx', 'intel-xess', 'screenshots'];
/** A classe da janela "Preparing shaders" dele, que o VIceStation esconde enquanto mostra o andamento. */
export const DARNER_WINDOW = 'DarnerPreload';

const PARTS = {
  DLSS: { command: 'get-dlss', dir: 'nvidia-sdk' },
  FSR: { command: 'get-fsr', dir: 'amd-fidelityfx' },
  XeSS: { command: 'get-xess', dir: 'intel-xess' },
} as const;
type Part = keyof typeof PARTS;
const partsFor = (vendor: string | null | undefined): Part[] => [...(vendor === 'NVIDIA' ? (['DLSS'] as const) : []), 'FSR', ...(vendor === 'Intel' ? (['XeSS'] as const) : [])];
const hasPart = (dir: string, id: Part): boolean => {
  try {
    // Só o "declined" (a pergunta recusada) não é o componente.
    return fs.readdirSync(path.join(dir, PARTS[id].dir)).some(n => n !== 'declined');
  } catch {
    return false;
  }
};
/** Todos opcionais: sem eles o jogo abre, só sem aquele upscaler. */
export const darnerComponents = (dir: string, vendor: string | null | undefined): PortComponent[] => partsFor(vendor).map(id => ({ id, ok: hasPart(dir, id), optional: true }));

const environment = (dir: string, env: NodeJS.ProcessEnv): NodeJS.ProcessEnv => ({
  ...Object.fromEntries(Object.entries(env).filter(([k]) => !/^DARNER_/i.test(k))),
  DARNER_HOME: dir,
  DARNER_DATA_DIR: path.join(dir, 'data'),
  DARNER_CACHE_DIR: path.join(dir, 'cache'),
  DARNER_UPDATE_CHECK: '0',
  // O shader heap da NVIDIA é gravado pelo Diagnóstico, sem o pedido de administrador no meio da abertura.
  DARNER_NV_HEAP_OFFER: '0',
});

/** Baixa o que falta, pelo próprio Darner. Devolve o aviso de cada um que não veio. */
export async function installDarnerParts(dir: string, vendor: string | null | undefined, signal?: AbortSignal): Promise<string[]> {
  if (process.env.VICE_STATION_TEST_DARNER_RUNTIMES === 'skip') return [];
  const notes: string[] = [];
  for (const id of partsFor(vendor)) {
    if (hasPart(dir, id)) continue;
    try {
      log('info', `Darner: baixando ${id} (${PARTS[id].command}).`);
      await execFileAsync(larpPaths(dir).larpExe, [PARTS[id].command], { cwd: dir, windowsHide: true, timeout: 15 * 60000, maxBuffer: 8 * 1024 * 1024, signal, env: environment(dir, process.env) });
    } catch (error) {
      if (signal?.aborted) throw error;
      log('warn', `Darner: ${PARTS[id].command} falhou:`, error);
      notes.push(T('O componente {v0} do {port} não foi baixado; o jogo abre sem ele.', { v0: id, port: 'Darner' }));
    }
  }
  return notes;
}

/** Só os mods: o orçamento de streaming é do motor antigo, que o Darner não tem mais. */
export function readDarnerLaunch(dir: string): BogdyLaunchOptions {
  let mods = true;
  try {
    mods = (JSON.parse(fs.readFileSync(path.join(dir, DARNER_LAUNCH_FILE), 'utf8')) as { mods?: boolean }).mods !== false;
  } catch {
    /* sem escolhas: os padrões */
  }
  return { streamBudget: null, mods, amdTuning: false, extra: '' };
}
export function writeDarnerLaunch(dir: string, patch: unknown): BogdyLaunchOptions {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw new Error(T('Ajustes inválidos.'));
  for (const [k, v] of Object.entries(patch)) {
    if (k !== 'mods' || typeof v !== 'boolean') throw new Error(T('Valor inválido para {v0}.', { v0: k }));
    fs.writeFileSync(path.join(dir, DARNER_LAUNCH_FILE), JSON.stringify({ mods: v }), 'utf8');
  }
  return readDarnerLaunch(dir);
}

export function darnerCommand(dir: string, gameDir: string, o: { profile: Profile; skipIntro: boolean; ownedIds: string[]; language?: string }, env: NodeJS.ProcessEnv = process.env): { exe: string; args: string[]; env: NodeJS.ProcessEnv } {
  const out = environment(dir, env);
  out.DARNER_GAME_DIR = gameDir;
  // Teclado e mouse vêm desligados nele. As teclas ficam num bindings.ini, no formato do VODKA, que a página Controles edita.
  const bindings = path.join(dir, 'bindings.ini');
  if (!fs.existsSync(bindings)) fs.writeFileSync(bindings, formatVodkaBindings(defaultVodkaBindings(false)), 'utf8');
  out.DARNER_MNK = readVodkaBindings(bindings).state.enabled ? '1' : '0';
  out.DARNER_MNK_BINDINGS = bindings;
  if (!readDarnerLaunch(dir).mods) out.DARNER_NO_MODS = '1';
  if (o.skipIntro) out.DARNER_SKIP_INTRO = '1';
  if (o.ownedIds.length) out.DARNER_DLC_OWNED = o.ownedIds.join(',');
  if (o.language) out.DARNER_LANGUAGE = o.language;
  return { exe: larpPaths(dir).larpExe, args: ['run', path.join(gameDir, GAME_EXE), '--execute', '--console', o.profile === 'series-s' ? 'series-s' : 'series-x'], env: out };
}

/** Uma linha "step <n> <total> <nome> <feito> <de> [<feitos> <de quantos>]" do preparo. */
export function darnerStep(line: string): { step: number; steps: number; done: number; of: number } | null {
  const m = /^step (\d+) (\d+) \S+ (\d+) (\d+)(?: \d+ \d+)?\s*$/.exec(line.trim());
  return m ? { step: Number(m[1]), steps: Number(m[2]), done: Number(m[3]), of: Number(m[4]) } : null;
}
