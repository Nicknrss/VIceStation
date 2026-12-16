/**
 * Conquistas gravadas pelo próprio jogo dentro do save de história.
 *
 * Cada save (contêiner SARC0000...SARC0015, blob "Save Game Data") guarda uma marca por conquista. É a
 * fonte mais confiável que existe: vale para qualquer port (todos usam a mesma pasta de saves), para
 * conquistas ganhas com o VIceStation fechado e para saves antigos. Só leitura: nada é gravado no save.
 *
 * Formato (contêiner ASAV): portado do Makita Launcher (GPL-3.0, src/achievements/story.rs e src/saves.rs,
 * git.gtahub.st/makita/makita-launcher), que se baseia na pesquisa do Save Garage (github.com/NotHGM/save-garage).
 *   cabeçalho de 0x170 bytes com soma de verificação → AES-256-CTR → bloco LZ4 → JSAV (índice + blocos JSON).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ACHIEVEMENT_SAVE_HASHES } from '../shared/achievement-ids';
import { TITLE_ID } from './saves';

const HEADER = 0x170;
const TAG = 32;
const MAX_SAVE = 32 * 1024 * 1024;
const MAX_DECODED = 64 * 1024 * 1024;
const CHALLENGES = 0x3000010d;

// Constantes fixas do formato do save: iguais para todo mundo, não dependem de conta nem de jogador.
const SAVE_KEY = Buffer.from('76a15074d1daeea87a1d19efac61e8bab3cce5a19658c5f5cb998d2261919eb2', 'hex');
const COUNTER = Buffer.from('6370edc3c58aa56eaac4550b68556e06', 'hex');

export interface StorySave {
  /** Conclusão da história em % (o número do menu de carregar). */
  percent: number;
  /** Quando o jogo gravou (ISO). */
  savedAt: string;
  /** Números (1 a 54) das conquistas já ganhas neste save. */
  ids: number[];
}

/** Jenkins one-at-a-time sobre bytes com sinal, como o jogo calcula, pulando o próprio campo da soma. */
export function headerChecksum(header: Uint8Array): number {
  let x = 0x4bf672ed;
  for (let i = 0; i < HEADER; i++) {
    const b = i >= 0x160 && i < 0x164 ? 0 : header[i];
    x = (x + (b > 127 ? b - 256 : b)) | 0;
    x = (x + (x << 10)) | 0;
    x ^= x >>> 6;
  }
  x = (x + (x << 3)) | 0;
  x ^= x >>> 11;
  return (x + (x << 15)) >>> 0;
}

/** Descompacta um bloco LZ4 puro; confere todos os limites e o tamanho final. */
export function lz4Block(src: Uint8Array, size: number): Buffer {
  const out = Buffer.alloc(size);
  const bad = () => new Error('invalid LZ4 block');
  let i = 0;
  let o = 0;
  const length = (n: number) => {
    if (n !== 15) return n;
    for (;;) {
      if (i >= src.length) throw bad();
      const b = src[i++];
      n += b;
      if (b !== 255) return n;
    }
  };
  while (i < src.length) {
    const token = src[i++];
    const literals = length(token >> 4);
    if (i + literals > src.length || o + literals > size) throw bad();
    out.set(src.subarray(i, i + literals), o);
    i += literals;
    o += literals;
    if (i === src.length) break;
    if (i + 2 > src.length) throw bad();
    const back = src[i] | (src[i + 1] << 8);
    i += 2;
    const match = length(token & 15) + 4;
    if (!back || back > o || o + match > size) throw bad();
    // Byte a byte: as cópias do LZ4 podem se sobrepor.
    for (let k = 0; k < match; k++, o++) out[o] = out[o - back];
  }
  if (o !== size) throw bad();
  return out;
}

/** Lê um "Save Game Data" de história; erro se não for um save íntegro desse formato. */
export function decodeStorySave(raw: Buffer): StorySave {
  if (raw.length <= HEADER + TAG || raw.length > MAX_SAVE || raw.toString('latin1', 0, 4) !== 'ASAV') throw new Error('not a story save');
  const u32 = (o: number) => raw.readUInt32LE(o);
  const packedEnd = u32(0x18);
  const decodedEnd = u32(0x1c);
  const end = u32(0x168);
  const percent = raw.readFloatLE(0x158);
  if (
    u32(8) !== 1 || // 1 = save de história
    u32(16) !== 0x180 ||
    u32(20) !== HEADER ||
    end > raw.length ||
    headerChecksum(raw) !== u32(0x160) ||
    !(percent >= 0 && percent <= 100) ||
    decodedEnd <= HEADER ||
    decodedEnd > HEADER + MAX_DECODED ||
    packedEnd <= HEADER ||
    packedEnd >= end - TAG
  )
    throw new Error('invalid story save header');
  const body = raw.subarray(HEADER, end - TAG);
  const plain = crypto.createDecipheriv('aes-256-ctr', SAVE_KEY, COUNTER).update(body);
  const pad = end - TAG - packedEnd;
  if (pad < 1 || pad > 16 || plain.subarray(packedEnd - HEADER).some(b => b !== pad)) throw new Error('invalid story save padding');
  const jsav = lz4Block(plain.subarray(0, packedEnd - HEADER), decodedEnd - HEADER);
  if (jsav.toString('latin1', 0, 4) !== 'JSAV') throw new Error('invalid story save data');
  const blocks = jsav.readUInt32LE(8);
  if (blocks < 1 || blocks > 4096) throw new Error('invalid story save index');
  for (let i = 0; i < blocks; i++) {
    const at = 16 + i * 20;
    if (jsav.readUInt32LE(at) !== CHALLENGES) continue;
    const offset = jsav.readUInt32LE(at + 12);
    const section = jsav.subarray(offset, offset + jsav.readUInt32LE(at + 16));
    const ids = readAwards(JSON.parse(section.toString('utf8')));
    // 100% de conclusão é a própria conquista nº 13.
    if (percent === 100 && !ids.includes(13)) ids.push(13);
    return { percent, savedAt: new Date(Number(raw.readBigUInt64LE(0x20)) * 1000).toISOString(), ids: ids.sort((a, b) => a - b) };
  }
  throw new Error('story save without awards');
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function readAwards(section: any): number[] {
  const sets: any[] = section?.['$0x7a47cb05']?.['$0x3000010d']?.['$0x0d01aa6b'];
  const records: any[] | undefined = Array.isArray(sets) ? sets.find(s => s?.['$0xe3232852']?.$data === '0x348d4be2')?.['$0x272d68ad'] : undefined;
  if (!Array.isArray(records)) throw new Error('story save without the award set');
  const ids: number[] = [];
  let known = 0;
  for (const r of records) {
    const id = ACHIEVEMENT_SAVE_HASHES.indexOf(String(r?.['$0xb96168ee']?.$data)) + 1;
    if (!id) continue;
    known++;
    if (r['$0x5b6d61b8'] === true) ids.push(id);
  }
  if (!known) throw new Error('unknown award set');
  return ids;
}

function subdirs(dir: string): string[] {
  try {
    return fs.readdirSync(dir, { withFileTypes: true }).filter(e => e.isDirectory() && !e.name.startsWith('.')).map(e => e.name);
  } catch {
    return [];
  }
}

/** manifest de um contêiner: textos com tamanho (u32) antes; os dois primeiros são o nome, o resto são os blobs. */
function manifestNames(file: string): string[] | null {
  try {
    const b = fs.readFileSync(file);
    const out: string[] = [];
    for (let i = 0; i < b.length; ) {
      const n = b.readUInt32LE(i);
      if (i + 4 + n > b.length) return null;
      out.push(b.toString('utf8', i + 4, i + 4 + n));
      i += 4 + n;
    }
    return out.length >= 2 ? out : null;
  } catch {
    return null;
  }
}

/** Os "Save Game Data" da versão confirmada de cada save de história da pasta do port. */
export function storySaveFiles(larpDir: string): string[] {
  const root = path.join(larpDir, 'data', TITLE_ID, 'saves');
  const out: string[] = [];
  for (const user of subdirs(root))
    for (const config of subdirs(path.join(root, user)))
      for (const slot of subdirs(path.join(root, user, config))) {
        if (!slot.startsWith('SARC') || slot.endsWith('.gone')) continue;
        const dir = path.join(root, user, config, slot);
        if (!slot.includes('~')) {
          // Formato antigo: o blob fica direto na pasta, com o nome dele (às vezes com o espaço codificado).
          const name = ['Save Game Data', 'Save%20Game%20Data'].find(n => fs.existsSync(path.join(dir, n)));
          if (name) out.push(path.join(dir, name));
          continue;
        }
        const versions = subdirs(dir).filter(v => /^v[1-9]\d*$/.test(v)).sort((a, b) => Number(b.slice(1)) - Number(a.slice(1)));
        for (const v of versions) {
          const names = manifestNames(path.join(dir, v, 'manifest'));
          if (!names) continue;
          const index = names.slice(2).indexOf('Save Game Data');
          if (index >= 0) out.push(path.join(dir, v, String(index)));
          break;
        }
      }
  return out;
}

const cache = new Map<string, { sig: string; save: StorySave | null }>();

/** Lê todos os saves de história; um arquivo que não mudou não é relido. */
export function readStorySaves(larpDir: string, onError?: (file: string, error: unknown) => void): StorySave[] {
  const out: StorySave[] = [];
  for (const file of storySaveFiles(larpDir)) {
    try {
      const st = fs.statSync(file);
      const sig = `${st.size}:${st.mtimeMs}`;
      let hit = cache.get(file);
      if (hit?.sig !== sig) {
        hit = { sig, save: null };
        // Guardado antes de ler: um save que não dá para entender é avisado uma vez, não a cada leitura.
        cache.set(file, hit);
        hit.save = decodeStorySave(fs.readFileSync(file));
      }
      if (hit.save) out.push(hit.save);
    } catch (error) {
      onError?.(file, error);
    }
  }
  return out;
}
