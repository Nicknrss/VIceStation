import type { SystemInfo } from '../../shared/types';
import { useApp } from '../state/AppContext';

/** Grade com as informações detectadas do PC (usada no onboarding e nas Configurações). */
export function HardwareGrid({ info, detailed = false }: { info: SystemInfo; detailed?: boolean }) {
  const { t } = useApp();
  const items: [string, string][] = [
    [t('osLabel'), info.os],
    [t('cpuLabel'), info.cpuName],
    [t('coresLabel'), `${info.physicalCores ?? '?'} / ${info.logicalCores}`],
    [t('ramLabel'), info.ram],
  ];
  if (detailed) items.push([t('archLabel'), info.arch]);

  const gpus = info.gpuDetails.length ? info.gpuDetails : null;
  return (
    <div className="hardware-grid" data-testid="hardware-grid">
      {items.map(([label, value]) => (
        <div className="hardware-item" key={label}>
          <small>{label}</small>
          <strong>{value}</strong>
        </div>
      ))}
      {gpus ? (
        gpus.map((g, i) => (
          <div className="hardware-item wide" key={`${g.name}-${i}`}>
            <small>
              {t('gpuLabel')}
              {gpus.length > 1 ? ` ${i + 1}` : ''}
            </small>
            <strong>{g.name}</strong>
            <span className="hardware-sub">
              {t('vendorLabel')}: {g.vendor} · {t('vramLabel')}: {g.vramGB != null ? `${g.vramGB} GB` : '?'}
              {g.vramSource === 'wmi' ? ` (${t('vramWmiNote')})` : ''}
              {g.driver ? ` · ${t('driverLabel')}: ${g.driver}` : ''}
            </span>
          </div>
        ))
      ) : (
        <div className="hardware-item wide">
          <small>{t('gpuLabel')}</small>
          <strong>{info.gpu}</strong>
        </div>
      )}
    </div>
  );
}
