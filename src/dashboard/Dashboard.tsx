import { useEffect, useRef, useState } from 'react';
import { Brand } from '../components/Logo';
import type { StringKey } from '../i18n';
import { useApp } from '../state/AppContext';
import { useGameStatus, useLarpAutoUpdate } from '../state/useGame';
import { GamePage } from './pages/GamePage';
import { ControlsPage } from './pages/ControlsPage';
import { GameSettingsPage } from './pages/GameSettingsPage';
import { TroubleshootPage } from './pages/TroubleshootPage';
import { OverviewPage } from './pages/OverviewPage';
import { BackupsPage } from './pages/BackupsPage';
import { AchievementsPage } from './pages/AchievementsPage';
import { SavesPage } from './pages/SavesPage';
import { SettingsPage } from './pages/SettingsPage';
import { UpdatesPage } from './pages/UpdatesPage';

export type PageId = 'overview' | 'game' | 'gameSettings' | 'controls' | 'troubleshoot' | 'updates' | 'achievements' | 'backups' | 'saves' | 'settings';

const NAV: { id: PageId; label: StringKey; icon: string; subtitle: StringKey }[] = [
  { id: 'overview', label: 'overview', icon: '▦', subtitle: 'dashboardSubtitle' },
  { id: 'game', label: 'myGame', icon: '▣', subtitle: 'gameSubtitle' },
  { id: 'gameSettings', label: 'gameSettings', icon: '☷', subtitle: 'gameSettingsSubtitle' },
  { id: 'controls', label: 'controls', icon: '◎', subtitle: 'controlsSubtitle' },
  { id: 'troubleshoot', label: 'troubleshoot', icon: '✚', subtitle: 'troubleshootSubtitle' },
  { id: 'updates', label: 'updates', icon: '↻', subtitle: 'updatesSubtitle' },
  { id: 'achievements', label: 'achievements', icon: '◇', subtitle: 'achSubtitle' },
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
  const status = useGameStatus();
  const exitAt = status?.lastExit?.at ?? null;
  const seenExit = useRef<string | null | undefined>(undefined);
  // O jogo fechou com erro nesta execução do VIceStation: abre o Solucionador com o diagnóstico.
  useEffect(() => {
    if (status === null) return;
    if (seenExit.current === undefined) {
      seenExit.current = exitAt;
      return;
    }
    if (exitAt && exitAt !== seenExit.current) {
      seenExit.current = exitAt;
      if (status.lastExit && status.lastExit.code !== 0 && !status.lastExit.stoppedByUser) setPage('troubleshoot');
    }
  }, [exitAt, status]);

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
        {page !== 'updates' && <AutoUpdateBanner onOpen={() => setPage('updates')} />}
        <div className="page-body" key={page}>
          {page === 'overview' && <OverviewPage onNavigate={setPage} />}
          {page === 'game' && <GamePage />}
          {page === 'gameSettings' && <GameSettingsPage />}
          {page === 'controls' && <ControlsPage />}
          {page === 'troubleshoot' && <TroubleshootPage onNavigate={setPage} />}
          {page === 'settings' && <SettingsPage />}
          {page === 'updates' && <UpdatesPage />}
          {page === 'backups' && <BackupsPage />}
          {page === 'saves' && <SavesPage onBackups={() => setPage('backups')} />}
          {page === 'achievements' && <AchievementsPage />}
        </div>
        <footer>
          VIceStation <span>•</span> {info.version}
        </footer>
      </section>
    </div>
  );
}

/** Aviso da atualização automática do LARP nas outras páginas: durante a instalação e quando termina. */
function AutoUpdateBanner({ onOpen }: { onOpen(): void }) {
  const { t } = useApp();
  const auto = useLarpAutoUpdate();
  const [hidden, setHidden] = useState<string | null>(null);
  if (!auto || hidden === auto.at) return null;
  const version = auto.version ?? '';
  const text =
    auto.status === 'installing' ? t('autoUpdateInstalling', { version }) : auto.status === 'done' ? t('autoUpdateDone', { version }) : auto.status === 'error' && auto.message ? t('autoUpdateError', { error: auto.message }) : null;
  if (!text) return null;
  return (
    <button
      className={`auto-update-banner ${auto.status === 'error' ? 'error' : 'ok'}`}
      data-testid="auto-update-banner"
      onClick={() => {
        if (auto.status !== 'installing') setHidden(auto.at);
        onOpen();
      }}
    >
      {auto.status === 'installing' && <span className="spinner-dot" aria-hidden="true" />}
      <span>{text}</span>
    </button>
  );
}
