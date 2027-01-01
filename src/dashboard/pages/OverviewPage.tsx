import { TuneNote } from '../../components/TunePc';
import { TileIcon } from '../../bigpicture/BigPicture';
import { EditionsPrompt } from '../../components/Editions';
import { PortSwitch } from '../../components/PortSwitch';
import { Trophy } from '../../components/Trophy';
import { StarCard } from '../../components/StarCard';
import { achievementName } from '../../../shared/achievement-texts';
import { primaryGpu } from '../../../shared/gpu';
import { versionLabel } from '../../../shared/versions';
import { useEffect, useState } from 'react';
import { ACHIEVEMENTS, ACHIEVEMENTS_TOTAL_G } from '../../../shared/achievements';
import type { AchievementsState, BackupsInfo, PlayStats, SavesInfo } from '../../../shared/types';
import { api } from '../../api';
import { AchievementIcon } from '../../components/AchievementIcon';
import { AchMoved } from '../../components/AchMoved';
import { LaunchButton } from '../../components/LaunchButton';
import { EngineSwitch } from '../../components/EngineSwitch';
import { OverviewInsights, PlayTime } from '../../components/OverviewInsights';
import { awardRoute } from '../../../shared/codex';
import { MonitorChoice } from '../../codex/MonitorChoice';
import { LogoMark } from '../../components/Logo';
import { useApp } from '../../state/AppContext';
import { useGameArt, useGameStatus, useLarpInfo } from '../../state/useGame';
import type { PageId } from '../Dashboard';

const TIERS = [
  { tier: 'gold', label: 'tierGold' },
  { tier: 'silver', label: 'tierSilver' },
  { tier: 'bronze', label: 'tierBronze' },
] as const;
const BY_ID = new Map(ACHIEVEMENTS.map(a => [a.id, a]));

/** "há 3 horas", "ontem"… no idioma escolhido. */
function relative(iso: string, locale: string): string {
  const diff = (Date.parse(iso) - Date.now()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [['second', 60], ['minute', 60], ['hour', 24], ['day', 30], ['month', 12], ['year', Infinity]];
  let v = diff;
  for (const [unit, size] of steps) {
    if (Math.abs(v) < size) return rtf.format(Math.round(v), unit);
    v /= size;
  }
  return rtf.format(Math.round(v), 'year');
}

/** "12 h 5 min" com as unidades do próprio Intl. */
function duration(sec: number, locale: string): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const fmt = (n: number, unit: 'hour' | 'minute') => new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'short' }).format(n);
  return h > 0 ? `${fmt(h, 'hour')} ${fmt(m, 'minute')}` : fmt(m, 'minute');
}

export function OverviewPage({ onNavigate, onCodex }: { onNavigate(page: PageId): void; onCodex(route: string): void }) {
  const { t, settings, locale, update } = useApp();
  const sys = settings.systemInfo;
  const gpu = primaryGpu(sys?.gpuDetails);
  const { info: larp } = useLarpInfo();
  const status = useGameStatus();
  const art = useGameArt();
  const [ach, setAch] = useState<AchievementsState | null>(null);
  const [stats, setStats] = useState<PlayStats | null>(null);
  const [saves, setSaves] = useState<SavesInfo | null>(null);
  const [backups, setBackups] = useState<BackupsInfo | null>(null);

  // Recarrega ao abrir, quando o jogo fecha e quando o jogo reporta conquistas.
  const running = !!status?.running;
  useEffect(() => {
    void api.getAchievements().then(setAch).catch(() => setAch(null));
    void api.getPlayStats().then(setStats).catch(() => setStats(null));
    void api.listSaves().then(setSaves).catch(() => setSaves(null));
    void api.listBackups().then(setBackups).catch(() => setBackups(null));
  }, [running, settings.larpDir]);
  useEffect(() => api.onAchievementsDetected(() => void api.getAchievements().then(setAch)), []);

  const unlocked = ach ? ACHIEVEMENTS.filter(a => ach.unlocked[a.id]) : [];
  const gEarned = unlocked.reduce((n, a) => n + a.gamerscore, 0);
  // A mesma conta da página Conquistas: pelo gamerscore.
  const pct = Math.round((gEarned / ACHIEVEMENTS_TOTAL_G) * 100);
  const latest = ach
    ? Object.entries(ach.unlocked)
        .filter(([id]) => BY_ID.has(id))
        .sort((a, b) => b[1].at.localeCompare(a[1].at))
        .slice(0, 3)
    : [];
  const lastBackup = backups?.backups.reduce<string | null>((m, b) => (!m || b.createdAt > m ? b.createdAt : m), null) ?? null;

  return (
    <div data-testid="overview">
      <div className={`welcome-card${art?.wide || art?.square ? ' has-art' : ''}`}>
        <div className="welcome-copy">
          <h2>{t('dashboardWelcome')}</h2>
          <p>
            {stats?.lastPlayedAt
              ? t('ovLastPlayed', { when: relative(stats.lastPlayedAt, locale), time: duration(stats.lastDurationSec ?? 0, locale) })
              : t('dashboardText')}
          </p>
          <div className="hero-actions">
            <LaunchButton large />
            <button className="button secondary" onClick={() => onNavigate('game')}>
              <span>{t('viewGame')}</span> <span>→</span>
            </button>
          </div>
          <div className="hero-port">
            <PortSwitch onOpenUpdates={() => onNavigate('updates')} />
            <EngineSwitch onOpenUpdates={() => onNavigate('updates')} />
          </div>
          {/* Vale na próxima abertura do jogo, nos dois ports (-skipToIIS). */}
          <label className="intro-toggle" title={t('skipIntroHint')}>
            <input type="checkbox" checked={settings.skipIntro} onChange={e => void update({ skipIntro: e.target.checked })} data-testid="skip-intro" />
            <span>
              <strong>{t('skipIntroLabel')}</strong>
              <small>{settings.skipIntro ? t('skipIntroOn') : t('skipIntroOff')}</small>
            </span>
          </label>
          <MonitorChoice />
        </div>
        {art?.wide ? null : art?.square ? (
          <div className="welcome-cover">
            <img src={art.square} alt={t('ovCoverAlt')} data-testid="ov-cover" draggable={false} />
          </div>
        ) : (
          <div className="welcome-art" aria-hidden="true">
            <div className="orbit orbit-one" />
            <div className="orbit orbit-two" />
            <LogoMark size={46} />
            <div className="art-caption">
              VIceStation <small>{t('hubName')}</small>
            </div>
          </div>
        )}
      </div>

      <AchMoved onOpen={() => onCodex('conquistas')} />
      <TuneNote onOpen={() => onNavigate('troubleshoot')} />
      <EditionsPrompt />
      <StarCard stats={stats} />

      <div className="section-title">
        <div>
          <h3>{t('ovJourney')}</h3>
          <p>{t('ovJourneyText')}</p>
        </div>
      </div>

      <div className="ov-grid">
        <PlayTime stats={stats} duration={sec => duration(sec, locale)} />
        <button className="ov-card ov-progress" onClick={() => onCodex('conquistas')} data-testid="ov-progress">
          <Trophy value={pct} className="ov-trophy" />
          <div className="ov-progress-text">
            <span className="ov-label">{t('ovProgress')}</span>
            <strong className="ov-pct" data-testid="ov-progress-pct">{pct}%</strong>
            <strong data-testid="ov-progress-count">{t('ovProgressCount', { n: unlocked.length, total: ACHIEVEMENTS.length })}</strong>
            <small>
              {gEarned} / {ACHIEVEMENTS_TOTAL_G} G
            </small>
            {ach && ach.pending.length > 0 && <b className="warn-text">{t('ovPending', { n: ach.pending.length })}</b>}
          </div>
          <span className="ov-tiers">
            {TIERS.map(({ tier, label }) => {
              const all = ACHIEVEMENTS.filter(a => a.tier === tier);
              const n = unlocked.filter(a => a.tier === tier).length;
              return (
                <span key={tier} className={`ov-tier tier-${tier}`}>
                  <Trophy plain value={(n / all.length) * 100} />
                  <span>
                    <strong>
                      {n}/{all.length}
                    </strong>
                    <small>{t(label)}</small>
                  </span>
                </span>
              );
            })}
          </span>
          <small className="ov-note">{t('ovProgressNote')}</small>
        </button>

        <article className="ov-card" data-testid="ov-latest">
          <span className="ov-label">{t('ovLatest')}</span>
          {latest.length === 0 ? (
            <p className="muted-note">{t('ovLatestNone')}</p>
          ) : (
            <ul className="ov-latest">
              {latest.map(([id, u]) => {
                const a = BY_ID.get(id)!;
                return (
                  <li key={id}>
                    <button onClick={() => onCodex(awardRoute(id))} data-testid={`ov-latest-${id}`}>
                      <AchievementIcon id={id} size={30} />
                      <span>
                        <strong>{achievementName(a.id, a.name, locale)}</strong>
                        <small>
                          {relative(u.at, locale)} · {a.gamerscore} G
                        </small>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <button className="button text" onClick={() => onCodex('conquistas')}>
            {t('codexAwardsAll')} →
          </button>
        </article>


        <article className="ov-card" data-testid="ov-saves">
          <span className="ov-label">{t('ovSaves')}</span>
          <strong className="ov-big">{saves?.lastModifiedAt ? relative(saves.lastModifiedAt, locale) : '—'}</strong>
          <small>{saves?.exists ? t('ovSavesLast') : t('ovSavesNone')}</small>
          <small>{lastBackup ? t('ovBackupLast', { when: relative(lastBackup, locale) }) : t('ovBackupNone')}</small>
          <button className="button text" onClick={() => onNavigate('saves')}>
            {t('savesTab')} →
          </button>
        </article>
      </div>

      <OverviewInsights onNavigate={onNavigate} />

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
            <TileIcon id="game" />
          </div>
          <strong className="stat-value">{settings.gameExePath ? 'Game_Scarlett_Master.exe' : t('noExe')}</strong>
          <small title={settings.gameExePath ?? undefined}>{settings.gameExePath ?? '—'}</small>
        </article>
        <article className="stat-card">
          <div className="stat-top">
            <span data-testid="dash-port-name">{t('portVersion')}</span>
            <TileIcon id="updates" />
          </div>
          <strong className="stat-value" data-testid="dash-larp-version">
            {larp?.build?.version ? versionLabel(larp.build.version) : '—'}
          </strong>
          <small>{larp?.build ? `${larp.build.vendor ?? t('universalBuild')} · ${larp.build.kind ?? '?'} · ${larp.integrity === 'ok' ? t('integrityOkShort') : larp.integrity === 'mismatch' ? t('integrityMismatchShort') : t('integrityUnknownShort')}` : t('waitingInstall')}</small>
        </article>
        <article className="stat-card">
          <div className="stat-top">
            <span>{t('hardware')}</span>
            <TileIcon id="settings" />
          </div>
          <strong className="stat-value" data-testid="dash-gpu">
            {gpu?.name ?? sys?.gpu ?? t('notDetected')}
          </strong>
          <small>{sys ? `${sys.cpuName} · ${sys.ram}` : '—'}</small>
        </article>
        <article className="stat-card">
          <div className="stat-top">
            <span>{t('activeProfile')}</span>
            <TileIcon id="controls" />
          </div>
          <strong className="stat-value">{settings.profile === 'series-s' ? t('seriesS') : settings.profile === 'series-x' ? t('seriesX') : t('notConfigured')}</strong>
          <small>{t('profileLater')}</small>
        </article>
      </div>
    </div>
  );
}
