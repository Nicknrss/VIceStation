import { useCallback, useEffect, useState } from 'react';
import type { LarpReleasesResult } from '../../shared/types';
import { pickFull } from '../../shared/versions';
import { api, errorMessage } from '../api';
import { useApp } from './AppContext';
import { gpuVendor } from './useGame';

/** Releases do LARP City e a build FULL recomendada para a placa detectada. */
export function useReleases() {
  const { settings } = useApp();
  const [data, setData] = useState<LarpReleasesResult | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async (force = false) => {
    setLoading(true);
    try {
      setData(await api.listLarpReleases(force));
    } catch (e) {
      setData({ releases: [], fetchedAt: null, fromCache: false, error: errorMessage(e) });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const vendor = gpuVendor(settings.systemInfo, settings.larpBuildVendor);
  const recommended = data && vendor ? pickFull(data.releases, vendor, settings.includePrereleases) : null;
  return { data, loading, refresh, vendor, recommended };
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes)) return '?';
  const gb = bytes / 1024 ** 3;
  if (gb >= 1) return `${gb.toFixed(gb >= 10 ? 0 : 1)} GB`;
  if (bytes >= 1024 ** 2) return `${Math.round(bytes / 1024 ** 2)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}
