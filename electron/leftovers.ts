/**
 * Sobras de instalações interrompidas (".vice-station-download-…" ao lado dos ports): um cancelamento com um arquivo ainda em
 * uso, uma queda de energia ou o VIceStation fechado no meio. A sobra pode ter uma cópia dos saves levados do port anterior: o
 * que não estiver igual em nenhum port vira um backup antes. Só pastas com o nome exato que o VIceStation dá são tocadas.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { createBackup } from './backups';
import { T } from './i18n';
import { isInstalling } from './larp-install';
import { log } from './logger';

const NAME = /^\.vice-station-download-\d+$/;
/** Cópias tiradas de um backup ou de um arquivo importado, dentro da data de um port: a origem continua onde estava. */
const COPY = /^\.vicestation-(restore|import)-\d+$/;
const DATA = path.join('data', '7952987A');

const files = (root: string): string[] => {
  try {
    return fs.readdirSync(root, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => path.relative(root, path.join(f.parentPath, f.name)));
  } catch {
    return [];
  }
};
const hash = (f: string): string | null => {
  try {
    return createHash('sha256').update(fs.readFileSync(f)).digest('hex');
  } catch {
    return null;
  }
};
const dirs = (root: string): string[] => {
  try {
    return fs.readdirSync(root, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => path.join(root, d.name));
  } catch {
    return [];
  }
};

/** As pastas da sobra que têm saves (o pacote pode trazer uma pasta dentro da outra). */
function withSaves(dir: string, depth = 3): string[] {
  if (files(path.join(dir, DATA)).length) return [dir];
  return depth ? dirs(dir).flatMap(d => withSaves(d, depth - 1)) : [];
}

/** Limpa as sobras dentro de `parents`; devolve as pastas removidas. */
export async function sweepLeftovers(parents: (string | null)[], backupDir: string): Promise<string[]> {
  const removed: string[] = [];
  const seen = new Set<string>();
  for (const parent of parents) {
    const key = parent && path.resolve(parent).toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const all = dirs(parent!);
    const ports = all.filter(d => !NAME.test(path.basename(d)));
    for (const dir of ports.flatMap(p => dirs(path.join(p, 'data'))).filter(d => COPY.test(path.basename(d)))) {
      try {
        await fsp.rm(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
        removed.push(dir);
        log('info', `Cópia temporária de saves apagada: ${dir}`);
      } catch (error) {
        log('warn', `Cópia temporária não apagada (${dir}):`, error);
      }
    }
    for (const dir of all.filter(d => NAME.test(path.basename(d)))) {
      if (isInstalling()) return removed;
      try {
        for (const root of withSaves(dir)) {
          const own = path.join(root, DATA);
          const safe = files(own).every(f => {
            const h = hash(path.join(own, f));
            return !!h && ports.some(p => hash(path.join(p, DATA, f)) === h);
          });
          if (!safe) await createBackup({ dir: backupDir, larpDir: root, larpVersion: null, reason: 'before-restore', note: T('Saves de uma instalação interrompida'), containers: 0 });
        }
        if (isInstalling()) return removed;
        await fsp.rm(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
        removed.push(dir);
        log('info', `Sobra de uma instalação interrompida apagada: ${dir}`);
      } catch (error) {
        log('warn', `Sobra de instalação não apagada (${dir}); nova tentativa na próxima abertura:`, error);
      }
    }
  }
  return removed;
}
