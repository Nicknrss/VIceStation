/**
 * LARP More Better (github.com/larp-more-better/larp-more-better): derivado do LARP com launcher próprio.
 *
 * O jogo é aberto com "larp-launcher.exe --play", sem a janela dele: é ele que confere os arquivos, escolhe o
 * executável certo para o processador (bin\larp.exe ou bin\larp-znver5.exe) e monta as variáveis a partir do
 * lmb.toml. O VIceStation grava as escolhas nesse arquivo antes. O log do motor fica em logs\play.log.err.
 *
 * Tudo vem no pacote (Direct3D 12, DLSS, Streamline, FSR, XeSS, SDL3, Visual C++): não há componentes a baixar.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { BogdyLaunchOptions, LarpVariant, Profile } from '../shared/types';
import { T } from './i18n';
import { larpPaths, LMB_LAUNCHER, lmbNativeReady } from './larp';
import { parseToml, setToml, type TomlValue } from './lmb-toml';
import { log } from './logger';

export const STORE_ULTIMATE = '9PN4LLBR8RCH';
export const STORE_VICE_CITY = '9PLVSSH8849X';

/** O Suspect Classic usa o mesmo esquema, em suspect.toml. */
export const lmbToml = (dir: string) => path.join(dir, larpPaths(dir).port === 'suspect' ? 'suspect.toml' : 'lmb.toml');

function readToml(dir: string): string {
  try {
    return fs.readFileSync(lmbToml(dir), 'utf8').replace(/^\uFEFF/, '');
  } catch {
    return '';
  }
}

/** Grava várias chaves de uma vez, só se algo mudou; a versão anterior fica em lmb.toml.bak. */
export function writeToml(dir: string, entries: [section: string, key: string, value: TomlValue | null][]): void {
  const before = readToml(dir);
  let text = before;
  for (const [section, key, value] of entries) text = setToml(text, section, key, value);
  if (text === before) return;
  const file = lmbToml(dir);
  if (before) fs.copyFileSync(file, `${file}.bak`);
  fs.writeFileSync(`${file}.vicestation-tmp`, text, 'utf8');
  fs.renameSync(`${file}.vicestation-tmp`, file);
}

/** O upscaler da marca da placa: o padrão do LMB é o DLSS, que ele recusa fora das NVIDIA RTX. */
export function lmbUpscaler(gpu: { vendor?: string | null; name?: string | null }): 'dlss' | 'fsr' | null {
  if (!gpu.vendor) return null;
  return gpu.vendor === 'NVIDIA' && /\bRTX\b/i.test(gpu.name ?? '') ? 'dlss' : 'fsr';
}

/** Primeira abertura: pula o assistente do launcher e escolhe um upscaler que a placa tem. */
export function ensureLmbToml(dir: string, gpu: { vendor?: LarpVariant | string | null; name?: string | null }): void {
  const cur = parseToml(readToml(dir));
  const entries: [string, string, TomlValue | null][] = [];
  if (cur['meta.setup_done'] !== 'true') entries.push(['meta', 'setup_done', true]);
  // Quem procura versão nova é o VIceStation.
  if (cur['updates.check_on_startup'] === undefined) entries.push(['updates', 'check_on_startup', false]);
  const want = lmbUpscaler(gpu);
  const has = cur['graphics.upscaler'];
  if (want && (has === undefined || (want === 'fsr' && has === 'dlss'))) entries.push(['graphics', 'upscaler', want]);
  writeToml(dir, entries);
}

/** A pasta do jogo, nos dois lugares em que o launcher a procura. */
export function configureLmbGameDir(dir: string, gameDir: string): void {
  fs.writeFileSync(larpPaths(dir).gameDirTxt, gameDir, 'utf8');
  writeToml(dir, [['meta', 'game_dir', gameDir]]);
}

/** Orçamento de streaming e mods, no formato das opções de abertura que a tela usa. */
export function readLmbLaunch(dir: string): BogdyLaunchOptions {
  const cur = parseToml(readToml(dir));
  const mb = Number(cur['graphics.stream_budget'] ?? 0);
  return { streamBudget: Number.isInteger(mb) && mb > 0 ? mb : null, mods: !/^(true|on|1)$/i.test(cur['mods.clean_launch'] ?? ''), amdTuning: false, extra: '' };
}

export function writeLmbLaunch(dir: string, patch: unknown): BogdyLaunchOptions {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw new Error(T('Ajustes inválidos.'));
  const entries: [string, string, TomlValue | null][] = [];
  for (const [k, v] of Object.entries(patch)) {
    if (k === 'streamBudget' && (v === null || (Number.isInteger(v) && (v as number) >= 2000 && (v as number) <= 16000))) entries.push(['graphics', 'stream_budget', v as number | null]);
    else if (k === 'mods' && typeof v === 'boolean') entries.push(['mods', 'clean_launch', v ? null : true]);
    else throw new Error(T('Valor inválido para {v0}.', { v0: k }));
  }
  writeToml(dir, entries);
  return readLmbLaunch(dir);
}

/** Pastas do cache de shaders do LMB: ficam no perfil do Windows, não na pasta do port. */
export function lmbCacheDirs(): string[] {
  const root = path.join(process.env.LOCALAPPDATA ?? '', 'larp-more-better');
  if (!process.env.LOCALAPPDATA || !fs.existsSync(root)) return [];
  return fs.readdirSync(root, { withFileTypes: true }).filter(e => e.isDirectory() && /^cache(-|$)/i.test(e.name)).map(e => path.join(root, e.name));
}

export interface LmbLaunch {
  profile: Profile;
  skipIntro: boolean;
  ownedIds: string[];
  gpu: { vendor?: string | null; name?: string | null };
  /**
   * O aviso de conquista do VIceStation vai aparecer por cima do jogo: o do próprio LMB fica desligado para não
   * aparecerem dois. Só o aviso (e o som, que o LMB toca junto com ele): o registro das conquistas segue ligado.
   */
  ownToast?: boolean;
}

/** O que o VIceStation grava em [achievements] para esconder o aviso do LMB. */
export const LMB_TOASTS_OFF = 'off';

/** Marca, na pasta do LMB, de que o "off" do aviso foi gravado pelo VIceStation (e não escolhido no launcher do LMB). */
export const LMB_TOASTS_MARK = 'vicestation-lmb-toasts-off.txt';

/**
 * [achievements] toasts: "off" quando o aviso do VIceStation aparece. Sem ele (desligado ou abertura compatível),
 * o "off" que o próprio VIceStation gravou sai e vale o padrão do LMB; uma escolha feita no launcher do LMB fica.
 */
export function lmbToastEntries(text: string, ownToast: boolean, markedByUs: boolean): [string, string, TomlValue | null][] {
  const current = parseToml(text)['achievements.toasts'];
  if (ownToast) return current === LMB_TOASTS_OFF ? [] : [['achievements', 'toasts', LMB_TOASTS_OFF]];
  return current === LMB_TOASTS_OFF && markedByUs ? [['achievements', 'toasts', null]] : [];
}

/** Aplica lmbToastEntries no lmb.toml e mantém a marca em dia. */
export function syncLmbToasts(dir: string, ownToast: boolean): void {
  const mark = path.join(dir, LMB_TOASTS_MARK);
  const text = readToml(dir);
  const current = parseToml(text)['achievements.toasts'];
  const entries = lmbToastEntries(text, ownToast, fs.existsSync(mark));
  if (entries.length) writeToml(dir, entries);
  if (ownToast && current !== LMB_TOASTS_OFF) fs.writeFileSync(mark, `VIceStation turned off the port's own achievement toast in ${path.basename(lmbToml(dir))} ([achievements] toasts = "off"), because it shows its own.\r\n`, 'utf8');
  else if (!ownToast) fs.rmSync(mark, { force: true });
}

/** Antes de abrir: pasta do jogo e as escolhas do VIceStation gravadas no lmb.toml. */
export function prepareLmbLaunch(dir: string, o: LmbLaunch): { ok: true; exe: string; args: string[]; env: NodeJS.ProcessEnv; note: string | null } | { ok: false; message: string } {
  const p = larpPaths(dir);
  let gameDir: string | null = null;
  try {
    gameDir = fs.readFileSync(p.gameDirTxt, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)[0].trim() || null;
  } catch {
    /* sem game-dir.txt */
  }
  if (!gameDir) return { ok: false, message: T('Selecione o executável do jogo em Meu jogo.') };
  try {
    ensureLmbToml(dir, o.gpu);
    writeToml(dir, [
      ['meta', 'game_dir', gameDir],
      ['meta', 'console', o.profile],
      // "off" deixaria as TVs do jogo sem vídeo; "intro" pula só a abertura. A 0.9 (motor nativo) só tem "off" e "all".
      ['graphics', 'movies', o.skipIntro ? (p.mode === 'native' ? 'off' : 'intro') : 'all'],
      ['addons', 'ultimate_edition', o.ownedIds.includes(STORE_ULTIMATE)],
      ['addons', 'vice_city_pack', o.ownedIds.includes(STORE_VICE_CITY)],
    ]);
    syncLmbToasts(dir, !!o.ownToast);
  } catch (error) {
    log('warn', 'LARP More Better: lmb.toml não gravado:', error);
    return { ok: false, message: T('Não foi possível gravar o lmb.toml do {port}: {v0}', { v0: error instanceof Error ? error.message : String(error) }) };
  }
  // Motor nativo ainda sem o "Native Setup": só a janela do launcher dele o faz. Ela já abre com a pasta do jogo escolhida.
  if (p.mode === 'native' && !lmbNativeReady(dir)) {
    return { ok: true, exe: path.join(dir, LMB_LAUNCHER), args: [], env: { ...process.env }, note: T('O launcher do LARP More Better foi aberto para o preparo do motor nativo: escolha "Native Setup" e espere terminar (uns 65 GB). Depois disso, Jogar abre o jogo direto.') };
  }
  // LMB_LAUNCHER_PARENT: uma falha vem pela saída do launcher (mostrada aqui), sem a caixa de mensagem dele.
  return { ok: true, exe: path.join(dir, LMB_LAUNCHER), args: ['--play'], env: { ...process.env, LMB_LAUNCHER_PARENT: '1' }, note: null };
}

/** Depois de instalar: Jogar já abre direto e Ajustes do jogo mostram os valores certos para a placa. */
export function finishLmbInstall(dir: string, gameExe: string | null, gpu: { vendor?: string | null; name?: string | null }): void {
  try {
    if (gameExe && fs.existsSync(gameExe)) configureLmbGameDir(dir, path.dirname(gameExe));
    ensureLmbToml(dir, gpu);
  } catch (error) {
    log('warn', 'LARP More Better: preparo depois da instalação incompleto (a abertura tenta de novo):', error);
  }
}
