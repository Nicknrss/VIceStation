import { useState } from 'react';
import { api, errorMessage } from '../api';
import { useApp } from '../state/AppContext';
import { useGameStatus } from '../state/useGame';
import { askConfirm } from './ConfirmDialog';

/** Exportar e importar as configurações do jogo no formato do F10 (larp-settings-export.ini). */
export function SettingsTransfer({ onImported }: { onImported?(): void }) {
  const { t } = useApp();
  const status = useGameStatus();
  const running = !!status?.running;
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; details?: string } | null>(null);

  async function run(kind: 'export' | 'import') {
    if (kind === 'import' && !(await askConfirm(t('xferImportConfirm')))) return;
    setBusy(true);
    setMsg(null);
    try {
      if (kind === 'export') {
        const r = await api.exportSettings();
        if (!r.ok) setMsg({ ok: false, text: r.error ?? '' });
        else if (r.data) setMsg({ ok: true, text: t('xferExported', { file: r.data }) });
      } else {
        const r = await api.importSettings();
        if (!r.ok) setMsg({ ok: false, text: r.error ?? '' });
        else if (r.data) {
          const d = r.data;
          const why = (w: string) => t(w === 'machine' ? 'xferWhyMachine' : w === 'path' ? 'xferWhyPath' : 'xferWhyValue');
          const details = [...d.skipped.map(s => `${s.key}: ${why(s.why)}`), ...d.ignored.map(k => `${k}: ${t('xferWhyUnknown')}`)].join('\n');
          setMsg({ ok: true, text: t('xferImported', { n: d.applied, skipped: d.skipped.length + d.ignored.length }), details: details || undefined });
          onImported?.();
        }
      }
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="settings-card" data-testid="xfer-card">
      <h2>{t('xferTitle')}</h2>
      <p className="muted-note">{t('xferText')}</p>
      {msg && (
        <div className={`inline-result ${msg.ok ? 'ok' : 'error'}`} data-testid="xfer-result">
          {msg.text}
          {msg.details && (
            <details>
              <summary>{t('xferDetails')}</summary>
              <pre className="log-view">{msg.details}</pre>
            </details>
          )}
        </div>
      )}
      {running && <div className="muted-note">{t('xferRunning')}</div>}
      <div className="button-row">
        <button className="button secondary" disabled={busy} onClick={() => void run('export')} data-testid="xfer-export">
          {t('xferExport')}
        </button>
        <button className="button secondary" disabled={busy || running} onClick={() => void run('import')} data-testid="xfer-import">
          {t('xferImport')}
        </button>
      </div>
    </article>
  );
}
