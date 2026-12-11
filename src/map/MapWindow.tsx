import { useEffect } from 'react';
import { useApp } from '../state/AppContext';
import { MapView } from './MapView';
import { mapAction, mapImageUrl, useMapState, useMapTexts } from './useMap';

/** Janela só do mapa (aberta em outro monitor ao jogar ou pela aba Mapa). */
export function MapWindow() {
  const { t, locale } = useApp();
  const state = useMapState();
  const texts = useMapTexts(locale);
  useEffect(() => {
    document.title = `VIceStation · ${t('map')}`;
  }, [t]);
  if (!state) return <div className="boot-screen" aria-busy="true" />;
  if (!state.pack)
    return (
      <div className="boot-screen">
        <div className="settings-card">
          <h2>{t('mapEmptyTitle')}</h2>
          <p>{t('mapWindowEmpty')}</p>
        </div>
      </div>
    );
  return (
    <div className="map-window" data-testid="map-window">
      <MapView state={state} imageUrl={mapImageUrl(state)} t={t} locale={locale} onAction={mapAction} allowCustom texts={texts} />
    </div>
  );
}
