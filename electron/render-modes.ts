/**
 * Nativo × Legacy no processo principal: lê os motores que a instalação atual tem e troca de um para o outro.
 *
 *   Vodka Continued, Tequila, Clancy e Mandy    a mesma pasta: a troca grava a escolha no arquivo do launcher do port
 *   Suspect, LARP More Better e VIctory Bogdy    uma pasta por motor, lado a lado: a troca passa a usar a outra, com os saves
 *
 * Nenhuma pasta é apagada na troca, e os saves que iam ser substituídos viram um backup antes.
 */
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { hasRenderModes, modeBlock, modeHasOwnFolder, RENDER_MODES, type ModeCard, type RenderMode, type RenderModeOption, type RenderModeState } from '../shared/render-mode';
import type { LarpRelease, LarpVariant } from '../shared/types';
import { pickFull } from '../shared/versions';
import { createBackup, markSavesVersion, savesVersion } from './backups';
import { bogdyBlockText } from './bogdy';
import { clancyMode, setClancyMode } from './clancy-native';
import { T } from './i18n';
import { hasPortExe, inspectLarp, larpPaths } from './larp';
import { modeFolder } from './larp-install';
import { log } from './logger';
import { isSelfManaged } from '../shared/types';
import { listSaves, savePartsOf, titleDir, treeStats } from './saves';
import { mandyMode, setMandyMode } from './mandy';
import { setTequilaMode, tequilaMode } from './tequila';
import { readLaunchOptions, syncLaunchOptions } from './vodka-bindings';

/** O motor em uso na pasta, ou null se o port não tem a escolha (o VODKA antigo também não tem). */
export function currentMode(dir: string): RenderMode | null {
  const p = larpPaths(dir);
  // O Darner só tem o nativo: é esse, sem escolha.
  if (!hasRenderModes(p.port)) return p.mode ?? null;
  if (modeHasOwnFolder(p.port)) return p.mode ?? 'legacy';
  if (p.port === 'tequila') return tequilaMode(dir);
  if (p.port === 'clancy') return clancyMode(dir);
  if (p.port === 'mandy') return mandyMode(dir);
  return p.continued ? (readLaunchOptions(dir).renderer === 'native' ? 'native' : 'legacy') : null;
}

/** A pasta do outro motor, ao lado desta, se já estiver instalada. */
export function siblingDir(dir: string, mode: RenderMode): string | null {
  const { port } = larpPaths(dir);
  const other = modeFolder(path.dirname(dir), 'NVIDIA', port, mode);
  if (path.resolve(other).toLowerCase() === path.resolve(dir).toLowerCase() || !hasPortExe(other)) return null;
  const p = larpPaths(other);
  return p.port === port && p.mode === mode ? other : null;
}

export interface ModeContext {
  card: ModeCard;
  windowsBuild: number | null;
  vendor: LarpVariant | null;
  releases: LarpRelease[];
  includePrereleases: boolean;
}

export async function renderModeState(dir: string, ctx: ModeContext): Promise<RenderModeState | null> {
  const current = currentMode(dir);
  const { port } = larpPaths(dir);
  if (!current || !hasRenderModes(port)) return null;
  const ownFolder = modeHasOwnFolder(port);
  const options: RenderModeOption[] = [];
  for (const mode of RENDER_MODES) {
    const at = !ownFolder || mode === current ? dir : siblingDir(dir, mode);
    // Sem a pasta: a versão que seria baixada.
    const version = at
      ? ((await inspectLarp(at, null)).build?.version ?? null)
      : (pickFull(ctx.releases, ctx.vendor ?? 'NVIDIA', ctx.includePrereleases, port, mode)?.release.tag.replace(/^v/i, '') ?? null);
    options.push({ mode, installed: !!at, version, dir: at, block: modeBlock(port, mode, ctx.card, ctx.windowsBuild) });
  }
  return { port, current, ownFolder, options };
}

const PARTS = ['saves', 'storage'];
/** Outro port ou motor: a versão dos saves levados é a da pasta de origem. */
const originVersion = async (dir: string, backupDir: string) => savesVersion(dir, (await inspectLarp(dir, null)).build?.version ?? null, backupDir);

/** Quando os saves da pasta mudaram pela última vez (0 = não há nenhum). */
export function savesTime(dir: string): number {
  return Math.max(0, ...savePartsOf(dir).map(part => path.join(titleDir(dir), part)).map(p => treeStats(p).newest));
}

/**
 * Leva os saves de uma pasta para a outra se forem os mais novos. Os da outra viram um backup antes. A data dos
 * arquivos vai junto: trocar de volta sem ter jogado não copia nada.
 */
export async function carrySaves(from: string, to: string, backupDir: string, note = T('Antes de trocar entre Nativo e Legacy')): Promise<boolean> {
  // O CNF guarda os saves noutro formato e noutro lugar: não passam entre ele e os outros ports.
  if (isSelfManaged(larpPaths(from).port) || isSelfManaged(larpPaths(to).port)) return false;
  const a = savesTime(from);
  const b = savesTime(to);
  // 2 s: a precisão do relógio de arquivos de discos exFAT.
  if (!a || a <= b + 2000) return false;
  if (b) {
    const version = (await inspectLarp(to, null)).build?.version ?? null;
    await createBackup({ dir: backupDir, larpDir: to, larpVersion: version, reason: 'before-restore', note, containers: listSaves(to).containers.length });
  }
  const stamp = Date.now();
  const done: { target: string; old: string | null }[] = [];
  try {
    for (const part of PARTS) {
      const src = path.join(titleDir(from), part);
      if (!fs.existsSync(src)) continue;
      const target = path.join(titleDir(to), part);
      const fresh = `${target}.vicestation-new-${stamp}`;
      await fsp.mkdir(path.dirname(target), { recursive: true });
      await fsp.cp(src, fresh, { recursive: true, preserveTimestamps: true });
      const old = fs.existsSync(target) ? `${target}.vicestation-old-${stamp}` : null;
      if (old) await fsp.rename(target, old);
      done.push({ target, old });
      await fsp.rename(fresh, target);
    }
  } catch (error) {
    // Saves e storage andam juntos: se um falhou, os dois voltam ao que eram.
    for (const d of done) {
      await fsp.rm(d.target, { recursive: true, force: true }).catch(() => {});
      if (d.old) await fsp.rename(d.old, d.target).catch(() => {});
    }
    for (const part of PARTS) await fsp.rm(`${path.join(titleDir(to), part)}.vicestation-new-${stamp}`, { recursive: true, force: true }).catch(() => {});
    throw error;
  }
  for (const d of done) if (d.old) await fsp.rm(d.old, { recursive: true, force: true }).catch(() => {});
  const target = larpPaths(to).port === larpPaths(from).port ? from : to;
  markSavesVersion(to, target === from ? await originVersion(from, backupDir) : ((await inspectLarp(to, null)).build?.version ?? null));
  log('info', `Saves levados de ${from} para ${to}.`);
  return true;
}

/** Troca o motor. Devolve a pasta que passa a valer, ou null se o outro motor ainda precisa ser instalado. */
export async function switchMode(dir: string, mode: RenderMode, ctx: Pick<ModeContext, 'card' | 'windowsBuild'>, backupDir: string): Promise<{ dir: string | null; savesCopied: boolean }> {
  const { port, nativeExe } = larpPaths(dir);
  const current = currentMode(dir);
  if (!current || !hasRenderModes(port)) throw new Error(T('Este port não tem a escolha entre Nativo e Legacy.'));
  if (mode === current) return { dir, savesCopied: false };
  const block = modeBlock(port, mode, ctx.card, ctx.windowsBuild);
  if (block === 'nvidia') throw new Error(T('O Suspect Legacy (Classic) só funciona em placas NVIDIA. Com {v0}, use o Suspect Nativo.', { v0: ctx.card.vendor ?? '?' }));
  if (block && port === 'bogdy') throw new Error(bogdyBlockText(mode));
  if (block === 'gpu') throw new Error(T('O motor nativo do Vodka Continued não roda nas Radeon RX 6000 e RX 7000. Volte para Legacy em Meu jogo.'));
  if (block === 'windows') throw new Error(T('O motor nativo do Vodka Continued precisa do Windows 10 22H2 (build 19045) ou mais novo. Volte para Legacy em Meu jogo.'));
  if (modeHasOwnFolder(port)) {
    const other = siblingDir(dir, mode);
    if (!other) return { dir: null, savesCopied: false };
    return { dir: other, savesCopied: await carrySaves(dir, other, backupDir) };
  }
  if (port === 'tequila') await setTequilaMode(dir, mode);
  else if (port === 'clancy') await setClancyMode(dir, mode);
  else if (port === 'mandy') setMandyMode(dir, mode);
  else {
    if (mode === 'native' && !fs.existsSync(nativeExe)) throw new Error(T('O motor nativo (native\\vodka-native.exe) não está na pasta. Reinstale o Vodka Continued pela página Atualizações ou volte para Legacy em Meu jogo.'));
    await syncLaunchOptions(dir, { launch: { renderer: mode === 'native' ? 'native' : 'normal' } });
  }
  if (currentMode(dir) !== mode) throw new Error(T('Não foi possível gravar a escolha entre Nativo e Legacy.'));
  return { dir, savesCopied: false };
}
