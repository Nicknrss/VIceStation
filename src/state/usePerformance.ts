import { useEffect, useState } from 'react';
import type { PerformanceInfo } from '../../shared/fps-estimate';
import { api } from '../api';
import { useApp } from './AppContext';

/** FPS esperado (e medido) e espaço em disco por port e motor. `version` força nova leitura (ex.: releases consultadas). */
export function usePerformance(version?: unknown): PerformanceInfo | null {
  const { settings } = useApp();
  const [info, setInfo] = useState<PerformanceInfo | null>(null);
  useEffect(() => {
    let alive = true;
    void api
      .getPerformance?.()
      .then(r => alive && setInfo(r))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [version, settings.larpDir, settings.profile, settings.systemInfo, settings.larpBuildVendor, settings.installParentDir]);
  return info;
}
