import { useState } from 'react';
import { Brand } from '../components/Logo';
import type { StringKey } from '../i18n';
import { useApp } from '../state/AppContext';
import { useGameStatus } from '../state/useGame';
import { GamePage } from './pages/GamePage';
import { OverviewPage } from './pages/OverviewPage';
import { BackupsPage } from './pages/BackupsPage';
import { PlaceholderPage } from './pages/PlaceholderPage';
import { SavesPage } from './pages/SavesPage';
import { SettingsPage } from './pages/SettingsPage';
import { UpdatesPage } from './pages/UpdatesPage';

export type PageId = 'overview' | 'game' | 'updates' | 'achievements' | 'backups' | 'saves' | 'settings';

const NAV: { id: PageId; label: StringKey; icon: string; subtitle: StringKey }[] = [
  { id: 'overview', label: 'overview', icon: '▦', subtitle: 'dashboardSubtitle' },
  { id: 'game', label: 'myGame', icon: '▣', subtitle: 'gameSubtitle' },
  { id: 'updates', label: 'updates', icon: '↻', subtitle: 'updatesSubtitle' },
  { id: 'achievements', label: 'achievements', icon: '◇', subtitle: 'notAvailable' },
  { id: 'backups', label: 'backups', icon: '◫', subtitle: 'backupsSubtitle' },
  { id: 'saves', label: 'saves', icon: '▤', subtitle: 'savesSubtitle' },
  { id: 'settings', label: 'settings', icon: '⚙', subtitle: 'settingsSubtitle' },
];

function GameIndicator() {
  const { t } = useApp();
  const status = useGameStatus();
  const running = !!status?.running;
  return (
    <span
      className={`system-status${running ? ' running' : ''}`}
      data-testid="game-indicator"
      data-running={running}
      title={running ? t('gameRunning') : t('systemReady')}
      aria-label={running ? t('gameRunning') : t('systemReady')}
      role="status"
    >
      <i />
      <span>{running ? t('gameRunning') : t('systemReady')}</span>
    </span>
  );
}

export function Dashboard() {
  const { t, update, theme, info } = useApp();
  const [page, setPage] = useState<PageId>('overview');
  const current = NAV.find(n => n.id === page) ?? NAV[0];

  return (
    <div className="app-shell" data-testid="dashboard">
      <header className="topbar">
        <Brand />
        <nav className="top-nav" aria-label="Navegação principal">
          {NAV.map(n => (
            <button
              key={n.id}
              className={`nav-item${n.id === page ? ' active' : ''}`}
              aria-current={n.id === page ? 'page' : undefined}
              data-page={n.id}
              onClick={() => setPage(n.id)}
            >
              <span className="ico">{n.icon}</span>
              <span>{t(n.label)}</span>
            </button>
          ))}
        </nav>
        <div className="top-actions">
          <GameIndicator />
          <button
            className="avatar"
            aria-label={t('changeTheme')}
            title={t('changeTheme')}
            data-testid="dashboard-theme"
            onClick={() => void update({ themeMode: theme === 'dark' ? 'light' : 'dark' })}
          >
            {theme === 'dark' ? '☼' : '☾'}
          </button>
        </div>
      </header>

      <section className={page === 'overview' ? 'content' : 'content narrow'}>
        <div className="page-heading">
          <div>
            <div className="eyebrow">VIceStation</div>
            <h1 data-testid="page-title">{t(current.label)}</h1>
            <p>{t(current.subtitle)}</p>
          </div>
        </div>
        <div className="page-body" key={page}>
          {page === 'overview' && <OverviewPage onNavigate={setPage} />}
          {page === 'game' && <GamePage />}
          {page === 'settings' && <SettingsPage />}
          {page === 'updates' && <UpdatesPage />}
          {page === 'backups' && <BackupsPage />}
          {page === 'saves' && <SavesPage onBackups={() => setPage('backups')} />}
          {page === 'achievements' && <PlaceholderPage page={page} />}
        </div>
        <footer>
          VIceStation <span>•</span> {info.version}
        </footer>
      </section>
    </div>
  );
}
