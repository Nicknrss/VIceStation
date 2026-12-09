import { useApp } from '../../state/AppContext';
import type { PageId } from '../Dashboard';

export function OverviewPage({ onNavigate }: { onNavigate(page: PageId): void }) {
  const { t, settings } = useApp();
  const sys = settings.systemInfo;
  const gpu = sys?.gpuDetails[0];

  return (
    <div data-testid="overview">
      <div className="welcome-card">
        <div className="welcome-copy">
          <div className="pill">
            <span /> VICE STATION
          </div>
          <h2>{t('dashboardWelcome')}</h2>
          <p>{t('dashboardText')}</p>
          <button className="button primary" onClick={() => onNavigate('game')}>
            <span>{t('viewGame')}</span> <span>→</span>
          </button>
        </div>
        <div className="welcome-art" aria-hidden="true">
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="device">
            <div className="device-top">
              <i />
              <i />
              <i />
            </div>
            <div className="device-screen">
              <div className="screen-line wide" />
              <div className="screen-line" />
              <div className="screen-box">
                <span />
                <span />
                <span />
              </div>
            </div>
          </div>
          <div className="art-caption">
            VICE STATION <small>GAME ENVIRONMENT</small>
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
          <strong className="stat-value">—</strong>
          <small>{t('waitingInstall')}</small>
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
          <strong className="stat-value">{t('notConfigured')}</strong>
          <small>{t('profileLater')}</small>
        </article>
      </div>
    </div>
  );
}
