import { useApp } from '../state/AppContext';
import { displayName, useDisplays, useMapState } from './useMap';

/**
 * Antes de jogar: em qual monitor o jogo abre e em qual o mapa interativo abre.
 * Só aparece com mais de um monitor (com um só, não há o que escolher).
 */
export function MonitorChoice() {
  const { t, settings, update } = useApp();
  const displays = useDisplays();
  const map = useMapState();
  if (displays.length < 2) return null;
  const has = (id: number | null) => id !== null && displays.some(d => d.id === id);
  const game = has(settings.gameMonitor) ? String(settings.gameMonitor) : '';
  const mapMon = has(settings.mapMonitor) ? String(settings.mapMonitor) : '';
  const same = game !== '' && game === mapMon;
  return (
    <div className="monitor-choice" data-testid="monitor-choice">
      <label>
        <span>{t('gameMonitor')}</span>
        <select className="select-control" value={game} onChange={e => void update({ gameMonitor: e.target.value ? Number(e.target.value) : null })} data-testid="game-monitor">
          <option value="">{settings.gameOnAppMonitor ? t('monitorSameAsApp') : t('monitorAuto')}</option>
          {displays.map((d, i) => (
            <option key={d.id} value={d.id}>
              {displayName(d, i, t)}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>{t('mapMonitor')}</span>
        <select className="select-control" value={mapMon} onChange={e => void update({ mapMonitor: e.target.value ? Number(e.target.value) : null })} disabled={!map?.pack} data-testid="map-monitor">
          <option value="">{t('mapMonitorNone')}</option>
          {displays.map((d, i) => (
            <option key={d.id} value={d.id}>
              {displayName(d, i, t)}
            </option>
          ))}
        </select>
      </label>
      {!map?.pack && <small>{t('mapMonitorNeedsPack')}</small>}
      {same && <small className="warn-text">{t('monitorSameWarning')}</small>}
    </div>
  );
}
