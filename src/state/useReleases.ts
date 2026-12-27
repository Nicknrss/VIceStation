import { useCallback, useEffect, useRef, useState } from 'react';
import type { LarpPort, LarpRelease, LarpReleaseAsset, LarpReleasesResult } from '../../shared/types';
import { canUseBogdy, canUseClancy, canUseLmb, canUseVodka, canUseVodkaRdna, deluxeGpu, effectivePort } from '../../shared/gpu';
import { isDeluxe, newestPort, pickFull } from '../../shared/versions';
import { api, errorMessage } from '../api';
import { useApp } from './AppContext';
import { gpuVendor } from './useGame';

export type PortPick = { release: LarpRelease; asset: LarpReleaseAsset } | null;

/**
 * Releases do LARP City, do Vodka Nvidia, do Vodka AMD e do Clancy e a build FULL recomendada para a placa detectada.
 * Com RTX (rtx), AMD dedicada (rdna) ou placa DX12 Ultimate (clancy, um pacote para qualquer fabricante), há mais
 * de um port: `picks` traz a versão mais nova de cada port, `newest` diz qual delas saiu por último e `port` é a
 * escolhida (ou a instalada). `multi` diz se a escolha de port aparece; sem outro port, só o LARP City.
 */
export function useReleases(installedPort?: LarpPort | null, installedVersion?: string | null) {
  const { settings } = useApp();
  const [data, setData] = useState<LarpReleasesResult | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async (force = false) => {
    setLoading(true);
    try {
      const fresh = await api.listLarpReleases(force);
      gotFresh.current = true;
      setData(fresh);
    } catch (e) {
      setData({ releases: [], fetchedAt: null, fromCache: false, error: errorMessage(e) });
    } finally {
      setLoading(false);
    }
  }, []);

  // A lista salva aparece na hora, com todos os ports; a consulta nova substitui quando chegar.
  const gotFresh = useRef(false);
  useEffect(() => {
    let alive = true;
    void api
      .cachedLarpReleases?.()
      .then(cached => {
        if (alive && cached && !gotFresh.current) setData(prev => prev ?? cached);
      })
      .catch(() => undefined);
    void refresh();
    return () => {
      alive = false;
    };
  }, [refresh]);

  const gpus = settings.systemInfo?.gpuDetails;
  const vendor = gpuVendor(settings.systemInfo, settings.larpBuildVendor);
  const rtx = canUseVodka(gpus, settings.larpBuildVendor);
  const rdna = canUseVodkaRdna(gpus, settings.larpBuildVendor);
  const clancy = canUseClancy(gpus, settings.larpBuildVendor);
  const bogdy = canUseBogdy(gpus, settings.larpBuildVendor);
  const lmb = canUseLmb(gpus, settings.larpBuildVendor);
  const port = effectivePort(gpus, settings.larpBuildVendor, settings.larpPort, installedPort);
  const picks: Record<LarpPort, PortPick> = {
    larpcity: data && vendor ? pickFull(data.releases, vendor, settings.includePrereleases, 'larpcity') : null,
    vodka: data && rtx ? pickFull(data.releases, 'NVIDIA', settings.includePrereleases, 'vodka') : null,
    'vodka-rdna': data && rdna ? pickFull(data.releases, 'AMD', settings.includePrereleases, 'vodka-rdna') : null,
    clancy: data && clancy ? pickFull(data.releases, vendor ?? 'NVIDIA', settings.includePrereleases, 'clancy') : null,
    bogdy: data && bogdy ? pickFull(data.releases, vendor ?? 'AMD', settings.includePrereleases, 'bogdy', installedPort === 'bogdy' && isDeluxe(installedVersion)) : null,
    lmb: data && lmb ? pickFull(data.releases, vendor ?? 'NVIDIA', settings.includePrereleases, 'lmb') : null,
  };
  // A DELUXE do VIctory Bogdy, para as Radeon que a rodam: uma opção à parte, nunca a recomendada por engano.
  const deluxeCard = deluxeGpu(gpus, settings.larpBuildVendor);
  const deluxe: PortPick = data && deluxeCard ? pickFull(data.releases, 'AMD', settings.includePrereleases, 'bogdy', true) : null;
  const recommended = picks[port];
  // O Vodka AMD, o Clancy, o VIctory Bogdy e o LARP More Better entram na escolha só com uma versão deles em mãos (ou já escolhido/instalado): a placa quase sempre
  // pode, e sem release não há o que oferecer.
  // Enquanto a primeira consulta não volta, eles já aparecem (com "Consultando..."), em vez de surgirem depois.
  const pending = loading && !data;
  const has = (p: Exclude<LarpPort, 'larpcity' | 'vodka'>) => !!picks[p] || port === p || installedPort === p || (pending && p !== 'vodka-rdna');
  const multi = rtx || (rdna && has('vodka-rdna')) || (clancy && has('clancy')) || (bogdy && has('bogdy')) || (lmb && has('lmb'));
  const newest = multi ? newestPort(picks) : null;
  /** Os ports que a tela mostra, todos de uma vez: os que rodam na placa, mais o escolhido e o instalado. */
  const offered = (['larpcity', 'vodka', 'vodka-rdna', 'clancy', 'bogdy', 'lmb'] as LarpPort[]).filter(
    p =>
      p === 'larpcity' ||
      p === port ||
      p === installedPort ||
      (p === 'vodka' && rtx) ||
      (p === 'vodka-rdna' && rdna && has('vodka-rdna')) ||
      (p === 'clancy' && clancy && has('clancy')) ||
      (p === 'bogdy' && bogdy && has('bogdy')) ||
      (p === 'lmb' && lmb && has('lmb')),
  );
  return { data, loading, refresh, vendor, recommended, port, picks, rtx, rdna, clancy, bogdy, multi, newest, offered, deluxe, deluxeCard };
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes)) return '?';
  const gb = bytes / 1024 ** 3;
  if (gb >= 1) return `${gb.toFixed(gb >= 10 ? 0 : 1)} GB`;
  if (bytes >= 1024 ** 2) return `${Math.round(bytes / 1024 ** 2)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}
