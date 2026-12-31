import { chosenVariant, primaryGpu } from '../../shared/gpu';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameArt, GameStatus, LarpAutoUpdateState, LarpInfo, LarpVariant, Profile, SystemInfo } from '../../shared/types';
import type { RenderModeState } from '../../shared/render-mode';
import { api } from '../api';
import { useApp } from './AppContext';

/** Capa do jogo instalado (lida da pasta do jogo); recarrega quando o executável muda. */
export function useGameArt(): GameArt | null {
  const { settings } = useApp();
  const [art, setArt] = useState<GameArt | null>(null);
  useEffect(() => {
    let alive = true;
    void api.getGameArt().then(a => alive && setArt(a)).catch(() => alive && setArt(null));
    return () => {
      alive = false;
    };
  }, [settings.gameExePath]);
  return art;
}

/** Inspeciona a pasta do LARP salva (BUILD.txt, integridade, options.ini, game-dir.txt). */
export function useLarpInfo() {
  const { settings, setInstalledBuild } = useApp();
  const [info, setInfo] = useState<LarpInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const dir = settings.larpDir;

  // Pedidos fora de ordem não valem: depois de trocar de pasta (instalar ao lado), o refresh disparado
  // pelo fim da instalação ainda pergunta pela pasta antiga e pode responder depois do refresh da nova,
  // deixando a tela com a versão anterior até reabrir o app. Só o pedido mais recente atualiza a tela.
  const requestRef = useRef(0);
  const refresh = useCallback(async () => {
    const mine = ++requestRef.current;
    if (!dir) {
      setInfo(null);
      setInstalledBuild(null);
      return;
    }
    setLoading(true);
    try {
      const next = await api.inspectLarp(dir);
      if (requestRef.current === mine) {
        setInfo(next);
        setInstalledBuild(next.build ? { port: next.build.port, vendor: next.build.vendor } : null);
      }
    } finally {
      if (requestRef.current === mine) setLoading(false);
    }
  }, [dir, setInstalledBuild]);

  useEffect(() => {
    void refresh();
  }, [refresh]);
  // Depois de uma atualização automática a pasta é a mesma, mas a build mudou.
  useEffect(() => api.onLarpAutoUpdate(s => s.status === 'done' && void refresh()), [refresh]);

  return { info, setInfo, loading, refresh };
}

/** Nativo × Legacy da instalação atual; null nos ports de um motor só. O segundo item relê (depois de uma troca). */
export function useRenderMode(info: LarpInfo | null): [RenderModeState | null, () => void] {
  const [state, setState] = useState<RenderModeState | null>(null);
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    let alive = true;
    void api
      .getRenderMode?.()
      .then(s => alive && setState(s))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [info, turn]);
  const refresh = useCallback(() => setTurn(n => n + 1), []);
  return [state, refresh];
}

/** Estado da atualização automática do LARP City feita em segundo plano. */
export function useLarpAutoUpdate() {
  const [state, setState] = useState<LarpAutoUpdateState | null>(null);
  useEffect(() => {
    let alive = true;
    void api.getLarpAutoUpdate().then(s => alive && setState(cur => cur ?? s));
    const off = api.onLarpAutoUpdate(setState);
    return () => {
      alive = false;
      off();
    };
  }, []);
  return state;
}

/** Estado do jogo, atualizado por eventos do main process e por verificação periódica. */
export function useGameStatus(): GameStatus | null {
  const [status, setStatus] = useState<GameStatus | null>(null);
  useEffect(() => {
    let alive = true;
    const poll = () => void api.getGameStatus().then(s => alive && setStatus(s)).catch(() => {});
    poll();
    const timer = window.setInterval(poll, 5000);
    const off = api.onGameStatus(setStatus);
    return () => {
      alive = false;
      window.clearInterval(timer);
      off();
    };
  }, []);
  return status;
}

/** Fabricante usado para escolher a build: placa dedicada AMD/NVIDIA primeiro; Intel (Arc) se for a única. */
export function gpuVendor(sys: SystemInfo | null, chosen?: LarpVariant | null): LarpVariant | null {
  return chosenVariant(sys?.gpuDetails, chosen);
}

/**
 * Perfil recomendado pelo README do LARP: Series S para placas de 6 a 12 GB de VRAM, Series X acima disso.
 * Sem VRAM conhecida, não há recomendação.
 */
export function recommendedProfile(sys: SystemInfo | null): Profile | null {
  const gpu = primaryGpu(sys?.gpuDetails);
  if (!gpu || gpu.vramGB == null || gpu.vramSource !== 'registry') return null;
  return gpu.vramGB > 12 ? 'series-x' : 'series-s';
}

export function formatDuration(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return h ? `${h} h ${m} min` : m ? `${m} min ${s} s` : `${s} s`;
}
