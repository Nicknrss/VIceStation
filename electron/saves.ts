/**
 * Leitura (somente leitura) dos saves do LARP City.
 *
 * Formato, conforme o código do LARP (crates/larp-hle/src/modules/xgamesave.rs e runtime.rs):
 *   <larp>\data\7952987A\                       pasta do título (LARP_DATA_DIR definido pelo launch.ps1)
 *     saves\<XUID 16 hex>\<config>\<nome>~<hash>\v<N>\manifest   container de save, versão N
 *                                                \v<N>\0, 1, …   blobs de dados
 *     storage\                                   armazenamento local persistente (precisa ir JUNTO dos saves)
 *     settings.ini, controls.ini                 configurações do LARP para o título
 * manifest = strings com prefixo de tamanho u32 LE: nome do container, nome de exibição, nomes dos blobs.
 * Layout antigo (sem "~"): um arquivo por blob e um ".display"; o LARP converte ao abrir.
 *
 * O guia do LARP avisa: copiar saves\ sem storage\ faz o jogo começar do zero e sobrescrever o perfil.
 * Por isso backups e restaurações sempre tratam a pasta 7952987A inteira.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { SaveContainer, SavesInfo } from '../shared/types';

export const TITLE_ID = '7952987A';

export function titleDir(larpDir: string): string {
  return path.join(larpDir, 'data', TITLE_ID);
}

function parseManifest(buf: Buffer): string[] | null {
  const out: string[] = [];
  let i = 0;
  while (i < buf.length) {
    if (i + 4 > buf.length) return null;
    const len = buf.readUInt32LE(i);
    i += 4;
    if (i + len > buf.length) return null;
    out.push(buf.subarray(i, i + len).toString('utf8'));
    i += len;
  }
  return out.length >= 2 ? out : null;
}

/** Soma de tamanhos e data mais recente de uma árvore. */
export function treeStats(dir: string): { bytes: number; newest: number; files: number } {
  let bytes = 0;
  let newest = 0;
  let files = 0;
  const walk = (d: string) => {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(d, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.isFile()) {
        try {
          const st = fs.statSync(p);
          bytes += st.size;
          newest = Math.max(newest, st.mtimeMs);
          files++;
        } catch {
          /* arquivo sumiu durante a leitura */
        }
      }
    }
  };
  walk(dir);
  return { bytes, newest, files };
}

function versionNumber(name: string): number | null {
  const m = /^v([1-9]\d*)$/.exec(name);
  return m ? Number(m[1]) : null;
}

function decodeLegacy(file: string): string {
  try {
    return decodeURIComponent(file);
  } catch {
    return file;
  }
}

function readContainer(dir: string, savesRoot: string): SaveContainer | null {
  const rel = path.relative(savesRoot, dir);
  const base = path.basename(dir);
  if (base.endsWith('.gone')) return null;
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return null;
  }
  if (base.includes('~')) {
    // Versão confirmada mais alta com manifest legível.
    const versions = entries
      .filter(e => e.isDirectory())
      .map(e => ({ n: versionNumber(e.name), name: e.name }))
      .filter((v): v is { n: number; name: string } => v.n !== null)
      .sort((a, b) => b.n - a.n);
    for (const v of versions) {
      const vdir = path.join(dir, v.name);
      let parts: string[] | null = null;
      try {
        parts = parseManifest(fs.readFileSync(path.join(vdir, 'manifest')));
      } catch {
        parts = null;
      }
      if (!parts) continue;
      const stats = treeStats(vdir);
      return {
        name: parts[0],
        display: parts[1],
        relPath: rel,
        version: v.n,
        blobs: parts.length - 2,
        bytes: stats.bytes,
        modifiedAt: new Date(stats.newest || fs.statSync(vdir).mtimeMs).toISOString(),
      };
    }
    return null;
  }
  // Layout antigo: arquivos de blob + .display
  const files = entries.filter(e => e.isFile());
  if (!files.length) return null;
  let display = '';
  try {
    display = fs.readFileSync(path.join(dir, '.display'), 'utf8');
  } catch {
    /* sem nome de exibição */
  }
  const stats = treeStats(dir);
  return {
    name: decodeLegacy(base),
    display,
    relPath: rel,
    version: 0,
    blobs: files.filter(f => f.name !== '.display').length,
    bytes: stats.bytes,
    modifiedAt: new Date(stats.newest).toISOString(),
  };
}

export function listSaves(larpDir: string): SavesInfo {
  const tdir = titleDir(larpDir);
  const savesRoot = path.join(tdir, 'saves');
  const containers: SaveContainer[] = [];
  // saves\<usuário>\<config>\<container>
  for (const user of safeDirs(savesRoot)) {
    for (const config of safeDirs(path.join(savesRoot, user))) {
      for (const c of safeDirs(path.join(savesRoot, user, config))) {
        const info = readContainer(path.join(savesRoot, user, config, c), savesRoot);
        if (info) containers.push(info);
      }
    }
  }
  containers.sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
  const saves = treeStats(savesRoot);
  const storageDir = path.join(tdir, 'storage');
  const storage = treeStats(storageDir);
  const all = treeStats(tdir);
  return {
    larpDir,
    titleDir: tdir,
    exists: fs.existsSync(tdir),
    containers,
    savesBytes: saves.bytes,
    storageBytes: storage.bytes,
    hasStorage: fs.existsSync(storageDir),
    hasSettingsIni: fs.existsSync(path.join(tdir, 'settings.ini')),
    totalBytes: all.bytes,
    lastModifiedAt: all.newest ? new Date(all.newest).toISOString() : null,
  };
}

function safeDirs(dir: string): string[] {
  try {
    return fs
      .readdirSync(dir, { withFileTypes: true })
      .filter(e => e.isDirectory())
      .map(e => e.name);
  } catch {
    return [];
  }
}
