import { useEffect, useState } from 'react';
import type { DisplayInfo } from '../../shared/displays';
import { api } from '../api';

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
