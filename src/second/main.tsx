/**
 * Segunda tela: o mapa interativo no celular (ou outro aparelho), servido pelo VIceStation na rede local.
 * Fala só com a API do próprio servidor (/api/state, /api/events, /api/action).
 */
import { StrictMode, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { MapAction, MapState } from '../../shared/map';
import type { Locale } from '../../shared/types';
import { createT, matchLocale } from '../i18n';
import { MapView } from '../map/MapView';
import '../styles.css';

type Event = { packId: string | null; imageVersion: string | null; progress: MapState['progress'] };

async function getState(): Promise<{ state: MapState; locale: string }> {
  const r = await fetch('/api/state', { cache: 'no-store' });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return (await r.json()) as { state: MapState; locale: string };
}

function Second() {
  const [state, setState] = useState<MapState | null>(null);
  const [locale, setLocale] = useState<Locale>(matchLocale(navigator.language));
  const [online, setOnline] = useState(true);
  const t = useMemo(() => createT(locale), [locale]);
  const [texts, setTexts] = useState<Record<string, string> | null>(null);
  useEffect(() => {
    let alive = true;
    setTexts(null);
    fetch(`/api/texts?lang=${encodeURIComponent(locale)}`)
      .then(r => (r.ok ? r.json() : null))
      .then(j => alive && setTexts(j && typeof j === 'object' ? j : null))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [locale]);

  useEffect(() => {
    let alive = true;
    const load = () =>
      getState()
        .then(r => {
          if (!alive) return;
          setState(r.state);
          setLocale(matchLocale(r.locale));
        })
        .catch(() => alive && setOnline(false));
    load();
    // Progresso ao vivo: a cada mudança no PC (ou em outro aparelho). O navegador reconecta sozinho.
    const es = new EventSource('/api/events');
    es.addEventListener('state', e => {
      setOnline(true);
      const ev = JSON.parse((e as MessageEvent<string>).data) as Event;
      setState(s => {
        if (!s || s.pack?.id !== ev.packId || s.imageVersion !== ev.imageVersion) {
          load();
          return s;
        }
        return { ...s, progress: ev.progress };
      });
    });
    es.onerror = () => setOnline(false);
    return () => {
      alive = false;
      es.close();
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
    document.title = `VIceStation · ${t('map')}`;
  }, [locale, t]);

  async function onAction(action: MapAction): Promise<string | null> {
    try {
      const r = await fetch('/api/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(action) });
      const body = (await r.json()) as { progress?: MapState['progress']; error?: string };
      if (!r.ok || !body.progress) return body.error ?? `HTTP ${r.status}`;
      setState(s => (s ? { ...s, progress: body.progress! } : s));
      return null;
    } catch {
      setOnline(false);
      return t('secondScreenOffline');
    }
  }

  const banner = !online && (
    <div className="second-offline" role="alert">
      {t('secondScreenOffline')}
    </div>
  );
  if (!state)
    return (
      <div className="boot-screen" aria-busy={online}>
        {banner}
      </div>
    );
  if (!state.pack)
    return (
      <div className="boot-screen">
        {banner}
        <div className="settings-card">
          <h2>{t('mapEmptyTitle')}</h2>
          <p>{t('mapWindowEmpty')}</p>
        </div>
      </div>
    );
  return (
    <div className="map-window second" data-testid="second-map">
      {banner}
      <MapView state={state} imageUrl={`/api/image?v=${encodeURIComponent(state.imageVersion ?? '')}`} t={t} locale={locale} onAction={onAction} compact texts={texts} />
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Second />
  </StrictMode>,
);
