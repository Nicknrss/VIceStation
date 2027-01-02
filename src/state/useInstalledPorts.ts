import { useCallback, useEffect, useRef, useState } from 'react';
import type { InstalledPort } from '../../shared/types';
import { api, errorMessage } from '../api';
import { useApp } from './AppContext';

const STORE = 'vs-installed-ports';
let known: InstalledPort[] | null = null;
/** A última lista vista, com a marca de "em uso" no port de agora. Serve só para a tela não começar vazia. */
function lastKnown(larpDir: string | null): InstalledPort[] {
  if (!known) {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) ?? '[]') as unknown;
      known = Array.isArray(saved) ? (saved as InstalledPort[]).filter(p => typeof p?.dir === 'string' && typeof p.name === 'string') : [];
    } catch {
      known = [];
    }
  }
  return larpDir && known.some(p => p.dir === larpDir) ? known.map(p => ({ ...p, current: p.dir === larpDir })) : [];
}

/** A lista de ports instalados: na hora a que já se conhecia, e a de agora assim que a pasta é lida. */
export function useInstalledList() {
  const { settings } = useApp();
  const { larpDir } = settings;
  const [ports, setPorts] = useState<InstalledPort[]>(() => lastKnown(larpDir));
  const asked = useRef(0);
  const load = useCallback(() => {
    const n = ++asked.current;
    void api
      .listInstalledPorts()
      .then(list => {
        if (n !== asked.current) return;
        known = list;
        setPorts(list);
        try {
          localStorage.setItem(STORE, JSON.stringify(list));
        } catch {
          /* sem espaço: só a próxima abertura começa vazia */
        }
      })
      .catch(() => undefined);
  }, []);
  // Trocar o motor também muda o nome na lista.
  const engines = JSON.stringify(settings.portModes ?? {});
  useEffect(load, [load, larpDir, engines]);
  return { ports, load };
}

/** Os ports instalados lado a lado, com a troca (que leva o save mais novo) e a remoção. */
export function useInstalledPorts() {
  const { t, setSettings } = useApp();
  const { ports, load } = useInstalledList();
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  // Terminou de instalar ou atualizar: a versão na lista mudou.
  useEffect(() => api.onLarpAutoUpdate(s => (s.status === 'done' || s.status === 'available' || s.status === 'up-to-date') && load()), [load]);

  const label = (p: InstalledPort) => `${p.name}${p.mode ? ` ${t(p.mode === 'native' ? 'modeNative' : 'modeLegacy')}` : ''}`;

  async function run(p: InstalledPort, kind: 'use' | 'remove'): Promise<boolean> {
    setBusy(p.dir);
    setMessage(null);
    try {
      let text: string;
      if (kind === 'use') {
        const r = await api.useInstalledPort(p.dir);
        if (!r.ok) throw new Error(r.error ?? '');
        text = `${t('portsSwitched', { name: label(p) })}${r.data?.savesCopied ? ` ${t('portsSavesCame')}` : ''}${r.data?.modsNote ? ` ${r.data.modsNote}` : ''}`;
        setSettings(await api.getSettings());
      } else {
        const r = await api.removeInstalledPort(p.dir);
        if (!r.ok) throw new Error(r.error ?? '');
        text = t('portsRemoved', { name: label(p) });
        if (p.current) setSettings(await api.getSettings());
      }
      setMessage({ ok: true, text });
      load();
      return true;
    } catch (e) {
      setMessage({ ok: false, text: errorMessage(e) });
      return false;
    } finally {
      setBusy(null);
    }
  }
  return { ports, busy, message, label, run, load };
}
