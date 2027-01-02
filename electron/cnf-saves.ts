/**
 * Saves entre o CNF e os outros ports (4.1.1). O conteúdo é o mesmo, byte a byte; só muda a embalagem:
 *   LARP: saves\<XUID>\<config>\<nome>~<hash>\v<N>\{0, 1…, manifest, blobs}   manifest = nome, exibição, nomes dos blobs
 *   CNF:  GameSave\<XUID>\scid-<config>\<hash>\v<N>\{0, 1…, manifest}         manifest = nome, exibição, quantos blobs, nomes deles
 * <hash> é o FNV-1a de 64 bits do nome, nos dois. storage\ e PersistentLocalStorage\ são iguais.
 *
 * Conferido com o importador do próprio CNF (F11 → System → Import saves), que só leva os saves de história: sem o perfil
 * (Player) e os ajustes (SettingsProfileSettings) o jogo abre como se fosse a primeira vez. Aqui vai tudo.
 *
 * Nada do destino é apagado nem trocado: quem já tem saves no CNF (começou um jogo ou usou o importador dele) fica com todos.
 * Ver mergeSaves.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';

const CONFIG = '00000000-0000-0000-0000-00007952987a';
/** O usuário que cada um usa. O do CNF é fixo no cnf.exe. */
const LARP_USER = path.join('0009000000000001', CONFIG);
const CNF_USER = path.join('000900002C4E0001', `scid-${CONFIG}`);

export interface RawContainer {
  name: string;
  display: string;
  version: number;
  /** Na ordem do manifest. */
  blobs: { name: string; file: string }[];
  /** A pasta dos blobs e a do contêiner; `root` é null no formato antigo do LARP. */
  dir: string;
  root: string | null;
  newest: number;
}

export function containerHash(name: string): string {
  let h = 0xcbf29ce484222325n;
  for (const c of Buffer.from(name, 'utf8')) h = ((h ^ BigInt(c)) * 0x100000001b3n) & 0xffffffffffffffffn;
  return h.toString(16).padStart(16, '0');
}

const dirsIn = (dir: string): string[] => {
  try {
    return fs.readdirSync(dir, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name);
  } catch {
    return [];
  }
};

/** nome, exibição e nomes dos blobs; null se não fechar. No CNF há um contador depois dos dois primeiros. */
export function readManifest(buf: Buffer, cnf: boolean): string[] | null {
  const out: string[] = [];
  let i = 0;
  let count = -1;
  while (i < buf.length) {
    if (i + 4 > buf.length) return null;
    const n = buf.readUInt32LE(i);
    i += 4;
    if (cnf && out.length === 2 && count < 0) {
      count = n;
      continue;
    }
    if (i + n > buf.length) return null;
    out.push(buf.toString('utf8', i, i + n));
    i += n;
  }
  return out.length >= 2 && (!cnf || count === out.length - 2) ? out : null;
}

function writeManifest(c: RawContainer, cnf: boolean): Buffer {
  const u32 = (n: number) => {
    const b = Buffer.alloc(4);
    b.writeUInt32LE(n);
    return b;
  };
  const text = (s: string) => [u32(Buffer.byteLength(s)), Buffer.from(s, 'utf8')];
  return Buffer.concat([...text(c.name), ...text(c.display), ...(cnf ? [u32(c.blobs.length)] : []), ...c.blobs.flatMap(b => text(b.name))]);
}

/** Um contêiner com versões: a mais alta que esteja inteira. */
export function readVersioned(dir: string, cnf: boolean): RawContainer | null {
  const versions = dirsIn(dir).filter(v => /^v[1-9]\d*$/.test(v)).map(v => Number(v.slice(1))).sort((a, b) => b - a);
  for (const version of versions) {
    const at = path.join(dir, `v${version}`);
    try {
      const m = readManifest(fs.readFileSync(path.join(at, 'manifest')), cnf);
      if (!m) continue;
      const blobs = m.slice(2).map((name, i) => ({ name, file: path.join(at, String(i)) }));
      const newest = Math.max(...[...blobs.map(b => b.file), path.join(at, 'manifest')].map(f => fs.statSync(f).mtimeMs));
      return { name: m[0], display: m[1], version, blobs, dir: at, root: dir, newest };
    } catch {
      /* versão incompleta: vale a anterior */
    }
  }
  return null;
}

/** O formato antigo do LARP: um arquivo por blob, com o nome dele, e um .display. */
function readOldLarp(dir: string): RawContainer | null {
  const decode = (s: string) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  };
  const files = fs.readdirSync(dir, { withFileTypes: true }).filter(e => e.isFile() && e.name !== '.display').map(e => e.name).sort();
  if (!files.length) return null;
  const name = decode(path.basename(dir));
  const shown = path.join(dir, '.display');
  const blobs = files.map(f => ({ name: decode(f), file: path.join(dir, f) }));
  return { name, display: fs.existsSync(shown) ? fs.readFileSync(shown, 'utf8') : name, version: 1, blobs, dir, root: null, newest: Math.max(...blobs.map(b => fs.statSync(b.file).mtimeMs)) };
}

/** Os contêineres de uma pasta saves\ ou GameSave\. Com mais de um usuário, fica o mais novo de cada nome. */
export function readContainers(root: string, cnf: boolean): RawContainer[] {
  const byName = new Map<string, RawContainer>();
  for (const user of dirsIn(root))
    for (const config of dirsIn(path.join(root, user)))
      for (const entry of dirsIn(path.join(root, user, config))) {
        if (entry.endsWith('.gone')) continue;
        const dir = path.join(root, user, config, entry);
        const c = cnf || entry.includes('~') ? readVersioned(dir, cnf) : readOldLarp(dir);
        if (c && c.newest > (byName.get(c.name)?.newest ?? 0)) byName.set(c.name, c);
      }
  return [...byName.values()];
}

/** Há algum save de história (SARC0000…), e não só o perfil e os ajustes? */
export const hasStorySave = (root: string, cnf: boolean): boolean => readContainers(root, cnf).some(c => /^SARC\d/i.test(c.name));

/** O usuário que já existe no destino, para o jogo achar os saves onde procura; sem nenhum, o padrão do port. */
function userOf(root: string | null, cnf: boolean): string {
  if (!cnf && root) {
    const found = dirsIn(root).filter(u => /^[0-9a-f]{16}$/i.test(u)).flatMap(u => dirsIn(path.join(root, u)).map(c => path.join(u, c)));
    if (found.length === 1) return found[0];
  }
  return cnf ? CNF_USER : LARP_USER;
}

const isStory = (name: string) => /^SARC\d{4}$/i.test(name);
/** Os slots de história do jogo, como no importador do CNF. */
const SLOTS = Array.from({ length: 15 }, (_, i) => `SARC${String(i).padStart(4, '0')}`);

/** O que identifica um save: o conteúdo dos blobs, sem contar a ordem nem o slot. */
function fingerprint(blobs: RawContainer['blobs']): string {
  const h = createHash('sha256');
  for (const b of [...blobs].sort((x, y) => (x.name < y.name ? -1 : 1))) h.update(`${b.name}\0`).update(fs.readFileSync(b.file));
  return h.digest('hex');
}

/** O mesmo save nos dois lados, e os conteúdos que ele já teve. */
interface Link {
  larp: string;
  cnf: string;
  seen: string[];
}
const readLinks = (file: string): Link[] => {
  try {
    const v = JSON.parse(fs.readFileSync(file, 'utf8')) as Link[];
    return Array.isArray(v) ? v.filter(l => typeof l?.larp === 'string' && typeof l.cnf === 'string' && Array.isArray(l.seen)) : [];
  } catch {
    return [];
  }
};

export interface MergeResult {
  added: number;
  updated: number;
  /** Sem slot vazio: continuam só no port de origem. */
  leftOut: string[];
}

/**
 * Traz para `to` os saves de `from` que faltam lá. Nada do destino é apagado:
 *  - conteúdo que o destino já tem, em qualquer slot: nada a fazer;
 *  - o mesmo save, continuado só na origem: entra como versão nova, ao lado da que existe;
 *  - continuado só no destino, ou apagado lá pelo jogador: fica como está;
 *  - slot ocupado por outro save, ou continuado nos dois: vai para um slot vazio;
 *  - perfil e ajustes: só se o destino não tem os dele, se seguem os daqui, ou se ele ainda não tem save nenhum (`fresh`).
 * `links` é o arquivo que lembra que save de um lado é qual do outro. Com `dry`, só conta.
 */
export async function mergeSaves(o: { from: string; to: string; toCnf: boolean; links: string; dry?: boolean }): Promise<MergeResult> {
  const { toCnf } = o;
  const source = readContainers(o.from, !toCnf);
  const dest = new Map(readContainers(o.to, toCnf).map(c => [c.name, { c, print: fingerprint(c.blobs) }]));
  const prints = new Set([...dest.values()].map(d => d.print));
  const fresh = ![...dest.keys()].some(isStory);
  const links = readLinks(o.links);
  const side = toCnf ? { src: 'larp', dst: 'cnf' } as const : { src: 'cnf', dst: 'larp' } as const;
  const result: MergeResult = { added: 0, updated: 0, leftOut: [] };
  const base = path.join(o.to, userOf(o.to, toCnf));
  const reserved = new Set(source.map(c => c.name));

  const remember = (src: string, dst: string, ...seen: string[]) => {
    let link = links.find(l => l[side.src] === src && l[side.dst] === dst);
    if (!link) {
      // Cada save tem um par só.
      for (let i = links.length - 1; i >= 0; i--) if (links[i][side.src] === src || links[i][side.dst] === dst) links.splice(i, 1);
      links.push((link = { [side.src]: src, [side.dst]: dst, seen: [] } as unknown as Link));
    }
    link.seen = [...new Set([...link.seen, ...seen])].slice(-200);
  };
  const write = async (c: RawContainer, name: string, root: string, version: number) => {
    const renamed = { ...c, name, display: c.display === c.name ? name : c.display };
    if (!o.dry) await writeVersion(renamed, root, version, toCnf);
  };
  const rootFor = (name: string) => path.join(base, toCnf ? containerHash(name) : `${encodeURIComponent(name)}~${containerHash(name)}`);

  // Os mais novos primeiro: se faltar slot, fica de fora o mais antigo.
  for (const c of source.sort((a, b) => b.newest - a.newest)) {
    const print = fingerprint(c.blobs);
    const link = links.find(l => l[side.src] === c.name);
    const name = link?.[side.dst] ?? c.name;
    const there = dest.get(name);
    if (there?.print === print) {
      remember(c.name, name, print);
      continue;
    }
    if (isStory(c.name) && prints.has(print)) {
      const twin = [...dest].find(([, d]) => d.print === print);
      if (twin && !links.some(l => l[side.dst] === twin[0])) remember(c.name, twin[0], print);
      continue;
    }
    // O que já se sabe ter sido este save: as sincronizações anteriores e as versões antigas que o port guarda.
    const mine = new Set([...(link?.seen ?? []), ...olderPrints(c, !toCnf)]);
    if (!there) {
      if (link?.seen.includes(print)) continue;
      if (!isStory(c.name) || SLOTS.includes(name) || !link) {
        await write(c, name, rootFor(name), c.version);
        dest.set(name, { c, print });
        prints.add(print);
        remember(c.name, name, print);
        result.added++;
        continue;
      }
    } else {
      if (link?.seen.includes(print) && !mine.has(there.print)) continue; // só o destino andou
      if (olderPrints(there.c, toCnf).has(print)) continue; // o daqui é uma versão antiga do de lá
      const follows = mine.has(there.print);
      if (there.c.root && (isStory(c.name) ? follows : follows || fresh)) {
        if (link?.seen.includes(print) && there.c.newest > c.newest) continue;
        await write(c, name, there.c.root, there.c.version + 1);
        remember(c.name, name, there.print, print);
        dest.set(name, { c, print });
        prints.add(print);
        result.updated++;
        continue;
      }
      if (!isStory(c.name)) continue; // o perfil e os ajustes do destino ficam
    }
    const free = SLOTS.find(s => !dest.has(s) && !reserved.has(s)) ?? SLOTS.find(s => !dest.has(s));
    if (!free) {
      result.leftOut.push(c.display || c.name);
      continue;
    }
    await write(c, free, rootFor(free), 1);
    dest.set(free, { c, print });
    prints.add(print);
    remember(c.name, free, print);
    result.added++;
  }
  if (!o.dry) {
    await fsp.writeFile(`${o.links}.tmp`, JSON.stringify(links), 'utf8');
    await fsp.rename(`${o.links}.tmp`, o.links);
  }
  return result;
}

/** Os conteúdos das versões anteriores de um contêiner (o LARP guarda três). */
function olderPrints(c: RawContainer, cnf: boolean): Set<string> {
  const out = new Set<string>();
  if (!c.root) return out;
  for (const v of dirsIn(c.root)) {
    if (!/^v[1-9]\d*$/.test(v) || v === `v${c.version}`) continue;
    try {
      const at = path.join(c.root, v);
      const m = readManifest(fs.readFileSync(path.join(at, 'manifest')), cnf);
      if (m) out.add(fingerprint(m.slice(2).map((name, i) => ({ name, file: path.join(at, String(i)) }))));
    } catch {
      /* versão incompleta */
    }
  }
  return out;
}

/** Grava uma versão numa pasta à parte e só então a põe no lugar: o jogo nunca vê metade de um save. */
async function writeVersion(c: RawContainer, root: string, version: number, cnf: boolean): Promise<void> {
  const final = path.join(root, `v${version}`);
  if (fs.existsSync(final)) throw new Error(`já existe: ${final}`);
  await fsp.mkdir(root, { recursive: true });
  const dir = path.join(root, `.vicestation-${version}`);
  await fsp.rm(dir, { recursive: true, force: true });
  await fsp.mkdir(dir);
  try {
    const put = async (name: string, data: Buffer, time: number) => {
      const file = path.join(dir, name);
      await fsp.writeFile(file, data);
      // A data é a do save: é por ela que se sabe qual é o mais novo.
      await fsp.utimes(file, time / 1000, time / 1000);
    };
    for (const [i, b] of c.blobs.entries()) await put(String(i), await fsp.readFile(b.file), (await fsp.stat(b.file)).mtimeMs);
    if (!cnf) {
      const count = Buffer.alloc(4);
      count.writeUInt32LE(c.blobs.length);
      await put('blobs', count, c.newest);
    }
    await put('manifest', writeManifest(c, cnf), c.newest);
    await fsp.rename(dir, final);
  } catch (error) {
    await fsp.rm(dir, { recursive: true, force: true }).catch(() => {});
    throw error;
  }
}

/** storage\ e PersistentLocalStorage\ (fotos e afins): só entra o que falta. */
export async function mergeStorage(from: string, to: string): Promise<void> {
  if (fs.existsSync(from)) await fsp.cp(from, to, { recursive: true, force: false, errorOnExist: false, preserveTimestamps: true });
}
