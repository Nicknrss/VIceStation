import { useCallback, useEffect, useState } from 'react';
import type { SavesInfo } from '../../../shared/types';
import { api, errorMessage } from '../../api';
import { useApp } from '../../state/AppContext';
import { useGameStatus } from '../../state/useGame';
import { formatBytes } from '../../state/useReleases';

/** Saves reais da instalação do LARP (somente leitura) e atalho para backup. */
export function SavesPage({ onBackups }: { onBackups(): void }) {
  const { t, settings, locale } = useApp();
  const status = useGameStatus();
  const [saves, setSaves] = useState<SavesInfo | null | undefined>(undefined);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setSaves(await api.listSaves());
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
      setSaves(null);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh, settings.larpDir]);

  const date = (iso: string | null) => (iso ? new Date(iso).toLocaleString(locale) : '—');
  const running = !!status?.running;

  async function backupNow() {
    setBusy(true);
    setMsg(null);
    const r = await api.createBackup('');
    setBusy(false);
    setMsg(r.ok && r.data ? { ok: true, text: t('backupCreated', { name: r.data.id }) } : { ok: false, text: r.error ?? '' });
  }

  if (saves === undefined) return null;
  if (!settings.larpDir || saves === null) {
    return (
      <article className="settings-card" data-testid="saves-page">
        <p>{t('savesNoLarp')}</p>
      </article>
    );
  }

  return (
    <div data-testid="saves-page">
      <article className="settings-card">
        <div className="eyebrow">{t('savesFolder')}</div>
        <p className="path-line">{saves.titleDir}</p>
        <div className="hardware-grid">
          <div className="hardware-item">
            <small>{t('savesCount')}</small>
            <strong data-testid="saves-count">{saves.containers.length}</strong>
          </div>
          <div className="hardware-item">
            <small>{t('savesSize')}</small>
            <strong>{formatBytes(saves.totalBytes)}</strong>
          </div>
          <div className="hardware-item">
            <small>{t('savesStorage')}</small>
            <strong>{saves.hasStorage ? formatBytes(saves.storageBytes) : '—'}</strong>
          </div>
          <div className="hardware-item">
            <small>{t('savesLastChange')}</small>
            <strong>{date(saves.lastModifiedAt)}</strong>
          </div>
        </div>
        <div className="muted-note">{t('savesWarning')}</div>
        {running && <div className="inline-result error">{t('gameRunningBlock')}</div>}
        {msg && (
          <div className={`inline-result ${msg.ok ? 'ok' : 'error'}`} data-testid="saves-result">
            {msg.text}
          </div>
        )}
        <div className="button-row">
          <button className="button primary" disabled={busy || running || saves.totalBytes === 0} onClick={() => void backupNow()} data-testid="saves-backup-now">
            {t('backupNow')}
          </button>
          <button className="button secondary" onClick={() => void api.openSavesDir()} disabled={!saves.exists}>
            {t('openSavesFolder')}
          </button>
          <button className="button text" onClick={onBackups}>
            {t('backups')} →
          </button>
        </div>
      </article>

      <article className="settings-card">
        <h2>{t('savesListTitle')}</h2>
        {saves.containers.length === 0 ? (
          <p>{t('savesNone')}</p>
        ) : (
          <ul className="release-list" data-testid="saves-list">
            {saves.containers.map(c => (
              <li key={c.relPath}>
                <div>
                  <strong>{c.display || c.name || t('savesNoName')}</strong>
                </div>
                <span>
                  {c.display && c.display !== c.name ? `${c.name} · ` : ''}
                  {date(c.modifiedAt)} · {formatBytes(c.bytes)} · {c.blobs === 1 ? t('savesBlob1') : t('savesBlobs', { n: c.blobs })}
                  {c.version ? ` · ${t('savesVersion', { n: c.version })}` : ''}
                </span>
                <span />
              </li>
            ))}
          </ul>
        )}
      </article>
    </div>
  );
}
