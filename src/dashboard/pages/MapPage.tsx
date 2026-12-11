import { useEffect, useState } from 'react';
import { api } from '../../api';
import { MapView } from '../../map/MapView';
import { displayName, mapAction, mapImageUrl, useDisplays, useMapState, useMapTexts, useSecondScreen } from '../../map/useMap';
import { useApp } from '../../state/AppContext';

/** Aba Mapa: o tracker, a janela em outro monitor e a segunda tela (celular). */
export function MapPage() {
  const { t, locale } = useApp();
  const state = useMapState();
  const texts = useMapTexts(locale);
  if (!state) return <div className="map-page" aria-busy="true" />;
  if (!state.pack)
    return (
      <div className="map-page" data-testid="map-page">
        <article className="settings-card map-empty" data-testid="map-empty">
          <h2>{t('mapEmptyTitle')}</h2>
          <p>{t('mapMissingText')}</p>
        </article>
      </div>
    );

  return (
    <div className="map-page" data-testid="map-page">
      <MapToolbar />
      <div className="map-frame">
        <MapView state={state} imageUrl={mapImageUrl(state)} t={t} locale={locale} onAction={mapAction} allowCustom texts={texts} />
      </div>
      <SecondScreenCard />
    </div>
  );
}

function MapToolbar() {
  const { t } = useApp();
  const displays = useDisplays();
  const [target, setTarget] = useState<string>('');
  return (
    <div className="map-toolbar">
      <div className="map-toolbar-group">
        {displays.length > 1 && (
          <select className="select-control" value={target} onChange={e => setTarget(e.target.value)} aria-label={t('mapWindowMonitor')} data-testid="map-window-monitor">
            <option value="">{t('monitorSameAsApp')}</option>
            {displays.map((d, i) => (
              <option key={d.id} value={d.id}>
                {displayName(d, i, t)}
              </option>
            ))}
          </select>
        )}
        <button className="button secondary" onClick={() => void api.openMapWindow(target ? Number(target) : null)} data-testid="map-open-window">
          ⧉ {t('mapOpenWindow')}
        </button>
      </div>
    </div>
  );
}

function SecondScreenCard() {
  const { t } = useApp();
  const s = useSecondScreen();
  const [qr, setQr] = useState<string | null>(null);
  const url = s?.urls[0] ?? null;
  useEffect(() => {
    if (!url) return setQr(null);
    void api.qrSvg(url).then(setQr);
  }, [url]);
  if (!s) return null;
  return (
    <article className="settings-card second-card" data-testid="second-screen">
      <div className="second-copy">
        <label className="check-row">
          <input type="checkbox" checked={s.enabled} onChange={e => void api.setSecondScreen(e.target.checked)} data-testid="second-screen-toggle" />
          <span>
            <strong>{t('secondScreen')}</strong>
            <small>{t('secondScreenHint')}</small>
          </span>
        </label>
        {s.running && (
          <>
            {s.urls.length > 0 ? (
              <div className="second-urls">
                {s.urls.map(u => (
                  <code key={u} data-testid="second-screen-url">
                    {u}
                  </code>
                ))}
              </div>
            ) : (
              <p className="error-text">{t('secondScreenNoNetwork')}</p>
            )}
            <small className="second-meta" data-testid="second-screen-clients">
              {t('secondScreenClients', { n: s.clients })}
            </small>
            <small className="second-meta">{t('secondScreenOpen')}</small>
          </>
        )}
        {s.enabled && !s.running && s.error && <p className="error-text">{t('secondScreenFailed', { v: s.error })}</p>}
      </div>
      {s.running && qr && <div className="second-qr" aria-label={t('secondScreenQr')} dangerouslySetInnerHTML={{ __html: qr }} data-testid="second-screen-qr" />}
    </article>
  );
}
