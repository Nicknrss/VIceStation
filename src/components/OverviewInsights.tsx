import { useEffect, useState } from 'react';
import { portCompat } from '../../shared/fps-estimate';
import { availablePorts, primaryGpu, sortPorts } from '../../shared/gpu';
import { modVerdict, type ModEntry, type ModsInfo } from '../../shared/mods';
import { PORT_NAMES, type PlayStats } from '../../shared/types';
import { api } from '../api';
import { useApp } from '../state/AppContext';
import { useInstalledList } from '../state/useInstalledPorts';
import { usePerformance } from '../state/usePerformance';
import type { PageId } from '../dashboard/Dashboard';

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Tempo de jogo: o total e um gráfico por dia dos últimos 7, uma série só, com o valor ao passar o mouse e no dia que mais teve jogo. */
export function PlayTime({ stats, duration }: { stats: PlayStats | null; duration(sec: number): string }) {
  const { t, locale } = useApp();
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - (6 - i));
    return { key: dayKey(d), short: d.toLocaleDateString(locale, { weekday: 'short' }), full: d.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' }), sec: stats?.daily?.[dayKey(d)] ?? 0 };
  });
  const max = Math.max(...days.map(d => d.sec));
  const total = days.reduce((n, d) => n + d.sec, 0);
  const top = days.findIndex(d => d.sec === max);
  return (
    <article className="ov-card ov-week" data-testid="ov-playtime">
      <span className="ov-label">{t('ovPlaytime')}</span>
      <div className="week-head">
        <div>
          <strong className="ov-big">{stats?.sessions ? duration(stats.totalSec) : '—'}</strong>
          <small>{stats?.sessions ? t('ovSessions', { n: stats.sessions }) : t('ovNoSessions')}</small>
        </div>
        {total > 0 && (
          <div>
            <strong>{duration(total)}</strong>
            <small>{t('weekTitle')}</small>
          </div>
        )}
      </div>
      {total ? (
        <ol className="week-bars">
          {days.map((d, i) => (
            <li key={d.key} tabIndex={0} aria-label={`${d.full}: ${duration(d.sec)}`} data-peak={i === top ? '1' : undefined}>
              <span className="week-value">{duration(d.sec)}</span>
              <span className="week-plot">
                <i style={{ height: d.sec ? `max(3px, ${(d.sec / max) * 100}%)` : 0 }} />
              </span>
              <small>{d.short}</small>
            </li>
          ))}
        </ol>
      ) : (
        <p className="muted-note">{t('weekNone')}</p>
      )}
      <small className="ov-note">{t('ovPlaytimeNote')}</small>
    </article>
  );
}

/** Visão geral: a nota de cada port nesta placa e o que vale testar. */
export function OverviewInsights({ onNavigate }: { onNavigate(page: PageId): void }) {
  const { t, settings } = useApp();
  const perf = usePerformance();
  const { ports: installed } = useInstalledList();
  const [mods, setMods] = useState<ModsInfo | null>(null);
  useEffect(() => {
    void api.getMods().then(r => r.ok && r.data && setMods(r.data)).catch(() => undefined);
  }, [settings.larpDir]);
  const gpus = settings.systemInfo?.gpuDetails;
  const card = primaryGpu(gpus);
  const ports = sortPorts(availablePorts(gpus, settings.larpBuildVendor), gpus, settings.larpBuildVendor).map(port => {
    const items = perf?.items.filter(i => i.port === port && i.fps) ?? [];
    const best = items.sort((a, b) => b.fps!.high - a.fps!.high)[0]?.fps ?? null;
    return { port, fps: best, score: portCompat(port, card?.name, best) };
  });
  const have = new Set(installed.map(p => p.port));
  const current = installed.find(p => p.current)?.port ?? settings.larpPort;
  const next = ports.find(p => p.score !== null && !have.has(p.port));
  const votes = (m: ModEntry) => m.works.find(w => w.port === mods?.port);
  const tryMods = (mods?.mods ?? [])
    .filter(m => m.image && m.tag && modVerdict(m, mods!.port) === 'yes' && !mods!.installed.some(i => i.id === m.id))
    .sort((a, b) => (votes(b)?.yes ?? 0) - (votes(a)?.yes ?? 0) || b.likes - a.likes)
    .slice(0, 2);

  return (
    <div className="ov-insights">
      {ports.length > 0 && (
        <article className="ov-card" data-testid="ov-compat">
          <h3>{t('fitTitle')}</h3>
          <ul className="compat-list">
            {ports.map(p => (
              <li key={p.port} data-testid={`compat-${p.port}`}>
                <span>
                  <strong>{PORT_NAMES[p.port]}</strong>
                  <small>{[p.fps && t('perfRange', { low: p.fps.low, high: p.fps.high }), p.port === current && t('portsInUse')].filter(Boolean).join(' · ')}</small>
                </span>
                {p.score === null ? (
                  <small>{t('compatNone')}</small>
                ) : (
                  <>
                    <i className="compat-meter" aria-hidden="true">
                      <b style={{ width: `${p.score}%` }} />
                    </i>
                    <strong className="compat-score" aria-label={t('compatScore', { n: p.score })}>
                      {p.score}
                    </strong>
                  </>
                )}
              </li>
            ))}
          </ul>
          <small className="ov-note">{t('fitText')}</small>
        </article>
      )}
      {(next || tryMods.length > 0) && (
        <article className="ov-card" data-testid="ov-try">
          <h3>{t('tryTitle')}</h3>
          <ul className="try-list">
            {next && (
              <li>
                <button type="button" onClick={() => onNavigate('updates')} data-testid="try-port">
                  <span>
                    <strong>{PORT_NAMES[next.port]}</strong>
                    <small>{t('tryPort')}</small>
                  </span>
                </button>
              </li>
            )}
            {tryMods.map(m => (
              <li key={m.id}>
                <button type="button" onClick={() => onNavigate('mods')} data-testid="try-mod">
                  <img src={`vsmod://image/${encodeURIComponent(m.id)}`} alt="" loading="lazy" onError={e => e.currentTarget.remove()} />
                  <span>
                    <strong>{m.name}</strong>
                    <small>{t('tryMod', { yes: votes(m)!.yes, n: votes(m)!.n, port: PORT_NAMES[mods!.port!] })}</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </article>
      )}
    </div>
  );
}
