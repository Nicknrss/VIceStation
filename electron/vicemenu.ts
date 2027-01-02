/**
 * VIceMenu em todos os ports: instala o menu na pasta de mods do port, mantém o mesmo atalho do controle em
 * todos e lê a situação dele no jogo. O menu é um plugin do ViceHook: os ports carregam a pasta de mods sozinhos,
 * sem injetor. Arquivos em assets/vicemenu; o código é um projeto à parte.
 *
 * No VIctory Bogdy ele toma o lugar do BogdyMenu que vem com o port: o original fica guardado ao lado (.off) e o
 * que o jogador salvou nele (roupas, ajustes, pontos de restauração) é copiado uma vez.
 *
 * Nada aqui impede o jogo de abrir: uma falha vira um aviso com o motivo.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { normalizeViceMenuPad, VICEMENU_DEFAULT_PAD, type ViceMenuProblem, type ViceMenuState } from '../shared/vicemenu';
import { readBogdyLaunch } from './bogdy';
import { readClancyLaunch } from './clancy';
import { editionsExeDir } from './editions';
import { larpPaths } from './larp';
import { readLmbLaunch } from './lmb';
import { readSuspectLaunch } from './suspect';
import { readTequilaLaunch } from './tequila';
import { readMandyLaunch } from './mandy';
import { readDarnerLaunch } from './darner';
import { isVodkaPort, readLaunchOptions } from './vodka-bindings';

const ASI = 'VIceMenu.asi';
const HOOK = 'ViceHook.dll';
const DATA = 'VIceMenu';
const ORIGINAL = 'BogdyMenu';
/** Qual pacote está instalado (hash do VIceMenu.asi): os dados só são regravados quando ele muda. */
const STAMP = '.vicestation';

const LANGUAGE: Record<string, string> = { 'pt-BR': 'pt-BR', es: 'es-MX', fr: 'fr-FR', de: 'de-DE', ru: 'ru-RU', tr: 'tr-TR', 'zh-CN': 'zh-CN' };

export function viceMenuModsDir(larpDir: string): string {
  if (isVodkaPort(larpPaths(larpDir).port)) {
    // LARP_MODS_DIR troca a pasta de mods do VODKA.
    const custom = readLaunchOptions(larpDir).modsDir;
    if (custom && path.isAbsolute(custom)) return custom;
  }
  return path.join(editionsExeDir(larpDir), 'mods');
}

/** Os mods estão desligados nos ajustes do port? Aí nem o menu entra. */
export function modsDisabled(larpDir: string): boolean {
  const port = larpPaths(larpDir).port;
  try {
    if (port === 'bogdy') return !readBogdyLaunch(larpDir).mods;
    if (port === 'lmb') return !readLmbLaunch(larpDir).mods;
    if (port === 'suspect') return !readSuspectLaunch(larpDir).mods;
    if (port === 'tequila') return !readTequilaLaunch(larpDir).mods;
    if (port === 'mandy') return !readMandyLaunch(larpDir).mods;
    if (port === 'darner') return !readDarnerLaunch(larpDir).mods;
    if (port === 'clancy') return !readClancyLaunch(larpDir).mods;
    if (isVodkaPort(port)) return readLaunchOptions(larpDir).disableNativeMods;
  } catch {
    /* ajustes ilegíveis: vale o padrão do port, que é ligado */
  }
  return false;
}

const hashOf = (file: string): string | null => {
  try {
    return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  } catch {
    return null;
  }
};

/** Copia por um arquivo temporário: uma cópia interrompida nunca fica no lugar do arquivo bom. */
function put(from: string, to: string): void {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, `${to}.new`);
  fs.renameSync(`${to}.new`, to);
}

function filesUnder(dir: string, rel = ''): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const r = path.join(rel, e.name);
    if (e.isDirectory()) out.push(...filesUnder(dir, r));
    else if (e.isFile()) out.push(r);
  }
  return out;
}

/** Valor de uma linha "chave=valor" do settings.ini do menu. */
export function iniValue(text: string, key: string): string | null {
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith('#') || line.startsWith(';')) continue;
    const eq = line.indexOf('=');
    if (eq > 0 && line.slice(0, eq).trim() === key) return line.slice(eq + 1).trim();
  }
  return null;
}

/** Troca (ou acrescenta) linhas do settings.ini, mantendo o resto como o menu gravou. */
export function setIniValues(text: string, values: Record<string, string>): string {
  const left = new Map(Object.entries(values));
  const nl = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/).map(raw => {
    const eq = raw.indexOf('=');
    const key = eq > 0 && !/^\s*[#;]/.test(raw) ? raw.slice(0, eq).trim() : '';
    if (!left.has(key)) return raw;
    const value = left.get(key)!;
    left.delete(key);
    return `${key}=${value}`;
  });
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  for (const [k, v] of left) lines.push(`${k}=${v}`);
  return lines.join(nl) + nl;
}

function readText(file: string): string {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return '';
  }
}

function writeText(file: string, text: string): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(`${file}.tmp`, text, 'utf8');
  fs.renameSync(`${file}.tmp`, file);
}

const settingsIni = (larpDir: string) => path.join(viceMenuModsDir(larpDir), DATA, 'settings.ini');

/**
 * O atalho que vale: o do VIceStation, a menos que o jogador o tenha trocado dentro do jogo. "vicestation_pad" é o
 * último que o VIceStation gravou neste port; se o menu tem outro e o VIceStation não mudou, o do jogo vence.
 */
export function mergedPad(iniText: string, appPad: string): string {
  const app = normalizeViceMenuPad(appPad) ?? VICEMENU_DEFAULT_PAD;
  const base = normalizeViceMenuPad(iniValue(iniText, 'vicestation_pad')) ?? VICEMENU_DEFAULT_PAD;
  const inGame = normalizeViceMenuPad(iniValue(iniText, 'menu_pad'));
  return inGame && inGame !== base && app === base ? inGame : app;
}

/** Depois de o jogo fechar: o atalho que o jogador deixou no menu, se for outro. */
export function padFromGame(larpDir: string, appPad: string): string | null {
  const text = readText(settingsIni(larpDir));
  if (!text) return null;
  // Diferente do atual e do último gravado aqui: foi trocado no menu, mesmo que o VIceStation também tenha mudado.
  const pad = normalizeViceMenuPad(iniValue(text, 'menu_pad'));
  const base = normalizeViceMenuPad(iniValue(text, 'vicestation_pad')) ?? VICEMENU_DEFAULT_PAD;
  return !pad || pad === base || pad === normalizeViceMenuPad(appPad) ? null : pad;
}

/** Instalação nova de um port: leva o que o jogador salvou no menu (roupas, ajustes, pontos de restauração). */
export function carryViceMenu(from: string, to: string): boolean {
  const src = path.join(viceMenuModsDir(from), DATA);
  const dst = path.join(viceMenuModsDir(to), DATA);
  if (!fs.existsSync(src) || path.resolve(src) === path.resolve(dst)) return false;
  fs.cpSync(src, dst, { recursive: true, force: false, errorOnExist: false });
  return true;
}

export interface ViceMenuPrepared {
  ok: boolean;
  problem: ViceMenuProblem | null;
  error?: string;
  /** Atalho em vigor (pode ter vindo do jogo). */
  pad: string;
}

/** BogdyMenu do port: sai de cena (guardado como .off) e o que o jogador salvou nele passa para o VIceMenu. */
function replaceOriginal(mods: string, bundled: Set<string>): void {
  const asi = path.join(mods, `${ORIGINAL}.asi`);
  if (fs.existsSync(asi)) {
    fs.rmSync(`${asi}.off`, { force: true });
    fs.renameSync(asi, `${asi}.off`);
  }
  const from = path.join(mods, ORIGINAL);
  const to = path.join(mods, DATA);
  if (!fs.existsSync(from) || fs.existsSync(path.join(to, STAMP))) return;
  for (const rel of filesUnder(from)) {
    const name = rel.replace(/\\/g, '/').toLowerCase();
    if (bundled.has(name) || name === 'logo-toast.png' || fs.existsSync(path.join(to, rel))) continue;
    put(path.join(from, rel), path.join(to, rel));
  }
}

/** Antes de abrir o jogo: instala ou atualiza o menu no port e grava o atalho e o idioma. Com ele desligado, tira-o. */
export function prepareViceMenu(opts: { larpDir: string; source: string; /** O ViceHook deste port, quando não é o que vem com o menu. */ hook?: string; enabled: boolean; pad: string; locale: string }): ViceMenuPrepared {
  const { larpDir, source } = opts;
  const bundled = opts.hook ?? path.join(source, HOOK);
  let pad = normalizeViceMenuPad(opts.pad) ?? VICEMENU_DEFAULT_PAD;
  try {
    const mods = viceMenuModsDir(larpDir);
    const asi = path.join(mods, ASI);
    if (!opts.enabled) {
      fs.rmSync(asi, { force: true });
      // O ViceHook só sai se for o nosso e nenhum outro plugin o usar.
      const others = fs.existsSync(mods) && fs.readdirSync(mods).some(f => /\.asi$/i.test(f));
      const hook = path.join(mods, HOOK);
      if (!others && larpPaths(larpDir).port !== 'bogdy' && fs.existsSync(hook) && hashOf(hook) === hashOf(bundled)) fs.rmSync(hook, { force: true });
      return { ok: true, problem: null, pad };
    }
    const want = hashOf(path.join(source, ASI));
    const wantHook = hashOf(bundled);
    if (!want || !wantHook) return { ok: false, problem: 'missing', pad };
    const data = path.join(source, DATA);
    const files = filesUnder(data);
    replaceOriginal(mods, new Set(files.map(f => f.replace(/\\/g, '/').toLowerCase())));
    if (readText(path.join(mods, DATA, STAMP)).trim() !== want) {
      for (const rel of files) put(path.join(data, rel), path.join(mods, DATA, rel));
      writeText(path.join(mods, DATA, STAMP), `${want}\n`);
    } else for (const rel of files) if (!fs.existsSync(path.join(mods, DATA, rel))) put(path.join(data, rel), path.join(mods, DATA, rel));
    const hook = path.join(mods, HOOK);
    if (hashOf(hook) !== wantHook) {
      // Outra versão do ViceHook, de outro mod: guardada uma vez antes de trocar.
      if (fs.existsSync(hook) && !fs.existsSync(`${hook}.before-vicemenu`)) fs.copyFileSync(hook, `${hook}.before-vicemenu`);
      put(bundled, hook);
    }
    if (hashOf(asi) !== want) put(path.join(source, ASI), asi);
    const ini = settingsIni(larpDir);
    const text = readText(ini);
    pad = mergedPad(text, pad);
    const language = LANGUAGE[opts.locale] ?? 'en-US';
    const values: Record<string, string> = { menu_pad: pad, vicestation_pad: pad };
    if (iniValue(text, 'vicestation_language') !== language) Object.assign(values, { language, vicestation_language: language });
    const next = setIniValues(text, values);
    if (next !== text) writeText(ini, next);
    // O antivírus pode tirar o arquivo logo depois de gravado: confere no disco.
    if (hashOf(asi) !== want || hashOf(hook) !== wantHook) return { ok: false, problem: 'missing', pad };
    return modsDisabled(larpDir) ? { ok: false, problem: 'mods-off', pad } : { ok: true, problem: null, pad };
  } catch (error) {
    return { ok: false, problem: 'error', error: error instanceof Error ? error.message : String(error), pad };
  }
}

/** Com o jogo aberto: o menu relê este arquivo a cada segundo e troca o atalho na hora. */
export function sendPadToGame(larpDir: string, pad: string, stamp = Date.now()): void {
  writeText(path.join(viceMenuModsDir(larpDir), DATA, 'vicestation.ini'), `stamp=${stamp}\nmenu_pad=${pad}\n`);
}

/** Situação do menu no ViceHook.log desta sessão. O log recomeça a cada abertura do jogo. */
export function viceMenuLogStatus(text: string): 'loading' | 'loaded' | 'failed' {
  if (/\[VIceMenu\] v[\d.]+ ready/.test(text)) return 'loaded';
  return /ViceHook stays off/.test(text) ? 'failed' : 'loading';
}

function hookLog(larpDir: string, since: number): string | null {
  const file = path.join(viceMenuModsDir(larpDir), 'ViceHook.log');
  try {
    if (fs.statSync(file).mtimeMs < since) return null;
    const fd = fs.openSync(file, 'r');
    try {
      // A linha "ready" é das primeiras: basta o começo.
      const buf = Buffer.alloc(512 * 1024);
      return buf.toString('utf8', 0, fs.readSync(fd, buf, 0, buf.length, 0));
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    return null;
  }
}

/** O menu chegou a entrar no jogo numa sessão que começou em `since` (ms)? */
export function viceMenuWasInGame(larpDir: string, since: number): boolean {
  const text = hookLog(larpDir, since);
  return !!text && viceMenuLogStatus(text) === 'loaded';
}

/** Quanto esperar antes de dizer que o menu não entrou (o jogo leva um tempo para abrir). */
const GIVE_UP_MS = 5 * 60_000;

export function viceMenuState(opts: { larpDir: string | null; enabled: boolean; pad: string; game: { running: boolean; startedAt: string | null }; last: ViceMenuPrepared | null; now?: number }): Omit<ViceMenuState, 'version' | 'update'> {
  const { larpDir, enabled, pad, game, last } = opts;
  const exists = !!larpDir && fs.existsSync(larpDir);
  const mods = exists ? viceMenuModsDir(larpDir!) : null;
  const installed = !!mods && fs.existsSync(path.join(mods, ASI)) && fs.existsSync(path.join(mods, HOOK));
  const started = game.startedAt ? Date.parse(game.startedAt) : NaN;
  let inGame: ViceMenuState['inGame'] = 'off';
  if (enabled && game.running && installed) {
    const text = hookLog(larpDir!, Number.isNaN(started) ? 0 : started - 5000);
    inGame = text ? viceMenuLogStatus(text) : 'loading';
    if (inGame === 'loading' && !Number.isNaN(started) && (opts.now ?? Date.now()) - started > GIVE_UP_MS) inGame = 'failed';
  }
  const problem = !enabled ? null : exists && modsDisabled(larpDir!) ? 'mods-off' : (last?.problem ?? null) === 'mods-off' ? null : (last?.problem ?? null);
  return {
    enabled,
    port: exists ? larpPaths(larpDir!).port : null,
    installed,
    dir: installed ? path.join(mods!, DATA) : null,
    pad,
    gameRunning: game.running,
    inGame,
    problem,
    ...(enabled && last?.error ? { error: last.error } : {}),
  };
}
