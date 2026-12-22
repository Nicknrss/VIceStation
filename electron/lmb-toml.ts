/**
 * lmb.toml do LARP More Better: leitura e alteração linha a linha. O launcher e o F10 dele gravam no mesmo
 * arquivo, com chaves que o VIceStation não conhece: tudo o que não foi mudado fica exatamente como estava.
 */
import { lmbFields } from '../shared/larp/port-settings';

const HEADER = /^\s*\[([^[\]]+)\]\s*(?:#.*)?$/;
const PAIR = /^(\s*)([A-Za-z0-9_-]+|"[^"]*")(\s*=\s*)(.*)$/;
const unquote = (k: string) => (k.startsWith('"') ? k.slice(1, -1) : k);

/** Separa o valor do comentário no fim da linha, respeitando as aspas. */
function splitValue(rest: string): { value: string; comment: string } {
  let quote = '';
  for (let i = 0; i < rest.length; i++) {
    const c = rest[i];
    if (quote) {
      if (c === '\\' && quote === '"') i++;
      else if (c === quote) quote = '';
    } else if (c === '"' || c === "'") quote = c;
    else if (c === '#') return { value: rest.slice(0, i).trim(), comment: rest.slice(i) };
  }
  return { value: rest.trim(), comment: '' };
}

function plain(value: string): string {
  if (/^".*"$/s.test(value)) {
    try {
      return JSON.parse(value) as string;
    } catch {
      return value.slice(1, -1);
    }
  }
  return /^'.*'$/s.test(value) ? value.slice(1, -1) : value;
}

/** Todas as chaves simples, como "seção.chave" → texto. */
export function parseToml(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  let section = '';
  for (const line of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const h = HEADER.exec(line);
    if (h) {
      section = h[1].trim();
      continue;
    }
    if (/^\s*\[\[/.test(line)) section = '[[';
    const m = PAIR.exec(line);
    if (m && !line.trim().startsWith('#')) out[`${section}.${unquote(m[2])}`] = plain(splitValue(m[4]).value);
  }
  return out;
}

export type TomlValue = string | number | boolean;
const literal = (v: TomlValue): string => (typeof v === 'string' ? JSON.stringify(v) : String(v));

/** Grava uma chave (null apaga a linha, e o LMB volta ao padrão dele). O resto do arquivo não muda. */
export function setToml(text: string, section: string, key: string, value: TomlValue | null): string {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  let current = '';
  let start = -1;
  let last = -1;
  const hits: number[] = [];
  lines.forEach((line, i) => {
    const h = HEADER.exec(line);
    if (h || /^\s*\[\[/.test(line)) {
      current = h ? h[1].trim() : '[[';
      if (current === section && start < 0) start = last = i;
      return;
    }
    if (current !== section) return;
    const m = PAIR.exec(line);
    if (!m || line.trim().startsWith('#')) return;
    last = i;
    if (unquote(m[2]) === key) hits.push(i);
  });
  if (value === null) {
    for (const i of hits.reverse()) lines.splice(i, 1);
  } else if (hits.length) {
    const m = PAIR.exec(lines[hits[0]])!;
    const { comment } = splitValue(m[4]);
    lines[hits[0]] = `${m[1]}${m[2]}${m[3]}${literal(value)}${comment ? ` ${comment}` : ''}`;
    for (const i of hits.slice(1).reverse()) lines.splice(i, 1);
  } else if (start >= 0) lines.splice(last + 1, 0, `${key} = ${literal(value)}`);
  else lines.push(...(lines.length ? [''] : []), `[${section}]`, `${key} = ${literal(value)}`);
  return lines.length ? lines.join(eol) + eol : '';
}

const TRUE = /^(true|on|1|yes)$/i;
const FALSE = /^(false|off|0|no)$/i;
const sameValue = (a: string, b: string) => a.toLowerCase() === b.toLowerCase() || (a !== '' && b !== '' && Number(a) === Number(b));

/** Os ajustes do lmb.toml com os nomes e os valores do VIceStation. */
export function lmbValues(text: string): Record<string, string> {
  const raw = parseToml(text);
  const out: Record<string, string> = {};
  for (const [key, f] of lmbFields()) {
    let v = raw[`${f.section}.${f.name}`];
    if (v === undefined || v === '' || v === 'default' || v === 'match_monitor') continue;
    if (f.type === 'bool') v = TRUE.test(v) ? 'on' : FALSE.test(v) ? 'off' : v;
    const mapped = Object.entries(f.map ?? {}).find(([, theirs]) => sameValue(theirs, v))?.[0];
    v = mapped ?? (/^-?\d+\.\d+$/.test(v) ? String(Number(v)) : v);
    // 0 quer dizer "sem escolha" nestes números do LMB.
    if (v === '0' && ['frame_rate', 'hdr_peak_nits', 'first_person_fov'].includes(key)) continue;
    out[key] = v;
  }
  return out;
}

/** Aplica ajustes do VIceStation; "default" tira a chave do arquivo. */
export function applyLmb(text: string, patch: Record<string, string>): string {
  let out = text;
  for (const [key, value] of Object.entries(patch)) {
    const f = lmbFields().get(key);
    if (!f) continue;
    const theirs = f.map?.[value] ?? value;
    out = setToml(out, f.section, f.name, value === 'default' ? null : f.type === 'bool' ? TRUE.test(theirs) : f.type === 'number' ? Number(theirs) : theirs);
  }
  return out;
}
