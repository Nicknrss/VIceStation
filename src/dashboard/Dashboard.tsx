import { useState } from 'react';
import type { StringKey } from '../i18n';
import { useApp } from '../state/AppContext';
import { GamePage } from './pages/GamePage';
import { OverviewPage } from './pages/OverviewPage';
import { PlaceholderPage } from './pages/PlaceholderPage';
import { SettingsPage } from './pages/SettingsPage';

export type PageId = 'overview' | 'game' | 'updates' | 'achievements' | 'backups' | 'saves' | 'settings';

const NAV: { id: PageId; label: StringKey; icon: string; subtitle: StringKey }[] = [
  { id: 'overview', label: 'overview', icon: '▦', subtitle: 'dashboardSubtitle' },
  { id: 'game', label: 'myGame', icon: '▣', subtitle: 'gameSubtitle' },
  { id: 'updates', label: 'updates', icon: '↻', subtitle: 'notAvailable' },
  { id: 'achievements', label: 'achievements', icon: '◇', subtitle: 'notAvailable' },
  { id: 'backups', label: 'backups', icon: '◫', subtitle: 'notAvailable' },
  { id: 'saves', label: 'saves', icon: '▤', subtitle: 'notAvailable' },
  { id: 'settings', label: 'settings', icon: '⚙', subtitle: 'settingsSubtitle' },
];

export function Dashboard() {
  const { t, update, theme, info } = useApp();
  const [page, setPage] = useState<PageId>('overview');
  const current = NAV.find(n => n.id === page) ?? NAV[0];

  return (
    <div className="app-shell" data-testid="dashboard">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">V</div>
          <div>
            <strong>VICE STATION</strong>
            <small>PC PORT MANAGER</small>
          </div>
        </div>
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
          <span className="system-status">
            <i />
            <span>{t('systemReady')}</span>
          </span>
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

      <section className="content">
        <div className="page-heading">
          <div>
            <div className="eyebrow">VICE STATION</div>
            <h1 data-testid="page-title">{t(current.label)}</h1>
            <p>{t(current.subtitle)}</p>
          </div>
        </div>
        <div className="page-body" key={page}>
          {page === 'overview' && <OverviewPage onNavigate={setPage} />}
          {page === 'game' && <GamePage />}
          {page === 'settings' && <SettingsPage />}
          {(page === 'updates' || page === 'achievements' || page === 'backups' || page === 'saves') && <PlaceholderPage page={page} />}
        </div>
        <footer>
          VICE STATION <span>•</span> {info.version}
        </footer>
      </section>
    </div>
  );
}
