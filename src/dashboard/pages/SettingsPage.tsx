import { isHybrid, primaryGpu } from '../../../shared/gpu';
import { useCallback, useEffect, useState } from 'react';
import { APP_REPO, PALETTES, type AppUpdateState, type Palette, type ThemeMode } from '../../../shared/types';
import { ReleaseNotes } from '../../components/ReleaseNotes';
import { api, errorMessage } from '../../api';
import { HardwareGrid } from '../../components/HardwareGrid';
import { LanguageSelect } from '../../onboarding/Onboarding';
import { useApp } from '../../state/AppContext';
import type { StringKey } from '../../i18n';

export function SettingsPage() {
  const { t, settings, update, setSettings, locale, info } = useApp();
  const [detecting, setDetecting] = useState(false);
  const [detectError, setDetectError] = useState('');
  const [logs, setLogs] = useState<string | null>(null);

  const refreshLogs = useCallback(() => {
    void api.readLogTail(80).then(setLogs).catch(e => setLogs(errorMessage(e)));
  }, []);
  useEffect(refreshLogs, [refreshLogs]);

  async function redetect() {
    setDetecting(true);
    setDetectError('');
    try {
      const r = await api.detectSystem();
      if (r.ok && r.data) await update({ systemInfo: r.data });
      else setDetectError(r.error ?? t('detectFailed'));
    } catch (e) {
      setDetectError(errorMessage(e));
    } finally {
      setDetecting(false);
      refreshLogs();
    }
  }

  async function redoOnboarding() {
    if (!window.confirm(t('redoConfirm'))) return;
    setSettings(await api.resetOnboarding());
  }

  const paletteInfo: Record<Palette, { name: string; desc: StringKey; swatch: string }> = {
    graphite: { name: t('paletteGraphite'), desc: 'paletteGraphiteDesc', swatch: 'linear-gradient(135deg, #3a3a3a, #9a9a9a)' },
    'vice-city': { name: 'Vice City', desc: 'paletteViceDesc', swatch: 'linear-gradient(135deg, #ff4fa3, #7b3fe4 55%, #22d3ee)' },
    sunset: { name: 'Sunset', desc: 'paletteSunsetDesc', swatch: 'linear-gradient(135deg, #ffc15e, #ff8a3d 40%, #d04ad8)' },
    leonida: { name: 'Leonida', desc: 'paletteLeonidaDesc', swatch: 'linear-gradient(135deg, #2cc5b0, #7fd8c8 50%, #f2b54a)' },
    xbox: { name: 'XBOX', desc: 'paletteXboxDesc', swatch: 'linear-gradient(135deg, #0e0e0e, #107c10 55%, #9bf00b)' },
  };

  const themes: { id: ThemeMode; label: 'light' | 'dark' | 'system' }[] = [
    { id: 'light', label: 'light' },
    { id: 'dark', label: 'dark' },
    { id: 'system', label: 'system' },
  ];

  return (
    <div data-testid="settings-page">
      <article className="settings-card">
        <div className="eyebrow">{t('settings')}</div>
        <h2>{t('theme')}</h2>
        <p>{info.material === 'mica' ? t('themeText') : t('themeNoMica')}</p>
        <div className="theme-options" role="radiogroup" aria-label={t('theme')}>
          {themes.map(th => (
            <button
              key={th.id}
              role="radio"
              aria-checked={settings.themeMode === th.id}
              className={`button secondary${settings.themeMode === th.id ? ' selected' : ''}`}
              data-theme-choice={th.id}
              onClick={() => void update({ themeMode: th.id })}
            >
              {t(th.label)}
            </button>
          ))}
        </div>
        <h3 className="palette-title">{t('paletteTitle')}</h3>
        <div className="palette-options" role="radiogroup" aria-label={t('paletteTitle')}>
          {PALETTES.map(p => (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={settings.palette === p}
              className={`palette-option${settings.palette === p ? ' selected' : ''}`}
              onClick={() => void update({ palette: p })}
              data-palette-choice={p}
            >
              <span className="palette-swatch" style={{ background: paletteInfo[p].swatch }} aria-hidden="true" />
              <strong>{paletteInfo[p].name}</strong>
              <small>{t(paletteInfo[p].desc)}</small>
            </button>
          ))}
        </div>
      </article>

      <article className="settings-card">
        <h2>{t('languageLabel')}</h2>
        <LanguageSelect id="settings-language" value={locale} onChange={l => void update({ language: l, languageChosen: true })} />
      </article>

      <article className="settings-card">
        <h2>{t('systemSection')}</h2>
        {settings.systemInfo ? (
          <>
            <p className="muted-note">{t('detectedAt', { date: new Date(settings.systemInfo.detectedAt ?? Date.now()).toLocaleString(locale) })}</p>
            <HardwareGrid info={settings.systemInfo} detailed />
          </>
        ) : (
          <p>{t('notDetected')}</p>
        )}
        {detectError && <div className="inline-result error">{detectError}</div>}
        <div className="button-row">
          <button className="button secondary" onClick={() => void redetect()} disabled={detecting}>
            {detecting ? t('detecting') : t('redetect')}
          </button>
        </div>
      </article>

      <article className="settings-card">
        <h2>{t('myGame')}</h2>
        <label className="check-row">
          <input type="checkbox" checked={settings.minimizeOnLaunch} onChange={e => void update({ minimizeOnLaunch: e.target.checked })} data-testid="minimize-on-launch" />
          <span>
            <strong>{t('minimizeOnLaunch')}</strong>
            <small>{t('minimizeOnLaunchHint')}</small>
          </span>
        </label>
        <label className="check-row">
          <input type="checkbox" checked={settings.gameOnAppMonitor} onChange={e => void update({ gameOnAppMonitor: e.target.checked })} data-testid="game-on-app-monitor" />
          <span>
            <strong>{t('gameOnAppMonitor')}</strong>
            <small>{t('gameOnAppMonitorHint')}</small>
          </span>
        </label>
        <label className="check-row">
          <input type="checkbox" checked={settings.discordPresence} onChange={e => void update({ discordPresence: e.target.checked })} data-testid="discord-presence" />
          <span>
            <strong>{t('discordPresence')}</strong>
            <small>{t('discordPresenceHint')}</small>
          </span>
        </label>
        {isHybrid(settings.systemInfo?.gpuDetails) && (
          <label className="check-row">
            <input type="checkbox" checked={settings.preferDedicatedGpu} onChange={e => void update({ preferDedicatedGpu: e.target.checked })} data-testid="prefer-dedicated-gpu" />
            <span>
              <strong>{t('preferDedicatedGpu', { gpu: primaryGpu(settings.systemInfo?.gpuDetails)?.name ?? '' })}</strong>
              <small>{t('preferDedicatedGpuHint')}</small>
            </span>
          </label>
        )}
      </article>

      <article className="settings-card" data-testid="gamepad-card">
        <h2>{t('padSection')}</h2>
        <p className="muted-note">{t('padSectionText')}</p>
        <label className="check-row">
          <input type="checkbox" checked={settings.gamepadNav} onChange={e => void update({ gamepadNav: e.target.checked })} data-testid="gamepad-nav" />
          <span>
            <strong>{t('padNav')}</strong>
            <small>{t('padNavHint')}</small>
          </span>
        </label>
        <div className="button-row">
          <button className="button primary" onClick={() => void update({ bigPicture: true })} data-testid="big-enter">
            {t('padHintBig')}
          </button>
        </div>
      </article>

      <article className="settings-card">
        <h2>{t('onboardingSection')}</h2>
        <p>{t('onboardingText')}</p>
        <div className="button-row">
          <button className="button secondary" onClick={() => void redoOnboarding()} data-testid="redo-setup">
            {t('redoSetup')}
          </button>
        </div>
      </article>

      <article className="settings-card">
        <h2>{t('logsSection')}</h2>
        <p>{t('logsText')}</p>
        <pre className="log-view" data-testid="log-view">
          {logs === null ? t('loading') : logs || t('emptyLogs')}
        </pre>
        <div className="button-row">
          <button className="button secondary" onClick={refreshLogs}>
            {t('refreshLogs')}
          </button>
          <button className="button secondary" onClick={() => void api.openLogFolder()}>
            {t('openLogs')}
          </button>
        </div>
      </article>

      <AppUpdateCard />

      <article className="settings-card">
        <h2>{t('aboutSection')}</h2>
        <p className="made-by" data-testid="made-by">
          {t('madeBy')}{' '}
          <button className="link-button" onClick={() => void api.openExternal(`https://github.com/${APP_REPO.owner}/${APP_REPO.repo}`)}>
            Nicknrss
          </button>
        </p>
        <p className="muted-note">{t('madeByNote')}</p>
        <p>
          {t('versionLabel')}: {info.version}
        </p>
        <p className="path">
          {t('dataFolder')}: {info.userDataPath}
        </p>
      </article>
    </div>
  );
}

/** Atualização do próprio VIceStation (GitHub Releases), sempre com confirmação do usuário. */
function AppUpdateCard() {
  const { t, settings, update, locale } = useApp();
  const [state, setState] = useState<AppUpdateState | null>(null);

  useEffect(() => {
    void api.getAppUpdateState().then(setState);
    return api.onAppUpdate(setState);
  }, []);

  const s = state;
  const repo = `${APP_REPO.owner}/${APP_REPO.repo}`;
  let line = '';
  if (s?.status === 'unsupported') line = t('appUnsupported');
  else if (s?.status === 'checking') line = t('appChecking');
  else if (s?.status === 'not-available') line = t('appUpToDate', { version: s.currentVersion });
  else if (s?.status === 'available') line = t('appAvailable', { version: s.version ?? '' });
  else if (s?.status === 'downloading') line = t('appDownloading', { percent: s.percent ?? 0 });
  else if (s?.status === 'downloaded') line = s.waitingGame ? t('appWaitingGame', { version: s.version ?? '' }) : t('appDownloaded', { version: s.version ?? '' });
  else if (s?.status === 'restarting') line = t('appRestarting', { version: s.version ?? '' });
  else if (s?.status === 'error') line = s.error ?? '';

  return (
    <article className="settings-card" data-testid="app-update-card">
      <h2>{t('appUpdateSection')}</h2>
      <p>{t('appUpdateText', { repo })}</p>
      <p>
        {t('versionLabel')}: <b>{s?.currentVersion ?? '—'}</b>
      </p>
      {line && (
        <div className={`inline-result ${s?.status === 'error' ? 'error' : s?.status === 'available' || s?.status === 'downloaded' ? 'ok' : ''}`} data-testid="app-update-status">
          {line}
        </div>
      )}
      {s?.status === 'downloading' && (
        <div className="progress-track big">
          <i style={{ width: `${s.percent ?? 0}%` }} />
        </div>
      )}
      {s?.releaseNotes && (s.status === 'available' || s.status === 'downloaded') && <div className="release-notes"><ReleaseNotes text={s.releaseNotes} /></div>}
      {s?.checkedAt && <div className="muted-note">{t('lastChecked', { date: new Date(s.checkedAt).toLocaleString(locale) })}</div>}
      <div className="button-row">
        {(s?.status === 'available' || (s?.status === 'downloaded' && !s.waitingGame)) && (
          <button className="button primary" onClick={() => void api.updateAndRestart().then(setState)} data-testid="app-update-restart">
            {t('appRestart')}
          </button>
        )}
        <button
          className="button secondary"
          disabled={!s || s.status === 'unsupported' || s.status === 'checking' || s.status === 'downloading' || s.status === 'restarting'}
          onClick={() => void api.checkAppUpdate().then(setState)}
          data-testid="check-app-update"
        >
          {s?.status === 'checking' ? t('appChecking') : t('checkNow')}
        </button>
        <button className="button text" onClick={() => void api.openExternal(`https://github.com/${repo}/releases`)}>
          {t('openReleases')} ↗
        </button>
      </div>
      <label className="check-row">
        <input type="checkbox" checked={settings.autoCheckAppUpdates} onChange={e => void update({ autoCheckAppUpdates: e.target.checked })} />
        <span>
          <strong>{t('autoCheck')}</strong>
        </span>
      </label>
      <label className="check-row">
        <input type="checkbox" checked={settings.askBeforeUpdate} onChange={e => void update({ askBeforeUpdate: e.target.checked })} data-testid="ask-before-update" />
        <span>
          <strong>{t('askBeforeUpdate')}</strong>
          <small>{t('askBeforeUpdateHint')}</small>
        </span>
      </label>
    </article>
  );
}
