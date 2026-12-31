import { useEffect, useState } from 'react';
import { ACHIEVEMENTS } from '../../shared/achievements';
import { achievementName } from '../../shared/achievement-texts';
import type { AchievementsState } from '../../shared/types';
import { api, errorMessage } from '../api';
import { useApp } from '../state/AppContext';

/** Conquistas que o jogo informou só por número: o jogador diz qual é cada uma, uma vez só. Sem nenhuma, não aparece. */
export function AchPending({ onChange, onNewly }: { onChange(pending: number): void; onNewly(ids: string[]): void }) {
  const { t } = useApp();
  const [state, setState] = useState<AchievementsState | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    // Lê o que o jogo informou desde a última vez.
    api.scanAchievements().then(setState, e => setError(errorMessage(e)));
    return api.onAchievementsDetected(r => setState(r.state));
  }, []);
  const pending = state?.pending.length;
  useEffect(() => {
    if (pending !== undefined) onChange(pending);
  }, [pending, onChange]);
  async function run(job: () => Promise<{ ok: boolean; error?: string; state?: AchievementsState; newly?: string[] }>) {
    setError(null);
    try {
      const r = await job();
      if (!r.ok || !r.state) throw new Error(r.error);
      setState(r.state);
      if (r.newly?.length) onNewly(r.newly);
    } catch (e) {
      setError(errorMessage(e));
    }
  }
  if (!state?.pending.length && !state?.corrupt && !error) return null;
  return (
    <article className="settings-card ach-pending" data-testid="ach-pending">
      {state?.corrupt && <div className="error-text">{t('achCorrupt')}</div>}
      {error && <div className="error-text" data-testid="ach-error">{error}</div>}
      {!!state?.pending.length && (
        <>
          <h2>{t('achPendingTitle')}</h2>
          <p>{t('achPendingText')}</p>
          {state.pending.map(p => (
            <Row
              key={p.xboxId}
              xboxId={p.xboxId}
              at={p.at}
              state={state}
              onAssign={id => run(() => api.assignAchievement(p.xboxId, id).then(r => ({ ...r, ...r.data })))}
              onDismiss={() => run(() => api.dismissAchievement(p.xboxId).then(r => ({ ...r, state: r.data })))}
            />
          ))}
        </>
      )}
    </article>
  );
}

function Row(props: { xboxId: string; at: string; state: AchievementsState; onAssign(id: string): Promise<void>; onDismiss(): Promise<void> }) {
  const { t, locale } = useApp();
  const [choice, setChoice] = useState('');
  const [busy, setBusy] = useState(false);
  const taken = new Set(Object.values(props.state.xboxIds));
  // Só as que ainda não têm número; desbloqueadas à mão também podem ganhar o número.
  const options = ACHIEVEMENTS.filter(a => !a.mythic && !taken.has(a.id));
  const act = (job: () => Promise<void>) => {
    setBusy(true);
    void job().finally(() => setBusy(false));
  };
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
      <button className="button primary small" disabled={!choice || busy} onClick={() => act(() => props.onAssign(choice))} data-testid={`ach-pending-assign-${props.xboxId}`}>
        {t('achPendingConfirm')}
      </button>
      <button className="button text small" disabled={busy} onClick={() => act(props.onDismiss)} data-testid={`ach-pending-dismiss-${props.xboxId}`}>
        {t('achPendingDismiss')}
      </button>
    </div>
  );
}
