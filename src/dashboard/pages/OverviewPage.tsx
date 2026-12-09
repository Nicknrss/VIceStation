import { LaunchButton } from '../../components/LaunchButton';
import { LogoMark } from '../../components/Logo';
import { useApp } from '../../state/AppContext';
import { useLarpInfo } from '../../state/useGame';
import type { PageId } from '../Dashboard';

export function OverviewPage({ onNavigate }: { onNavigate(page: PageId): void }) {
  const { t, settings } = useApp();
  const sys = settings.systemInfo;
  const gpu = sys?.gpuDetails[0];
  const { info: larp } = useLarpInfo();

  return (
    <div data-testid="overview">
      <div className="welcome-card">
        <div className="welcome-copy">
          <div className="pill">
            <span /> VICE STATION
          </div>
          <h2>{t('dashboardWelcome')}</h2>
          <p>{t('dashboardText')}</p>
          <div className="hero-actions">
            <LaunchButton large />
            <button className="button secondary" onClick={() => onNavigate('game')}>
              <span>{t('viewGame')}</span> <span>→</span>
            </button>
          </div>
        </div>
        <div className="welcome-art" aria-hidden="true">
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <LogoMark size={46} />
          <div className="art-caption">
            VICE STATION <small>LARP CITY LAUNCHER</small>
          </div>
        </div>
      </div>

      <div className="section-title">
        <div>
          <h3>{t('yourEnvironment')}</h3>
          <p>{t('localSummary')}</p>
        </div>
        <span className="muted-tag">LOCAL</span>
      </div>

      <div className="stats-grid">
        <article className="stat-card">
          <div className="stat-top">
            <span>{t('originalGame')}</span>
            <span className="stat-icon">▣</span>
          </div>
          <strong className="stat-value">{settings.gameExePath ? 'Game_Scarlett_Master.exe' : t('noExe')}</strong>
          <small title={settings.gameExePath ?? undefined}>{settings.gameExePath ?? '—'}</small>
        </article>
        <article className="stat-card">
          <div className="stat-top">
            <span>{t('portVersion')}</span>
            <span className="stat-icon">↻</span>
          </div>
          <strong className="stat-value" data-testid="dash-larp-version">
            {larp?.build?.version ? `v${larp.build.version}` : '—'}
          </strong>
          <small>{larp?.build ? `${larp.build.vendor ?? '?'} · ${larp.build.kind ?? '?'} · ${larp.integrity === 'ok' ? t('integrityOkShort') : larp.integrity === 'mismatch' ? t('integrityMismatchShort') : t('integrityUnknownShort')}` : t('waitingInstall')}</small>
        </article>
        <article className="stat-card">
          <div className="stat-top">
            <span>{t('hardware')}</span>
            <span className="stat-icon">⌁</span>
          </div>
          <strong className="stat-value" data-testid="dash-gpu">
            {gpu?.name ?? sys?.gpu ?? t('notDetected')}
          </strong>
          <small>{sys ? `${sys.cpuName} · ${sys.ram}` : '—'}</small>
        </article>
        <article className="stat-card">
          <div className="stat-top">
            <span>{t('activeProfile')}</span>
            <span className="stat-icon">◉</span>
          </div>
          <strong className="stat-value">{settings.profile === 'series-s' ? t('seriesS') : settings.profile === 'series-x' ? t('seriesX') : t('notConfigured')}</strong>
          <small>{t('profileLater')}</small>
        </article>
      </div>
    </div>
  );
}
