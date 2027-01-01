import { useState } from 'react';
import type { InstalledPort } from '../../shared/types';
import { versionLabel } from '../../shared/versions';
import { useApp } from '../state/AppContext';
import { useInstalledPorts } from '../state/useInstalledPorts';
import { askConfirm } from './ConfirmDialog';
import { ImportBuildButton } from './ImportBuild';
import { PortInstaller } from './PortInstaller';

/** Os ports instalados lado a lado: qual abre, versão nova de cada um, trocar, instalar outro e mandar um para a Lixeira. */
export function InstalledPorts({ running, onSwitched, onOpenUpdates }: { running: boolean; onSwitched(): void; onOpenUpdates(): void }) {
  const { t, settings, update } = useApp();
  const { ports, busy, message, label, run, load } = useInstalledPorts();
  const [adding, setAdding] = useState<true | InstalledPort | null>(null);
  if (!ports.length) return null;

  async function act(p: InstalledPort, kind: 'use' | 'remove') {
    if (kind === 'remove' && !(await askConfirm(t(p.current ? 'portsRemoveCurrent' : 'portsRemoveConfirm', { name: label(p), dir: p.dir })))) return;
    if ((await run(p, kind)) && (kind === 'use' || p.current)) onSwitched();
  }

  return (
    <article className="settings-card" data-testid="installed-ports">
      <div className="ports-head">
        <div>
          <h2>{t('portsTitle')}</h2>
          <p>{t('portsHint')}</p>
        </div>
        <div className="button-row">
          <ImportBuildButton disabled={running || !!busy} onDone={() => { load(); onSwitched(); }} />
          <button className="button primary" disabled={running || !!busy} onClick={() => setAdding(true)} data-testid="ports-add">
            {t('portsAdd')}
          </button>
        </div>
      </div>
      <ul className="port-list">
        {ports.map(p => (
          <li key={p.dir} data-testid="installed-port" data-port={p.port} data-current={p.current ? '1' : '0'}>
            <div>
              <strong>{label(p)}</strong> {p.version && <span>{versionLabel(p.version)}</span>}
              <small title={p.dir}>{p.dir}</small>
              {p.update && (
                <small className="port-update" data-testid="port-update">
                  {t('portsUpdate', { version: `v${p.update.replace(/^v/i, '')}` })}
                </small>
              )}
            </div>
            {p.current && <span className="mod-verdict yes">{t('portsInUse')}</span>}
            <button className="button text small" disabled={running || !!busy} onClick={() => void act(p, 'remove')} data-testid={p.current ? 'port-remove-current' : 'port-remove'}>
              {t('portsRemove')}
            </button>
            {p.update && (
              <button className="button secondary small" disabled={running || !!busy} onClick={() => (p.current ? onOpenUpdates() : setAdding(p))} data-testid="port-update-go">
                {t('modsUpdate')}
              </button>
            )}
            {!p.current && (
              <button className="button secondary small" disabled={running || !!busy} onClick={() => void act(p, 'use')} data-testid="port-use">
                {t('portsUse')}
              </button>
            )}
          </li>
        ))}
      </ul>
      <label className="check-row">
        <input type="checkbox" checked={settings.portCarrySaves} onChange={e => void update({ portCarrySaves: e.target.checked })} data-testid="ports-carry" />
        <span>
          <strong>{t('portsCarry')}</strong>
          <small>{t('portsCarryHint')}</small>
        </span>
      </label>
      {message && (
        <div className={`inline-result ${message.ok ? 'ok' : 'error'}`} role="status" data-testid="ports-result">
          {message.text}
        </div>
      )}
      {adding && <PortInstaller start={adding === true ? undefined : { port: adding.port, mode: adding.mode }} onClose={() => { setAdding(null); load(); onSwitched(); }} />}
    </article>
  );
}
