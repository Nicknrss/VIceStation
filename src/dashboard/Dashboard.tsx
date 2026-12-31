import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { AppUpdateState } from '../../shared/types';
import { api } from '../api';
import { PageTabs } from '../components/PageTabs';
import { AutoTuneBanner } from '../components/AutoTune';
import { pendingGuards, UnsavedContext, type UnsavedGuard } from '../state/unsaved';
import { Brand } from '../components/Logo';
import { AchievementToast } from '../components/AchievementToast';
import { useWhatsNew, WhatsNew } from '../components/WhatsNew';
import { Guide } from '../components/Guide';
import { PrepScreen } from '../components/PrepScreen';
import { UpdatePrompt } from '../components/UpdatePrompt';
import { PortPrompt } from '../components/PortPrompt';
import type { StringKey } from '../i18n';
import { useApp } from '../state/AppContext';
import { useGameArt, useGameStatus, useLarpAutoUpdate } from '../state/useGame';
import { GamePage } from './pages/GamePage';
import { ControlsPage } from './pages/ControlsPage';
import { GameSettingsPage } from './pages/GameSettingsPage';
import { TroubleshootPage } from './pages/TroubleshootPage';
import { OverviewPage } from './pages/OverviewPage';
import { AchPending } from '../codex/AchPending';
import { CodexBar, CodexCover, type CoverData } from '../codex/CodexCover';
import { CodexFrame, CodexTools, type CodexTarget } from '../codex/CodexFrame';
import { awardRoute } from '../../shared/codex';
import { SavesPage } from './pages/SavesPage';
import { SettingsPage } from './pages/SettingsPage';
import { UpdatesPage } from './pages/UpdatesPage';
import { NewsPage } from './pages/NewsPage';
import { ViceMenuCard } from './pages/ViceMenuCard';
import { ModsPage } from './pages/ModsPage';
import { ServersPage } from './pages/ServersPage';
import { NavPill } from '../components/NavPill';
import { ReportButton } from '../components/ReportCard';
import { BigPictureLayout, TileIcon } from '../bigpicture/BigPicture';
import { BigIntro } from '../bigpicture/BigIntro';

export type PageId = 'overview' | 'codex' | 'mods' | 'servers' | 'modmenu' | 'game' | 'gameSettings' | 'controls' | 'troubleshoot' | 'updates' | 'news' | 'saves' | 'settings';

/** Abas em grupos (Início · Jogo · Progresso · Sistema); a barra mostra um divisor entre eles. */
type NavGroup = 'home' | 'play' | 'progress' | 'system';
interface PageTab { id: PageId; tab: StringKey }
/** `tabs`: páginas reunidas numa aba só do menu; a primeira é a que abre. */
const NAV: { id: PageId; label: StringKey; subtitle: StringKey; group: NavGroup; tabs?: PageTab[] }[] = [
  { id: 'overview', label: 'overview', subtitle: 'dashboardSubtitle', group: 'home' },
  { id: 'codex', label: 'codex', subtitle: 'codexSub', group: 'home' },
  { id: 'game', label: 'myGame', subtitle: 'gameSubtitle', group: 'play', tabs: [{ id: 'game', tab: 'tabInstall' }, { id: 'gameSettings', tab: 'gameSettings' }, { id: 'updates', tab: 'updates' }, { id: 'news', tab: 'newsTab' }] },
  { id: 'controls', label: 'controls', subtitle: 'controlsSubtitle', group: 'play' },
  { id: 'mods', label: 'mods', subtitle: 'modsSubtitle', group: 'play' },
  { id: 'modmenu', label: 'modMenu', subtitle: 'modMenuSubtitle', group: 'play' },
  { id: 'servers', label: 'servers', subtitle: 'serversSub', group: 'play' },
  { id: 'saves', label: 'savesTab', subtitle: 'savesTabSub', group: 'progress' },
  { id: 'troubleshoot', label: 'troubleshoot', subtitle: 'troubleshootSubtitle', group: 'system' },
  { id: 'settings', label: 'settings', subtitle: 'settingsSubtitle', group: 'system' },
];
const parentOf = (id: PageId) => NAV.find(n => n.id === id || n.tabs?.some(x => x.id === id)) ?? NAV[0];
/** Todas as páginas na ordem do menu, com as partes de cada aba: a ordem do LB/RB. */
const PAGES: PageId[] = NAV.flatMap(n => n.tabs?.map(x => x.id) ?? [n.id]);

/**
 * Barra de abas numa linha só, em três degraus conforme o espaço: ícone + nome; só o nome (mais justo);
 * só o ícone (o nome aparece ao passar o mouse e a aba aberta continua com o nome). A largura de cada degrau
 * é anotada quando ele deixa de caber, para voltar a ele quando a janela crescer.
 */
type NavDensity = 0 | 1 | 2;
function useNavDensity(nav: React.RefObject<HTMLElement | null>, locale: string, side: boolean, folded: boolean): NavDensity {
  const [level, setLevel] = useState<NavDensity>(0);
  const need = useRef<number[]>([]);
  useEffect(() => {
    need.current = [];
    setLevel(0);
  }, [locale, side]);
  useLayoutEffect(() => {
    const el = nav.current;
    const bar = el?.parentElement;
    // Recolhida, ou no meio do caminho, a ilha não diz quanto espaço as abas pedem.
    if (!el || !bar || side || folded) return;
    // O menu tem a largura do conteúdo: o espaço é o que sobra na barra ao lado da marca e dos botões.
    const room = () => {
      const css = getComputedStyle(bar);
      const others = [...bar.children].filter(c => c !== el);
      return bar.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight) - others.reduce((n, c) => n + (c as HTMLElement).offsetWidth + parseFloat(css.columnGap), 0);
    };
    const check = () => {
      if (level < 2 && el.scrollWidth > el.clientWidth + 1) {
        need.current[level] = el.scrollWidth;
        setLevel((level + 1) as NavDensity);
      } else if (level > 0 && room() >= (need.current[level - 1] ?? Infinity) + 8) setLevel((level - 1) as NavDensity);
    };
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    ro.observe(bar);
    // Com a ilha já na largura máxima, a aba que cresce (a letra que chega depois, por exemplo) não muda a ilha.
    for (const x of el.querySelectorAll('.nav-item')) ro.observe(x);
    return () => ro.disconnect();
  }, [nav, level, side, folded]);
  // A letra própria chega depois da primeira medida.
  useEffect(() => {
    let alive = true;
    void document.fonts.ready.then(() => {
      if (!alive) return;
      need.current = [];
      setLevel(0);
    });
    return () => {
      alive = false;
    };
  }, []);
  return side ? 0 : level;
}

/** Janela estreita: a lateral começa minimizada, a não ser que o usuário já tenha escolhido. */
function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(() => window.innerWidth <= 1080);
  useEffect(() => {
    const read = () => setNarrow(window.innerWidth <= 1080);
    window.addEventListener('resize', read);
    return () => window.removeEventListener('resize', read);
  }, []);
  return narrow;
}

/** A barra de cima sai ao rolar para baixo e volta ao subir, no topo da página, com o mouse no alto da janela ou com o foco nela. */
function useAutoHide(on: boolean): boolean {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    setHidden(false);
    if (!on) return;
    let last = window.scrollY;
    let pointer = false;
    const focused = () => !!document.activeElement?.closest('.topbar') && document.activeElement.matches(':focus-visible');
    const scroll = () => {
      const y = window.scrollY;
      if (y < 60) setHidden(false);
      else if (y > last + 6) setHidden(!pointer && !focused());
      else if (y < last - 6) setHidden(false);
      last = y;
    };
    const move = (e: MouseEvent) => {
      const was = pointer;
      pointer = e.clientY <= (pointer ? 90 : 14);
      if (pointer) setHidden(false);
      else if (was && window.scrollY >= 60 && !focused()) setHidden(true);
    };
    const focus = () => focused() && setHidden(false);
    window.addEventListener('scroll', scroll, { passive: true });
    window.addEventListener('mousemove', move);
    document.addEventListener('focusin', focus);
    return () => {
      window.removeEventListener('scroll', scroll);
      window.removeEventListener('mousemove', move);
      document.removeEventListener('focusin', focus);
    };
  }, [on]);
  return hidden;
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
  const { t, update, theme, info, settings, setSettings, locale } = useApp();
  const navRef = useRef<HTMLElement>(null);
  const side = settings.navPlace === 'side';
  const big = settings.bigPicture;
  // Vale do momento em que o Big Picture entra (ou o app abre nele) até a animação terminar.
  const [introSeen, setIntroSeen] = useState(false);
  useEffect(() => {
    if (!big) setIntroSeen(false);
  }, [big]);
  const intro = big && !introSeen && settings.bigPictureIntro && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hidden = useAutoHide(!side && !big && settings.navAutoHide);
  // Enquanto a ilha se recolhe ou se abre (0,4 s), as larguras das abas são animadas.
  const [settled, setSettled] = useState(hidden);
  const moving = settled !== hidden;
  useEffect(() => {
    if (!moving) return;
    const timer = setTimeout(() => setSettled(hidden), 450);
    return () => clearTimeout(timer);
  }, [moving, hidden]);
  const navDensity = useNavDensity(navRef, locale, side, hidden || moving);
  const narrow = useNarrow();
  const mini = side && (settings.navMini ?? narrow);
  const art = useGameArt();
  const [page, setPage] = useState<PageId>('overview');
  const [registry] = useState(() => new Map<string, UnsavedGuard>());
  const [leaving, setLeaving] = useState<{ to: PageId; count: number } | null>(null);
  const larpUpdate = useLarpAutoUpdate();
  const news = useWhatsNew();
  // O guia abre sozinho só para quem instalou agora (sem versão anterior); em Configurações, quando a pessoa quiser.
  const [guide, setGuide] = useState(false);
  const showGuide = guide || (settings.onboarding.completed && !settings.guideSeen && !settings.updatedFrom && !info.quietNews);
  // A atualização do port grava a novidade no processo principal: relê ao terminar.
  useEffect(() => {
    if (larpUpdate?.status === 'done') void api.getSettings().then(setSettings);
  }, [larpUpdate?.status, setSettings]);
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

  // O Codex só carrega quando é aberto pela primeira vez; depois fica pronto, no lugar em que estava.
  const [codex, setCodex] = useState<CodexTarget | null>(null);
  useEffect(() => {
    if (page === 'codex') setCodex(c => c ?? { route: '', n: 0 });
  }, [page]);
  /** A página em que o Codex está; em 'inicio', a aba mostra a capa. */
  const [codexAt, setCodexAt] = useState('inicio');
  const [coverData, setCoverData] = useState<CoverData | null>(null);
  const cover = codexAt === 'inicio';
  /** Abre uma página do Codex (ex.: a conquista tocada). */
  function openCodex(route: string) {
    setCodexAt(route || 'inicio');
    setCodex(c => ({ route, n: (c?.n ?? 0) + 1 }));
    if (page !== 'codex') go('codex');
  }
  const codexAct = (act: 'next' | 'overlay') => setCodex(c => ({ route: '', n: (c?.n ?? 0) + 1, act }));
  // Da capa para a página, o foco entra no Codex; de volta, no bloco de onde se saiu.
  const wasAt = useRef({ page, at: codexAt });
  useEffect(() => {
    const was = wasAt.current;
    wasAt.current = { page, at: codexAt };
    if (page !== 'codex' || was.page !== 'codex' || (was.at === 'inicio') === cover) return;
    const tiles = [...document.querySelectorAll<HTMLElement>('[data-cover]')];
    const from = was.at.split('/')[0];
    const to = cover
      ? (tiles.find(e => e.dataset.cover === was.at) ?? tiles.find(e => e.dataset.cover === from) ?? tiles.find(e => e.dataset.cover!.startsWith(`${from}/`)) ?? document.querySelector<HTMLElement>('.codex-tiles button'))
      : document.querySelector<HTMLElement>('.codex-frame');
    to?.focus({ preventScroll: true });
  }, [page, codexAt, cover]);

  /** Troca de página; com alterações não salvas, pergunta antes. */
  function go(to: PageId) {
    // Já dentro do Codex, a aba dele leva à capa.
    if (to === 'codex' && page === 'codex' && !cover) return openCodex('');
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
  const current = parentOf(page);
  // Cada página abre no começo, e não na altura em que a anterior estava.
  useLayoutEffect(() => {
    document.scrollingElement?.scrollTo({ top: 0, behavior: 'instant' });
    document.querySelector('.bp-shell')?.scrollTo({ top: 0, behavior: 'instant' });
  }, [page]);
  const [modUpdates, setModUpdates] = useState(0);
  useEffect(() => {
    // Depois da abertura; sem mods instalados, o processo principal nem consulta a internet.
    const check = () => void api.countModUpdates().then(setModUpdates, () => undefined);
    const timer = setTimeout(check, 5000);
    // Com o VIceStation aberto por horas, uma versão que saiu nesse meio-tempo também aparece.
    const again = setInterval(check, 30 * 60_000);
    const changed = (e: Event) => setModUpdates((e as CustomEvent<number>).detail);
    window.addEventListener('vs-mod-updates', changed);
    return () => {
      clearTimeout(timer);
      clearInterval(again);
      window.removeEventListener('vs-mod-updates', changed);
    };
  }, [settings.larpDir]);
  const [menuUpdate, setMenuUpdate] = useState<string | null>(null);
  useEffect(() => {
    const check = () => void api.checkViceMenu(false).then(r => setMenuUpdate(r.data?.update ?? null), () => undefined);
    const timer = setTimeout(check, 6000);
    const again = setInterval(check, 30 * 60_000);
    const changed = (e: Event) => setMenuUpdate((e as CustomEvent<string | null>).detail);
    window.addEventListener('vs-menu-update', changed);
    return () => {
      clearTimeout(timer);
      clearInterval(again);
      window.removeEventListener('vs-menu-update', changed);
    };
  }, []);
  const [codexNew, setCodexNew] = useState(false);
  useEffect(() => {
    // O próprio Codex avisa e atualiza; aqui é só o ponto na aba, mesmo sem abrir o Codex.
    const check = () => void api.checkCodex().then(i => setCodexNew(!!i.update), () => undefined);
    const timer = setTimeout(check, 7000);
    const again = setInterval(check, 30 * 60_000);
    const off = api.onCodexChanged(i => setCodexNew(!!i.update));
    return () => {
      clearTimeout(timer);
      clearInterval(again);
      off();
    };
  }, []);
  const hasDot = (id: PageId) => (id === 'mods' && modUpdates > 0) || (id === 'modmenu' && !!menuUpdate) || (id === 'updates' && (larpDot || appDot)) || (id === 'codex' && (codexNew || achPending > 0));
  const navDot = (n: (typeof NAV)[number]) => hasDot(n.id) || !!n.tabs?.some(x => hasDot(x.id));
  // Controle: LB/RB trocam de página; B volta para a Visão geral.
  const goRef = useRef(go);
  goRef.current = go;
  const pageRef = useRef(page);
  pageRef.current = page;
  const coverRef = useRef(cover);
  coverRef.current = cover;
  useEffect(() => {
    const onPage = (e: Event) => {
      const step = (e as CustomEvent<number>).detail;
      const i = PAGES.indexOf(pageRef.current);
      goRef.current(PAGES[(i + step + PAGES.length) % PAGES.length]);
      // No Big Picture, o foco vai para o conteúdo da página (efeito abaixo); fora dele, para o menu.
      requestAnimationFrame(() => document.querySelector<HTMLElement>('.nav-item.active, .bp-tile')?.focus({ preventScroll: true }));
    };
    const onBack = () => {
      if (pageRef.current === 'codex' && !coverRef.current) goRef.current('codex');
      else if (pageRef.current !== 'overview') goRef.current('overview');
    };
    window.addEventListener('vice:gamepad-page', onPage);
    window.addEventListener('vice:gamepad-back', onBack);
    return () => {
      window.removeEventListener('vice:gamepad-page', onPage);
      window.removeEventListener('vice:gamepad-back', onBack);
    };
  }, []);
  // Big Picture com o controle: página nova, foco no primeiro item dela (e não no menu nem nas abas).
  useEffect(() => {
    if (!big || page === 'overview' || document.body.dataset.input !== 'pad') return;
    const id = setTimeout(() => {
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      const first = document.querySelector<HTMLElement>('.page-body :is(button, input, select, a[href], summary):not([disabled]), .codex-frame:not([hidden])');
      (first ?? document.querySelector<HTMLElement>('.page-tabs .active, .bp-rail [aria-current="page"]'))?.focus({ preventScroll: true });
    }, 60);
    return () => clearTimeout(id);
  }, [big, page]);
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
    <>
    {big && page === 'codex' && !cover && <CodexBar route={codexAt} onHome={() => openCodex('')} onOpen={openCodex} />}
    {current.tabs && <PageTabs tabs={current.tabs.map(x => ({ ...x, dot: hasDot(x.id) }))} page={page} go={go} />}
    <div className="page-body" data-page-body={page} key={page}>
      {page === 'overview' && <OverviewPage onNavigate={go} onCodex={openCodex} />}
      {page === 'codex' && <AchPending onChange={setAchPending} onNewly={setAchToasts} />}
      {page === 'codex' && cover && <CodexCover data={coverData} onOpen={openCodex} onAct={codexAct} />}
      {page === 'mods' && <ModsPage />}
      {page === 'servers' && <ServersPage />}
      {page === 'modmenu' && <ViceMenuCard />}
      {page === 'game' && <GamePage onOpenSettings={() => go('gameSettings')} onOpenUpdates={() => go('updates')} />}
      {page === 'gameSettings' && <GameSettingsPage />}
      {page === 'controls' && <ControlsPage />}
      {page === 'troubleshoot' && <TroubleshootPage onNavigate={setPage} />}
      {page === 'settings' && <SettingsPage onGuide={() => setGuide(true)} />}
      {page === 'updates' && <UpdatesPage onNews={() => go('news')} onMods={() => go('mods')} modUpdates={modUpdates} menuUpdate={menuUpdate} onMenu={() => go('modmenu')} />}
      {page === 'news' && <NewsPage onOpen={go} />}
      {page === 'saves' && <SavesPage />}
    </div>
    {codex && <CodexFrame target={codex} at={codexAt} active={page === 'codex' && !cover} onRoute={setCodexAt} onCover={setCoverData} onLeave={() => goRef.current('overview')} />}
    </>
  );
  const leavingDialog = leaving && (
    <div className="modal-backdrop" role="presentation">
      <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="unsaved-title" data-testid="unsaved-dialog">
        <h2 id="unsaved-title">{t('unsavedTitle')}</h2>
        <p>{t('unsavedText', { n: leaving.count, page: t(current.tabs?.find(x => x.id === page)?.tab ?? current.label) })}</p>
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

  const updatePrompt = !leaving && (showGuide ? (
    <Guide
      go={go}
      onClose={() => {
        setGuide(false);
        void update({ guideSeen: true });
        go('overview');
      }}
    />
  ) : news ? (
    <WhatsNew kind={news} />
  ) : (
    <>
      <UpdatePrompt larp={larpUpdate} app={appUpdate} onOpenLarp={() => go('updates')} onOpenApp={() => go('updates')} />
      {page !== 'updates' && <PortPrompt onOpenUpdates={() => go('updates')} />}
    </>
  ));

  if (big) {
    const tiles = NAV.filter(n => n.id !== 'overview').map(n => ({
      id: n.id,
      label: n.label,
      subtitle: n.subtitle,
      dot: navDot(n),
    }));
    return (
      <UnsavedContext.Provider value={registry}>
        <BigPictureLayout
          page={current.id}
          title={t(current.label)}
          tiles={tiles}
          go={go}
          onCodex={openCodex}
          onExit={() => void update({ bigPicture: false })}
          overlays={
            <>
              {intro && <BigIntro onDone={() => setIntroSeen(true)} />}
              <div className="bp-banners">
                {page !== 'updates' && <AutoUpdateBanner onOpen={() => go('updates')} />}
                {page !== 'updates' && <AppUpdateBanner state={appUpdate} onOpen={() => go('updates')} />}
              </div>
              {achToasts.length > 0 && <AchievementToast queue={achToasts} onDone={clearAchToasts} onOpen={id => openCodex(awardRoute(id))} />}
              <AutoTuneBanner onDetails={() => go('gameSettings')} />
              {leavingDialog}
              {updatePrompt}
              <PrepScreen art={art?.wide ?? null} />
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
    <div className={`app-shell${side ? ' nav-side' : ''}${mini ? ' nav-mini' : ''}${hidden ? ' nav-hidden' : ''}${moving ? ' nav-moving' : ''}`} data-testid="dashboard" data-nav={side ? 'side' : 'top'}>
      {/* A arte do jogo instalado, apagada, no alto das páginas internas (a Visão geral já a tem no painel). */}
      {art?.wide && page !== 'overview' && page !== 'codex' && <div className="shell-art" style={{ backgroundImage: `url("${art.wide}")` }} aria-hidden="true" />}
      {art?.wide && page === 'overview' && <div className="hero-art" style={{ backgroundImage: `url("${art.wide}")` }} data-testid="ov-banner" aria-hidden="true" />}
      <header className="topbar">
        <Brand />
        <nav ref={navRef} className={`top-nav${navDensity === 1 ? ' tight' : navDensity === 2 ? ' compact' : ''}`} aria-label={t('mainNav')} data-testid="top-nav">
          <NavPill current={current.id} side={side} />
          {NAV.map((n, i) => (
            <button
              key={n.id}
              className={`nav-item${n === current ? ' active' : ''}${i > 0 && NAV[i - 1].group !== n.group ? ' group-start' : ''}`}
              aria-current={n === current ? 'page' : undefined}
              data-page={n.id}
              title={t(n.label)}
              onClick={() => go(n.id)}
            >
              <TileIcon id={n.id} />
              <span className="nav-label">{t(n.label)}</span>
              {navDot(n) && <span className="nav-dot" data-testid={`nav-dot-${n.id}`} aria-hidden="true" />}
            </button>
          ))}
        </nav>
        <div className="top-actions">
          <GameIndicator />
          {side && (
            <button className="avatar" aria-expanded={!mini} aria-label={t(mini ? 'navExpand' : 'navCollapse')} title={t(mini ? 'navExpand' : 'navCollapse')} data-testid="nav-mini" onClick={() => void update({ navMini: !mini })}>
              <svg className="bp-icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d={mini ? 'M10 6l6 6-6 6' : 'M14 6l-6 6 6 6'} />
              </svg>
            </button>
          )}
          <button
            className="avatar"
            aria-label={t('changeTheme')}
            title={t('changeTheme')}
            data-testid="dashboard-theme"
            onClick={() => void update({ themeMode: theme === 'dark' ? 'light' : 'dark' })}
          >
            <svg className="bp-icon" viewBox="0 0 24 24" aria-hidden="true">
              {theme === 'dark' ? <><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" /></> : <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z" />}
            </svg>
          </button>
        </div>
      </header>

      <section className={page === 'overview' ? 'content' : page === 'codex' ? 'content codex' : 'content narrow'}>
        <div className="page-heading">
          {page === 'codex' && !cover ? (
            <CodexBar route={codexAt} onHome={() => openCodex('')} onOpen={openCodex} />
          ) : (
            <div>
              <h1 data-testid="page-title">{t(current.label)}</h1>
              <p>{t(current.subtitle)}</p>
            </div>
          )}
          {page === 'codex' && <CodexTools route={codexAt} />}
          {page !== 'overview' && <ReportButton />}
        </div>
        {page === 'overview' && <div className="report-row"><ReportButton /></div>}
        {page !== 'updates' && <AutoUpdateBanner onOpen={() => go('updates')} />}
        {page !== 'updates' && <AppUpdateBanner state={appUpdate} onOpen={() => go('updates')} />}
        {pageBody}
        {achToasts.length > 0 && <AchievementToast queue={achToasts} onDone={clearAchToasts} onOpen={id => openCodex(awardRoute(id))} />}
        <AutoTuneBanner onDetails={() => go('gameSettings')} />
        <footer>
          VIceStation <span>•</span> {info.version}
        </footer>
      </section>
      {leavingDialog}
      {updatePrompt}
      <PrepScreen art={art?.wide ?? null} />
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
