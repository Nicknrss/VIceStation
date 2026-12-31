import { useState } from 'react';
import { api } from '../api';
import { useApp } from '../state/AppContext';
import { useGameStatus, useLarpAutoUpdate } from '../state/useGame';
import { useInstalledPorts } from '../state/useInstalledPorts';
import { PortInstaller } from './PortInstaller';

/**
 * Todos os ports instalados, à vista na Visão geral: o que está em uso fica marcado e um clique troca para outro. O save mais novo
 * vai junto e, em seguida, o processo principal procura a versão nova do port que passou a valer.
 */
export function PortSwitch({ onOpenUpdates }: { onOpenUpdates(): void }) {
  const { t, locale } = useApp();
  const { ports, busy, message, label, run } = useInstalledPorts();
  const running = !!useGameStatus()?.running;
  const update = useLarpAutoUpdate();
  const [adding, setAdding] = useState(false);
  const [switched, setSwitched] = useState(false);
  if (!ports.some(p => p.current)) return null;
  // Ordem fixa: o botão não muda de lugar depois do clique.
  const list = [...ports].sort((a, b) => a.dir.localeCompare(b.dir));
  const v = (x: string | null) => (x ? `v${x.replace(/^v/i, '')}` : '');
  const state = !switched ? null : update?.status === 'checking' ? 'checking' : update?.status === 'available' || update?.status === 'held' ? 'available' : update?.status === 'up-to-date' ? 'ok' : update?.status === 'error' ? 'error' : null;
  return (
    <div className="port-switch" data-testid="port-switch">
      <span id="port-switch-label">{t('portsTitle')}</span>
      <div className="port-switch-list" role="radiogroup" aria-labelledby="port-switch-label">
        {list.map(p => (
          <button
            key={p.dir}
            type="button"
            role="radio"
            aria-checked={p.current}
            className={p.current ? 'active' : ''}
            disabled={!p.current && (running || !!busy)}
            title={p.dir}
            data-testid={p.current ? 'port-switch-current' : 'port-switch-item'}
            data-port={p.port}
            onClick={() => !p.current && void run(p, 'use').then(setSwitched)}
          >
            <strong>
              {label(p)} {v(p.version)}
            </strong>
            <small>
              {p.current ? t('portsInUse') : busy === p.dir ? t('switchBusy') : p.savesAt ? t('switchSaves', { when: new Date(p.savesAt).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' }) }) : t('switchNoSaves')}
              {p.update ? ` · ${t('portsUpdate', { version: v(p.update) })}` : ''}
            </small>
          </button>
        ))}
        <button type="button" className="port-switch-add" disabled={running || !!busy} data-testid="port-switch-add" onClick={() => setAdding(true)}>
          + {t('portsAdd')}
        </button>
      </div>
      {running && <p className="port-switch-note">{t('switchRunning')}</p>}
      {message && (
        <p className={`port-switch-note${message.ok ? '' : ' error-text'}`} role="status" data-testid="port-switch-result">
          {message.text}{' '}
          {state === 'checking' && t('switchChecking')}
          {state === 'ok' && t('switchLatest')}
          {state === 'available' && (
            <button type="button" className="button text small" onClick={() => (update?.status === 'available' ? void api.larpUpdateNow() : onOpenUpdates())} data-testid="port-switch-update">
              {t('pillUpdateTo', { version: v(update?.version ?? null) })}
            </button>
          )}
        </p>
      )}
      {adding && <PortInstaller onClose={() => setAdding(false)} />}
    </div>
  );
}
