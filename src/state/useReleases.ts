import { useCallback, useEffect, useRef, useState } from 'react';
import type { LarpPort, LarpRelease, LarpReleaseAsset, LarpReleasesResult } from '../../shared/types';
import { availablePorts, canUseBogdy, canUseClancy, canUseVodka, canUseVodkaRdna, effectivePort, primaryGpu, sortPorts } from '../../shared/gpu';
import { defaultMode, hasRenderModes, modeBlock, modeHasOwnFolder, type RenderMode } from '../../shared/render-mode';
import { PORTS } from '../../shared/types';
import { newestPort, pickFull } from '../../shared/versions';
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
export function useReleases(installedPort?: LarpPort | null, installedMode?: RenderMode | null) {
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
  const usable = availablePorts(gpus, settings.larpBuildVendor);
  const card = primaryGpu(gpus);
  const windowsBuild = Number(settings.systemInfo?.osBuild) || null;
  /** O motor de cada port que tem dois: o escolhido, senão o instalado, senão o recomendado para a placa. */
  const engineOf = (p: LarpPort): RenderMode | null => {
    if (!hasRenderModes(p)) return null;
    const c = { vendor: card?.vendor, name: card?.name, vramGB: card?.vramGB };
    const wanted = settings.portModes?.[p] ?? (installedPort === p ? installedMode : null);
    if (wanted && !modeBlock(p, wanted, c, windowsBuild)) return wanted;
    const best = defaultMode(p, c, windowsBuild);
    // O recomendado sem nenhuma versão publicada (ou sem resposta do site): o outro, se ele roda aqui.
    const other: RenderMode = best === 'native' ? 'legacy' : 'native';
    const has = (m: RenderMode | null) => !!data && !!m && !!pickFull(data.releases, vendor ?? 'NVIDIA', settings.includePrereleases, p, m);
    return data && modeHasOwnFolder(p) && !has(best) && has(other) && !modeBlock(p, other, c, windowsBuild) ? other : best;
  };
  /** Só nos ports com um pacote por motor: é ele que diz o que baixar. */
  const modeOf = (p: LarpPort): RenderMode | null => (modeHasOwnFolder(p) ? engineOf(p) : null);
  const pickMode = (p: LarpPort, mode: RenderMode | null) => (data && usable.includes(p) ? pickFull(data.releases, vendor ?? 'NVIDIA', settings.includePrereleases, p, mode) : null);
  const port = effectivePort(gpus, settings.larpBuildVendor, settings.larpPort, installedPort);
  const picks: Record<LarpPort, PortPick> = {
    larpcity: data && vendor ? pickFull(data.releases, vendor, settings.includePrereleases, 'larpcity') : null,
    vodka: data && rtx ? pickFull(data.releases, 'NVIDIA', settings.includePrereleases, 'vodka') : null,
    'vodka-rdna': data && rdna ? pickFull(data.releases, 'AMD', settings.includePrereleases, 'vodka-rdna') : null,
    clancy: data && clancy ? pickFull(data.releases, vendor ?? 'NVIDIA', settings.includePrereleases, 'clancy') : null,
    bogdy: pickMode('bogdy', modeOf('bogdy')),
    lmb: pickMode('lmb', modeOf('lmb')),
    suspect: pickMode('suspect', modeOf('suspect')),
    tequila: pickMode('tequila', null),
    mandy: pickMode('mandy', null),
    darner: pickMode('darner', null),
    cnf: null,
  };
  const recommended = picks[port];
  const mode = modeOf(port);
  const engine = engineOf(port);
  const modeVersions = engine ? { native: pickMode(port, 'native')?.release.tag ?? null, legacy: pickMode(port, 'legacy')?.release.tag ?? null } : null;
  // Os ports fora o LARP City e o Vodka Nvidia entram na escolha só com uma versão deles em mãos (ou já escolhido/instalado): a placa quase sempre
  // pode, e sem release não há o que oferecer.
  // Enquanto a primeira consulta não volta, eles já aparecem (com "Consultando..."), em vez de surgirem depois.
  const pending = loading && !data;
  const has = (p: Exclude<LarpPort, 'larpcity' | 'vodka'>) => !!picks[p] || port === p || installedPort === p || (pending && p !== 'vodka-rdna');
  const multi = rtx || (rdna && has('vodka-rdna')) || (clancy && has('clancy')) || (['bogdy', 'lmb', 'suspect', 'tequila', 'mandy', 'darner'] as const).some(p => usable.includes(p) && has(p));
  const newest = multi ? newestPort(picks) : null;
  /** Os ports que a tela mostra, todos de uma vez, do mais ao menos indicado para a placa: os que rodam nela, mais o escolhido e o instalado. */
  const offered = sortPorts(PORTS, gpus, settings.larpBuildVendor).filter(
    p =>
      p === 'larpcity' ||
      p === port ||
      p === installedPort ||
      (p === 'vodka' && rtx) ||
      (p === 'vodka-rdna' && rdna && has('vodka-rdna')) ||
      (p !== 'vodka' && p !== 'vodka-rdna' && usable.includes(p) && has(p)),
  );
  return { data, loading, refresh, vendor, recommended, port, picks, rtx, rdna, clancy, bogdy, multi, newest, offered, mode, engine, modeVersions, pickMode };
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes)) return '?';
  const gb = bytes / 1024 ** 3;
  if (gb >= 1) return `${gb.toFixed(gb >= 10 ? 0 : 1)} GB`;
  if (bytes >= 1024 ** 2) return `${Math.round(bytes / 1024 ** 2)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}
