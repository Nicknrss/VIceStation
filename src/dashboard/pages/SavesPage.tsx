import { useCallback, useEffect, useState } from 'react';
import { isSelfManaged, type SavesInfo } from '../../../shared/types';
import { SelfManaged } from '../../components/SelfManaged';
import { api, errorMessage } from '../../api';
import { useApp } from '../../state/AppContext';
import { useGameStatus, useLarpInfo } from '../../state/useGame';
import { formatBytes } from '../../state/useReleases';
import { Backups } from './BackupsPage';
import { askConfirm } from '../../components/ConfirmDialog';

/** Os saves da instalação e os backups deles, na mesma página. */
export function SavesPage() {
  const { t, settings, locale } = useApp();
  const status = useGameStatus();
  const port = useLarpInfo().info?.build?.port;
  const [saves, setSaves] = useState<SavesInfo | null | undefined>(undefined);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  // Importar cria um backup de segurança: a lista ao lado relê.
  const [version, setVersion] = useState(0);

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

  async function transfer(kind: 'export' | 'zip' | 'folder' | 'create') {
    if ((kind === 'zip' || kind === 'folder') && saves && saves.totalBytes > 0 && !(await askConfirm(t('savesImportConfirm')))) return;
    setBusy(true);
    setMsg(null);
    try {
      if (kind === 'export') {
        const r = await api.exportSaves();
        if (!r.ok) setMsg({ ok: false, text: r.error ?? '' });
        else if (r.data) setMsg({ ok: true, text: t('savesExported', { file: r.data }) });
      } else if (kind === 'create') {
        const r = await api.createSavesFolder();
        setMsg(r.ok ? { ok: true, text: t('savesFolderCreated', { dir: r.data ?? '' }) } : { ok: false, text: r.error ?? '' });
      } else {
        const r = await api.importSaves(kind);
        if (!r.ok) setMsg({ ok: false, text: r.error ?? '' });
        else if (r.data) {
          const parts = r.data.parts.join(' + ');
          const text = [
            t('savesImported', { parts }),
            r.data.safetyBackup ? t('savesImportSafety', { name: r.data.safetyBackup }) : '',
            r.data.warning === 'no-storage' ? t('savesImportNoStorage') : '',
          ]
            .filter(Boolean)
            .join(' ');
          setMsg({ ok: true, text });
        }
      }
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy(false);
      setVersion(v => v + 1);
      void refresh();
    }
  }

  const transferCard = (s: SavesInfo) => port && isSelfManaged(port) ? (
    <SelfManaged port={port} what="selfSaves" />
  ) : (
    <article className="settings-card" data-testid="saves-transfer">
      <h2>{t('savesTransferTitle')}</h2>
      {!s.exists && <div className="inline-result" data-testid="saves-no-data">{t('savesNoDataFolder')}</div>}
      <p className="muted-note">{t('savesTransferText')}</p>
      <div className="button-row">
        <button className="button primary" disabled={busy || running} onClick={() => void transfer('zip')} data-testid="saves-import-zip">
          {t('savesImportZip')}
        </button>
        <button className="button secondary" disabled={busy || running} onClick={() => void transfer('folder')} data-testid="saves-import-folder">
          {t('savesImportFolder')}
        </button>
        <button className="button secondary" disabled={busy || running || s.totalBytes === 0} onClick={() => void transfer('export')} data-testid="saves-export">
          {t('savesExport')}
        </button>
        {!s.exists && (
          <button className="button text" disabled={busy} onClick={() => void transfer('create')} data-testid="saves-create-folder">
            {t('savesCreateFolder')}
          </button>
        )}
      </div>
    </article>
  );

  if (saves === undefined) return null;
  if (!settings.larpDir || saves === null) {
    return (
      <div data-testid="saves-page">
        <article className="settings-card">
          <p>{t('savesNoLarp')}</p>
        </article>
        <Backups onChanged={() => void refresh()} />
      </div>
    );
  }

  return (
    <div className="page-cols" data-testid="saves-page">
      <Backups key={version} onChanged={() => void refresh()} />
      <div>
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
          <button className="button secondary" onClick={() => void api.openSavesDir()} disabled={!saves.exists}>
            {t('openSavesFolder')}
          </button>
        </div>
      </article>

      {transferCard(saves)}

      <article className="settings-card">
        <h2>{t('savesListTitle')}</h2>
        {saves.containers.length === 0 ? (
          <p data-testid="saves-none">{t('savesNone')}</p>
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
    </div>
  );
}
