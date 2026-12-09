import { useCallback, useEffect, useState } from 'react';
import type { ThemeMode } from '../../../shared/types';
import { api, errorMessage } from '../../api';
import { HardwareGrid } from '../../components/HardwareGrid';
import { LanguageSelect } from '../../onboarding/Onboarding';
import { useApp } from '../../state/AppContext';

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

      <article className="settings-card">
        <h2>{t('aboutSection')}</h2>
        <p>
          {t('versionLabel')}: {info.version}
        </p>
        <p className="path">
          {t('dataFolder')}: {info.userDataPath}
        </p>
        <div className="muted-note">{t('appUpdatesNote')}</div>
      </article>
    </div>
  );
}
