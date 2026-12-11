import { useEffect, useState } from 'react';
import type { DisplayInfo, MapAction, MapState, SecondScreenState } from '../../shared/map';
import { api, errorMessage } from '../api';

/** Estado do mapa no app, atualizado a cada mudança (de qualquer janela ou do celular). */
/** Descrições dos marcadores no idioma do app (assets/map/i18n). */
export function useMapTexts(locale: string): Record<string, string> | null {
  const [texts, setTexts] = useState<Record<string, string> | null>(null);
  useEffect(() => {
    let alive = true;
    setTexts(null);
    void api.getMapTexts(locale).then(t => alive && setTexts(t));
    return () => {
      alive = false;
    };
  }, [locale]);
  return texts;
}

export function useMapState(): MapState | null {
  const [state, setState] = useState<MapState | null>(null);
  useEffect(() => {
    let alive = true;
    void api.getMap().then(s => alive && setState(s));
    const off = api.onMapChanged(setState);
    return () => {
      alive = false;
      off();
    };
  }, []);
  return state;
}

export async function mapAction(action: MapAction): Promise<string | null> {
  try {
    const r = await api.mapAction(action);
    return r.ok ? null : r.error ?? 'Error';
  } catch (error) {
    return errorMessage(error);
  }
}

/** Imagem do pacote ativo, pelo protocolo do app (a versão evita imagem velha em cache). */
export const mapImageUrl = (s: MapState) => `vsmap://map/image?v=${encodeURIComponent(s.imageVersion ?? '')}`;

export function useSecondScreen(): SecondScreenState | null {
  const [state, setState] = useState<SecondScreenState | null>(null);
  useEffect(() => {
    let alive = true;
    void api.getSecondScreen().then(s => alive && setState(s));
    const off = api.onSecondScreen(setState);
    return () => {
      alive = false;
      off();
    };
  }, []);
  return state;
}

/** Monitores do PC (atualiza quando um é ligado ou desligado). */
export function useDisplays(): DisplayInfo[] {
  const [list, setList] = useState<DisplayInfo[]>([]);
  useEffect(() => {
    let alive = true;
    const load = () => void api.listDisplays().then(l => alive && setList(l));
    load();
    const off = api.onDisplaysChanged(load);
    return () => {
      alive = false;
      off();
    };
  }, []);
  return list;
}

/** "Monitor 2 · 2560×1440 (principal)". */
export function displayName(d: DisplayInfo, index: number, t: (k: 'monitorN' | 'monitorPrimary' | 'monitorApp', v?: Record<string, string | number>) => string): string {
  const tags = [d.primary ? t('monitorPrimary') : '', d.app ? t('monitorApp') : ''].filter(Boolean).join(', ');
  return `${t('monitorN', { n: index + 1 })} · ${d.width}×${d.height}${d.label ? ` · ${d.label}` : ''}${tags ? ` (${tags})` : ''}`;
}
