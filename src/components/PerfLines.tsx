import type { PerformanceInfo, PortPerformance } from '../../shared/fps-estimate';
import { PORTWATCH_AT } from '../../shared/portwatch-data';
import { useApp } from '../state/AppContext';

/** De onde vêm os números: a placa e a resolução usadas, e a mediana da comunidade para ela. */
export function PerfNote({ perf }: { perf: PerformanceInfo | null }) {
  const { t, locale } = useApp();
  if (!perf) return null;
  const gpu = perf.gpuName ?? '';
  return (
    <p className="muted-note" data-testid="perf-note">
      {gpu && perf.display ? `${gpu} · ${perf.display.width}×${perf.display.height}. ` : ''}
      {t('perfNote')}
      {perf.community ? ` ${t('perfCommunity', { gpu, fps: perf.community.fps, tests: perf.community.tests, date: new Date(`${PORTWATCH_AT}T12:00:00`).toLocaleDateString(locale) })}` : ''}
    </p>
  );
}

/** FPS e espaço de um motor: "≈ 30–50 FPS", o medido neste PC e o disco, em vermelho quando não cabe. */
export function PerfLines({ item, showMode }: { item: PortPerformance; showMode: boolean }) {
  const { t } = useApp();
  return (
    <span className="perf-lines" data-testid={`perf-${item.port}${item.mode ? `-${item.mode}` : ''}`}>
      {showMode && item.mode && <b>{t(item.mode === 'native' ? 'modeNative' : 'modeLegacy')}</b>}
      <span title={t('perfHint')}>{item.fps ? t('perfRange', { low: item.fps.low, high: item.fps.high }) : t('perfUnknown')}</span>
      {item.measured && <span className="ok-text">{t('perfMeasured', { fps: item.measured.fps })}</span>}
      <span className={item.enough === false ? 'error-text' : ''} data-testid={item.enough === false ? 'disk-short' : undefined}>
        {item.enough === false ? t('diskShort', { need: item.needGB, free: item.freeGB ?? '?' }) : t('diskNeed', { need: item.needGB })}
      </span>
    </span>
  );
}
