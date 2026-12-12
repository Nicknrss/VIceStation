import { useCallback, useEffect, useState } from 'react';
import type { LarpPort, LarpRelease, LarpReleaseAsset, LarpReleasesResult } from '../../shared/types';
import { canUseVodka, canUseVodkaRdna, effectivePort } from '../../shared/gpu';
import { newestPort, pickFull } from '../../shared/versions';
import { api, errorMessage } from '../api';
import { useApp } from './AppContext';
import { gpuVendor } from './useGame';

export type PortPick = { release: LarpRelease; asset: LarpReleaseAsset } | null;

/**
 * Releases do LARP City, do Vodka Nvidia e do Vodka AMD e a build FULL recomendada para a placa detectada.
 * Com RTX (rtx) ou AMD dedicada (rdna), há um segundo port: `picks` traz a versão mais nova de cada port,
 * `newest` diz qual delas saiu por último e `port` é a escolhida (ou a instalada). Sem uma das duas, só o LARP City.
 */
export function useReleases(installedPort?: LarpPort | null) {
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

  const gpus = settings.systemInfo?.gpuDetails;
  const vendor = gpuVendor(settings.systemInfo, settings.larpBuildVendor);
  const rtx = canUseVodka(gpus, settings.larpBuildVendor);
  const rdna = canUseVodkaRdna(gpus, settings.larpBuildVendor);
  const port = effectivePort(gpus, settings.larpBuildVendor, settings.larpPort, installedPort);
  const picks: Record<LarpPort, PortPick> = {
    larpcity: data && vendor ? pickFull(data.releases, vendor, settings.includePrereleases, 'larpcity') : null,
    vodka: data && rtx ? pickFull(data.releases, 'NVIDIA', settings.includePrereleases, 'vodka') : null,
    'vodka-rdna': data && rdna ? pickFull(data.releases, 'AMD', settings.includePrereleases, 'vodka-rdna') : null,
  };
  const recommended = picks[port];
  const newest = rtx || rdna ? newestPort(picks) : null;
  return { data, loading, refresh, vendor, recommended, port, picks, rtx, rdna, newest };
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes)) return '?';
  const gb = bytes / 1024 ** 3;
  if (gb >= 1) return `${gb.toFixed(gb >= 10 ? 0 : 1)} GB`;
  if (bytes >= 1024 ** 2) return `${Math.round(bytes / 1024 ** 2)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}
