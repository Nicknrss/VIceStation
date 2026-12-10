/**
 * Modo Big Picture: um layout próprio, em tela cheia, feito para a TV e o controle.
 *
 *   Início   o jogo em destaque com o botão Jogar, números da jornada e uma grade de blocos grandes
 *            (uma para cada área do VIceStation, mais "Sair do Big Picture").
 *   Páginas  abrem numa moldura própria, com o título, "Voltar" e a interface maior.
 *
 * A lógica (páginas, alterações não salvas, avisos) continua no Dashboard; aqui é só a apresentação.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { ACHIEVEMENTS, ACHIEVEMENTS_TOTAL_G } from '../../shared/achievements';
import type { AchievementsState, PlayStats } from '../../shared/types';
import { api } from '../api';
import { LaunchButton } from '../components/LaunchButton';
import { LogoMark } from '../components/Logo';
import type { StringKey } from '../i18n';
import { useApp } from '../state/AppContext';
import { useGameStatus, useLarpInfo } from '../state/useGame';
import type { PageId } from '../dashboard/Dashboard';

const path = (d: string) => <path d={d} />;
/** Ícones de linha, desenhados para o VIceStation. */
const ICONS: Record<PageId | 'exit', ReactNode> = {
  overview: path('M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z'),
  game: <>{path('M3 7h18v12H3z')}{path('M3 7l2-3h6l2 3')}{path('M10 13l4 0M12 11v4')}</>,
  gameSettings: <>{path('M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0')}<circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></>,
  controls: <>{path('M7 9h10a5 5 0 0 1 0 10c-2 0-3-2-5-2s-3 2-5 2A5 5 0 0 1 7 9z')}{path('M8 12v4M6 14h4')}<circle cx="16" cy="13" r="1" /><circle cx="18" cy="15" r="1" /></>,
  troubleshoot: <>{path('M14 6a4 4 0 0 0-5 5l-5 5 3 3 5-5a4 4 0 0 0 5-5l-2 2-2-1-1-2z')}</>,
  updates: <>{path('M20 12a8 8 0 1 1-2.3-5.7')}{path('M20 4v5h-5')}</>,
  achievements: <>{path('M8 4h8v5a4 4 0 0 1-8 0z')}{path('M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8M10 17h4')}</>,
  backups: <>{path('M4 5h16v4H4zM5 9v10h14V9')}{path('M10 13h4')}</>,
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

function TopBar({ title, onBack }: { title?: string; onBack?(): void }) {
  const { t } = useApp();
  const status = useGameStatus();
  const running = !!status?.running;
  return (
    <header className="bp-top">
      {onBack ? (
        <button className="bp-back" onClick={onBack} data-testid="bp-back">
          <span aria-hidden="true">‹</span> {t('padHintBack')}
        </button>
      ) : (
        <div className="bp-brand">
          <LogoMark size={34} />
          <span>VIceStation</span>
        </div>
      )}
      {title && <h1 className="bp-title" data-testid="page-title">{title}</h1>}
      <div className="bp-status">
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

function Home({ tiles, onOpen, onExit }: { tiles: Tile[]; onOpen(id: PageId): void; onExit(): void }) {
  const { t, locale } = useApp();
  const { info } = useLarpInfo();
  const [stats, setStats] = useState<PlayStats | null>(null);
  const [ach, setAch] = useState<AchievementsState | null>(null);
  useEffect(() => {
    void api.getPlayStats().then(setStats);
    void api.getAchievements().then(setAch);
    // O Jogar é o primeiro foco, como num console.
    requestAnimationFrame(() => document.querySelector<HTMLElement>('.bp-hero [data-testid="play"]:not([disabled])')?.focus({ preventScroll: true }));
  }, []);
  const unlocked = ach ? ACHIEVEMENTS.filter(a => ach.unlocked[a.id]) : [];
  const g = unlocked.reduce((n, a) => n + a.gamerscore, 0);
  const hours = stats ? Math.floor(stats.totalSec / 3600) : 0;
  const minutes = stats ? Math.floor((stats.totalSec % 3600) / 60) : 0;
  const num = (n: number) => n.toLocaleString(locale);
  return (
    <main className="bp-home" data-testid="bp-home">
      <section className="bp-hero">
        <div className="bp-hero-text">
          <span className="bp-kicker">LARP City {info?.build?.version ? `v${info.build.version}` : ''}</span>
          <h2>{t('bpHeroTitle')}</h2>
          <p>{stats?.lastPlayedAt ? t('bpHeroLast', { when: new Date(stats.lastPlayedAt).toLocaleDateString(locale, { day: 'numeric', month: 'short' }) }) : t('bpHeroFirst')}</p>
          <LaunchButton large />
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
        </dl>
      </section>
      <nav className="bp-tiles" aria-label={t('mainNav')}>
        {tiles.map(tile => (
          <button key={tile.id} className="bp-tile" data-page={tile.id} onClick={() => onOpen(tile.id)}>
            <TileIcon id={tile.id} />
            <strong>{t(tile.label)}</strong>
            <small>{t(tile.subtitle)}</small>
            {tile.dot && <i className="bp-tile-dot" aria-hidden="true" />}
          </button>
        ))}
        <button className="bp-tile bp-tile-exit" onClick={onExit} data-testid="bp-exit">
          <TileIcon id="exit" />
          <strong>{t('padHintExitBig')}</strong>
          <small>{t('bpExitHint')}</small>
        </button>
      </nav>
    </main>
  );
}

export function BigPictureLayout(props: {
  page: PageId;
  title: string;
  tiles: Tile[];
  go(id: PageId): void;
  onExit(): void;
  children: ReactNode;
  overlays: ReactNode;
}) {
  const home = props.page === 'overview';
  return (
    <div className="bp-shell" data-testid="dashboard" data-big-layout="on">
      <div className="bp-backdrop" aria-hidden="true" />
      <TopBar title={home ? undefined : props.title} onBack={home ? undefined : () => props.go('overview')} />
      {home ? (
        <Home tiles={props.tiles} onOpen={props.go} onExit={props.onExit} />
      ) : (
        <main className="bp-page" data-testid="bp-page">
          <div className="bp-page-inner">{props.children}</div>
        </main>
      )}
      {props.overlays}
    </div>
  );
}
