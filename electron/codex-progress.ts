/**
 * Primeira abertura do VIce Codex no VIceStation: traz o que o jogador já tinha marcado no Codex instalado à parte e no
 * mapa antigo do VIceStation. Só lê os arquivos de origem.
 */
import fs from 'node:fs';
import path from 'node:path';

const KEYS = ['vice-codex-map', 'vice-codex-checks', 'vice-codex-manual', 'vice-codex-builds'];
type Docs = Record<string, { rev: number; value: Record<string, unknown> }>;
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const read = (file: string): unknown => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
};

export function importProgress(home: string, userData: string, standalone: string): boolean {
  const file = path.join(home, 'progress.json');
  if (fs.existsSync(file)) return false;
  const docs: Docs = {};
  const other = read(path.join(standalone, 'progress.json'));
  if (object(other)) for (const k of KEYS) {
    const d = other[k];
    if (object(d) && object(d.value) && Number.isInteger(d.rev)) docs[k] = { rev: d.rev as number, value: d.value };
  }
  const packs = read(path.join(userData, 'map-progress.json'));
  const old = object(packs) && object(packs.packs) ? packs.packs.leonida : null;
  if (object(old)) {
    const now = docs[KEYS[0]] ?? { rev: 0, value: { done: {}, notes: {}, custom: [] } };
    const custom = Array.isArray(now.value.custom) ? (now.value.custom as { id?: string }[]) : [];
    const mine = (Array.isArray(old.custom) ? (old.custom as { id?: string }[]) : []).filter(m => object(m) && !custom.some(c => c.id === m.id));
    const both = (k: string) => ({ ...(object(old[k]) ? (old[k] as object) : {}), ...(object(now.value[k]) ? (now.value[k] as object) : {}) });
    docs[KEYS[0]] = { rev: now.rev + 1, value: { ...now.value, done: both('done'), notes: both('notes'), custom: [...custom, ...mine] } };
  }
  if (!Object.keys(docs).length) return false;
  fs.mkdirSync(home, { recursive: true });
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(docs), 'utf8');
  fs.renameSync(`${file}.tmp`, file);
  return true;
}
