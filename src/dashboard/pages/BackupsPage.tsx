import { useCallback, useEffect, useState } from 'react';
import { PORT_NAMES, type BackupEntry, type BackupsInfo } from '../../../shared/types';
import { versionLabel } from '../../../shared/versions';
import type { StringKey } from '../../i18n';
import { api, errorMessage } from '../../api';
import { useApp } from '../../state/AppContext';
import { useGameStatus } from '../../state/useGame';
import { formatBytes } from '../../state/useReleases';
import { askConfirm } from '../../components/ConfirmDialog';

const REASON: Record<BackupEntry['reason'], StringKey> = {
  manual: 'backupReasonManual',
  'before-launch': 'backupReasonLaunch',
  'before-restore': 'backupReasonRestore',
};

/** Backups dos saves: criar (com observação), restaurar (com backup de segurança), apagar, pasta e automático. */
export function Backups({ onChanged }: { onChanged(): void }) {
  const { t, settings, update, locale } = useApp();
  const status = useGameStatus();
  const [info, setInfo] = useState<BackupsInfo | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const running = !!status?.running;

  const refresh = useCallback(async () => {
    try {
      setInfo(await api.listBackups());
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const date = (iso: string) => new Date(iso).toLocaleString(locale);

  async function run(key: string, fn: () => Promise<{ ok: boolean; text: string } | null>) {
    setBusy(key);
    setMsg(null);
    try {
      const r = await fn();
      if (r) setMsg(r);
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy(null);
      void refresh();
      onChanged();
    }
  }

  const groups: { title: string; items: BackupEntry[] }[] = [];
  for (const b of info?.backups ?? []) {
    const title = `${b.port ? PORT_NAMES[b.port] : 'LARP'}${b.larpVersion ? ` ${versionLabel(b.larpVersion)}` : ''}`;
    const group = groups.find(g => g.title === title);
    if (group) group.items.push(b);
    else groups.push({ title, items: [b] });
  }

  const create = () =>
    run('create', async () => {
      const r = await api.createBackup(note.trim());
      if (r.ok && r.data) setNote('');
      return r.ok && r.data ? { ok: true, text: t('backupCreated', { name: r.data.id }) } : { ok: false, text: r.error ?? '' };
    });

  const restore = (b: BackupEntry) =>
    run(b.id, async () => {
      if (!(await askConfirm(t('restoreConfirm', { date: date(b.createdAt) })))) return null;
      const r = await api.restoreBackup(b.id);
      if (!r.ok) return { ok: false, text: r.error ?? '' };
      const safety = r.data?.safetyBackup;
      return { ok: true, text: safety ? t('restoreDoneSafety', { name: safety.id }) : t('restoreDone') };
    });

  const remove = (b: BackupEntry) =>
    run(b.id, async () => {
      if (!(await askConfirm(t('deleteConfirm', { date: date(b.createdAt) })))) return null;
      const r = await api.deleteBackup(b.id);
      return r.ok ? { ok: true, text: t('backupDeleted') } : { ok: false, text: r.error ?? '' };
    });

  const chooseDir = () =>
    run('dir', async () => {
      const r = await api.chooseBackupDir();
      if (r && !r.ok) return { ok: false, text: r.error ?? '' };
      return null;
    });

  return (
    <div data-testid="backups-page">
      <article className="settings-card">
        <h2>{t('backupNow')}</h2>
        <div className="note-row">
          <input
            className="text-input"
            value={note}
            maxLength={200}
            placeholder={t('backupNotePlaceholder')}
            onChange={e => setNote(e.target.value)}
            disabled={!!busy}
            data-testid="backup-note"
          />
          <button className="button primary" onClick={() => void create()} disabled={!!busy || running || !settings.larpDir} data-testid="backup-create">
            {t('backupNow')}
          </button>
        </div>
        {!settings.larpDir && <div className="muted-note">{t('savesNoLarp')}</div>}
        {running && <div className="inline-result error">{t('gameRunningBlock')}</div>}
        {msg && (
          <div className={`inline-result ${msg.ok ? 'ok' : 'error'}`} data-testid="backup-result">
            {msg.text}
          </div>
        )}
      </article>

      <article className="settings-card">
        <h2>{t('backupsListTitle')}</h2>
        {info && info.backups.length === 0 && <p>{t('backupsNone')}</p>}
        {/* Um grupo por versão em que os saves foram feitos, do mais novo para o mais antigo. */}
        <div className="backup-groups" data-testid="backup-list">
          {groups.map((g, i) => (
            <details key={g.title} open={i === 0} data-testid="backup-group">
              <summary>
                <strong data-testid="backup-port">{g.title}</strong>
                <span className="gs-count">{g.items.length}</span>
              </summary>
              <ul className="release-list backup-list">
                {g.items.map(b => (
                  <li key={b.id} data-testid="backup-item" data-reason={b.reason}>
                    <div>
                      <strong>{date(b.createdAt)}</strong>
                      <span className="badge">{t(REASON[b.reason])}</span>
                    </div>
                    <span>
                      {t('backupDetails', { containers: b.containers, size: formatBytes(b.zipBytes) })}
                      {b.note ? ` · ${b.note}` : ''}
                      {!b.ok && <b className="warn-text"> · {t('backupMissing')}</b>}
                    </span>
                    <div className="row-actions">
                      <button className="button secondary" disabled={!!busy || running || !b.ok || !settings.larpDir} onClick={() => void restore(b)} data-testid="backup-restore">
                        {t('restore')}
                      </button>
                      <button className="button text" disabled={!!busy} onClick={() => void remove(b)} data-testid="backup-delete">
                        {t('delete')}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      </article>

      <article className="settings-card">
        <h2>{t('backupFolder')}</h2>
        <p className="path-line" data-testid="backup-dir">
          {info?.dir}
          {info?.isDefaultDir ? ` · ${t('backupFolderDefault')}` : ''}
        </p>
        {info?.freeBytes != null && <div className="muted-note">{t('freeSpace', { free: formatBytes(info.freeBytes) })}</div>}
        <div className="muted-note">{t('backupFolderHint')}</div>
        <div className="button-row">
          <button className="button secondary" onClick={() => void chooseDir()} disabled={!!busy} data-testid="backup-choose-dir">
            {t('chooseBackupFolder')}
          </button>
          <button className="button text" onClick={() => void api.openBackupDir()}>
            {t('openBackupFolder')}
          </button>
        </div>
        <label className="check-row">
          <input type="checkbox" checked={settings.autoBackupBeforeLaunch} onChange={e => void update({ autoBackupBeforeLaunch: e.target.checked })} data-testid="auto-backup" />
          <span>
            <strong>{t('autoBackupLabel')}</strong>
            <small>{t('autoBackupHint', { n: settings.autoBackupKeep })}</small>
          </span>
        </label>
        <label className="inline-field">
          <span>{t('autoBackupKeep')}</span>
          <select value={settings.autoBackupKeep} onChange={e => void update({ autoBackupKeep: Number(e.target.value) })} disabled={!settings.autoBackupBeforeLaunch}>
            {[3, 5, 10, 20, 50].map(n => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </article>
    </div>
  );
}
