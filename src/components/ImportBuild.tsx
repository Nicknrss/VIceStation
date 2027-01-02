import { useEffect, useState } from 'react';
import { PORT_NAMES, type ImportPreview, type InstallProgress } from '../../shared/types';
import { versionLabel } from '../../shared/versions';
import { api, errorMessage } from '../api';
import { useApp } from '../state/AppContext';
import { formatBytes } from '../state/useReleases';
import { NoticeDialog } from './NoticeDialog';

/** Botão que abre a janela de importar; some junto com ela. */
export function ImportBuildButton({ disabled, onDone }: { disabled?: boolean; onDone(): void }) {
  const { t } = useApp();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="button secondary" disabled={disabled} onClick={() => setOpen(true)} data-testid="import-build">
        {t('importBuild')}
      </button>
      {open && <ImportBuild onClose={() => setOpen(false)} onDone={onDone} />}
    </>
  );
}

/** Importar uma build do usuário: escolher o arquivo ou a pasta, conferir o que é e para onde vai, e só então importar. */
function ImportBuild({ onClose, onDone }: { onClose(): void; onDone(): void }) {
  const { t, setSettings } = useApp();
  const [found, setFound] = useState<ImportPreview | null>(null);
  const [stage, setStage] = useState<'pick' | 'reading' | 'importing' | 'done'>('pick');
  const [progress, setProgress] = useState<InstallProgress | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => api.onInstallProgress(setProgress), []);

  async function pick(kind: 'archive' | 'folder' | 'dir') {
    setMsg(null);
    if (kind !== 'dir') setFound(null);
    setStage('reading');
    try {
      const r = await (kind === 'dir' ? api.pickBuildDir() : api.pickBuild(kind));
      if (!r.ok) setMsg({ ok: false, text: r.error ?? '' });
      else if (r.data) setFound(r.data);
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setStage('pick');
    }
  }

  async function run() {
    setMsg(null);
    setProgress(null);
    setStage('importing');
    try {
      const r = await api.importBuild();
      setMsg({ ok: r.ok, text: r.message });
      setStage(r.ok ? 'done' : 'pick');
      if (r.ok) {
        setSettings(await api.getSettings());
        onDone();
      }
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
      setStage('pick');
    }
  }

  const busy = stage === 'reading' || stage === 'importing';
  const room = !found || found.inPlace || found.freeBytes === null || found.bytes === null || found.freeBytes > found.bytes + 512 * 1024 ** 2;
  const pct = progress?.phase === 'copying' && progress.total ? Math.min(100, Math.round(((progress.received ?? 0) / progress.total) * 100)) : null;
  const phase = !progress
    ? t('phasePreparing')
    : progress.phase === 'copying'
      ? t('phaseCopying', { done: formatBytes(progress.received), total: formatBytes(progress.total) })
      : progress.phase === 'extracting'
        ? t('phaseExtracting')
        : progress.phase === 'validating'
          ? t('phaseValidating')
          : progress.phase === 'migrating'
            ? t('phaseMigrating')
            : progress.phase === 'runtimes'
              ? t('phaseRuntimes')
              : progress.phase === 'finishing'
                ? t('phaseFinishing')
                : t('phasePreparing');

  return (
    <NoticeDialog
      titleId="import-build-title"
      title={t('importTitle')}
      sub={t('importSub')}
      data-testid="import-dialog"
      actions={
        <>
          {stage === 'importing' ? (
            <button className="button secondary" disabled={progress?.phase === 'finishing'} onClick={() => void api.cancelInstall()} data-testid="import-cancel">
              {t('cancel')}
            </button>
          ) : (
            <button className="button secondary" disabled={busy} onClick={onClose} data-testid="import-close" data-gamepad-cancel>
              {t('modsClose')}
            </button>
          )}
          {found && stage !== 'done' && (
            <button className="button primary" disabled={busy || !room} onClick={() => void run()} data-testid="import-run">
              {t('importGo')}
            </button>
          )}
        </>
      }
    >
      {stage !== 'done' && (
        <div className="button-row">
          <button className={`button ${found ? 'secondary' : 'primary'}`} disabled={busy} onClick={() => void pick('archive')} data-testid="import-file">
            {t('importFile')}
          </button>
          <button className="button secondary" disabled={busy} onClick={() => void pick('folder')} data-testid="import-folder">
            {t('importFolder')}
          </button>
        </div>
      )}
      {stage === 'reading' && (
        <p className="muted-note" role="status">
          {t('importReading')}
        </p>
      )}
      {found && stage !== 'done' && (
        <div data-testid="import-found" data-port={found.port} data-version={found.version ?? ''} data-replaces={found.replaces ?? ''} data-inplace={found.inPlace ? '1' : '0'}>
          <h3>
            {found.name}
            {found.mode && found.port !== 'cnf' ? ` ${t(found.mode === 'native' ? 'modeNative' : 'modeLegacy')}` : ''} {found.version ? versionLabel(found.version) : ''}
          </h3>
          {!found.version && <p className="muted-note">{t('importNoVersion')}</p>}
          <div className="import-where">
            <p className="path-line" data-testid="import-dir">
              {t('importGoesTo', { dir: found.dir })}
            </p>
            <button className="button secondary small" disabled={busy} onClick={() => void pick('dir')} data-testid="import-change-dir">
              {t('changeInstallFolder')}
            </button>
          </div>
          {found.inPlace ? (
            <p className="muted-note">{t('importInPlace')}</p>
          ) : (
            <p className="muted-note">
              {found.bytes !== null && t('needSpace', { need: formatBytes(found.bytes) })}
              {found.bytes !== null && found.freeBytes !== null && ' · '}
              {found.freeBytes !== null && t('freeSpace', { free: formatBytes(found.freeBytes) })}
            </p>
          )}
          {!room && <div className="inline-result error">{t('notEnoughSpace')}</div>}
          {found.replaces && (
            <p className="muted-note" data-testid="import-replaces">
              {t('importReplaces', { version: found.replaces === '?' ? PORT_NAMES[found.port] : versionLabel(found.replaces) })}
            </p>
          )}
          {found.warnings.map(w => (
            <div key={w} className="inline-result error">
              {w}
            </div>
          ))}
          <p className="muted-note">{t('importTrust')}</p>
        </div>
      )}
      {stage === 'importing' && (
        <div className="progress-block" data-testid="import-progress">
          <div className="progress-head">
            <span>{phase}</span>
            {pct !== null && <b>{pct}%</b>}
          </div>
          <div className={`progress-track big${pct === null ? ' indeterminate' : ''}`}>
            <i style={{ width: pct === null ? '35%' : `${pct}%` }} />
          </div>
        </div>
      )}
      {msg && (
        <div className={`inline-result ${msg.ok ? 'ok' : 'error'}`} role="status" data-testid="import-result">
          {msg.text}
        </div>
      )}
    </NoticeDialog>
  );
}
