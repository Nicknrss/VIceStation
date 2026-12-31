import { useEffect, useRef, useState } from 'react';
import { PORT_NAMES } from '../../shared/types';
import { api } from '../api';
import { useApp } from '../state/AppContext';
import { formatDuration, useGameStatus } from '../state/useGame';
import { LogoMark } from './Logo';

/**
 * O preparo dos shaders, com a cara do VIceStation: cobre a janela até o jogo poder abrir. Dá para escondê-lo e seguir usando
 * o VIceStation; o botão Jogar mostra o andamento e o traz de volta.
 */
export function PrepScreen({ art }: { art: string | null }) {
  const { t, settings } = useApp();
  const status = useGameStatus();
  const prep = status?.preparing ?? null;
  const [hidden, setHidden] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [now, setNow] = useState(Date.now());
  const active = !!prep;
  const first = useRef<{ step: number; at: number; done: number } | null>(null);
  const main = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setHidden(false);
    setStopping(false);
    first.current = null;
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);
  useEffect(() => {
    const show = () => setHidden(false);
    window.addEventListener('vs-prep-show', show);
    return () => window.removeEventListener('vs-prep-show', show);
  }, []);
  useEffect(() => {
    if (active && !hidden) main.current?.focus();
  }, [active, hidden]);

  if (!prep) return null;
  if (prep.done !== null && first.current?.step !== prep.step) first.current = { step: prep.step, at: Date.now(), done: prep.done };
  if (hidden) return null;

  const pct = prep.done === null ? null : Math.floor(prep.done * 100);
  const since = first.current;
  // O tempo que falta nesta etapa, pelo ritmo dela. Só depois de medir um pouco: antes disso o número pularia.
  const made = since && prep.done !== null ? prep.done - since.done : 0;
  const spent = since ? now - since.at : 0;
  const left = made > 0.02 && spent > 10_000 && prep.done !== null ? Math.round(((1 - prep.done) * spent) / made / 1000) : null;
  const elapsed = prep.startedAt ? Math.max(0, Math.round((now - Date.parse(prep.startedAt)) / 1000)) : 0;
  const port = settings.larpPort ? PORT_NAMES[settings.larpPort] : null;

  async function stop(how: 'skip' | 'cancel') {
    setStopping(true);
    // O motor que prepara ao abrir já é o próprio jogo: cancelar é fechá-lo.
    if (how === 'cancel' && status?.running) await api.stopGame();
    else await api.stopPreparing(how);
  }

  return (
    <div className="prep-screen" role="dialog" aria-modal="true" aria-labelledby="prep-title" data-testid="prep-screen" onKeyDown={e => e.key === 'Escape' && setHidden(true)}>
      {art && <div className="prep-art" style={{ backgroundImage: `url("${art}")` }} aria-hidden="true" />}
      <div className="prep-body">
        <LogoMark size={44} />
        <h2 id="prep-title">{t(prep.ask ? 'prepAskTitle' : 'prepTitle')}</h2>
        <p className="prep-port">
          {port}
          {prep.steps > 1 && <span> {t('prepStep', { step: prep.step, steps: prep.steps })}</span>}
        </p>
        {!prep.ask && <><div className="prep-count" data-testid="prep-pct">
          {pct === null ? '…' : `${pct}%`}
        </div>
        <div className={`progress-track big${pct === null ? ' indeterminate' : ''}`} role="progressbar" aria-labelledby="prep-title" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct ?? undefined}>
          <i style={{ width: pct === null ? '35%' : `${pct}%` }} />
        </div>
        <p className="prep-time">
          <span>{t('prepElapsed', { time: formatDuration(elapsed) })}</span>
          {left !== null && <span data-testid="prep-left">{t('prepLeft', { time: formatDuration(left > 90 ? Math.ceil(left / 60) * 60 : left) })}</span>}
        </p>
        </>}
        {prep.ask ? <p data-testid="prep-ask-text">{t('prepAskText')}</p> : <p>
          <strong>{t(prep.play ? 'prepPlayAfter' : 'prepOnly')}</strong> {t('prepWhy')}
        </p>}
        <div className="button-row">
          {prep.ask ? (
            <button ref={main} className="button primary" disabled={stopping} onClick={() => void stop('skip')} data-testid="prep-open">
              {t('prepAskGo')}
            </button>
          ) : (
            <button ref={main} className="button primary" onClick={() => setHidden(true)} data-testid="prep-hide">
              {t('prepHide')}
            </button>
          )}
          {prep.canSkip && (
            <button className="button secondary" disabled={stopping} onClick={() => void stop('skip')} data-testid="prep-skip">
              {t('prepSkipPlay')}
            </button>
          )}
          <button className="button secondary" disabled={stopping} onClick={() => void stop('cancel')} data-testid="prep-cancel">
            {t('cancel')}
          </button>
        </div>
        <small>{t('prepKept')}</small>
      </div>
    </div>
  );
}
