import { useEffect, useState } from 'react';
import type { InstallDirChoice, InstallProgress, LarpAutoUpdateState } from '../../../shared/types';
import { compareVersions, coreVersion } from '../../../shared/versions';
import { LARP_REPO } from '../../../shared/types';
import { api } from '../../api';
import { InstallLarp } from '../../components/InstallLarp';
import { ReleaseNotes } from '../../components/ReleaseNotes';
import { useApp } from '../../state/AppContext';
import { useLarpAutoUpdate, useLarpInfo } from '../../state/useGame';
import { formatBytes, useReleases } from '../../state/useReleases';

export function UpdatesPage() {
  const { t, settings, update, locale } = useApp();
  const larp = useLarpInfo();
  const { data, loading, refresh, vendor, recommended } = useReleases();
  const [showInstall, setShowInstall] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [moveTo, setMoveTo] = useState<InstallDirChoice | null>(null);
  const auto = useLarpAutoUpdate();
  const autoRunning = auto?.status === 'installing';

  async function checkNow() {
    setChecked(false);
    await refresh(true);
    setChecked(true);
  }

  const installed = larp.info?.build?.version ?? null;
  const latest = recommended?.release.tag ?? null;
  const newer = installed && latest ? compareVersions(latest, installed) > 0 : false;
  const flowVisible = !autoRunning && (!installed || newer || showInstall);
  const date = (iso: string | null) => (iso ? new Date(iso).toLocaleString(locale) : '?');
  const history = (data?.releases ?? []).filter(r => (settings.includePrereleases || !r.prerelease) && r.assets.some(a => a.kind === 'FULL' && (!vendor || a.variant === vendor))).slice(0, 10);

  return (
    <div data-testid="updates-page">
      <article className="settings-card">
        <div className="eyebrow">LARP CITY</div>
        <div className="hardware-grid">
          <div className="hardware-item">
            <small>{t('installedVersion')}</small>
            <strong data-testid="installed-version">{installed ? `v${installed}` : t('notInstalled')}</strong>
            {larp.info?.build?.vendor && <span className="hardware-sub">{larp.info.build.vendor}</span>}
          </div>
          <div className="hardware-item">
            <small>{t('latestVersion')}</small>
            <strong data-testid="latest-version">{loading && !data ? t('checkingReleases') : latest ?? '—'}</strong>
            {recommended && (
              <span className="hardware-sub">
                {recommended.asset.variant} · FULL · {formatBytes(recommended.asset.size)}
                {recommended.release.prerelease ? ` · ${t('testBuild')}` : ''}
              </span>
            )}
          </div>
        </div>

        {data?.error && (
          <div className="inline-result error">
            {data.fromCache ? t('releasesOffline', { error: data.error, date: date(data.fetchedAt) }) : t('releasesError', { error: data.error })}
          </div>
        )}
        {!vendor && <div className="inline-result error">{t('vendorNoGpu')}</div>}
        {vendor && data && !recommended && !data.error && <div className="inline-result error">{t('noBuildForGpu', { vendor })}</div>}

        {recommended && (
          <>
            <h2 data-testid="update-status">
              {!installed ? t('notInstalled') : newer ? t('updateAvailable', { version: latest ?? '' }) : t('upToDate')}
            </h2>
            {auto && <AutoUpdateStatus state={auto} />}
            {done && !flowVisible && (
              <div className="inline-result ok" data-testid="install-result">
                {done}
              </div>
            )}
            {flowVisible && (
              <InstallLarp
                key={moveTo?.dir ?? 'current'}
                release={recommended.release}
                asset={recommended.asset}
                moveTo={moveTo}
                onInstalled={(_dir, message) => {
                  setDone(message);
                  setShowInstall(false);
                  setMoveTo(null);
                  void larp.refresh();
                }}
              />
            )}
            {installed && !newer && !showInstall && (
              <>
                {data?.fetchedAt && (
                  <div className="muted-note" data-testid="last-check">
                    {t('lastChecked', { date: date(data.fetchedAt) })}.
                  </div>
                )}
                {checked && !loading && !data?.error && (
                  <div className="inline-result ok" data-testid="check-result">
                    {t('noNewVersion')}
                  </div>
                )}
                <InstallDirLine
                  onMove={choice => {
                    setMoveTo(choice);
                    setShowInstall(true);
                  }}
                />
                <div className="button-row">
                  <button className="button primary" onClick={() => void checkNow()} disabled={loading} data-testid="check-larp-update">
                    {loading ? t('checkingReleases') : t('checkForUpdates')}
                  </button>
                  <button className="button text" onClick={() => setShowInstall(true)} data-testid="reinstall">
                    {t('reinstallVersion', { version: recommended.release.tag })}
                  </button>
                </div>
              </>
            )}
            {installed && (
              <label className="check-row">
                <input type="checkbox" checked={settings.autoUpdateLarp} onChange={e => void update({ autoUpdateLarp: e.target.checked })} data-testid="auto-update-larp" />
                <span>
                  <strong>{t('larpAutoUpdate')}</strong>
                  <small>{t('larpAutoUpdateHint')}</small>
                </span>
              </label>
            )}
          </>
        )}
      </article>

      {recommended?.release.body && (
        <article className="settings-card">
          <h2>{t('changelog', { version: recommended.release.tag })}</h2>
          <div className="release-notes">
            <ReleaseNotes text={recommended.release.body.trim()} />
          </div>
        </article>
      )}

      <article className="settings-card">
        <h2>{t('releaseHistory')}</h2>
        <ul className="release-list">
          {history.map(r => {
            const asset = r.assets.find(a => a.kind === 'FULL' && (!vendor || a.variant === vendor));
            return (
              <li key={r.tag}>
                <div>
                  <strong>{r.tag}</strong>
                  {r.prerelease && <span className="badge">{t('testBuild')}</span>}
                  {installed && coreVersion(r.tag) === coreVersion(installed) && <span className="badge">{t('installedVersion')}</span>}
                </div>
                <span>
                  {date(r.publishedAt)} · {asset ? `${asset.variant} · ${formatBytes(asset.size)}` : ''}
                </span>
                <button className="button text" onClick={() => void api.openExternal(r.htmlUrl)}>
                  {t('viewOnGitHub')} ↗
                </button>
              </li>
            );
          })}
        </ul>
        <label className="check-row">
          <input type="checkbox" checked={settings.includePrereleases} onChange={e => void update({ includePrereleases: e.target.checked })} data-testid="include-prereleases" />
          <span>
            <strong>{t('includePrereleases')}</strong>
            <small>{t('includePrereleasesHint')}</small>
          </span>
        </label>
        <div className="button-row">
          <button className="button secondary" onClick={() => void refresh(true)} disabled={loading}>
            {loading ? t('checkingReleases') : t('refreshList')}
          </button>
          <button className="button text" onClick={() => void api.openExternal(`https://github.com/${LARP_REPO.owner}/${LARP_REPO.repo}/releases`)}>
            github.com/{LARP_REPO.owner}/{LARP_REPO.repo} ↗
          </button>
        </div>
      </article>
    </div>
  );
}

/** Andamento da atualização automática feita em segundo plano pelo main process. */
function AutoUpdateStatus({ state }: { state: LarpAutoUpdateState }) {
  const { t } = useApp();
  const [progress, setProgress] = useState<InstallProgress | null>(null);
  useEffect(() => api.onInstallProgress(setProgress), []);
  const version = state.version ?? '';
  if (state.status === 'installing') {
    const pct = progress?.phase === 'downloading' && progress.total ? Math.min(100, Math.round(((progress.received ?? 0) / progress.total) * 100)) : null;
    return (
      <div className="progress-block" data-testid="auto-update-progress">
        <div className="progress-head">
          <span>{t('autoUpdateInstalling', { version })}</span>
          {pct !== null && <b>{pct}%</b>}
        </div>
        <div className={`progress-track big${pct === null ? ' indeterminate' : ''}`}>
          <i style={{ width: pct === null ? '35%' : `${pct}%` }} />
        </div>
        <div className="button-row">
          <button className="button secondary" onClick={() => void api.cancelInstall()} disabled={progress?.phase === 'finishing'} data-testid="auto-update-cancel">
            {t('cancel')}
          </button>
        </div>
      </div>
    );
  }
  if (state.status === 'waiting-game') return <div className="muted-note" data-testid="auto-update-waiting">{t('autoUpdateWaiting', { version })}</div>;
  if (state.status === 'done') return <div className="inline-result ok" data-testid="auto-update-done">{t('autoUpdateDone', { version })}</div>;
  if (state.status === 'error' && state.message) return <div className="inline-result error" data-testid="auto-update-error">{t('autoUpdateError', { error: state.message })}</div>;
  return null;
}

/** Pasta da instalação atual, onde as atualizações entram; "Mudar local" instala em outra pasta. */
function InstallDirLine({ onMove }: { onMove(choice: InstallDirChoice): void }) {
  const { t } = useApp();
  const [dir, setDir] = useState<InstallDirChoice | null>(null);
  useEffect(() => {
    void api.getInstallDir().then(setDir);
  }, []);
  async function change() {
    const r = await api.chooseInstallDir();
    if (r) onMove(r);
  }
  return (
    <div className="folder-picker" data-testid="install-dir-line">
      <div className="folder-icon">⇩</div>
      <div className="folder-copy">
        <strong>{dir ? dir.dir : t('installFolder')}</strong>
        <span>{t('installDirUpdates')}</span>
      </div>
      <button className="button secondary" onClick={() => void change()} data-testid="change-install-dir">
        {t('changeInstallFolder')}
      </button>
    </div>
  );
}
