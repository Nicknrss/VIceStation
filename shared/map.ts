/**
 * Mapa interativo (tracker) do VIceStation.
 *
 * O mapa vem de um "pacote do mapa": uma pasta (ou .zip) com map.json e a imagem do mapa. O VIceStation não
 * traz arte do jogo por conta própria: o pacote é importado pelo usuário ou vem junto quando há autorização
 * de quem fez o mapa (o crédito do pacote aparece sempre na tela).
 *
 * map.json (format 1):
 *   {
 *     "format": 1, "id": "leonida", "name": "Leonida",
 *     "credit": { "text": "Mapa e marcadores: …", "url": "https://…" },
 *     "image": { "file": "map.webp", "width": 8192, "height": 8192 },
 *     "categories": [{ "id": "collectibles", "name": "Colecionáveis", "color": "#e5b84b", "group": "Itens" }],
 *     "markers": [{ "id": "c-001", "category": "collectibles", "name": "…", "description": "…", "x": 1200, "y": 3400, "region": "Vice City" }]
 *   }
 * x e y são pixels da imagem (0,0 no canto superior esquerdo). Textos podem ser uma string ou um objeto por
 * idioma ({ "pt-BR": "…", "en": "…" }).
 *
 * Opcionais:
 *   - categories[].icon: o desenho do ícone da categoria, uma lista de caminhos SVG ("d") numa grade 24×24, traço
 *     sem preenchimento (o formato dos ícones Lucide). Sem ícone, o marcador mostra a inicial da categoria.
 *     Ícone e não só cor: quem é daltônico distingue as categorias pela forma.
 *   - regions: [{ "id": "vice-city", "name": "Vice City", "rings": [[[x, y], …], …] }]. Contornos das regiões,
 *     em pixels da imagem (regra par-ímpar: um anel dentro de outro é um buraco). Passar o mouse mostra o nome.
 *
 * O progresso (o que já foi feito, notas e marcadores criados pelo usuário) fica separado, por pacote, em
 * map-progress.json na pasta de dados do VIceStation.
 */

export type LocalText = string | Record<string, string>;

export interface MapCategory {
  id: string;
  name: LocalText;
  color: string;
  group?: LocalText;
  /** Caminhos SVG ("d") numa grade 24×24, desenhados com traço. */
  icon?: string[];
}

export interface MapRegion {
  id: string;
  name: LocalText;
  /** Anéis do contorno, em pixels da imagem. */
  rings: [number, number][][];
}

export interface MapMarker {
  id: string;
  category: string;
  name: LocalText;
  description?: LocalText;
  x: number;
  y: number;
  region?: LocalText;
}

export interface MapPack {
  format: 1;
  id: string;
  name: LocalText;
  credit?: { text: LocalText; url?: string };
  image: { file: string; width: number; height: number };
  categories: MapCategory[];
  markers: MapMarker[];
  regions?: MapRegion[];
}

/** Marcador criado pelo usuário (clique direito no mapa). Sempre na categoria "custom". */
export interface CustomMarker {
  id: string;
  name: string;
  description?: string;
  x: number;
  y: number;
  createdAt: string;
}

export interface MapProgress {
  /** id do marcador → quando foi marcado como feito. */
  done: Record<string, string>;
  /** id do marcador → nota do usuário. */
  notes: Record<string, string>;
  custom: CustomMarker[];
}

/** Estado completo do mapa para a interface (app, janela do mapa e segunda tela). */
export interface MapState {
  pack: MapPack | null;
  /** De onde veio o pacote: importado pelo usuário ou o que vem com o VIceStation. */
  source: 'user' | 'bundled' | null;
  /** Muda quando a imagem muda (evita cache velho). */
  imageVersion: string | null;
  progress: MapProgress;
}

export const CUSTOM_CATEGORY = 'custom';
export const CUSTOM_COLOR = '#c08bff';
export const MAX_MARKERS = 20000;
export const MAX_NOTE = 2000;
export const MAX_CUSTOM = 2000;

const ID_RE = /^[A-Za-z0-9_.:-]{1,100}$/;
/** Só comandos e números de caminho SVG: nada que vire marcação ou link. */
const PATH_RE = /^[MmLlHhVvCcSsQqTtAaZz0-9.,+\-eE\s]{1,2000}$/;
const MAX_REGION_POINTS = 100000;
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
export const IMAGE_FILE_RE = /^[A-Za-z0-9_.-]{1,100}\.(png|jpe?g|webp)$/i;

export const emptyProgress = (): MapProgress => ({ done: {}, notes: {}, custom: [] });

/** Texto no idioma pedido, com recuo para o idioma base, o inglês, o português e o primeiro disponível. */
/**
 * Traduções das descrições dos marcadores do mapa do VIceStation (assets/map/i18n/<idioma>.json): a chave é
 * textKey(texto em inglês), o valor o texto no idioma. Um arquivo por idioma, carregado só para o idioma em uso.
 */
export type MapTexts = Record<string, string>;

/** Chave curta e estável de um texto (FNV-1a de 32 bits em hex, sobre o UTF-16). */
export function textKey(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** Descrição de um marcador no idioma: a tradução do arquivo de textos, senão a do próprio pacote. */
export function markerDescription(m: { description?: LocalText }, locale: string, texts?: MapTexts | null): string {
  const d = m.description;
  if (d === undefined) return '';
  if (texts) {
    const en = typeof d === 'string' ? d : d.en;
    const tr = en ? texts[textKey(en)] : undefined;
    if (tr) return tr;
  }
  return localText(d, locale);
}

export function localText(text: LocalText | undefined, locale: string): string {
  if (text === undefined) return '';
  if (typeof text === 'string') return text;
  return text[locale] ?? text[locale.split('-')[0]] ?? text.en ?? text['pt-BR'] ?? Object.values(text)[0] ?? '';
}

function isLocalText(v: unknown, max = 500): v is LocalText {
  if (typeof v === 'string') return v.length <= max;
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  const entries = Object.entries(v as Record<string, unknown>);
  return entries.length > 0 && entries.length <= 30 && entries.every(([k, s]) => /^[A-Za-z-]{2,10}$/.test(k) && typeof s === 'string' && s.length <= max);
}

/**
 * Confere um map.json. Devolve o pacote limpo (só os campos conhecidos) ou lança um erro que diz o que está
 * errado. O detalhe é técnico e fica em inglês (é para quem monta pacotes); o processo principal põe na frente
 * uma frase traduzida.
 */
export function validatePack(raw: unknown, fail: (msg: string) => Error = m => new Error(m)): MapPack {
  const r = raw as Record<string, unknown>;
  if (!r || typeof r !== 'object') throw fail('map.json is not a JSON object.');
  if (r.format !== 1) throw fail('map.json: "format" must be 1.');
  if (typeof r.id !== 'string' || !ID_RE.test(r.id)) throw fail('map.json: invalid "id".');
  if (!isLocalText(r.name, 100)) throw fail('map.json: invalid "name".');
  const img = r.image as Record<string, unknown>;
  if (!img || typeof img.file !== 'string' || !IMAGE_FILE_RE.test(img.file)) throw fail('map.json: "image.file" must be a .png, .jpg or .webp file in the same folder.');
  const width = Number(img.width);
  const height = Number(img.height);
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 64 || height < 64 || width > 65536 || height > 65536) throw fail('map.json: invalid "image.width" or "image.height".');
  let credit: MapPack['credit'];
  if (r.credit !== undefined) {
    const c = r.credit as Record<string, unknown>;
    if (!c || !isLocalText(c.text, 300)) throw fail('map.json: invalid "credit.text".');
    if (c.url !== undefined && (typeof c.url !== 'string' || !/^https:\/\/[^\s]{1,300}$/.test(c.url))) throw fail('map.json: "credit.url" must start with https://.');
    credit = { text: c.text as LocalText, ...(typeof c.url === 'string' ? { url: c.url } : {}) };
  }
  if (!Array.isArray(r.categories) || r.categories.length === 0 || r.categories.length > 500) throw fail('map.json: "categories" must have 1 to 500 entries.');
  const categories: MapCategory[] = [];
  const catIds = new Set<string>();
  for (const [i, c] of (r.categories as Record<string, unknown>[]).entries()) {
    if (!c || typeof c.id !== 'string' || !ID_RE.test(c.id) || c.id === CUSTOM_CATEGORY) throw fail(`map.json: category ${i + 1} has an invalid "id".`);
    if (catIds.has(c.id)) throw fail(`map.json: duplicate category: ${c.id}.`);
    if (!isLocalText(c.name, 100)) throw fail(`map.json: category ${c.id} has no "name".`);
    if (typeof c.color !== 'string' || !COLOR_RE.test(c.color)) throw fail(`map.json: category ${c.id}: "color" must be #RRGGBB.`);
    if (c.group !== undefined && !isLocalText(c.group, 100)) throw fail(`map.json: category ${c.id}: invalid "group".`);
    if (c.icon !== undefined && !(Array.isArray(c.icon) && c.icon.length >= 1 && c.icon.length <= 16 && c.icon.every(d => typeof d === 'string' && PATH_RE.test(d))))
      throw fail(`map.json: category ${c.id}: "icon" must be a list of 1 to 16 SVG path strings.`);
    catIds.add(c.id);
    categories.push({
      id: c.id,
      name: c.name as LocalText,
      color: c.color,
      ...(c.group !== undefined ? { group: c.group as LocalText } : {}),
      ...(c.icon !== undefined ? { icon: [...(c.icon as string[])] } : {}),
    });
  }
  if (!Array.isArray(r.markers) || r.markers.length > MAX_MARKERS) throw fail(`map.json: "markers" must be a list of at most ${MAX_MARKERS} markers.`);
  const markers: MapMarker[] = [];
  const ids = new Set<string>();
  for (const [i, m] of (r.markers as Record<string, unknown>[]).entries()) {
    if (!m || typeof m.id !== 'string' || !ID_RE.test(m.id)) throw fail(`map.json: marker ${i + 1} has an invalid "id".`);
    if (ids.has(m.id)) throw fail(`map.json: duplicate marker: ${m.id}.`);
    if (typeof m.category !== 'string' || !catIds.has(m.category)) throw fail(`map.json: marker ${m.id}: unknown category.`);
    if (!isLocalText(m.name, 200)) throw fail(`map.json: marker ${m.id} has no "name".`);
    if (m.description !== undefined && !isLocalText(m.description, 2000)) throw fail(`map.json: marker ${m.id}: invalid "description".`);
    if (m.region !== undefined && !isLocalText(m.region, 100)) throw fail(`map.json: marker ${m.id}: invalid "region".`);
    const x = Number(m.x);
    const y = Number(m.y);
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > width || y > height) throw fail(`map.json: marker ${m.id} is outside the image.`);
    ids.add(m.id);
    markers.push({
      id: m.id,
      category: m.category,
      name: m.name as LocalText,
      ...(m.description !== undefined ? { description: m.description as LocalText } : {}),
      x,
      y,
      ...(m.region !== undefined ? { region: m.region as LocalText } : {}),
    });
  }
  let regions: MapRegion[] | undefined;
  if (r.regions !== undefined) {
    if (!Array.isArray(r.regions) || r.regions.length > 500) throw fail('map.json: "regions" must be a list of at most 500 regions.');
    regions = [];
    const regionIds = new Set<string>();
    let points = 0;
    for (const [i, g] of (r.regions as Record<string, unknown>[]).entries()) {
      if (!g || typeof g.id !== 'string' || !ID_RE.test(g.id) || regionIds.has(g.id)) throw fail(`map.json: region ${i + 1} has an invalid or repeated "id".`);
      if (!isLocalText(g.name, 100)) throw fail(`map.json: region ${g.id} has no "name".`);
      if (!Array.isArray(g.rings) || g.rings.length === 0 || g.rings.length > 200) throw fail(`map.json: region ${g.id}: "rings" must have 1 to 200 rings.`);
      const rings: [number, number][][] = [];
      for (const ring of g.rings as unknown[]) {
        if (!Array.isArray(ring) || ring.length < 3) throw fail(`map.json: region ${g.id}: each ring needs at least 3 points.`);
        points += ring.length;
        if (points > MAX_REGION_POINTS) throw fail(`map.json: "regions" have more than ${MAX_REGION_POINTS} points.`);
        rings.push(
          ring.map(pt => {
            const [x, y] = Array.isArray(pt) ? pt.map(Number) : [NaN, NaN];
            if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > width || y > height) throw fail(`map.json: region ${g.id} has a point outside the image.`);
            return [x, y] as [number, number];
          }),
        );
      }
      regionIds.add(g.id);
      regions.push({ id: g.id, name: g.name as LocalText, rings });
    }
  }
  return { format: 1, id: r.id, name: r.name as LocalText, ...(credit ? { credit } : {}), image: { file: img.file, width, height }, categories, markers, ...(regions ? { regions } : {}) };
}

/** Confere o progresso lido do disco; o que não fizer sentido é descartado, não quebra. */
export function cleanProgress(raw: unknown): MapProgress {
  const out = emptyProgress();
  const r = raw as Record<string, unknown>;
  if (!r || typeof r !== 'object') return out;
  if (r.done && typeof r.done === 'object') for (const [k, v] of Object.entries(r.done as Record<string, unknown>)) if (ID_RE.test(k) && typeof v === 'string') out.done[k] = v;
  if (r.notes && typeof r.notes === 'object')
    for (const [k, v] of Object.entries(r.notes as Record<string, unknown>)) if (ID_RE.test(k) && typeof v === 'string' && v.trim()) out.notes[k] = v.slice(0, MAX_NOTE);
  if (Array.isArray(r.custom))
    for (const c of r.custom as Record<string, unknown>[]) {
      if (out.custom.length >= MAX_CUSTOM) break;
      if (c && typeof c.id === 'string' && ID_RE.test(c.id) && typeof c.name === 'string' && Number.isFinite(c.x) && Number.isFinite(c.y))
        out.custom.push({
          id: c.id,
          name: c.name.slice(0, 200),
          ...(typeof c.description === 'string' ? { description: c.description.slice(0, MAX_NOTE) } : {}),
          x: Number(c.x),
          y: Number(c.y),
          createdAt: typeof c.createdAt === 'string' ? c.createdAt : new Date(0).toISOString(),
        });
    }
  return out;
}

/** Ícone dos marcadores próprios (alfinete, Lucide "map-pin", ISC). */
export const CUSTOM_ICON = ['M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0', 'M9 10a3 3 0 1 0 6 0a3 3 0 1 0 -6 0'];

/** Cor do ícone sobre o fundo da categoria: preto em cores claras, branco nas escuras (contraste). */
export function iconInk(color: string): string {
  const n = parseInt(color.slice(1), 16);
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const l = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return l > 0.35 ? '#111111' : '#ffffff';
}

/** Retângulo de cada região, para achar rápido em qual delas o ponto está. */
export interface RegionIndex {
  region: MapRegion;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}
export function indexRegions(regions: MapRegion[] | undefined): RegionIndex[] {
  return (regions ?? []).map(region => {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const ring of region.rings)
      for (const [x, y] of ring) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    return { region, minX, minY, maxX, maxY };
  });
}
/** Região que contém o ponto (regra par-ímpar sobre todos os anéis), ou null. */
export function regionAt(index: RegionIndex[], x: number, y: number): MapRegion | null {
  for (const r of index) {
    if (x < r.minX || x > r.maxX || y < r.minY || y > r.maxY) continue;
    let inside = false;
    for (const ring of r.region.rings)
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i];
        const [xj, yj] = ring[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      }
    if (inside) return r.region;
  }
  return null;
}

/** Centro do maior anel da região (centroide pela área), onde o nome fixo dela é desenhado. */
export function regionCentroid(region: MapRegion): [number, number] {
  let best: { cx: number; cy: number; area: number } | null = null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const ring of region.rings) {
    for (const [x, y] of ring) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
    if (ring.length < 3) continue;
    let a = 0, cx = 0, cy = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      const f = xi * yj - xj * yi;
      a += f;
      cx += (xi + xj) * f;
      cy += (yi + yj) * f;
    }
    if (!a) continue;
    const area = a / 2;
    if (!best || Math.abs(area) > Math.abs(best.area)) best = { cx: cx / (6 * area), cy: cy / (6 * area), area };
  }
  if (best) return [best.cx, best.cy];
  return Number.isFinite(minX) ? [(minX + maxX) / 2, (minY + maxY) / 2] : [0, 0];
}

/** Marcadores do pacote mais os do usuário, no mesmo formato. */
export function allMarkers(pack: MapPack, progress: MapProgress): MapMarker[] {
  return [...pack.markers, ...progress.custom.map(c => ({ id: c.id, category: CUSTOM_CATEGORY, name: c.name, ...(c.description ? { description: c.description } : {}), x: c.x, y: c.y }))];
}

/** Feitos / total por categoria (e no geral, em "all"). Marcadores do usuário não entram no total geral. */
export function progressCounts(pack: MapPack, progress: MapProgress): Record<string, { done: number; total: number }> {
  const out: Record<string, { done: number; total: number }> = { all: { done: 0, total: 0 } };
  for (const c of pack.categories) out[c.id] = { done: 0, total: 0 };
  out[CUSTOM_CATEGORY] = { done: 0, total: 0 };
  for (const m of allMarkers(pack, progress)) {
    const slot = out[m.category];
    if (!slot) continue;
    slot.total++;
    const done = !!progress.done[m.id];
    if (done) slot.done++;
    if (m.category !== CUSTOM_CATEGORY) {
      out.all.total++;
      if (done) out.all.done++;
    }
  }
  return out;
}

/** Ação vinda da interface (app ou segunda tela) sobre o progresso. */
export type MapAction =
  | { type: 'done'; id: string; done: boolean }
  | { type: 'note'; id: string; text: string }
  | { type: 'add-custom'; name: string; description?: string; x: number; y: number }
  | { type: 'remove-custom'; id: string };

/** Aplica uma ação ao progresso (puro). Lança erro em ação inválida. */
export function applyAction(pack: MapPack, progress: MapProgress, a: MapAction, now = new Date(), newId = () => `u-${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 7)}`): MapProgress {
  const known = (id: string) => pack.markers.some(m => m.id === id) || progress.custom.some(c => c.id === id);
  const next: MapProgress = { done: { ...progress.done }, notes: { ...progress.notes }, custom: [...progress.custom] };
  switch (a?.type) {
    case 'done':
      if (typeof a.id !== 'string' || !known(a.id)) throw new Error('Unknown marker.');
      if (a.done) next.done[a.id] = next.done[a.id] ?? now.toISOString();
      else delete next.done[a.id];
      return next;
    case 'note': {
      if (typeof a.id !== 'string' || !known(a.id) || typeof a.text !== 'string') throw new Error('Unknown marker.');
      const text = a.text.trim().slice(0, MAX_NOTE);
      if (text.trim()) next.notes[a.id] = text;
      else delete next.notes[a.id];
      return next;
    }
    case 'add-custom': {
      const name = typeof a.name === 'string' ? a.name.trim().slice(0, 200) : '';
      if (!name) throw new Error('The marker needs a name.');
      if (!Number.isFinite(a.x) || !Number.isFinite(a.y) || a.x < 0 || a.y < 0 || a.x > pack.image.width || a.y > pack.image.height) throw new Error('Position outside the map.');
      if (next.custom.length >= MAX_CUSTOM) throw new Error('Custom marker limit reached.');
      const description = typeof a.description === 'string' ? a.description.trim().slice(0, MAX_NOTE) : '';
      next.custom.push({ id: newId(), name, ...(description ? { description } : {}), x: Math.round(a.x), y: Math.round(a.y), createdAt: now.toISOString() });
      return next;
    }
    case 'remove-custom':
      if (!next.custom.some(c => c.id === a.id)) throw new Error('Unknown marker.');
      next.custom = next.custom.filter(c => c.id !== a.id);
      delete next.done[a.id];
      delete next.notes[a.id];
      return next;
    default:
      throw new Error('Unknown action.');
  }
}

/** Monitor do PC, para escolher onde o jogo e o mapa abrem. */
export interface DisplayInfo {
  id: number;
  /** Nome do monitor no Windows, se houver. */
  label: string;
  width: number;
  height: number;
  primary: boolean;
  /** É o monitor em que a janela do VIceStation está agora. */
  app: boolean;
}

/** Estado da segunda tela (servidor na rede local para o celular). */
export interface SecondScreenState {
  enabled: boolean;
  running: boolean;
  port: number | null;
  /** Endereços para digitar no celular (http://IP:porta). O primeiro é o mais provável. */
  urls: string[];
  clients: number;
  error?: string;
}
