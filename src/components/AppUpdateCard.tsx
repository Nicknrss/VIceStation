import { useEffect, useState } from 'react';
import { APP_REPO, type AppUpdateState } from '../../shared/types';
import { api } from '../api';
import { useApp } from '../state/AppContext';
import { ReleaseNotes } from './ReleaseNotes';

/** Estado da atualização do VIceStation, seguido em tempo real (o main process avisa cada mudança). */
export function useAppUpdate(): [AppUpdateState | null, (s: AppUpdateState) => void] {
  const [state, setState] = useState<AppUpdateState | null>(null);
  useEffect(() => {
    let alive = true;
    void api.getAppUpdateState().then(s => alive && setState(s));
    const off = api.onAppUpdate(setState);
    return () => {
      alive = false;
      off();
    };
  }, []);
  return [state, setState];
}

/** Texto do estado da atualização do VIceStation. */
export function appUpdateLine(t: ReturnType<typeof useApp>['t'], s: AppUpdateState | null): string {
  if (s?.status === 'unsupported') return t('appUnsupported');
  if (s?.status === 'checking') return t('appChecking');
  if (s?.status === 'not-available') return t('appUpToDate', { version: s.currentVersion });
  if (s?.status === 'available') return t('appAvailable', { version: s.version ?? '' });
  if (s?.status === 'downloading') return t('appDownloading', { percent: s.percent ?? 0 });
  if (s?.status === 'downloaded') return s.waitingGame ? t('appWaitingGame', { version: s.version ?? '' }) : t('appDownloaded', { version: s.version ?? '' });
  if (s?.status === 'restarting') return t('appRestarting', { version: s.version ?? '' });
  if (s?.status === 'error') return s.error ?? '';
  return '';
}

/** Atualização do próprio VIceStation (GitHub Releases), sempre com confirmação do usuário. */
export function AppUpdateCard({ state, setState, onNews }: { state: AppUpdateState | null; setState(s: AppUpdateState): void; onNews(): void }) {
  const { t, settings, update, locale } = useApp();
  const s = state;
  const repo = `${APP_REPO.owner}/${APP_REPO.repo}`;
  const line = appUpdateLine(t, s);

  return (
    <article className="settings-card" id="updates-app" data-testid="app-update-card">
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
        <button className="button secondary" onClick={onNews} data-testid="open-news">
          {t('newsOpen')}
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
