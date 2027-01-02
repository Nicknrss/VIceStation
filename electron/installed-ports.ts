/**
 * Vários ports lado a lado: cada um na pasta dele, na mesma pasta-mãe ou nas outras que o jogador escolheu ao importar, e o
 * VIceStation usa um por vez. Trocar muda qual abre e, se o usuário quiser, leva o save mais novo (o que seria substituído vira um backup). Remover manda a
 * pasta para a Lixeira, também com backup dos saves; nada é apagado de vez aqui.
 */
import { shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { portBuildName, type InstalledPort } from '../shared/types';
import { createBackup } from './backups';
import { T } from './i18n';
import { hasPortExe, inspectLarp, larpPaths } from './larp';
import { log } from './logger';
import { currentMode, savesTime } from './render-modes';
import { listSaves } from './saves';
import { loadSettings } from './settings';

export const same = (a: string, b: string) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
/** Versões guardadas, cópias e downloads pela metade não são um port instalado. */
const LEFTOVER = /anterior\)( \d+)?$|backups?$|^\.vice-station/i;

/** A pasta de um port, pelo executável dele. */
const isPortDir = (d: string): boolean => hasPortExe(d) || fs.existsSync(path.join(d, 'bin', 'larp.exe'));

/** Todo port tem um programa na raiz ou em bin\\. Uma leitura por pasta, sem travar a janela, tira as outras: a pasta-mãe pode ter milhares. */
async function mayBePort(d: string): Promise<boolean> {
  try {
    return (await fs.promises.readdir(d)).some(n => /\.exe$/i.test(n) || n.toLowerCase() === 'bin');
  } catch {
    return false;
  }
}

/** Um port nunca fica dentro de outro: se a pasta é de um port ou está dentro de um, vale a que guarda esse port. */
export function outsidePorts(dir: string): string {
  let out = path.resolve(dir);
  for (let d = out; path.dirname(d) !== d; d = path.dirname(d)) if (isPortDir(d)) out = path.dirname(d);
  return out;
}

/** A leitura de cada pasta, enquanto os arquivos que a definem não mudam: ler o executável inteiro (SHA-256) é o que demora. */
const seen = new Map<string, { stamp: string; build: Awaited<ReturnType<typeof inspectLarp>>['build'] }>();
async function buildOf(dir: string) {
  const p = larpPaths(dir);
  const stamp = [dir, path.dirname(p.larpExe), p.larpExe, p.build, p.buildInfo]
    .map(f => {
      try {
        const s = fs.statSync(f);
        return `${s.mtimeMs}:${s.size}`;
      } catch {
        return '-';
      }
    })
    .join('|');
  const hit = seen.get(dir);
  if (hit?.stamp === stamp) return hit.build;
  const { build } = await inspectLarp(dir, null);
  seen.set(dir, { stamp, build });
  return build;
}

export async function listInstalledPorts(larpDir: string | null): Promise<InstalledPort[]> {
  if (!larpDir || !fs.existsSync(larpDir)) return [];
  const parents = [path.dirname(larpDir), ...loadSettings().portParents].filter((d, i, all) => all.findIndex(x => same(x, d)) === i);
  const inside = (parent: string): string[] => {
    try {
      return fs.readdirSync(parent, { withFileTypes: true }).filter(d => d.isDirectory() && !LEFTOVER.test(d.name)).map(d => path.join(parent, d.name));
    } catch {
      return []; // pasta-mãe ilegível, ou num disco desligado
    }
  };
  const others = parents.flatMap(inside).filter(d => !same(d, larpDir));
  const maybe = await Promise.all(others.map(mayBePort));
  const dirs = others.filter((d, i) => maybe[i] && isPortDir(d));
  return Promise.all([larpDir, ...dirs].map(async dir => {
    const build = await buildOf(dir);
    const { port } = larpPaths(dir);
    return { dir, port, name: portBuildName(port, build?.vendor ?? undefined), mode: currentMode(dir), version: build?.version ?? null, current: same(dir, larpDir), update: null, savesAt: savesTime(dir) || null };
  }));
}

/** Só pastas que a própria lista mostra: o endereço vem da tela. */
export async function findInstalled(larpDir: string | null, dir: unknown): Promise<InstalledPort> {
  const hit = typeof dir === 'string' ? (await listInstalledPorts(larpDir)).find(p => same(p.dir, dir)) : undefined;
  if (!hit) throw new Error(T('Este port não está mais na pasta.'));
  return hit;
}

export async function trashPort(p: InstalledPort, backupDir: string): Promise<void> {
  if (p.current) throw new Error(T('Este é o port em uso. Troque para outro antes de remover.'));
  const containers = listSaves(p.dir).containers.length;
  // Qualquer arquivo de save conta, mesmo num formato que a lista não reconhece. Sem o backup, a pasta não sai do lugar.
  if (savesTime(p.dir)) await createBackup({ dir: backupDir, larpDir: p.dir, larpVersion: p.version, reason: 'before-restore', note: T('Antes de remover o port'), containers });
  await (process.env.VICE_STATION_TEST_TRASH ? fs.promises.rename(p.dir, path.join(process.env.VICE_STATION_TEST_TRASH, path.basename(p.dir))) : shell.trashItem(p.dir));
  log('info', `${p.name} (${p.dir}) movido para a Lixeira.`);
}
