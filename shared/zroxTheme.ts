/**
 * Tema do VIceMenu no overlay do jogo. O menu dentro do jogo é um movie Scaleform (GFX) que vem dentro do
 * Z-ROX.exe; o título, o rodapé e as cores são constantes do código ActionScript desse movie. Aqui geramos
 * uma cópia do executável com o nosso tema: trocamos só valores do "constant pool" do código (cores e textos)
 * e ajustamos um texto de erro que nunca aparece para o movie ficar exatamente do mesmo tamanho, sem mexer em
 * mais nenhum byte do executável. Puro (sem Node nem DOM), para o processo principal e os testes.
 *
 * Se algo não estiver como esperado (outra versão do Z-ROX), applyZroxTheme lança erro e quem chamou usa o
 * executável original.
 */

export const MENU_NAME = 'VIceMenu';

/** Cores do overlay (0xRRGGBB): as do Z-ROX e as nossas, na paleta Vice City do VIceStation. */
export const ZROX_COLORS: { name: string; from: number; to: number }[] = [
  { name: 'BANNER_TOP', from: 0x161616, to: 0x3a1030 },
  { name: 'BANNER_BOTTOM', from: 0x050505, to: 0x12061a },
  { name: 'ACCENT', from: 0x2fd46b, to: 0xff4fa3 },
  { name: 'ACCENT_DARK', from: 0x13803a, to: 0xc81e6e },
  { name: 'TEXT_DIM', from: 0x9a9a9a, to: 0xb7a6c4 },
  { name: 'TEXT_DARK', from: 0x0c0c0c, to: 0x1a0b14 },
  { name: 'LINE', from: 0x2a2a2a, to: 0x3b2440 },
];

/** Textos do overlay: o nome no título e no rodapé. */
const TEXTS: [string, string][] = [
  ['Z-ROX', MENU_NAME],
  ['Z-ROX  ·  ', `${MENU_NAME}  ·  `],
];

/**
 * Idioma do menu do Z-ROX (linha language do Z-ROX settings.txt) para cada idioma do VIceStation. O Z-ROX
 * não tem holandês nem árabe (e a fonte do menu não desenha árabe): nesses fica em inglês.
 */
export const ZROX_LANGUAGE: Record<string, string> = {
  'pt-BR': 'pt-BR',
  en: 'en',
  es: 'es-ES',
  fr: 'fr',
  de: 'de',
  it: 'it',
  nl: 'en',
  pl: 'pl',
  ru: 'ru',
  tr: 'tr',
  ja: 'ja',
  ko: 'ko',
  'zh-CN': 'zh-Hans',
  ar: 'en',
};

type OverlayText = 'MOD MENU' | 'MAIN MENU' | 'SEARCH: ' | 'No matches';
/**
 * Textos fixos do overlay, que o Z-ROX não traduz (estão no código do movie). Em chinês, japonês e coreano
 * só entram letras que o Z-ROX já usa nos textos dele: a fonte do menu só desenha essas (zrox.log:
 * "letters needed … made"); por isso "SEARCH:" fica em inglês nesses três. Cabem na folga do movie.
 */
export const OVERLAY_TEXTS: Record<string, Partial<Record<OverlayText, string>>> = {
  'pt-BR': { 'MOD MENU': 'MENU DE MODS', 'MAIN MENU': 'MENU PRINCIPAL', 'SEARCH: ': 'BUSCAR: ', 'No matches': 'Nada encontrado' },
  'es-ES': { 'MOD MENU': 'MENÚ MODS', 'MAIN MENU': 'MENÚ PRINCIPAL', 'SEARCH: ': 'BUSCAR: ', 'No matches': 'Sin resultados' },
  fr: { 'MOD MENU': 'MENU MODS', 'MAIN MENU': 'MENU PRINCIPAL', 'SEARCH: ': 'RECHERCHE: ', 'No matches': 'Rien trouvé' },
  de: { 'MOD MENU': 'MOD-MENÜ', 'MAIN MENU': 'HAUPTMENÜ', 'SEARCH: ': 'SUCHE: ', 'No matches': 'Keine Treffer' },
  it: { 'MOD MENU': 'MENU MOD', 'MAIN MENU': 'MENU PRINCIPALE', 'SEARCH: ': 'CERCA: ', 'No matches': 'Nessun risultato' },
  pl: { 'MOD MENU': 'MENU MODÓW', 'MAIN MENU': 'MENU GŁÓWNE', 'SEARCH: ': 'SZUKAJ: ', 'No matches': 'Brak wyników' },
  ru: { 'MOD MENU': 'МОД-МЕНЮ', 'MAIN MENU': 'МЕНЮ', 'SEARCH: ': 'ПОИСК: ', 'No matches': 'Пусто' },
  tr: { 'MOD MENU': 'MOD MENÜSÜ', 'MAIN MENU': 'ANA MENÜ', 'SEARCH: ': 'ARA: ', 'No matches': 'Sonuç yok' },
  ja: { 'MOD MENU': 'MODメニュー', 'MAIN MENU': 'メニュー', 'No matches': 'なし' },
  ko: { 'MOD MENU': 'MOD 메뉴', 'MAIN MENU': '메인 메뉴', 'No matches': '없음' },
  'zh-Hans': { 'MOD MENU': 'MOD 菜单', 'MAIN MENU': '主菜单', 'No matches': '没有' },
};

/** Texto de erro de data do Haxe (nunca aparece no menu): absorve a diferença de tamanho. */
const FILLER = 'Invalid date format : ';

const enc = new TextEncoder();
const dec = new TextDecoder();

function indexOf(hay: Uint8Array, needle: Uint8Array, from = 0): number {
  outer: for (let i = from; i <= hay.length - needle.length; i++) {
    for (let j = 0; j < needle.length; j++) if (hay[i + j] !== needle[j]) continue outer;
    return i;
  }
  return -1;
}

const u32 = (b: Uint8Array, p: number) => (b[p] | (b[p + 1] << 8) | (b[p + 2] << 16) | (b[p + 3] << 24)) >>> 0;
function putU32(b: Uint8Array, p: number, v: number) {
  b[p] = v & 255;
  b[p + 1] = (v >>> 8) & 255;
  b[p + 2] = (v >>> 16) & 255;
  b[p + 3] = (v >>> 24) & 255;
}

function u30(b: Uint8Array, p: number): [number, number] {
  let v = 0;
  for (let s = 0; s < 35; s += 7) {
    const c = b[p++];
    v += (c & 0x7f) * 2 ** s;
    if (!(c & 0x80)) break;
  }
  return [v, p];
}
function encU30(v: number): number[] {
  const out: number[] = [];
  v >>>= 0;
  do {
    let c = v & 0x7f;
    v >>>= 7;
    if (v) c |= 0x80;
    out.push(c);
  } while (v);
  return out;
}
/** s32 do ABC: 32 bits com sinal, gravado como u30 de 32 bits. */
const encS32 = (v: number) => encU30(v >>> 0);

/** Acha o movie do menu: cabeçalho "GFX" + versão + tamanho, com "zrox_set" dentro. */
export function findMenuMovie(exe: Uint8Array): { offset: number; length: number } {
  const sig = enc.encode('GFX');
  const marker = enc.encode('zrox_set');
  for (let p = indexOf(exe, sig); p >= 0; p = indexOf(exe, sig, p + 1)) {
    const ver = exe[p + 3];
    const length = u32(exe, p + 4);
    if (ver < 6 || ver > 40 || length < 1000 || length > 4_000_000 || p + length > exe.length) continue;
    const at = indexOf(exe.subarray(p, p + length), marker);
    if (at >= 0) return { offset: p, length };
  }
  throw new Error('menu movie not found');
}

interface Tag {
  code: number;
  /** Início do cabeçalho do tag e do conteúdo. */
  head: number;
  body: number;
  length: number;
}

function readTags(movie: Uint8Array): Tag[] {
  const nbits = movie[8] >> 3;
  let p = 8 + Math.ceil((5 + 4 * nbits) / 8) + 4;
  const tags: Tag[] = [];
  while (p < movie.length) {
    const head = p;
    const cl = movie[p] | (movie[p + 1] << 8);
    p += 2;
    let length = cl & 0x3f;
    if (length === 0x3f) {
      length = u32(movie, p);
      p += 4;
    }
    tags.push({ code: cl >> 6, head, body: p, length });
    p += length;
    if (cl >> 6 === 0) break;
  }
  return tags;
}

/** Troca valores no constant pool de um bloco ABC (DoABC2). Os índices do pool não mudam. */
function rethemeAbc(tag: Uint8Array, extra: [string, string][] = []): Uint8Array {
  let p = 4;
  while (tag[p] !== 0) p++;
  p += 1 + 4; // nome\0, minor/major
  const poolStart = p;
  // ints
  let n: number;
  [n, p] = u30(tag, p);
  const ints: number[] = [];
  for (let i = 1; i < n; i++) {
    let v: number;
    [v, p] = u30(tag, p);
    ints.push(v | 0);
  }
  // uints
  const uintsCountStart = p;
  [n, p] = u30(tag, p);
  for (let i = 1; i < n; i++) p = u30(tag, p)[1];
  // doubles
  [n, p] = u30(tag, p);
  p += Math.max(0, n - 1) * 8;
  const doublesEnd = p;
  // strings
  [n, p] = u30(tag, p);
  const strings: string[] = [];
  for (let i = 1; i < n; i++) {
    let len: number;
    [len, p] = u30(tag, p);
    strings.push(dec.decode(tag.subarray(p, p + len)));
    p += len;
  }
  const poolRestStart = p;

  for (const c of ZROX_COLORS) {
    const i = ints.indexOf(c.from);
    if (i < 0 || ints.indexOf(c.from, i + 1) >= 0) throw new Error(`color ${c.name} not found`);
    ints[i] = c.to;
  }
  for (const [from, to] of [...TEXTS, ...extra]) {
    const i = strings.indexOf(from);
    if (i < 0) throw new Error(`text "${from}" not found`);
    strings[i] = to;
  }
  const filler = strings.indexOf(FILLER);
  if (filler < 0) throw new Error('filler not found');

  // Os uints e doubles são copiados como estão (com a contagem de uints, logo depois do último int).
  const buildPool = () => {
    const out: number[] = [...encU30(ints.length + 1)];
    for (const v of ints) out.push(...encS32(v));
    out.push(...tag.subarray(uintsCountStart, doublesEnd));
    out.push(...encU30(strings.length + 1));
    for (const s of strings) {
      const b = enc.encode(s);
      out.push(...encU30(b.length), ...b);
    }
    return out;
  };
  const oldLen = poolRestStart - poolStart;
  let pool = buildPool();
  const diff = pool.length - oldLen;
  const fillerBytes = enc.encode(FILLER).length - diff;
  if (fillerBytes < 0) throw new Error('theme too large');
  strings[filler] = 'Bad date: '.padEnd(fillerBytes, ' ').slice(0, fillerBytes);
  pool = buildPool();
  if (pool.length !== oldLen) throw new Error('pool size mismatch');

  const out = new Uint8Array(tag.length);
  out.set(tag.subarray(0, poolStart), 0);
  out.set(pool, poolStart);
  out.set(tag.subarray(poolRestStart), poolStart + pool.length);
  return out;
}

/**
 * Devolve uma cópia do Z-ROX.exe com o tema do VIceMenu no overlay (mesmo tamanho). Com o idioma do Z-ROX
 * (ZROX_LANGUAGE), traduz também os textos fixos do overlay; se não couberem, fica só o tema.
 */
export function applyZroxTheme(exe: Uint8Array, zroxLanguage?: string): Uint8Array {
  const texts = Object.entries(OVERLAY_TEXTS[zroxLanguage ?? ''] ?? {}) as [string, string][];
  if (texts.length) {
    try {
      return themeExe(exe, texts);
    } catch (error) {
      if (!(error instanceof Error) || error.message !== 'theme too large') throw error;
    }
  }
  return themeExe(exe, []);
}

function themeExe(exe: Uint8Array, extra: [string, string][]): Uint8Array {
  const { offset, length } = findMenuMovie(exe);
  const movie = exe.subarray(offset, offset + length);
  const abcTags = readTags(movie).filter(t => t.code === 82);
  if (abcTags.length !== 1) throw new Error('menu code not found');
  const t = abcTags[0];
  const themed = rethemeAbc(movie.subarray(t.body, t.body + t.length), extra);
  const out = new Uint8Array(exe);
  out.set(themed, offset + t.body);
  if (u32(out, offset + 4) !== length) putU32(out, offset + 4, length);
  return out;
}

/** Lê o título e as cores do overlay de um executável (para conferir o tema). */
export function readZroxTheme(exe: Uint8Array): { strings: string[]; ints: number[] } {
  const { offset, length } = findMenuMovie(exe);
  const movie = exe.subarray(offset, offset + length);
  const t = readTags(movie).find(x => x.code === 82);
  if (!t) throw new Error('menu code not found');
  const tag = movie.subarray(t.body, t.body + t.length);
  let p = 4;
  while (tag[p] !== 0) p++;
  p += 5;
  let n: number;
  [n, p] = u30(tag, p);
  const ints: number[] = [];
  for (let i = 1; i < n; i++) {
    let v: number;
    [v, p] = u30(tag, p);
    ints.push(v | 0);
  }
  [n, p] = u30(tag, p);
  for (let i = 1; i < n; i++) p = u30(tag, p)[1];
  [n, p] = u30(tag, p);
  p += Math.max(0, n - 1) * 8;
  [n, p] = u30(tag, p);
  const strings: string[] = [];
  for (let i = 1; i < n; i++) {
    let len: number;
    [len, p] = u30(tag, p);
    strings.push(dec.decode(tag.subarray(p, p + len)));
    p += len;
  }
  return { strings, ints };
}
