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
 * O progresso (o que já foi feito, notas e marcadores criados pelo usuário) fica separado, por pacote, em
 * map-progress.json na pasta de dados do VIceStation.
 */

export type LocalText = string | Record<string, string>;

export interface MapCategory {
  id: string;
  name: LocalText;
  color: string;
  group?: LocalText;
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
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
export const IMAGE_FILE_RE = /^[A-Za-z0-9_.-]{1,100}\.(png|jpe?g|webp)$/i;

export const emptyProgress = (): MapProgress => ({ done: {}, notes: {}, custom: [] });

/** Texto no idioma pedido, com recuo para o idioma base, o inglês, o português e o primeiro disponível. */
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
    catIds.add(c.id);
    categories.push({ id: c.id, name: c.name as LocalText, color: c.color, ...(c.group !== undefined ? { group: c.group as LocalText } : {}) });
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
  return { format: 1, id: r.id, name: r.name as LocalText, ...(credit ? { credit } : {}), image: { file: img.file, width, height }, categories, markers };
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
