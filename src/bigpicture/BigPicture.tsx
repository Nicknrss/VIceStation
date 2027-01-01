/**
 * Modo Big Picture: um layout próprio, em tela cheia, feito para a TV e o controle.
 *
 *   Início   o jogo em destaque com o botão Jogar, números da jornada e uma grade de blocos grandes
 *            (uma para cada área do VIceStation, mais "Sair do Big Picture").
 *   Páginas  abrem numa moldura própria, com o título, "Voltar" e a interface maior. À esquerda fica um menu
 *            fixo com todas as áreas (como o da Steam), e só o conteúdo à direita rola.
 *
 * A lógica (páginas, alterações não salvas, avisos) continua no Dashboard; aqui é só a apresentação.
 */
import { ReportButton } from '../components/ReportCard';
import { useEffect, useState, type ReactNode } from 'react';
import { achievementName } from '../../shared/achievement-texts';
import { ACHIEVEMENTS, ACHIEVEMENTS_BY_ID, ACHIEVEMENTS_TOTAL_G } from '../../shared/achievements';
import { AchievementIcon } from '../components/AchievementIcon';
import { AchMoved } from '../components/AchMoved';
import { padKind, type PadKind } from '../gamepad/pads';
import type { AchievementsState, PlayStats } from '../../shared/types';
import { PORT_NAMES } from '../../shared/types';
import { versionLabel } from '../../shared/versions';
import { api } from '../api';
import { LaunchButton } from '../components/LaunchButton';
import { EngineSwitch } from '../components/EngineSwitch';
import { LogoMark } from '../components/Logo';
import type { StringKey } from '../i18n';
import { useApp } from '../state/AppContext';
import { formatDuration, useGameArt, useGameStatus, useLarpInfo } from '../state/useGame';
import type { PageId } from '../dashboard/Dashboard';
import { awardRoute } from '../../shared/codex';

const path = (d: string) => <path d={d} />;
/** Ícones de linha, desenhados para o VIceStation. */
const ICONS: Record<PageId | 'exit', ReactNode> = {
  news: <path d="M5 4h11v16H7a2 2 0 0 1-2-2zM16 9h3v9a2 2 0 0 1-2 2M8 8h5M8 12h5M8 16h3" />,
  overview: path('M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z'),
  codex: <>{path('M12 6c-2-1.6-5-2-9-2v14c4 0 7 .4 9 2 2-1.6 5-2 9-2V4c-4 0-7 .4-9 2z')}{path('M12 6v14')}{path('M15.4 9.2l2.8-.6M15.4 12.6l2.8-.6')}</>,
  modmenu: <>{path('M4 5h16v14H4z')}{path('M7 9h6M7 12h10M7 15h4')}<circle cx="17" cy="9" r="1" /></>,
  servers: <><circle cx="12" cy="12" r="9" />{path('M3 12h18M12 3c3 3 3.6 6 3.6 9s-.6 6-3.6 9c-3-3-3.6-6-3.6-9s.6-6 3.6-9z')}</>,
  mods: <>{path('M12 3l8 4.5v9L12 21l-8-4.5v-9z')}{path('M4 7.5l8 4.5 8-4.5M12 12v9')}</>,
  game: <>{path('M3 7h18v12H3z')}{path('M3 7l2-3h6l2 3')}{path('M10 13l4 0M12 11v4')}</>,
  gameSettings: <>{path('M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0')}<circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></>,
  controls: <>{path('M7 9h10a5 5 0 0 1 0 10c-2 0-3-2-5-2s-3 2-5 2A5 5 0 0 1 7 9z')}{path('M8 12v4M6 14h4')}<circle cx="16" cy="13" r="1" /><circle cx="18" cy="15" r="1" /></>,
  troubleshoot: <>{path('M14 6a4 4 0 0 0-5 5l-5 5 3 3 5-5a4 4 0 0 0 5-5l-2 2-2-1-1-2z')}</>,
  updates: <>{path('M20 12a8 8 0 1 1-2.3-5.7')}{path('M20 4v5h-5')}</>,
  saves: <>{path('M5 4h11l3 3v13H5z')}{path('M8 4v5h7V4M8 20v-6h8v6')}</>,
  settings: <><circle cx="12" cy="12" r="3" />{path('M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2')}</>,
  exit: <>{path('M9 4H5v16h4')}{path('M14 8l4 4-4 4M18 12H9')}</>,
};

export function TileIcon({ id }: { id: PageId | 'exit' }) {
  return (
    <svg className="bp-icon" viewBox="0 0 24 24" aria-hidden="true">
      {ICONS[id]}
    </svg>
  );
}

function Clock() {
  const { locale } = useApp();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(id);
  }, []);
  return <span className="bp-clock">{now.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}</span>;
}

/** O controle conectado agora (o primeiro), pelo evento do navegador e por uma checagem leve. */
function usePad(): { kind: PadKind; name: string } | null {
  const [pad, setPad] = useState<{ kind: PadKind; name: string } | null>(null);
  useEffect(() => {
    const read = () => {
      const p = Array.from(navigator.getGamepads?.() ?? []).find(Boolean);
      setPad(prev => (p ? (prev?.name === p.id ? prev : { kind: padKind(p.id), name: p.id }) : null));
    };
    read();
    const id = setInterval(read, 2000);
    window.addEventListener('gamepadconnected', read);
    window.addEventListener('gamepaddisconnected', read);
    return () => {
      clearInterval(id);
      window.removeEventListener('gamepadconnected', read);
      window.removeEventListener('gamepaddisconnected', read);
    };
  }, []);
  return pad;
}

function TopBar({ title, onBack }: { title?: string; onBack?(): void }) {
  const { t } = useApp();
  const status = useGameStatus();
  const running = !!status?.running;
  const pad = usePad();
  return (
    <header className="bp-top">
      {onBack ? (
        <button className="bp-back" onClick={onBack} data-testid="bp-back">
          <span aria-hidden="true">‹</span> {t('padHintBack')}
        </button>
      ) : (
        <div className="bp-brand">
          <LogoMark size={34} />
          <span>
            VIceStation <small className="bp-credit">{t('madeByShort')}</small>
          </span>
        </div>
      )}
      {title && <h1 className="bp-title" data-testid="page-title">{title}</h1>}
      <div className="bp-status">
        <ReportButton className="bp-report" />
        {pad && (
          <span className="bp-pad" data-testid="bp-pad" data-kind={pad.kind} title={pad.name}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M7 9h10a5 5 0 0 1 0 10c-2 0-3-2-5-2s-3 2-5 2A5 5 0 0 1 7 9z" />
            </svg>
            {t(pad.kind === 'playstation' ? 'bpPadPlaystation' : pad.kind === 'nintendo' ? 'bpPadNintendo' : 'bpPadXbox')}
          </span>
        )}
        <span className={`bp-game-dot${running ? ' on' : ''}`} data-testid="game-indicator" data-running={running}>
          {running ? t('gameRunning') : t('systemReady')}
        </span>
        <Clock />
      </div>
    </header>
  );
}

export interface Tile {
  id: PageId;
  label: StringKey;
  subtitle: StringKey;
  dot?: boolean;
}

/** Tempo desta sessão de jogo, atualizado a cada segundo. */
function useElapsed(startedAt: string | null | undefined): number | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!startedAt) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [startedAt]);
  return startedAt ? Math.max(0, Math.floor((now - Date.parse(startedAt)) / 1000)) : null;
}

function Home({ tiles, onOpen, onCodex, onExit }: { tiles: Tile[]; onOpen(id: PageId): void; onCodex(route: string): void; onExit(): void }) {
  const { t, locale, settings } = useApp();
  const { info } = useLarpInfo();
  const status = useGameStatus();
  const running = !!status?.running;
  const elapsed = useElapsed(running ? status?.startedAt : null);
  const [stats, setStats] = useState<PlayStats | null>(null);
  const [ach, setAch] = useState<AchievementsState | null>(null);
  useEffect(() => {
    void api.getPlayStats().then(setStats);
    void api.getAchievements().then(setAch);
  }, [running]);
  useEffect(() => api.onAchievementsDetected(() => void api.getAchievements().then(setAch)), []);
  useEffect(() => {
    // O Jogar é o primeiro foco, como num console.
    requestAnimationFrame(() => document.querySelector<HTMLElement>('.bp-hero [data-testid="play"]:not([disabled])')?.focus({ preventScroll: true }));
  }, []);
  const unlocked = ach ? ACHIEVEMENTS.filter(a => ach.unlocked[a.id]) : [];
  const g = unlocked.reduce((n, a) => n + a.gamerscore, 0);
  const recent = ach
    ? Object.entries(ach.unlocked)
        .filter(([id]) => ACHIEVEMENTS_BY_ID.has(id))
        .sort((a, b) => b[1].at.localeCompare(a[1].at))
        .slice(0, 4)
        .map(([id, u]) => ({ def: ACHIEVEMENTS_BY_ID.get(id)!, at: u.at }))
    : [];
  const hours = stats ? Math.floor(stats.totalSec / 3600) : 0;
  const minutes = stats ? Math.floor((stats.totalSec % 3600) / 60) : 0;
  const num = (n: number) => n.toLocaleString(locale);
  const profile = settings.profile === 'series-s' ? 'Series S' : settings.profile === 'series-x' ? 'Series X' : null;
  return (
    <main className="bp-home" data-testid="bp-home">
      <section className={`bp-hero${running ? ' playing' : ''}`}>
        <div className="bp-hero-text">
          <span className="bp-kicker">{PORT_NAMES[info?.build?.port ?? settings.larpPort ?? 'larpcity']} {info?.build?.version ? versionLabel(info.build.version) : ''}</span>
          <h2>{running ? t('bpInGame') : t('bpHeroTitle')}</h2>
          <p data-testid="bp-hero-line">
            {running && elapsed !== null
              ? t('bpInGameFor', { time: formatDuration(elapsed) })
              : stats?.lastPlayedAt
                ? t('bpHeroLast', { when: new Date(stats.lastPlayedAt).toLocaleDateString(locale, { day: 'numeric', month: 'short' }) })
                : t('bpHeroFirst')}
          </p>
          <LaunchButton large />
          <EngineSwitch onOpenUpdates={() => onOpen('updates')} />
        </div>
        <dl className="bp-stats">
          <div>
            <dt>{t('ovPlaytime')}</dt>
            <dd data-testid="bp-playtime">{hours > 0 ? `${num(hours)} h ${num(minutes)} min` : `${num(minutes)} min`}</dd>
          </div>
          <div>
            <dt>{t('achievements')}</dt>
            <dd>
              {num(unlocked.length)}/{num(ACHIEVEMENTS.length)} <small>· {num(g)}/{num(ACHIEVEMENTS_TOTAL_G)} G</small>
            </dd>
          </div>
          <div>
            <dt>{t('bpSessions')}</dt>
            <dd>{num(stats?.sessions ?? 0)}</dd>
          </div>
          {profile && (
            <div>
              <dt>{t('bpProfile')}</dt>
              <dd data-testid="bp-profile">{profile}</dd>
            </div>
          )}
        </dl>
      </section>
      <section className="bp-recent" aria-labelledby="bp-recent-title">
        <AchMoved onOpen={() => onCodex('conquistas')} />
        <div className="bp-recent-head">
          <h3 id="bp-recent-title">{t('bpRecent')}</h3>
          <button className="button secondary small" onClick={() => onCodex('conquistas')} data-testid="bp-awards-all">{t('codexAwardsAll')}</button>
        </div>
        {recent.length ? (
          <div className="bp-recent-row" data-testid="bp-recent">
            {recent.map(({ def }) => (
              <button key={def.id} className="bp-recent-item" onClick={() => onCodex(awardRoute(def.id))} data-id={def.id}>
                <AchievementIcon id={def.id} size={60} />
                <span>
                  <strong>{achievementName(def.id, def.name, locale)}</strong>
                  <small>{def.gamerscore} G</small>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="bp-recent-none">{t('bpRecentNone')}</p>
        )}
      </section>
      <nav className="bp-tiles" aria-label={t('mainNav')}>
        {tiles.map((tile, i) => (
          <button key={tile.id} className="bp-tile" data-page={tile.id} onClick={() => onOpen(tile.id)} style={{ animationDelay: `${i * 35}ms` }}>
            <TileIcon id={tile.id} />
            <strong>{t(tile.label)}</strong>
            <small>{t(tile.subtitle)}</small>
            {tile.dot && <i className="bp-tile-dot" aria-hidden="true" />}
          </button>
        ))}
        <button className="bp-tile bp-tile-exit" onClick={onExit} data-testid="bp-exit" style={{ animationDelay: `${tiles.length * 35}ms` }}>
          <TileIcon id="exit" />
          <strong>{t('padHintExitBig')}</strong>
          <small>{t('bpExitHint')}</small>
        </button>
      </nav>
    </main>
  );
}

/** Menu lateral fixo das páginas: o direcional para a esquerda chega nele de qualquer ponto da página. */
function Rail({ page, tiles, go }: { page: PageId; tiles: Tile[]; go(id: PageId): void }) {
  const { t } = useApp();
  const items: { id: PageId; label: StringKey; dot?: boolean }[] = [{ id: 'overview', label: 'overview' }, ...tiles];
  return (
    <nav className="bp-rail" aria-label={t('mainNav')} data-testid="bp-rail">
      {items.map(it => (
        <button key={it.id} className={`bp-rail-item${it.id === page ? ' active' : ''}`} aria-current={it.id === page ? 'page' : undefined} onClick={() => go(it.id)} data-page={it.id}>
          <TileIcon id={it.id} />
          <span>{t(it.label)}</span>
          {it.dot && <i className="bp-tile-dot" aria-hidden="true" />}
        </button>
      ))}
    </nav>
  );
}

export function BigPictureLayout(props: {
  page: PageId;
  title: string;
  tiles: Tile[];
  go(id: PageId): void;
  onCodex(route: string): void;
  onExit(): void;
  children: ReactNode;
  overlays: ReactNode;
}) {
  const home = props.page === 'overview';
  const art = useGameArt();
  return (
    <div className="bp-shell" data-testid="dashboard" data-big-layout="on">
      <div className="bp-backdrop" aria-hidden="true" />
      {art?.wide && <div className={`bp-art${home ? '' : ' dim'}`} style={{ backgroundImage: `url("${art.wide}")` }} data-testid="bp-art" aria-hidden="true" />}
      <TopBar title={home ? undefined : props.title} onBack={home ? undefined : () => props.go('overview')} />
      {home ? (
        <Home tiles={props.tiles} onOpen={props.go} onCodex={props.onCodex} onExit={props.onExit} />
      ) : (
        <div className="bp-body">
          <Rail page={props.page} tiles={props.tiles} go={props.go} />
          <main className={`bp-page${props.page === 'codex' ? ' codex' : ''}`} data-testid="bp-page">
            <div className="bp-page-inner">{props.children}</div>
          </main>
        </div>
      )}
      {props.overlays}
    </div>
  );
}
