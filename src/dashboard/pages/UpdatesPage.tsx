import { useEffect, useState } from 'react';
import type { InstallDirChoice, InstallProgress, LarpAutoUpdateState, LarpBackup } from '../../../shared/types';
import { compareVersions, coreVersion } from '../../../shared/versions';
import { PORT_NAMES, PORT_RELEASES } from '../../../shared/types';
import { PortChoice } from '../../components/PortChoice';
import { api } from '../../api';
import { InstallLarp, variantLabel } from '../../components/InstallLarp';
import { buildChoices } from '../../../shared/gpu';
import { ReleaseNotes } from '../../components/ReleaseNotes';
import { useApp } from '../../state/AppContext';
import { useLarpAutoUpdate, useLarpInfo } from '../../state/useGame';
import { formatBytes, useReleases } from '../../state/useReleases';

export function UpdatesPage() {
  const { t, settings, setSettings, update, locale } = useApp();
  const larp = useLarpInfo();
  const installedPort = larp.info?.build?.port ?? null;
  const { data, loading, refresh, vendor, recommended, port, picks, rtx, newest } = useReleases(installedPort);
  const [showInstall, setShowInstall] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [moveTo, setMoveTo] = useState<InstallDirChoice | null>(null);
  // Versão do histórico escolhida em "Baixar esta versão" (inclusive anteriores).
  const [picked, setPicked] = useState<string | null>(null);
  const auto = useLarpAutoUpdate();
  const autoRunning = auto?.status === 'installing';

  async function checkNow() {
    setChecked(false);
    await refresh(true);
    setChecked(true);
  }

  const installed = larp.info?.build?.version ?? null;
  const latest = recommended?.release.tag ?? null;
  // Placa RTX com o outro port escolhido (LARP City ⇄ VODKA): instala ao lado, levando os saves.
  const portSwitch = !!installed && !!installedPort && installedPort !== port;
  const newer = installed && latest && !portSwitch ? compareVersions(latest, installed) > 0 : false;
  // PC com vídeo integrado e dedicada: a build escolhida pode ser de outro fabricante que a instalada.
  const installedVendor = larp.info?.build?.vendor ?? null;
  const switchBuild = portSwitch || (!!installed && !!installedVendor && !!vendor && installedVendor !== vendor);
  const flowVisible = !autoRunning && (!installed || newer || showInstall || switchBuild);
  const date = (iso: string | null) => (iso ? new Date(iso).toLocaleString(locale) : '?');
  const history = (data?.releases ?? []).filter(r => (r.port ?? 'larpcity') === port && (settings.includePrereleases || !r.prerelease) && r.assets.some(a => a.kind === 'FULL' && (!vendor || a.variant === vendor)));

  return (
    <div data-testid="updates-page">
      <article className="settings-card">
        <div className="eyebrow" data-testid="port-eyebrow">{PORT_NAMES[port].toUpperCase()}</div>
        <div className="hardware-grid">
          <div className="hardware-item">
            <small>{t('installedVersion')}</small>
            <strong data-testid="installed-version">{installed ? `v${installed}` : t('notInstalled')}</strong>
            {larp.info?.build?.vendor && (
              <span className="hardware-sub">
                {installedPort ? `${PORT_NAMES[installedPort]} · ` : ''}
                {larp.info.build.vendor}
              </span>
            )}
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
        {rtx && port === 'vodka' && data?.vodkaError && <div className="inline-result error">{t('vodkaReleasesError', { error: data.vodkaError })}</div>}
        {!vendor && <div className="inline-result error">{t('vendorNoGpu')}</div>}
        {vendor && data && !recommended && !data.error && !(port === 'vodka' && data.vodkaError) && (
          <div className="inline-result error">{port === 'vodka' ? t('noVodkaRelease') : t('noBuildForGpu', { vendor })}</div>
        )}
        {rtx && (
          <PortChoice
            picks={picks}
            newest={newest}
            current={port}
            installed={installedPort}
            loading={loading && !data}
            onChange={p => void update({ larpPort: p })}
          />
        )}
        {settings.larpHoldVersion && installed && coreVersion(settings.larpHoldVersion) === coreVersion(installed) && (
          <div className="inline-result ok" data-testid="larp-hold">
            {t('larpHoldNote', { version: settings.larpHoldVersion })}{' '}
            <button
              className="button text"
              data-testid="larp-hold-release"
              onClick={() => void api.releaseLarpHold().then(setSettings)}
            >
              {t('larpHoldRelease')}
            </button>
          </div>
        )}
        <BuildChoice />

        {recommended && (
          <>
            <h2 data-testid="update-status">
              {!installed
                ? t('notInstalled')
                : portSwitch
                  ? t('portSwitchStatus', { installed: PORT_NAMES[installedPort!], chosen: PORT_NAMES[port] })
                  : switchBuild
                    ? t('buildSwitchStatus', { installed: variantLabel(installedVendor!), chosen: variantLabel(vendor!) })
                    : newer
                      ? t('updateAvailable', { version: latest ?? '' })
                      : t('upToDate')}
            </h2>
            {auto && <AutoUpdateStatus state={auto} />}
            {done && !flowVisible && (
              <div className="inline-result ok" data-testid="install-result">
                {done}
              </div>
            )}
            {flowVisible && (
              <InstallLarp
                key={`${port}:${moveTo?.dir ?? 'current'}`}
                release={recommended.release}
                asset={recommended.asset}
                moveTo={moveTo}
                switching={switchBuild}
                installedPort={installedPort}
                onInstalled={(_dir, message) => {
                  setDone(message);
                  setShowInstall(false);
                  setMoveTo(null);
                  void larp.refresh();
                }}
              />
            )}
            {installed && !newer && !showInstall && !switchBuild && (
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

          </>
        )}
        {installed && (
          <fieldset className="update-mode" data-testid="larp-update-mode">
            <legend>{t('larpUpdateMode')}</legend>
            {(
              [
                ['ask', { askBeforeUpdate: true, autoUpdateLarp: true }, 'larpUpdateAsk', 'larpUpdateAskHint'],
                ['auto', { askBeforeUpdate: false, autoUpdateLarp: true }, 'larpUpdateAuto', 'larpUpdateAutoHint'],
                ['notify', { askBeforeUpdate: false, autoUpdateLarp: false }, 'larpUpdateNotify', 'larpUpdateNotifyHint'],
              ] as const
            ).map(([id, patch, label, hint]) => {
              const mode = settings.askBeforeUpdate ? 'ask' : settings.autoUpdateLarp ? 'auto' : 'notify';
              return (
                <label key={id} className="check-row">
                  <input type="radio" name="larp-update-mode" checked={mode === id} onChange={() => void update(patch)} data-testid={`larp-update-${id}`} />
                  <span>
                    <strong>{t(label)}</strong>
                    <small>{t(hint)}</small>
                  </span>
                </label>
              );
            })}
          </fieldset>
        )}
      </article>

      {installed && <LarpBackupsCard version={installed} onRestored={() => void larp.refresh()} />}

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
            const isInstalled = !portSwitch && !!installed && coreVersion(r.tag) === coreVersion(installed) && (!installedVendor || asset?.variant === installedVendor);
            const older = !!latest && compareVersions(latest, r.tag) > 0;
            return (
              <li key={r.tag} data-testid="release-item" data-tag={r.tag}>
                <div>
                  <strong>{r.tag}</strong>
                  {r.prerelease && <span className="badge">{t('testBuild')}</span>}
                  {isInstalled && <span className="badge">{t('installedVersion')}</span>}
                </div>
                <span>
                  {date(r.publishedAt)} · {asset ? `${asset.variant} · ${formatBytes(asset.size)}` : ''}
                </span>
                <div className="button-row">
                  {asset && !isInstalled && !autoRunning && (
                    <button className="button secondary" onClick={() => setPicked(picked === r.tag ? null : r.tag)} data-testid="release-install">
                      {t('installThisVersion')}
                    </button>
                  )}
                  <button className="button text" onClick={() => void api.openExternal(r.htmlUrl)}>
                    {(r.port ?? 'larpcity') === 'vodka' || /github\.com/.test(r.htmlUrl) ? t('viewOnGitHub') : t('viewReleasePage')} ↗
                  </button>
                </div>
                {picked === r.tag && asset && (
                  <div className="release-install" data-testid="release-install-flow">
                    {older && <div className="muted-note" data-testid="older-version-hint">{t('olderVersionHint', { version: r.tag })}</div>}
                    <InstallLarp
                      key={r.tag}
                      release={r}
                      asset={asset}
                      onInstalled={(_dir, message) => {
                        setDone(message);
                        setPicked(null);
                        void larp.refresh();
                      }}
                    />
                  </div>
                )}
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
          <button className="button text" onClick={() => void api.openExternal(PORT_RELEASES[port])}>
            {PORT_RELEASES[port].replace(/^https:\/\//, '').replace(/\/releases$/, '')} ↗
          </button>
        </div>
      </article>
    </div>
  );
}

/**
 * PC com vídeo integrado e placa dedicada de fabricantes diferentes (ex.: Intel UHD + NVIDIA, Ryzen com gráfico + NVIDIA):
 * o usuário escolhe qual build baixar. A indicada é sempre a da placa dedicada, nunca a do processador.
 */
function BuildChoice() {
  const { t, settings, update } = useApp();
  const choices = buildChoices(settings.systemInfo?.gpuDetails);
  if (choices.length < 2) return null;
  const current = choices.find(c => c.variant === settings.larpBuildVendor) ?? choices[0];
  return (
    <fieldset className="update-mode" data-testid="build-choice">
      <legend>{t('buildChoiceTitle')}</legend>
      <p className="muted-note">{t('buildChoiceHint')}</p>
      {choices.map(c => (
        <label key={c.variant} className="check-row">
          <input
            type="radio"
            name="larp-build-vendor"
            checked={current.variant === c.variant}
            onChange={() => void update({ larpBuildVendor: c.recommended ? null : c.variant })}
            data-testid={`build-choice-${c.variant}`}
          />
          <span>
            <strong>
              {t('buildChoiceOption', { vendor: variantLabel(c.variant) })}
              {c.recommended && <span className="badge" data-testid="build-choice-recommended">{t('buildChoiceRecommended')}</span>}
            </strong>
            <small>{t(c.integrated ? 'buildChoiceIntegrated' : 'buildChoiceDedicated', { gpu: c.gpu.name })}</small>
          </span>
        </label>
      ))}
    </fieldset>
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
          <span>{t(state.kind === 'reinstall' ? 'larpReinstallInstalling' : 'autoUpdateInstalling', { version })}</span>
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
  if (state.status === 'done') return <div className="inline-result ok" data-testid="auto-update-done">{t(state.kind === 'reinstall' ? 'larpReinstallDone' : 'autoUpdateDone', { version })}</div>;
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

/** Cópias das versões anteriores do LARP (bin\ e arquivos, sem shaders nem saves): restaurar ou apagar. */
function LarpBackupsCard({ version, onRestored }: { version: string; onRestored(): void }) {
  const { t, locale } = useApp();
  const [list, setList] = useState<LarpBackup[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const auto = useLarpAutoUpdate();
  const load = () => void api.listLarpBackups().then(setList);
  useEffect(load, [auto?.status, version]);
  const day = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });

  async function restore(b: LarpBackup) {
    if (!window.confirm(t('larpBackupRestoreConfirm', { version: b.version ?? '?' }))) return;
    setBusy(b.id);
    setMsg(null);
    const r = await api.restoreLarpBackup(b.id);
    setBusy(null);
    setMsg(r.ok ? { ok: true, text: t('larpBackupRestored', { version: r.data ?? '?' }) } : { ok: false, text: r.error ?? '' });
    if (r.ok) onRestored();
    load();
  }
  async function remove(b: LarpBackup) {
    if (!window.confirm(t('larpBackupDeleteConfirm', { version: b.version ?? '?' }))) return;
    setBusy(b.id);
    const r = await api.deleteLarpBackup(b.id);
    setBusy(null);
    setMsg(r.ok ? null : { ok: false, text: r.error ?? '' });
    load();
  }

  return (
    <article className="settings-card" data-testid="larp-backups">
      <h2>{t('larpBackupsTitle')}</h2>
      <p className="muted-note">{t('larpBackupsHint')}</p>
      {list && list.length === 0 && <p className="muted-note" data-testid="larp-backups-empty">{t('larpBackupsEmpty')}</p>}
      {list && list.length > 0 && (
        <ul className="release-list">
          {list.map(b => (
            <li key={b.id} data-testid="larp-backup" data-id={b.id}>
              <div>
                <strong>{b.version ? `v${b.version}` : '?'}</strong>
                {b.vendor && <span className="badge">{b.vendor}</span>}
              </div>
              <span>
                {t('larpBackupMeta', { date: day(b.createdAt), size: formatBytes(b.sizeBytes), expires: day(b.expiresAt) })}
              </span>
              <span className="button-row">
                <button className="button secondary" disabled={!!busy} onClick={() => void restore(b)} data-testid="larp-backup-restore">
                  {busy === b.id ? t('larpBackupWorking') : t('larpBackupRestore')}
                </button>
                {!b.hasSaves && (
                  <button className="button text" disabled={!!busy} onClick={() => void remove(b)} data-testid="larp-backup-delete">
                    {t('larpBackupDelete')}
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      {msg && (
        <div className={`inline-result ${msg.ok ? 'ok' : 'error'}`} data-testid="larp-backup-result">
          {msg.text}
        </div>
      )}
    </article>
  );
}
