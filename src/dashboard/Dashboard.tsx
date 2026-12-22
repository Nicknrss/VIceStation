import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { AppUpdateState } from '../../shared/types';
import { api } from '../api';
import { AutoTuneBanner } from '../components/AutoTune';
import { pendingGuards, UnsavedContext, type UnsavedGuard } from '../state/unsaved';
import { Brand } from '../components/Logo';
import { AchievementToast } from '../components/AchievementToast';
import { UpdatePrompt } from '../components/UpdatePrompt';
import { PortPrompt } from '../components/PortPrompt';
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
import { MapPage } from './pages/MapPage';
import { ViceMenuCard } from './pages/ViceMenuCard';
import { BigPictureLayout, TileIcon } from '../bigpicture/BigPicture';

export type PageId = 'overview' | 'map' | 'modmenu' | 'game' | 'gameSettings' | 'controls' | 'troubleshoot' | 'updates' | 'achievements' | 'backups' | 'saves' | 'settings';

/** Abas em grupos (Início · Jogo · Progresso · Sistema); a barra mostra um divisor entre eles. */
type NavGroup = 'home' | 'play' | 'progress' | 'system';
const NAV: { id: PageId; label: StringKey; subtitle: StringKey; group: NavGroup }[] = [
  { id: 'overview', label: 'overview', subtitle: 'dashboardSubtitle', group: 'home' },
  { id: 'map', label: 'map', subtitle: 'mapSubtitle', group: 'home' },
  { id: 'game', label: 'myGame', subtitle: 'gameSubtitle', group: 'play' },
  { id: 'gameSettings', label: 'gameSettings', subtitle: 'gameSettingsSubtitle', group: 'play' },
  { id: 'controls', label: 'controls', subtitle: 'controlsSubtitle', group: 'play' },
  { id: 'modmenu', label: 'modMenu', subtitle: 'modMenuSubtitle', group: 'play' },
  { id: 'achievements', label: 'achievements', subtitle: 'achSubtitle', group: 'progress' },
  { id: 'saves', label: 'saves', subtitle: 'savesSubtitle', group: 'progress' },
  { id: 'backups', label: 'backups', subtitle: 'backupsSubtitle', group: 'progress' },
  { id: 'updates', label: 'updates', subtitle: 'updatesSubtitle', group: 'system' },
  { id: 'troubleshoot', label: 'troubleshoot', subtitle: 'troubleshootSubtitle', group: 'system' },
  { id: 'settings', label: 'settings', subtitle: 'settingsSubtitle', group: 'system' },
];

/**
 * Barra de abas numa linha só, em três degraus conforme o espaço: ícone + nome; só o nome (mais justo);
 * só o ícone (o nome aparece ao passar o mouse e a aba aberta continua com o nome). A largura de cada degrau
 * é anotada quando ele deixa de caber, para voltar a ele quando a janela crescer.
 */
type NavDensity = 0 | 1 | 2;
function useNavDensity(nav: React.RefObject<HTMLElement | null>, locale: string): NavDensity {
  const [level, setLevel] = useState<NavDensity>(0);
  const need = useRef<number[]>([]);
  useEffect(() => {
    need.current = [];
    setLevel(0);
  }, [locale]);
  useLayoutEffect(() => {
    const el = nav.current;
    if (!el) return;
    const check = () => {
      if (level < 2 && el.scrollWidth > el.clientWidth + 1) {
        need.current[level] = el.scrollWidth;
        setLevel((level + 1) as NavDensity);
      } else if (level > 0 && el.clientWidth >= (need.current[level - 1] ?? Infinity) + 8) setLevel((level - 1) as NavDensity);
    };
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [nav, level]);
  return level;
}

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
  const { t, update, theme, info, settings, locale } = useApp();
  const navRef = useRef<HTMLElement>(null);
  const navDensity = useNavDensity(navRef, locale);
  const big = settings.bigPicture;
  const [page, setPage] = useState<PageId>('overview');
  const [registry] = useState(() => new Map<string, UnsavedGuard>());
  const [leaving, setLeaving] = useState<{ to: PageId; count: number } | null>(null);
  const larpUpdate = useLarpAutoUpdate();
  const appUpdate = useAppUpdateState();
  const larpDot = larpUpdate?.status === 'available' || larpUpdate?.status === 'waiting-game' || larpUpdate?.status === 'installing';
  const appDot = appUpdate?.status === 'available' || appUpdate?.status === 'downloaded';
  // Conquistas detectadas no play.log: aviso em qualquer página e ponto quando há nº a identificar.
  const [achToasts, setAchToasts] = useState<string[]>([]);
  const [achPending, setAchPending] = useState(0);
  const clearAchToasts = useCallback(() => setAchToasts([]), []);
  useEffect(() => {
    void api.getAchievements().then(s => setAchPending(s.pending.length));
  }, [page]);
  useEffect(
    () =>
      api.onAchievementsDetected(r => {
        setAchPending(r.state.pending.length);
        // Histórico recuperado de uma vez (primeira leitura do save): avisa só as três mais recentes.
        if (r.newly.length) setAchToasts(r.newly.slice(-3));
      }),
    [],
  );

  /** Troca de página; com alterações não salvas, pergunta antes. */
  function go(to: PageId) {
    if (to === page) return;
    const pending = pendingGuards(registry);
    if (pending.length === 0) setPage(to);
    else setLeaving({ to, count: pending.reduce((n, g) => n + g.count, 0) });
  }
  async function leave(action: 'save' | 'discard') {
    if (!leaving) return;
    const pending = pendingGuards(registry);
    if (action === 'save') {
      for (const g of pending) {
        if (!(await g.save())) {
          setLeaving(null); // não salvou: fica na página, que mostra o erro
          return;
        }
      }
    } else pending.forEach(g => g.discard());
    setPage(leaving.to);
    setLeaving(null);
  }
  const current = NAV.find(n => n.id === page) ?? NAV[0];
  // Controle: LB/RB trocam de página; B volta para a Visão geral.
  const goRef = useRef(go);
  goRef.current = go;
  const pageRef = useRef(page);
  pageRef.current = page;
  useEffect(() => {
    const onPage = (e: Event) => {
      const step = (e as CustomEvent<number>).detail;
      const i = NAV.findIndex(n => n.id === pageRef.current);
      goRef.current(NAV[(i + step + NAV.length) % NAV.length].id);
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>('.nav-item.active, .bp-page-inner button:not([disabled]), .bp-page-inner [role="tab"], .bp-tile')?.focus({ preventScroll: true }),
      );
    };
    const onBack = () => {
      if (pageRef.current !== 'overview') goRef.current('overview');
    };
    window.addEventListener('vice:gamepad-page', onPage);
    window.addEventListener('vice:gamepad-back', onBack);
    return () => {
      window.removeEventListener('vice:gamepad-page', onPage);
      window.removeEventListener('vice:gamepad-back', onBack);
    };
  }, []);
  const status = useGameStatus();
  const exitAt = status?.lastExit?.at ?? null;
  const seenExit = useRef<string | null | undefined>(undefined);
  // O jogo fechou com erro nesta execução do VIceStation: abre o Diagnóstico com o diagnóstico.
  useEffect(() => {
    if (status === null) return;
    if (seenExit.current === undefined) {
      seenExit.current = exitAt;
      return;
    }
    if (exitAt && exitAt !== seenExit.current) {
      seenExit.current = exitAt;
      if (status.lastExit && status.lastExit.code !== 0 && !status.lastExit.stoppedByUser && status.lastExit.exitKind !== 'user') setPage('troubleshoot');
    }
  }, [exitAt, status]);

  const pageBody = (
    <div className="page-body" key={page}>
      {page === 'overview' && <OverviewPage onNavigate={go} />}
      {page === 'map' && <MapPage />}
      {page === 'modmenu' && <ViceMenuCard />}
      {page === 'game' && <GamePage onOpenSettings={() => go('gameSettings')} />}
      {page === 'gameSettings' && <GameSettingsPage />}
      {page === 'controls' && <ControlsPage />}
      {page === 'troubleshoot' && <TroubleshootPage onNavigate={setPage} />}
      {page === 'settings' && <SettingsPage />}
      {page === 'updates' && <UpdatesPage />}
      {page === 'backups' && <BackupsPage />}
      {page === 'saves' && <SavesPage onBackups={() => setPage('backups')} />}
      {page === 'achievements' && <AchievementsPage />}
    </div>
  );
  const leavingDialog = leaving && (
    <div className="modal-backdrop" role="presentation">
      <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="unsaved-title" data-testid="unsaved-dialog">
        <h2 id="unsaved-title">{t('unsavedTitle')}</h2>
        <p>{t('unsavedText', { n: leaving.count, page: t(current.label) })}</p>
        <div className="button-row">
          <button className="button primary" autoFocus onClick={() => void leave('save')} data-testid="unsaved-save">
            {t('unsavedSave')}
          </button>
          <button className="button secondary" onClick={() => void leave('discard')} data-testid="unsaved-discard">
            {t('unsavedDiscard')}
          </button>
          <button className="button text" onClick={() => setLeaving(null)} data-testid="unsaved-stay" data-gamepad-cancel>
            {t('unsavedStay')}
          </button>
        </div>
      </div>
    </div>
  );

  const updatePrompt = !leaving && (
    <>
      <UpdatePrompt larp={larpUpdate} app={appUpdate} onOpenLarp={() => go('updates')} onOpenApp={() => go('updates')} />
      {page !== 'updates' && <PortPrompt onOpenUpdates={() => go('updates')} />}
    </>
  );

  if (big) {
    const tiles = NAV.filter(n => n.id !== 'overview').map(n => ({
      id: n.id,
      label: n.label,
      subtitle: n.subtitle,
      dot: (n.id === 'updates' && (larpDot || appDot)) || (n.id === 'achievements' && achPending > 0),
    }));
    return (
      <UnsavedContext.Provider value={registry}>
        <BigPictureLayout
          page={page}
          title={t(current.label)}
          tiles={tiles}
          go={go}
          onExit={() => void update({ bigPicture: false })}
          overlays={
            <>
              <div className="bp-banners">
                {page !== 'updates' && <AutoUpdateBanner onOpen={() => go('updates')} />}
                {page !== 'updates' && <AppUpdateBanner state={appUpdate} onOpen={() => go('updates')} />}
              </div>
              {achToasts.length > 0 && <AchievementToast queue={achToasts} onDone={clearAchToasts} />}
              <AutoTuneBanner onDetails={() => go('gameSettings')} />
              {leavingDialog}
              {updatePrompt}
            </>
          }
        >
          {pageBody}
        </BigPictureLayout>
      </UnsavedContext.Provider>
    );
  }

  return (
    <UnsavedContext.Provider value={registry}>
    <div className="app-shell" data-testid="dashboard">
      <header className="topbar">
        <Brand credit={t('madeByShort')} />
        <nav ref={navRef} className={`top-nav${navDensity === 1 ? ' tight' : navDensity === 2 ? ' compact' : ''}`} aria-label={t('mainNav')} data-testid="top-nav">
          {NAV.map((n, i) => (
            <button
              key={n.id}
              className={`nav-item${n.id === page ? ' active' : ''}${i > 0 && NAV[i - 1].group !== n.group ? ' group-start' : ''}`}
              aria-current={n.id === page ? 'page' : undefined}
              data-page={n.id}
              title={t(n.label)}
              onClick={() => go(n.id)}
            >
              <TileIcon id={n.id} />
              <span className="nav-label">{t(n.label)}</span>
              {((n.id === 'updates' && (larpDot || appDot)) || (n.id === 'achievements' && achPending > 0)) && <span className="nav-dot" data-testid={`nav-dot-${n.id}`} aria-hidden="true" />}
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

      <section className={page === 'overview' ? 'content' : page === 'map' ? 'content wide' : 'content narrow'}>
        <div className="page-heading">
          <div>
            <div className="eyebrow">VIceStation</div>
            <h1 data-testid="page-title">{t(current.label)}</h1>
            <p>{t(current.subtitle)}</p>
          </div>
        </div>
        {page !== 'updates' && <AutoUpdateBanner onOpen={() => go('updates')} />}
        {page !== 'updates' && <AppUpdateBanner state={appUpdate} onOpen={() => go('updates')} />}
        {pageBody}
        {achToasts.length > 0 && <AchievementToast queue={achToasts} onDone={clearAchToasts} />}
        <AutoTuneBanner onDetails={() => go('gameSettings')} />
        <footer>
          VIceStation <span>•</span> {info.version}
        </footer>
      </section>
      {leavingDialog}
      {updatePrompt}
    </div>
    </UnsavedContext.Provider>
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
    auto.status === 'installing'
      ? t(auto.kind === 'reinstall' ? 'larpReinstallInstalling' : 'autoUpdateInstalling', { version })
      : auto.status === 'done'
        ? t(auto.kind === 'reinstall' ? 'larpReinstallDone' : 'autoUpdateDone', { version })
        : auto.status === 'available'
          ? t('larpUpdateBanner', { version })
          : auto.status === 'waiting-game'
            ? t('autoUpdateWaiting', { version })
            : auto.status === 'error' && auto.message
              ? t('autoUpdateError', { error: auto.message })
              : null;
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

function useAppUpdateState() {
  const [state, setState] = useState<AppUpdateState | null>(null);
  useEffect(() => {
    let alive = true;
    void api.getAppUpdateState().then(s => alive && setState(cur => cur ?? s));
    const off = api.onAppUpdate(setState);
    return () => {
      alive = false;
      off();
    };
  }, []);
  return state;
}

/** Versão nova do próprio VIceStation: aparece em todas as páginas até abrir as Configurações. */
function AppUpdateBanner({ state, onOpen }: { state: AppUpdateState | null; onOpen(): void }) {
  const { t } = useApp();
  const [hidden, setHidden] = useState<string | null>(null);
  if (!state || (state.status !== 'available' && state.status !== 'downloaded')) return null;
  const key = `${state.status}:${state.version}`;
  if (hidden === key) return null;
  const version = state.version ?? '';
  return (
    <button
      className="auto-update-banner ok"
      data-testid="app-update-banner"
      onClick={() => {
        setHidden(key);
        onOpen();
      }}
    >
      <span className="spinner-dot static" aria-hidden="true" />
      <span>{state.status === 'downloaded' ? t('appUpdateBannerReady', { version }) : t('appUpdateBanner', { version })}</span>
      <b className="banner-action">{t('bannerView')} →</b>
    </button>
  );
}
