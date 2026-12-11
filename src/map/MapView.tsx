/**
 * Mapa interativo (tracker): imagem com zoom e arraste, marcadores por categoria, filtros, busca, progresso
 * por categoria, marcar como feito, notas e marcadores próprios.
 *
 * Usado em três lugares: a aba Mapa, a janela do mapa (outro monitor) e a segunda tela (celular). Por isso
 * não depende do contexto do app: recebe o texto traduzido (t), o idioma e a função que aplica as ações.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { allMarkers, CUSTOM_CATEGORY, CUSTOM_COLOR, localText, MAX_NOTE, progressCounts, type MapAction, type MapMarker, type MapState } from '../../shared/map';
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
}

interface View {
  s: number;
  x: number;
  y: number;
}

const MIN_ZOOM_FACTOR = 0.5;
const MAX_ZOOM = 4;
const FILTER_KEY = 'vs-map-filters';

function loadFilters(): { hidden: string[]; status: StatusFilter } {
  try {
    const raw = JSON.parse(localStorage.getItem(FILTER_KEY) ?? '{}') as { hidden?: unknown; status?: unknown };
    return {
      hidden: Array.isArray(raw.hidden) ? raw.hidden.filter((x): x is string => typeof x === 'string') : [],
      status: raw.status === 'remaining' || raw.status === 'done' ? raw.status : 'all',
    };
  } catch {
    return { hidden: [], status: 'all' };
  }
}

export function MapView({ state, imageUrl, t, locale, onAction, allowCustom = false, compact = false }: MapViewProps) {
  const pack = state.pack!;
  const progress = state.progress;
  const W = pack.image.width;
  const H = pack.image.height;
  const markers = useMemo(() => allMarkers(pack, progress), [pack, progress]);
  const counts = useMemo(() => progressCounts(pack, progress), [pack, progress]);
  const colors = useMemo(() => new Map([...pack.categories.map(c => [c.id, c.color] as const), [CUSTOM_CATEGORY, CUSTOM_COLOR]]), [pack]);
  const catName = useCallback(
    (id: string) => (id === CUSTOM_CATEGORY ? t('mapCustomCategory') : localText(pack.categories.find(c => c.id === id)?.name, locale)),
    [pack, locale, t],
  );

  const [{ hidden, status }, setFilters] = useState(loadFilters);
  const hiddenSet = useMemo(() => new Set(hidden), [hidden]);
  useEffect(() => {
    try {
      localStorage.setItem(FILTER_KEY, JSON.stringify({ hidden, status }));
    } catch {
      /* sem armazenamento */
    }
  }, [hidden, status]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [pending, setPending] = useState<{ x: number; y: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [drawer, setDrawer] = useState(false);

  const q = query.trim().toLocaleLowerCase(locale);
  const visible = useMemo(
    () =>
      markers.filter(m => {
        if (hiddenSet.has(m.category)) return false;
        const done = !!progress.done[m.id];
        if (status === 'remaining' && done) return false;
        if (status === 'done' && !done) return false;
        if (q && !localText(m.name, locale).toLocaleLowerCase(locale).includes(q) && !localText(m.region, locale).toLocaleLowerCase(locale).includes(q)) return false;
        return true;
      }),
    [markers, hiddenSet, status, q, progress.done, locale],
  );
  const sel = selected ? markers.find(m => m.id === selected) ?? null : null;

  // ---------- zoom e arraste ----------
  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ s: 1, x: 0, y: 0 });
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
      // Sempre sobra parte da imagem à vista.
      const x = iw <= cw ? (cw - iw) / 2 : Math.min(cw * 0.5, Math.max(cw * 0.5 - iw, v.x));
      const y = ih <= ch ? (ch - ih) / 2 : Math.min(ch * 0.5, Math.max(ch * 0.5 - ih, v.y));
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
    const ro = new ResizeObserver(() => setView(v => clamp(v)));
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
    if (!prev || !gesture.current) return;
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
    setView(v => clamp({ ...v, x: v.x + dx, y: v.y + dy }));
  }
  function onPointerUp(e: React.PointerEvent) {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) {
      const g = gesture.current;
      gesture.current = null;
      // Clique sem arrastar: no marcador seleciona; no mapa, tira a seleção.
      if (g && g.moved < 6) {
        const id = g.marker;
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
    setFilters(f => ({ ...f, hidden: f.hidden.includes(id) ? f.hidden.filter(x => x !== id) : [...f.hidden, id] }));
  }
  const categories = [...pack.categories.map(c => ({ id: c.id, name: localText(c.name, locale), group: localText(c.group, locale), color: c.color }))];
  if (counts[CUSTOM_CATEGORY].total > 0 || allowCustom) categories.push({ id: CUSTOM_CATEGORY, name: t('mapCustomCategory'), group: '', color: CUSTOM_COLOR });
  const groups = [...new Set(categories.map(c => c.group))];
  const all = counts.all;
  const pct = all.total ? Math.round((all.done / all.total) * 100) : 0;
  // Muitos marcadores à vista com zoom baixo: desenha menores e sem nome.
  const dense = visible.length > 400 && view.s < fitScale() * 2;

  const results = q ? visible.slice(0, 60) : [];
  const sidebar = (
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
                <i style={{ background: colors.get(m.category) }} />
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
        <button className="button text" onClick={() => setFilters(f => ({ ...f, hidden: [] }))}>
          {t('mapShowAll')}
        </button>
        <button className="button text" onClick={() => setFilters(f => ({ ...f, hidden: categories.map(c => c.id) }))}>
          {t('mapHideAll')}
        </button>
      </div>
      <div className="mapv-cats">
        {groups.map(g => (
          <div key={g || '-'}>
            {g && <div className="mapv-group">{g}</div>}
            {categories
              .filter(c => c.group === g)
              .map(c => {
                const n = counts[c.id] ?? { done: 0, total: 0 };
                return (
                  <label key={c.id} className={`mapv-cat${hiddenSet.has(c.id) ? ' off' : ''}`} data-testid={`map-cat-${c.id}`}>
                    <input type="checkbox" checked={!hiddenSet.has(c.id)} onChange={() => toggleCategory(c.id)} />
                    <i style={{ background: c.color }} />
                    <span>{c.name}</span>
                    <small>
                      {n.done}/{n.total}
                    </small>
                  </label>
                );
              })}
          </div>
        ))}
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
  );

  const card = sel ? (
    <MarkerCard
      key={sel.id}
      marker={sel}
      color={colors.get(sel.category) ?? CUSTOM_COLOR}
      category={catName(sel.category)}
      done={!!progress.done[sel.id]}
      note={progress.notes[sel.id] ?? ''}
      t={t}
      locale={locale}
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
          if (ok) setPending(null);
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
          data-testid="map-viewport"
        >
          <div className={`mapv-layer${dense ? ' dense' : ''}`} style={style}>
            <img src={imageUrl} width={W} height={H} alt="" draggable={false} />
            {visible.map(m => (
              <button
                key={m.id}
                type="button"
                className={`mapv-pin${progress.done[m.id] ? ' done' : ''}${m.id === selected ? ' sel' : ''}`}
                style={{ left: m.x, top: m.y, '--c': colors.get(m.category) ?? CUSTOM_COLOR } as CSSProperties}
                data-marker={m.id}
                title={localText(m.name, locale)}
                aria-label={localText(m.name, locale)}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelected(m.id);
                  }
                }}
              />
            ))}
            {pending && <span className="mapv-pin pending" style={{ left: pending.x, top: pending.y, '--c': CUSTOM_COLOR } as CSSProperties} />}
          </div>
        </div>
        <div className="mapv-tools">
          {compact && (
            <button className="mapv-tool" onClick={() => setDrawer(d => !d)} aria-label={t('mapFilters')} title={t('mapFilters')} data-testid="map-drawer">
              ☰
            </button>
          )}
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
  category: string;
  done: boolean;
  note: string;
  t: T;
  locale: string;
  canRemove: boolean;
  onClose(): void;
  onToggle(): void;
  onNote(text: string): void;
  onRemove(): void;
}) {
  const { marker: m, t, locale } = props;
  const [note, setNote] = useState(props.note);
  useEffect(() => setNote(props.note), [props.note]);
  const region = localText(m.region, locale);
  const description = localText(m.description, locale);
  return (
    <div className="mapv-card" data-testid="map-card">
      <div className="mapv-card-head">
        <i style={{ background: props.color }} />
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
