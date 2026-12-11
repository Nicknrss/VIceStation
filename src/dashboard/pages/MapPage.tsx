import { useEffect, useState } from 'react';
import { api, errorMessage } from '../../api';
import { localText } from '../../../shared/map';
import { MapView } from '../../map/MapView';
import { displayName, mapAction, mapImageUrl, useDisplays, useMapState, useSecondScreen } from '../../map/useMap';
import { useApp } from '../../state/AppContext';

/** Aba Mapa: o tracker, a janela em outro monitor e a segunda tela (celular). */
export function MapPage() {
  const { t, locale } = useApp();
  const state = useMapState();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function importPack(kind: 'folder' | 'zip') {
    setBusy(true);
    setMessage(null);
    try {
      const r = await api.importMapPack(kind);
      if (r) setMessage(r.ok ? { ok: true, text: t('mapImported', { name: localText(r.data?.pack?.name, locale), n: r.data?.pack?.markers.length ?? 0 }) } : { ok: false, text: r.error ?? '' });
    } catch (error) {
      setMessage({ ok: false, text: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  if (!state) return <div className="map-page" aria-busy="true" />;
  const feedback = message && (
    <p className={message.ok ? 'ok-text' : 'error-text'} role="status" data-testid="map-message">
      {message.text}
    </p>
  );

  if (!state.pack)
    return (
      <div className="map-page" data-testid="map-page">
        <article className="settings-card map-empty" data-testid="map-empty">
          <h2>{t('mapEmptyTitle')}</h2>
          <p>{t('mapEmptyText')}</p>
          <div className="button-row">
            <button className="button primary" disabled={busy} onClick={() => void importPack('zip')} data-testid="map-import-zip">
              {t('mapImportZip')}
            </button>
            <button className="button secondary" disabled={busy} onClick={() => void importPack('folder')} data-testid="map-import-folder">
              {t('mapImportFolder')}
            </button>
          </div>
          {feedback}
        </article>
      </div>
    );

  return (
    <div className="map-page" data-testid="map-page">
      <MapToolbar busy={busy} onImport={k => void importPack(k)} userPack={state.source === 'user'} />
      {feedback}
      <div className="map-frame">
        <MapView state={state} imageUrl={mapImageUrl(state)} t={t} locale={locale} onAction={mapAction} allowCustom />
      </div>
      <SecondScreenCard />
    </div>
  );
}

function MapToolbar({ busy, onImport, userPack }: { busy: boolean; onImport(kind: 'folder' | 'zip'): void; userPack: boolean }) {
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
      <div className="map-toolbar-group">
        <button className="button text" disabled={busy} onClick={() => onImport('zip')} data-testid="map-import-other">
          {t('mapImportOther')}
        </button>
        {userPack && (
          <button className="button text" disabled={busy} onClick={() => void api.removeMapPack()} data-testid="map-remove-pack">
            {t('mapRemovePack')}
          </button>
        )}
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
