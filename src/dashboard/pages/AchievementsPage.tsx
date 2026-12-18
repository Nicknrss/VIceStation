import { useCallback, useEffect, useMemo, useState } from 'react';
import { ACHIEVEMENTS, ACHIEVEMENTS_BY_ID, ACHIEVEMENTS_TOTAL_G, type AchievementDef } from '../../../shared/achievements';
import { achievementDescription, achievementName } from '../../../shared/achievement-texts';
import type { AchievementsState } from '../../../shared/types';
import { api, errorMessage } from '../../api';
import { ACH_SOUND_KEY, AchievementToast, TrophyIcon } from '../../components/AchievementToast';
import { AchievementIcon } from '../../components/AchievementIcon';
import { useApp } from '../../state/AppContext';
import { askConfirm } from '../../components/ConfirmDialog';

type Filter = 'all' | 'unlocked' | 'locked';

/**
 * Conquistas locais do GTA VI: lista completa (55, 1.000 G), desbloqueio marcado pelo jogador,
 * a Mítica automática e a notificação animada. Nada sai do PC.
 */
export function AchievementsPage() {
  const { t, locale } = useApp();
  const [state, setState] = useState<AchievementsState | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [toasts, setToasts] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sound, setSound] = useState(() => localStorage.getItem(ACH_SOUND_KEY) !== 'off');
  const [sort, setSort] = useState<SortMode>(() => {
    const v = localStorage.getItem(ACH_SORT_KEY);
    return v === 'oldest' || v === 'list' ? v : 'recent';
  });
  /**
   * Desbloqueios que valem para a ORDEM da lista: os de quando a página abriu ou o filtro mudou. Uma conquista
   * marcada agora fica no mesmo lugar; se pulasse para o topo, a rolagem do navegador iria atrás dela e a
   * página subiria a cada clique.
   */
  const [sortBase, setSortBase] = useState<AchievementsState['unlocked'] | null>(null);

  useEffect(() => {
    // Lê o play.log ao abrir a página (pega o que o jogo reportou desde a última leitura).
    api.scanAchievements().then(setState, e => setError(errorMessage(e)));
    return api.onAchievementsDetected(r => setState(r.state));
  }, []);

  const unlocked = state?.unlocked ?? {};
  useEffect(() => {
    if (state && !sortBase) setSortBase(state.unlocked);
  }, [state, sortBase]);
  const changeFilter = (f: Filter) => {
    setFilter(f);
    setSortBase(unlocked);
  };
  const earnedG = ACHIEVEMENTS.reduce((sum, a) => sum + (unlocked[a.id] ? a.gamerscore : 0), 0);
  const count = ACHIEVEMENTS.filter(a => unlocked[a.id]).length;
  const pct = Math.round((earnedG / ACHIEVEMENTS_TOTAL_G) * 100);

  // Nº de cada conquista na ordem em que foi desbloqueada (1 = a primeira de todas).
  const ordinals = useMemo(() => unlockOrder(unlocked), [unlocked]);
  const first = ordinals.order[0];
  const latest = ordinals.order[ordinals.order.length - 1];
  const when = (at: string) => new Date(at).toLocaleString(locale, { dateStyle: 'long', timeStyle: 'short' });
  const changeSort = (m: SortMode) => {
    setSort(m);
    setSortBase(unlocked);
    localStorage.setItem(ACH_SORT_KEY, m);
  };

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ACHIEVEMENTS.filter(a => {
      const isUnlocked = !!unlocked[a.id];
      if (filter === 'unlocked' && !isUnlocked) return false;
      if (filter === 'locked' && isUnlocked) return false;
      if (!q) return true;
      const visible = !a.hidden || isUnlocked || revealed.has(a.id);
      return a.name.toLowerCase().includes(q) || achievementName(a.id, a.name, locale).toLowerCase().includes(q) || (visible && (a.description.toLowerCase().includes(q) || achievementDescription(a.id, a.description, locale).toLowerCase().includes(q)));
    }).sort((a, b) => {
      const order = unlockOrder(sortBase ?? unlocked).rank;
      const ra = order.get(a.id);
      const rb = order.get(b.id);
      // Ordem em que pegou: desbloqueadas da primeira à última, depois as que faltam na ordem da lista.
      if (sort === 'oldest') {
        if (ra !== undefined && rb !== undefined) return ra - rb;
        if (ra !== undefined || rb !== undefined) return ra !== undefined ? -1 : 1;
        return 0;
      }
      // As outras duas: Mítica primeiro.
      if (a.mythic !== b.mythic) return a.mythic ? -1 : 1;
      if (sort === 'list') return 0;
      // Mais recentes: desbloqueadas da última à primeira, depois a ordem da lista.
      if (ra !== undefined && rb !== undefined) return rb - ra;
      if (ra !== undefined || rb !== undefined) return ra !== undefined ? -1 : 1;
      return 0;
    });
  }, [filter, query, unlocked, revealed, locale, sortBase, sort]);

  const clearToasts = useCallback(() => setToasts([]), []);

  async function unlock(a: AchievementDef) {
    setBusy(a.id);
    setError(null);
    try {
      const r = await api.unlockAchievement(a.id);
      if (!r.ok || !r.data) throw new Error(r.error);
      setState(r.data.state);
      if (r.data.newly.length) setToasts(r.data.newly);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function relock(a: AchievementDef) {
    if (!(await askConfirm(t('achRelockConfirm', { name: achievementName(a.id, a.name, locale) })))) return;
    setBusy(a.id);
    setError(null);
    try {
      const r = await api.lockAchievement(a.id);
      if (!r.ok || !r.data) throw new Error(r.error);
      setState(r.data);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function assign(xboxId: string, id: string) {
    setBusy(xboxId);
    setError(null);
    try {
      const r = await api.assignAchievement(xboxId, id);
      if (!r.ok || !r.data) throw new Error(r.error);
      setState(r.data.state);
      if (r.data.newly.length) setToasts(r.data.newly);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function dismiss(xboxId: string) {
    setBusy(xboxId);
    setError(null);
    try {
      const r = await api.dismissAchievement(xboxId);
      if (!r.ok || !r.data) throw new Error(r.error);
      setState(r.data);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  function toggleSound() {
    const next = !sound;
    localStorage.setItem(ACH_SOUND_KEY, next ? 'on' : 'off');
    setSound(next);
  }

  return (
    <>
      <article className="settings-card ach-summary" data-testid="ach-summary">
        <div className="ach-summary-top">
          <div className="ach-summary-badge" aria-hidden="true">
            <TrophyIcon size={34} />
          </div>
          <div>
            <div className="eyebrow">Grand Theft Auto VI</div>
            <div className="ach-score" data-testid="ach-score">
              <strong>{earnedG}</strong> / {ACHIEVEMENTS_TOTAL_G} G
            </div>
            <div className="ach-count" data-testid="ach-count">
              {t('achCount', { n: count, total: ACHIEVEMENTS.length })}
            </div>
          </div>
          <div className="ach-pct">{pct}%</div>
        </div>
        <div className="ach-bar" aria-hidden="true">
          <span style={{ width: `${pct}%` }} />
        </div>
        {first && latest && (
          <div className="ach-timeline" data-testid="ach-timeline">
            <div data-testid="ach-first">
              <span className="eyebrow">{t('achFirst')}</span>
              <strong>{achievementName(first.id, ACHIEVEMENTS_BY_ID.get(first.id)!.name, locale)}</strong>
              <span>{when(first.at)}</span>
            </div>
            {latest.id !== first.id && (
              <div data-testid="ach-latest">
                <span className="eyebrow">{t('achLatest')}</span>
                <strong>{achievementName(latest.id, ACHIEVEMENTS_BY_ID.get(latest.id)!.name, locale)}</strong>
                <span>{when(latest.at)}</span>
              </div>
            )}
          </div>
        )}
        <p className="muted-note">{t('achHowText')}</p>
        <p className="muted-note" data-testid="ach-auto-status">
          {t('achAutoStatus', { n: Object.values(state?.unlocked ?? {}).filter(u => u.source === 'auto').length })}
        </p>
        {state?.corrupt && <div className="error-text">{t('achCorrupt')}</div>}
        {error && <div className="error-text" data-testid="ach-error">{error}</div>}
      </article>

      {state && state.pending.length > 0 && (
        <article className="settings-card ach-pending" data-testid="ach-pending">
          <h2>{t('achPendingTitle')}</h2>
          <p>{t('achPendingText')}</p>
          {state.pending.map(p => (
            <PendingRow key={p.xboxId} xboxId={p.xboxId} at={p.at} state={state} busy={busy === p.xboxId} onAssign={id => void assign(p.xboxId, id)} onDismiss={() => void dismiss(p.xboxId)} />
          ))}
        </article>
      )}

      <div className="ach-toolbar">
        <div className="segmented" role="tablist">
          {(['all', 'unlocked', 'locked'] as Filter[]).map(f => (
            <button key={f} className={filter === f ? 'active' : ''} onClick={() => changeFilter(f)} data-testid={`ach-filter-${f}`}>
              {t(f === 'all' ? 'achFilterAll' : f === 'unlocked' ? 'achFilterUnlocked' : 'achFilterLocked')}
            </button>
          ))}
        </div>
        <input className="text-input" type="search" placeholder={t('achSearch')} value={query} onChange={e => setQuery(e.target.value)} data-testid="ach-search" />
        <div className="segmented ach-sort" role="group" aria-label={t('achSortLabel')} data-testid="ach-sort" data-value={sort}>
          {(['recent', 'oldest', 'list'] as SortMode[]).map(m => (
            <button key={m} className={sort === m ? 'active' : ''} aria-pressed={sort === m} onClick={() => changeSort(m)} data-testid={`ach-sort-${m}`}>
              {t(m === 'recent' ? 'achSortRecent' : m === 'oldest' ? 'achSortOldest' : 'achSortList')}
            </button>
          ))}
        </div>
        <label className="check-row">
          <input type="checkbox" checked={sound} onChange={toggleSound} data-testid="ach-sound" />
          {t('achSound')}
        </label>
      </div>

      <ul className="ach-list" data-testid="ach-list">
        {list.map(a => {
          const u = unlocked[a.id];
          const secret = a.hidden && !u && !revealed.has(a.id);
          return (
            <li key={a.id} className={`ach-item${u ? ' unlocked' : ''}${a.mythic ? ' mythic' : ''}`} data-testid={`ach-${a.id}`} data-unlocked={!!u}>
              <div className="ach-icon" aria-hidden="true">
                {secret ? '?' : <AchievementIcon id={a.id} size={46} locked={!unlocked[a.id]} />}
              </div>
              <div className="ach-body">
                <div className="ach-name">
                  {secret ? t('achSecret') : achievementName(a.id, a.name, locale)}
                  {a.mythic && <span className="ach-tag">{t('achMythic')}</span>}
                </div>
                <div className="ach-desc">{secret ? t('achSecretHint') : achievementDescription(a.id, a.description, locale)}</div>
                {u && (
                  <div className="ach-date">
                    <span className="ach-rank" title={t('achOrdinal', { n: ordinals.rank.get(a.id)! })} data-testid={`ach-rank-${a.id}`}>
                      #{ordinals.rank.get(a.id)}
                    </span>
                    {t('achUnlockedOn', { date: when(u.at) })}
                    {u.source === 'auto' && (
                      <span className="ach-tag auto" data-testid={`ach-auto-${a.id}`}>
                        {t('achAutoTag')}
                      </span>
                    )}
                    {u.source === 'inferred' && (
                      <span className="ach-tag inferred" data-testid={`ach-inferred-${a.id}`}>
                        {t('achInferredTag')}
                      </span>
                    )}
                  </div>
                )}
                {a.mythic && !u && <div className="ach-date">{t('achMythicHint')}</div>}
              </div>
              <div className="ach-side">
                {a.gamerscore > 0 && <span className="ach-g">{a.gamerscore} G</span>}
                {secret && (
                  <button className="button secondary small" onClick={() => setRevealed(new Set(revealed).add(a.id))} data-testid={`ach-reveal-${a.id}`}>
                    {t('achReveal')}
                  </button>
                )}
                {!a.mythic && !u && (
                  <button className="button primary small" disabled={busy === a.id} onClick={() => void unlock(a)} data-testid={`ach-unlock-${a.id}`}>
                    {t('achUnlock')}
                  </button>
                )}
                {u && (
                  <button className="button text small" disabled={busy === a.id} onClick={() => void relock(a)} data-testid={`ach-relock-${a.id}`}>
                    {t('achRelock')}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="muted-note">{t('achSourceNote')}</p>

      {toasts.length > 0 && <AchievementToast queue={toasts} onDone={clearToasts} />}
    </>
  );
}

type SortMode = 'recent' | 'oldest' | 'list';
const ACH_SORT_KEY = 'vicestation.achievementSort';
const LIST_INDEX = new Map(ACHIEVEMENTS.map((a, i) => [a.id, i]));

/**
 * Ordem em que as conquistas foram desbloqueadas: pela data e, na mesma data (várias lidas do mesmo save), pela
 * ordem da lista. A Mítica, que vem junto com a última, fica sempre depois das outras da mesma data.
 */
function unlockOrder(unlocked: AchievementsState['unlocked']): { order: { id: string; at: string }[]; rank: Map<string, number> } {
  const order = Object.entries(unlocked)
    .filter(([id]) => LIST_INDEX.has(id))
    .map(([id, u]) => ({ id, at: u.at }))
    .sort((a, b) => {
      const d = Date.parse(a.at) - Date.parse(b.at);
      if (d) return d;
      const ma = ACHIEVEMENTS_BY_ID.get(a.id)?.mythic ? 1 : 0;
      const mb = ACHIEVEMENTS_BY_ID.get(b.id)?.mythic ? 1 : 0;
      if (ma !== mb) return ma - mb;
      return LIST_INDEX.get(a.id)! - LIST_INDEX.get(b.id)!;
    });
  return { order, rank: new Map(order.map((x, i) => [x.id, i + 1])) };
}

/** Uma conquista que o jogo reportou por número: o jogador escolhe qual é, uma vez só. */
function PendingRow(props: { xboxId: string; at: string; state: AchievementsState; busy: boolean; onAssign(id: string): void; onDismiss(): void }) {
  const { t, locale } = useApp();
  const [choice, setChoice] = useState('');
  const taken = new Set(Object.values(props.state.xboxIds));
  // Só as que ainda não têm número; desbloqueadas à mão também podem ganhar o número.
  const options = ACHIEVEMENTS.filter(a => !a.mythic && !taken.has(a.id));
  return (
    <div className="ach-pending-row" data-testid={`ach-pending-${props.xboxId}`}>
      <div>
        <strong>{t('achPendingItem', { n: props.xboxId })}</strong>
        <div className="muted-note">{new Date(props.at).toLocaleString(locale)}</div>
      </div>
      <select className="select-control" value={choice} onChange={e => setChoice(e.target.value)} data-testid={`ach-pending-select-${props.xboxId}`}>
        <option value="">{t('achPendingChoose')}</option>
        {options.map(a => (
          <option key={a.id} value={a.id}>
            {achievementName(a.id, a.name, locale)} ({a.gamerscore} G){props.state.unlocked[a.id] ? ' ✓' : ''}
          </option>
        ))}
      </select>
      <button className="button primary small" disabled={!choice || props.busy} onClick={() => props.onAssign(choice)} data-testid={`ach-pending-assign-${props.xboxId}`}>
        {t('achPendingConfirm')}
      </button>
      <button className="button text small" disabled={props.busy} onClick={props.onDismiss} data-testid={`ach-pending-dismiss-${props.xboxId}`}>
        {t('achPendingDismiss')}
      </button>
    </div>
  );
}
