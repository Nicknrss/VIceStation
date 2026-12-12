/**
 * Mapa interativo (tracker): imagem com zoom e arraste, marcadores por categoria, filtros, busca, progresso
 * por categoria, marcar como feito, notas e marcadores próprios.
 *
 * Usado em três lugares: a aba Mapa, a janela do mapa (outro monitor) e a segunda tela (celular). Por isso
 * não depende do contexto do app: recebe o texto traduzido (t), o idioma e a função que aplica as ações.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  allMarkers,
  CUSTOM_CATEGORY,
  CUSTOM_COLOR,
  CUSTOM_ICON,
  iconInk,
  indexRegions,
  localText,
  MAX_NOTE,
  progressCounts,
  regionAt,
  regionCentroid,
  type MapAction,
  type MapMarker,
  type MapRegion,
  type MapState,
  markerDescription,
  type MapTexts,
} from '../../shared/map';
import type { StringKey } from '../i18n';

type T = (key: StringKey, vars?: Record<string, string | number>) => string;
type StatusFilter = 'all' | 'remaining' | 'done';

export interface MapViewProps {
  state: MapState;
  imageUrl: string;
  t: T;
  locale: string;
  /** Aplica uma ação; devolve a mensagem de erro, ou null. */
  onAction(action: MapAction): Promise<string | null>;
  /** Criar e apagar marcadores próprios (só no PC). */
  allowCustom?: boolean;
  /** Layout de celular: lista em gaveta sobre o mapa. */
  compact?: boolean;
  /** Descrições dos marcadores no idioma (assets/map/i18n). */
  texts?: MapTexts | null;
}

interface View {
  s: number;
  x: number;
  y: number;
}

/** Menor zoom: o mapa inteiro na tela (nunca menor). */
const MIN_ZOOM_FACTOR = 1;
const MAX_ZOOM = 4;
/** Categorias ligadas, por pacote. Começa tudo desligado: o usuário liga o que quer ver. */
const FILTER_KEY = 'vs-map-filters-2';
/** Acima disso (marcadores na tela), desenha num canvas em vez de um botão por marcador. */
const CANVAS_OVER = 600;
const CHECK_ICON = ['M20 6 9 17l-5-5'];
/** Folga desenhada em volta da tela no canvas: arrastar só desloca o desenho pronto até a folga acabar. */
const OVERSCAN = 320;
const sameDeps = (a: unknown[], b: unknown[]) => a.length === b.length && a.every((x, i) => Object.is(x, b[i]));

interface Filters {
  packs: Record<string, string[]>;
  status: StatusFilter;
}
function loadFilters(): Filters {
  try {
    const raw = JSON.parse(localStorage.getItem(FILTER_KEY) ?? '{}') as { packs?: unknown; status?: unknown };
    const packs: Record<string, string[]> = {};
    if (raw.packs && typeof raw.packs === 'object')
      for (const [k, v] of Object.entries(raw.packs as Record<string, unknown>)) if (Array.isArray(v)) packs[k] = v.filter((x): x is string => typeof x === 'string');
    return { packs, status: raw.status === 'remaining' || raw.status === 'done' ? raw.status : 'all' };
  } catch {
    return { packs: {}, status: 'all' };
  }
}

/** Contorno da região como caminho SVG (regra par-ímpar). */
const regionPath = (r: MapRegion) => r.rings.map(ring => `M${ring.map(([x, y]) => `${x},${y}`).join('L')}Z`).join('');

/** Bolinha da categoria com o ícone (ou a inicial), para a lista, a busca e o cartão. */
function CatBadge({ color, icon, label, size = 18 }: { color: string; icon?: string[]; label: string; size?: number }) {
  const ink = iconInk(color);
  return (
    <i className="mapv-badge" style={{ background: color, color: ink, width: size, height: size } as CSSProperties} aria-hidden="true">
      {icon ? (
        <svg viewBox="0 0 24 24">
          {icon.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </svg>
      ) : (
        <b>{label.slice(0, 1).toLocaleUpperCase()}</b>
      )}
    </i>
  );
}

export function MapView({ state, imageUrl, t, locale, onAction, allowCustom = false, compact = false, texts = null }: MapViewProps) {
  const pack = state.pack!;
  const progress = state.progress;
  const W = pack.image.width;
  const H = pack.image.height;
  const markers = useMemo(() => allMarkers(pack, progress), [pack, progress]);
  const counts = useMemo(() => progressCounts(pack, progress), [pack, progress]);
  const colors = useMemo(() => new Map([...pack.categories.map(c => [c.id, c.color] as const), [CUSTOM_CATEGORY, CUSTOM_COLOR]]), [pack]);
  const icons = useMemo(() => new Map<string, string[] | undefined>([...pack.categories.map(c => [c.id, c.icon] as const), [CUSTOM_CATEGORY, CUSTOM_ICON]]), [pack]);
  const regionIndex = useMemo(() => indexRegions(pack.regions), [pack]);
  const regionAnchors = useMemo(
    () => regionIndex.map(r => ({ region: r.region, at: regionCentroid(r.region) })).filter(a => a.region.rings.length > 0),
    [regionIndex],
  );
  const catName = useCallback(
    (id: string) => (id === CUSTOM_CATEGORY ? t('mapCustomCategory') : localText(pack.categories.find(c => c.id === id)?.name, locale)),
    [pack, locale, t],
  );

  const [filters, setFilters] = useState(loadFilters);
  const status = filters.status;
  const shown = useMemo(() => filters.packs[pack.id] ?? [], [filters, pack.id]);
  const shownSet = useMemo(() => new Set(shown), [shown]);
  const setShown = useCallback((f: (prev: string[]) => string[]) => setFilters(x => ({ ...x, packs: { ...x.packs, [pack.id]: f(x.packs[pack.id] ?? []) } })), [pack.id]);
  useEffect(() => {
    try {
      localStorage.setItem(FILTER_KEY, JSON.stringify(filters));
    } catch {
      /* sem armazenamento */
    }
  }, [filters]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [pending, setPending] = useState<{ x: number; y: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [drawer, setDrawer] = useState(false);
  /** Nomes fixos no mapa (regiões sempre; marcadores no zoom): ligado por padrão, botão na barra do mapa. */
  const [showNames, setShowNames] = useState(true);

  const q = query.trim().toLocaleLowerCase(locale);
  const statusOk = useCallback(
    (m: MapMarker) => {
      const done = !!progress.done[m.id];
      return status === 'all' || (status === 'remaining' ? !done : done);
    },
    [progress.done, status],
  );
  const matches = useCallback(
    (m: MapMarker) => !q || localText(m.name, locale).toLocaleLowerCase(locale).includes(q) || localText(m.region, locale).toLocaleLowerCase(locale).includes(q),
    [q, locale],
  );
  const visible = useMemo(() => markers.filter(m => shownSet.has(m.category) && statusOk(m) && matches(m)), [markers, shownSet, statusOk, matches]);
  // A busca procura em tudo, mesmo nas categorias desligadas; escolher um resultado liga a categoria dele.
  const results = useMemo(() => (q ? markers.filter(m => statusOk(m) && matches(m)).slice(0, 60) : []), [q, markers, statusOk, matches]);
  const sel = selected ? markers.find(m => m.id === selected) ?? null : null;

  // ---------- zoom e arraste ----------
  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ s: 1, x: 0, y: 0 });
  const [size, setSize] = useState({ w: 0, h: 0 });
  const viewRef = useRef(view);
  viewRef.current = view;
  const fitScale = useCallback(() => {
    const el = box.current;
    if (!el) return 1;
    return Math.min(el.clientWidth / W, el.clientHeight / H) || 1;
  }, [W, H]);
  const clamp = useCallback(
    (v: View): View => {
      const el = box.current;
      if (!el) return v;
      const fit = fitScale();
      const s = Math.min(Math.max(v.s, fit * MIN_ZOOM_FACTOR), MAX_ZOOM);
      const cw = el.clientWidth;
      const ch = el.clientHeight;
      const iw = W * s;
      const ih = H * s;
      // Sem borda vazia: no eixo em que a imagem é maior que a tela, ela sempre cobre a tela; no outro, fica no meio.
      const x = iw <= cw ? (cw - iw) / 2 : Math.min(0, Math.max(cw - iw, v.x));
      const y = ih <= ch ? (ch - ih) / 2 : Math.min(0, Math.max(ch - ih, v.y));
      return { s, x, y };
    },
    [W, H, fitScale],
  );
  const fit = useCallback(() => {
    const el = box.current;
    if (!el) return;
    const s = fitScale();
    setView({ s, x: (el.clientWidth - W * s) / 2, y: (el.clientHeight - H * s) / 2 });
  }, [W, H, fitScale]);
  useLayoutEffect(() => {
    fit();
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setSize({ w: el.clientWidth, h: el.clientHeight });
      setView(v => clamp(v));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [fit, clamp, pack.id]);

  const zoomAt = useCallback(
    (factor: number, cx: number, cy: number) => {
      setView(v => {
        const s = Math.min(Math.max(v.s * factor, fitScale() * MIN_ZOOM_FACTOR), MAX_ZOOM);
        const k = s / v.s;
        return clamp({ s, x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k });
      });
    },
    [clamp, fitScale],
  );
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ moved: number; pinch: number | null; marker: string | null } | null>(null);
  function onPointerDown(e: React.PointerEvent) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    // O alvo é lido aqui: com a captura do ponteiro, o "soltar" chega sempre no mapa, não no marcador.
    const marker = (e.target as HTMLElement).closest<HTMLElement>('[data-marker]')?.dataset.marker ?? null;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!gesture.current) gesture.current = { moved: 0, pinch: null, marker };
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current.pinch = Math.hypot(a.x - b.x, a.y - b.y);
    }
  }
  function onPointerMove(e: React.PointerEvent) {
    const prev = pointers.current.get(e.pointerId);
    if (!prev || !gesture.current) {
      if (e.pointerType === 'mouse') hoverRegion(e.clientX, e.clientY);
      return;
    }
    const cur = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, cur);
    if (pointers.current.size === 2 && gesture.current.pinch) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const r = box.current!.getBoundingClientRect();
      zoomAt(d / gesture.current.pinch, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
      gesture.current.pinch = d;
      gesture.current.moved += 10;
      return;
    }
    const dx = cur.x - prev.x;
    const dy = cur.y - prev.y;
    gesture.current.moved += Math.abs(dx) + Math.abs(dy);
    panBy(dx, dy);
  }
  // Muitos eventos de movimento por quadro: soma e aplica uma vez por quadro (menos trabalho com muitos marcadores).
  const panAcc = useRef({ dx: 0, dy: 0, raf: 0 });
  function panBy(dx: number, dy: number) {
    const acc = panAcc.current;
    acc.dx += dx;
    acc.dy += dy;
    if (acc.raf) return;
    acc.raf = requestAnimationFrame(() => {
      const { dx: x, dy: y } = acc;
      acc.dx = 0;
      acc.dy = 0;
      acc.raf = 0;
      setView(v => clamp({ ...v, x: v.x + x, y: v.y + y }));
    });
  }
  useEffect(() => () => cancelAnimationFrame(panAcc.current.raf), []);
  function onPointerUp(e: React.PointerEvent) {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) {
      const g = gesture.current;
      gesture.current = null;
      // Clique sem arrastar: no marcador seleciona; no mapa, tira a seleção.
      if (g && g.moved < 6) {
        const id = g.marker ?? (useCanvas ? hitTest(e.clientX, e.clientY) : null);
        if (!id) hoverRegion(e.clientX, e.clientY);
        setSelected(id);
        if (id) setPending(null);
        if (id && compact) setDrawer(true);
      }
    } else if (gesture.current) gesture.current.pinch = null;
  }
  function onContextMenu(e: React.MouseEvent) {
    e.preventDefault();
    if (!allowCustom) return;
    const r = box.current!.getBoundingClientRect();
    const v = viewRef.current;
    const x = Math.round((e.clientX - r.left - v.x) / v.s);
    const y = Math.round((e.clientY - r.top - v.y) / v.s);
    if (x < 0 || y < 0 || x > W || y > H) return;
    setSelected(null);
    setPending({ x, y });
  }
  function centerOn(m: MapMarker) {
    const el = box.current;
    if (!el) return;
    if (!shownSet.has(m.category)) setShown(prev => [...prev, m.category]);
    setView(v => {
      const s = Math.max(v.s, Math.min(MAX_ZOOM, fitScale() * 3));
      return clamp({ s, x: el.clientWidth / 2 - m.x * s, y: el.clientHeight / 2 - m.y * s });
    });
    setSelected(m.id);
    if (compact) setDrawer(false);
  }

  async function act(a: MapAction): Promise<boolean> {
    const err = await onAction(a);
    setError(err);
    return !err;
  }
  function toggleCategory(id: string) {
    setShown(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  }
  function toggleGroup(ids: string[], on: boolean) {
    setShown(prev => (on ? [...new Set([...prev, ...ids])] : prev.filter(x => !ids.includes(x))));
  }
  const hasCustom = counts[CUSTOM_CATEGORY].total > 0 || allowCustom;
  const categories = useMemo(() => {
    const list = pack.categories.map(c => ({ id: c.id, name: localText(c.name, locale), group: localText(c.group, locale), color: c.color, icon: c.icon }));
    if (hasCustom) list.push({ id: CUSTOM_CATEGORY, name: t('mapCustomCategory'), group: '', color: CUSTOM_COLOR, icon: CUSTOM_ICON });
    return list;
  }, [pack, locale, hasCustom, t]);
  const groups = useMemo(() => [...new Set(categories.map(c => c.group))], [categories]);
  const all = counts.all;
  const pct = all.total ? Math.round((all.done / all.total) * 100) : 0;

  // Só o que está na tela (com folga) é desenhado.
  const inView = useMemo(() => {
    if (!size.w) return visible;
    const pad = 40 / view.s;
    const x0 = -view.x / view.s - pad;
    const y0 = -view.y / view.s - pad;
    const x1 = (size.w - view.x) / view.s + pad;
    const y1 = (size.h - view.y) / view.s + pad;
    return visible.filter(m => m.x >= x0 && m.x <= x1 && m.y >= y0 && m.y <= y1);
  }, [visible, view, size]);
  const useCanvas = inView.length > CANVAS_OVER;
  // Muitos marcadores à vista com zoom baixo: desenha menores.
  const dense = inView.length > 300 && view.s < fitScale() * 2;
  // Nomes dos marcadores: com zoom e poucos na tela (senão polui), mais o selecionado sempre. Sem sobrepor.
  const markerLabels = useMemo(() => {
    if (!showNames) return [];
    const zoomedIn = view.s >= fitScale() * 2.5 && inView.length <= 80;
    const pool = inView.filter(m => zoomedIn || m.id === selected);
    const ordered = [...pool].sort((a, b) => (b.id === selected ? 1 : 0) - (a.id === selected ? 1 : 0));
    const placed: { x: number; y: number; w: number }[] = [];
    const out: { m: MapMarker; sx: number; sy: number }[] = [];
    for (const m of ordered) {
      const sx = view.x + m.x * view.s;
      const sy = view.y + m.y * view.s;
      const w = 26 + localText(m.name, locale).length * 6.5;
      if (placed.some(p => Math.abs(p.x - sx) < (p.w + w) / 2 && Math.abs(p.y - sy) < 20)) continue;
      placed.push({ x: sx, y: sy, w });
      out.push({ m, sx, sy });
    }
    return out;
  }, [showNames, inView, view, selected, locale, fitScale]);
  const catName2 = useMemo(() => new Map(categories.map(c => [c.id, c.name] as const)), [categories]);

  // ---------- canvas (muitos marcadores) ----------
  const canvas = useRef<HTMLCanvasElement>(null);
  const paths = useMemo(() => {
    const out = new Map<string, Path2D[]>();
    if (typeof Path2D === 'undefined') return out;
    for (const [id, icon] of icons) if (icon) out.set(id, icon.map(d => new Path2D(d)));
    out.set('__check', CHECK_ICON.map(d => new Path2D(d)));
    return out;
  }, [icons]);
  const pinRadius = dense ? 5 : 11;
  const sprites = useRef(new Map<string, HTMLCanvasElement>());
  // Cores ou ícones novos (outro pacote): carimbos novos.
  useEffect(() => sprites.current.clear(), [colors, paths]);
  const drawn = useRef<{ x: number; y: number; s: number; deps: unknown[] } | null>(null);
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = size.w + OVERSCAN * 2;
    const ch = size.h + OVERSCAN * 2;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    if (!useCanvas) {
      if (drawn.current) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, c.width, c.height);
        drawn.current = null;
      }
      return;
    }
    // Só a posição mudou, e pouco: desloca o desenho pronto.
    const deps = [visible, colors, paths, progress.done, selected, dense, size.w, size.h, catName2];
    const d = drawn.current;
    if (d && d.s === view.s && sameDeps(d.deps, deps) && Math.abs(view.x - d.x) < OVERSCAN * 0.8 && Math.abs(view.y - d.y) < OVERSCAN * 0.8) {
      c.style.transform = `translate(${view.x - d.x}px, ${view.y - d.y}px)`;
      return;
    }
    const w = Math.round(cw * dpr);
    const h = Math.round(ch * dpr);
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    c.style.transform = '';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    // Origem do canvas: a folga à esquerda e em cima.
    const ox = view.x + OVERSCAN;
    const oy = view.y + OVERSCAN;
    const x0 = -ox / view.s;
    const y0 = -oy / view.s;
    const x1 = (cw - ox) / view.s;
    const y1 = (ch - oy) / view.s;
    const toDraw = visible.filter(m => m.x >= x0 && m.x <= x1 && m.y >= y0 && m.y <= y1);
    drawn.current = { x: view.x, y: view.y, s: view.s, deps };
    const r = pinRadius;
    // Cada tipo de marcador (categoria × feito × tamanho) é desenhado uma vez num "carimbo" e copiado em cada posição.
    const pad = 2;
    const sprite = Math.ceil((r + pad) * 2 * dpr);
    const spriteKey = (cat: string, done: boolean) => `${cat}|${done ? 1 : 0}|${r}|${dpr}`;
    for (const m of toDraw) {
      const done = !!progress.done[m.id];
      const key = spriteKey(m.category, done);
      if (sprites.current.has(key)) continue;
      const sc = document.createElement('canvas');
      sc.width = sprite;
      sc.height = sprite;
      const g = sc.getContext('2d')!;
      g.scale(dpr, dpr);
      const c0 = r + pad;
      const color = colors.get(m.category) ?? CUSTOM_COLOR;
      g.beginPath();
      g.arc(c0, c0, r, 0, Math.PI * 2);
      g.fillStyle = color;
      g.fill();
      g.lineWidth = dense ? 1 : 2;
      g.strokeStyle = '#ffffff';
      g.stroke();
      if (!dense) {
        const ink = iconInk(color);
        const glyph = done ? paths.get('__check') : paths.get(m.category);
        const k = (r * 1.24) / 24;
        g.translate(c0 - r * 0.62, c0 - r * 0.62);
        g.scale(k, k);
        g.lineCap = 'round';
        g.lineJoin = 'round';
        g.lineWidth = 2.6;
        g.strokeStyle = ink;
        g.fillStyle = ink;
        if (glyph) for (const p of glyph) g.stroke(p);
        else {
          g.font = 'bold 15px sans-serif';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText((catName2.get(m.category) ?? '?').slice(0, 1).toLocaleUpperCase(), 12, 13);
        }
      }
      sprites.current.set(key, sc);
    }
    const half = sprite / dpr / 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const m of toDraw) {
      const done = !!progress.done[m.id];
      const sc = sprites.current.get(spriteKey(m.category, done))!;
      ctx.globalAlpha = done ? 0.45 : 1;
      ctx.drawImage(sc, Math.round((ox + m.x * view.s - half) * dpr), Math.round((oy + m.y * view.s - half) * dpr));
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    const selM = selected ? toDraw.find(m => m.id === selected) : undefined;
    if (selM) {
      ctx.beginPath();
      ctx.arc(ox + selM.x * view.s, oy + selM.y * view.s, r + 4, 0, Math.PI * 2);
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }
  }, [useCanvas, visible, view, size, colors, paths, progress.done, selected, dense, pinRadius, catName2]);
  /** Marcador sob o ponto da tela (modo canvas). */
  function hitTest(clientX: number, clientY: number): string | null {
    const el = box.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    let best: string | null = null;
    // No modo denso o pin é pequeno (5px), mas o clique não pode exigir pontaria de 9px: tolerância mínima de tela.
    let bestD = Math.max(pinRadius + 4, 12) ** 2;
    for (const m of inView) {
      const d = (view.x + m.x * view.s - px) ** 2 + (view.y + m.y * view.s - py) ** 2;
      if (d <= bestD) {
        bestD = d;
        best = m.id;
      }
    }
    return best;
  }

  // ---------- regiões ----------
  const [region, setRegion] = useState<MapRegion | null>(null);
  const regionLabel = useRef<HTMLDivElement>(null);
  const regionD = useMemo(() => (region ? regionPath(region) : ''), [region]);
  function hoverRegion(clientX: number, clientY: number) {
    if (!regionIndex.length) return;
    const el = box.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const v = viewRef.current;
    const found = regionAt(regionIndex, (clientX - rect.left - v.x) / v.s, (clientY - rect.top - v.y) / v.s);
    setRegion(prev => (prev?.id === found?.id ? prev : found));
    const label = regionLabel.current;
    if (label) {
      label.style.left = `${clientX - rect.left}px`;
      label.style.top = `${clientY - rect.top}px`;
    }
  }
  const regionOf = (m: MapMarker) => localText(m.region, locale) || localText(regionAt(regionIndex, m.x, m.y)?.name, locale);

  // A lista lateral não depende do zoom nem da posição: não é refeita a cada quadro do arraste.
  const sidebar = useMemo(() => (
    <aside className="mapv-side" data-testid="map-sidebar">
      <div className="mapv-progress">
        <div className="mapv-progress-top">
          <strong>{localText(pack.name, locale)}</strong>
          <span data-testid="map-progress">
            {all.done}/{all.total} · {pct}%
          </span>
        </div>
        <div className="mapv-bar" aria-hidden="true">
          <i style={{ width: `${pct}%` }} />
        </div>
      </div>
      <input className="mapv-search" type="search" placeholder={t('mapSearch')} value={query} onChange={e => setQuery(e.target.value)} data-testid="map-search" />
      {results.length > 0 && (
        <ul className="mapv-results" data-testid="map-results">
          {results.map(m => (
            <li key={m.id}>
              <button onClick={() => centerOn(m)}>
                <CatBadge color={colors.get(m.category) ?? CUSTOM_COLOR} icon={icons.get(m.category)} label={catName2.get(m.category) ?? ''} size={16} />
                <span>{localText(m.name, locale)}</span>
                {progress.done[m.id] && <em>✓</em>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {q && results.length === 0 && <p className="mapv-empty">{t('mapNoResults')}</p>}
      <div className="mapv-status" role="radiogroup" aria-label={t('mapStatusFilter')}>
        {(['all', 'remaining', 'done'] as const).map(s => (
          <button key={s} role="radio" aria-checked={status === s} className={status === s ? 'active' : ''} onClick={() => setFilters(f => ({ ...f, status: s }))} data-testid={`map-status-${s}`}>
            {t(s === 'all' ? 'mapStatusAll' : s === 'remaining' ? 'mapStatusRemaining' : 'mapStatusDone')}
          </button>
        ))}
      </div>
      <div className="mapv-cat-actions">
        <button className="button text" onClick={() => setShown(() => categories.map(c => c.id))} data-testid="map-show-all">
          {t('mapShowAll')}
        </button>
        <button className="button text" onClick={() => setShown(() => [])} data-testid="map-hide-all">
          {t('mapHideAll')}
        </button>
      </div>
      <div className="mapv-cats">
        {groups.map((g, gi) => {
          const ids = categories.filter(c => c.group === g).map(c => c.id);
          const on = ids.filter(id => shownSet.has(id)).length;
          return (
          <div key={g || '-'}>
            {g && (
              <label className="mapv-group" data-testid={`map-group-${gi}`}>
                <input
                  type="checkbox"
                  checked={on === ids.length}
                  ref={el => {
                    if (el) el.indeterminate = on > 0 && on < ids.length;
                  }}
                  onChange={() => toggleGroup(ids, on < ids.length)}
                  aria-label={t('mapToggleGroup', { group: g })}
                />
                <span>{g}</span>
                <small>
                  {on}/{ids.length}
                </small>
              </label>
            )}
            {categories
              .filter(c => c.group === g)
              .map(c => {
                const n = counts[c.id] ?? { done: 0, total: 0 };
                return (
                  <label key={c.id} className={`mapv-cat${shownSet.has(c.id) ? '' : ' off'}`} data-testid={`map-cat-${c.id}`}>
                    <input type="checkbox" checked={shownSet.has(c.id)} onChange={() => toggleCategory(c.id)} />
                    <CatBadge color={c.color} icon={c.icon} label={c.name} />
                    <span>{c.name}</span>
                    <small>
                      {n.done}/{n.total}
                    </small>
                  </label>
                );
              })}
          </div>
          );
        })}
      </div>
      {pack.credit && (
        <p className="mapv-credit">
          {pack.credit.url ? (
            <a href={pack.credit.url} target="_blank" rel="noreferrer">
              {localText(pack.credit.text, locale)}
            </a>
          ) : (
            localText(pack.credit.text, locale)
          )}
        </p>
      )}
    </aside>
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ), [pack, locale, all, pct, query, results, status, categories, groups, shownSet, counts, colors, icons, catName2, progress.done, t]);

  const card = sel ? (
    <MarkerCard
      key={sel.id}
      marker={sel}
      color={colors.get(sel.category) ?? CUSTOM_COLOR}
      icon={icons.get(sel.category)}
      category={catName(sel.category)}
      region={regionOf(sel)}
      done={!!progress.done[sel.id]}
      note={progress.notes[sel.id] ?? ''}
      t={t}
      locale={locale}
      texts={texts}
      canRemove={allowCustom && sel.category === CUSTOM_CATEGORY}
      onClose={() => setSelected(null)}
      onToggle={() => void act({ type: 'done', id: sel.id, done: !progress.done[sel.id] })}
      onNote={text => void act({ type: 'note', id: sel.id, text })}
      onRemove={() => void act({ type: 'remove-custom', id: sel.id }).then(ok => ok && setSelected(null))}
    />
  ) : pending ? (
    <NewMarkerCard
      t={t}
      onCancel={() => setPending(null)}
      onSave={(name, description) =>
        void act({ type: 'add-custom', name, ...(description ? { description } : {}), x: pending.x, y: pending.y }).then(ok => {
          if (!ok) return;
          setPending(null);
          if (!shownSet.has(CUSTOM_CATEGORY)) setShown(prev => [...prev, CUSTOM_CATEGORY]);
        })
      }
    />
  ) : null;

  const style = { '--s': view.s, '--inv': 1 / view.s, transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})`, width: W, height: H } as CSSProperties;
  return (
    <div className={`mapv${compact ? ' compact' : ''}${drawer ? ' drawer-open' : ''}`} data-testid="map-view">
      {sidebar}
      <div className="mapv-stage">
        <div
          ref={box}
          className="mapv-viewport"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onContextMenu={onContextMenu}
          onPointerLeave={e => e.pointerType === 'mouse' && setRegion(null)}
          data-testid="map-viewport"
          data-render={useCanvas ? 'canvas' : 'dom'}
        >
          <div className={`mapv-layer${dense ? ' dense' : ''}`} style={style}>
            <img src={imageUrl} width={W} height={H} alt="" draggable={false} onLoad={e => edgeColor(e.currentTarget, box.current)} />
            {region && (
              <svg className="mapv-region" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
                <path d={regionD} fillRule="evenodd" vectorEffect="non-scaling-stroke" />
              </svg>
            )}
            {!useCanvas &&
              inView.map(m => {
                const color = colors.get(m.category) ?? CUSTOM_COLOR;
                const done = !!progress.done[m.id];
                const icon = done ? CHECK_ICON : icons.get(m.category);
                return (
                  <button
                    key={m.id}
                    type="button"
                    className={`mapv-pin${done ? ' done' : ''}${m.id === selected ? ' sel' : ''}`}
                    style={{ left: m.x, top: m.y, '--c': color, '--ink': iconInk(color) } as CSSProperties}
                    data-marker={m.id}
                    title={localText(m.name, locale)}
                    aria-label={localText(m.name, locale)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelected(m.id);
                      }
                    }}
                  >
                    {icon ? (
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        {icon.map((d, i) => (
                          <path key={i} d={d} />
                        ))}
                      </svg>
                    ) : (
                      <b aria-hidden="true">{(catName2.get(m.category) ?? '?').slice(0, 1).toLocaleUpperCase()}</b>
                    )}
                  </button>
                );
              })}
            {pending && <span className="mapv-pin pending" style={{ left: pending.x, top: pending.y, '--c': CUSTOM_COLOR } as CSSProperties} />}
          </div>
          <canvas ref={canvas} className="mapv-canvas" style={{ left: -OVERSCAN, top: -OVERSCAN, width: size.w + OVERSCAN * 2, height: size.h + OVERSCAN * 2 }} aria-hidden="true" />
          {showNames && size.w > 0 && (
            <div className="mapv-names" aria-hidden="true">
              {regionAnchors.map(a => {
                const sx = view.x + a.at[0] * view.s;
                const sy = view.y + a.at[1] * view.s;
                if (sx < -100 || sy < -40 || sx > size.w + 100 || sy > size.h + 40) return null;
                return (
                  <span key={a.region.id} className="mapv-name mapv-name-region" data-testid="map-region-name" style={{ left: sx, top: sy }}>
                    {localText(a.region.name, locale)}
                  </span>
                );
              })}
              {markerLabels.map(({ m, sx, sy }) => (
                <span
                  key={m.id}
                  className={`mapv-name mapv-name-marker${progress.done[m.id] ? ' done' : ''}`}
                  data-testid="map-marker-name"
                  style={{ left: sx, top: sy, '--c': colors.get(m.category) ?? CUSTOM_COLOR } as CSSProperties}
                >
                  <i aria-hidden="true" />
                  {localText(m.name, locale)}
                </span>
              ))}
            </div>
          )}
          <div ref={regionLabel} className={`mapv-region-label${region ? ' on' : ''}`} data-testid="map-region" aria-live="polite">
            {region ? localText(region.name, locale) : ''}
          </div>
        </div>
        {!q && !categories.some(c => shownSet.has(c.id) && (counts[c.id]?.total ?? 0) > 0) && (
          <div className="mapv-pick" data-testid="map-pick">
            {t('mapPickCategories')}
          </div>
        )}
        <div className="mapv-tools">
          {compact && (
            <button className="mapv-tool" onClick={() => setDrawer(d => !d)} aria-label={t('mapFilters')} title={t('mapFilters')} data-testid="map-drawer">
              ☰
            </button>
          )}
          <button className="mapv-tool mapv-tool-text" onClick={() => setShowNames(v => !v)} aria-label={t('mapNamesToggle')} title={t('mapNamesToggle')} aria-pressed={showNames} data-testid="map-names-toggle">
            Aa
          </button>
          <button className="mapv-tool" onClick={() => zoomAt(1.4, box.current!.clientWidth / 2, box.current!.clientHeight / 2)} aria-label={t('mapZoomIn')} title={t('mapZoomIn')}>
            +
          </button>
          <button className="mapv-tool" onClick={() => zoomAt(1 / 1.4, box.current!.clientWidth / 2, box.current!.clientHeight / 2)} aria-label={t('mapZoomOut')} title={t('mapZoomOut')}>
            −
          </button>
          <button className="mapv-tool" onClick={fit} aria-label={t('mapFit')} title={t('mapFit')}>
            ⤢
          </button>
        </div>
        {allowCustom && !card && <div className="mapv-hint">{t('mapRightClickHint')}</div>}
        {card && <div className="mapv-card-wrap">{card}</div>}
        {error && (
          <div className="mapv-error" role="alert">
            {error}
          </div>
        )}
      </div>
    </div>
  );
}

function MarkerCard(props: {
  marker: MapMarker;
  color: string;
  icon?: string[];
  category: string;
  region: string;
  done: boolean;
  note: string;
  t: T;
  locale: string;
  texts: MapTexts | null;
  canRemove: boolean;
  onClose(): void;
  onToggle(): void;
  onNote(text: string): void;
  onRemove(): void;
}) {
  const { marker: m, t, locale } = props;
  const [note, setNote] = useState(props.note);
  useEffect(() => setNote(props.note), [props.note]);
  const region = props.region;
  const description = markerDescription(m, locale, props.texts);
  return (
    <div className="mapv-card" data-testid="map-card">
      <div className="mapv-card-head">
        <CatBadge color={props.color} icon={props.icon} label={props.category} size={22} />
        <div>
          <strong data-testid="map-card-name">{localText(m.name, locale)}</strong>
          <small>
            {props.category}
            {region && ` · ${region}`}
          </small>
        </div>
        <button className="mapv-close" onClick={props.onClose} aria-label={t('mapClose')}>
          ×
        </button>
      </div>
      {description && <p>{description}</p>}
      <button className={`button ${props.done ? 'secondary' : 'primary'} mapv-done`} onClick={props.onToggle} data-testid="map-toggle-done">
        {props.done ? `✓ ${t('mapMarkedDone')}` : t('mapMarkDone')}
      </button>
      <textarea
        className="mapv-note"
        placeholder={t('mapNotePlaceholder')}
        maxLength={MAX_NOTE}
        value={note}
        onChange={e => setNote(e.target.value)}
        onBlur={() => note !== props.note && props.onNote(note)}
        data-testid="map-note"
      />
      {props.canRemove && (
        <button className="button text mapv-remove" onClick={props.onRemove} data-testid="map-remove-custom">
          {t('mapRemoveMarker')}
        </button>
      )}
    </div>
  );
}

function NewMarkerCard({ t, onCancel, onSave }: { t: T; onCancel(): void; onSave(name: string, description: string): void }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  return (
    <form
      className="mapv-card"
      data-testid="map-new-marker"
      onSubmit={e => {
        e.preventDefault();
        if (name.trim()) onSave(name.trim(), description.trim());
      }}
    >
      <strong>{t('mapNewMarker')}</strong>
      <input autoFocus className="mapv-search" placeholder={t('mapMarkerName')} maxLength={80} value={name} onChange={e => setName(e.target.value)} data-testid="map-new-name" />
      <textarea className="mapv-note" placeholder={t('mapMarkerDescription')} maxLength={MAX_NOTE} value={description} onChange={e => setDescription(e.target.value)} />
      <div className="button-row">
        <button className="button primary" type="submit" disabled={!name.trim()} data-testid="map-new-save">
          {t('mapAddMarker')}
        </button>
        <button className="button text" type="button" onClick={onCancel}>
          {t('cancel')}
        </button>
      </div>
    </form>
  );
}

/**
 * Pinta o fundo do mapa com a cor da borda da imagem (o mar, no de Leonida): as faixas ao lado, quando a tela
 * tem outro formato que o mapa, parecem continuação dele em vez de cinza.
 */
function edgeColor(img: HTMLImageElement, el: HTMLElement | null) {
  if (!el) return;
  try {
    const c = document.createElement('canvas');
    c.width = c.height = 8;
    const g = c.getContext('2d', { willReadFrequently: true });
    if (!g) return;
    let r = 0, gr = 0, b = 0, n = 0;
    for (const [sx, sy] of [[0, 0], [img.naturalWidth - 4, 0], [0, img.naturalHeight - 4], [img.naturalWidth - 4, img.naturalHeight - 4], [0, img.naturalHeight / 2], [img.naturalWidth - 4, img.naturalHeight / 2]]) {
      g.clearRect(0, 0, 8, 8);
      g.drawImage(img, sx, sy, 4, 4, 0, 0, 8, 8);
      const d = g.getImageData(4, 4, 1, 1).data;
      if (d[3] < 200) continue;
      r += d[0]; gr += d[1]; b += d[2]; n++;
    }
    if (n) el.style.setProperty('--map-edge', `rgb(${Math.round(r / n)}, ${Math.round(gr / n)}, ${Math.round(b / n)})`);
  } catch {
    // imagem de outra origem: fica o fundo padrão
  }
}
