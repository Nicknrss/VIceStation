import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { bestPort } from '../../shared/gpu';
import { PORT_NAMES, type RecommendationsInfo, type ShaderStatus } from '../../shared/types';
import { api, errorMessage } from '../api';
import { useApp } from '../state/AppContext';
import { useGameStatus } from '../state/useGame';
import { RecommendedSetup } from './RecommendedSetup';

function useShaderStatus() {
  const { settings } = useApp();
  const status = useGameStatus();
  const [shaders, setShaders] = useState<ShaderStatus | null>(null);
  const busy = !!status?.preparing;
  useEffect(() => {
    if (!busy) void api.getShaderStatus().then(setShaders, () => setShaders(null));
  }, [settings.larpDir, settings.gameExePath, settings.profile, busy, status?.running]);
  return shaders;
}

/** "Deixar pronto para este PC": gráficos, shaders, Windows e port num lugar só. Nada muda sem um clique. */
export function TunePc({ issues, onUpdates }: { issues: number | null; onUpdates(): void }) {
  const { t, settings, update } = useApp();
  const status = useGameStatus();
  const shaders = useShaderStatus();
  const [rec, setRec] = useState<RecommendationsInfo | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const onInfo = useCallback((i: RecommendationsInfo) => setRec(i), []);
  if (!settings.larpDir) return null;

  const pending = rec?.items.filter(i => !i.done).length ?? null;
  const best = bestPort(settings.systemInfo?.gpuDetails, settings.larpBuildVendor);
  const other = best && settings.larpPort && best.port !== settings.larpPort ? best.port : null;

  async function prepare() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api.prepareNow();
      setMsg({ ok: r.ok, text: r.message });
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }

  const row = (id: string, title: string, ok: boolean, text: string, action?: ReactNode, more?: ReactNode) => (
    <li data-testid={`tune-${id}`} data-ok={ok}>
      <div className="tune-row">
        <span className={`tune-mark${ok ? ' ok' : ''}`} aria-hidden="true">
          {ok ? '✓' : ''}
        </span>
        <div className="tune-text">
          <strong>{title}</strong>
          <span>{text}</span>
        </div>
        {action}
      </div>
      {more}
    </li>
  );

  return (
    <article className="settings-card" data-testid="tune-card">
      <h2>{t('tuneTitle')}</h2>
      <p className="muted-note">{t('tuneText')}</p>
      <ul className="tune-list">
        {row(
          'graphics',
          t('tuneGfx'),
          pending === 0,
          pending === null ? '…' : pending ? t('tuneGfxN', { n: pending }) : t('tuneGfxOk'),
          undefined,
          <details data-testid="tune-graphics-more">
            <summary>{t('tuneGfxSee')}</summary>
            <RecommendedSetup embedded onInfo={onInfo} />
          </details>,
        )}
        {shaders &&
          row(
            'shaders',
            t('tuneSh'),
            shaders.how === 'before' && shaders.ready,
            shaders.how === 'before' ? t(shaders.ready ? 'tuneShReady' : 'tuneShTodo') : t(shaders.how === 'opening' ? 'tuneShOpening' : 'tuneShNo', { port: PORT_NAMES[shaders.port] }),
            shaders.how === 'before' && !shaders.ready && (
              <button className="button primary small" disabled={busy || !!status?.running || !!status?.preparing} onClick={() => void prepare()} data-testid="tune-prepare">
                {t('tuneShGo')}
              </button>
            ),
            <>
              {shaders.how === 'before' && shaders.port !== 'clancy' && (
                <label className="intro-toggle">
                  <input type="checkbox" checked={settings.prepareShaders} onChange={e => void update({ prepareShaders: e.target.checked })} data-testid="tune-prepare-auto" />
                  <span>
                    <strong>{t('tuneShAuto')}</strong>
                    <small>{t('tuneShAutoHint')}</small>
                  </span>
                </label>
              )}
              {msg && (
                <div className={`inline-result ${msg.ok ? 'ok' : 'error'}`} data-testid="tune-result">
                  {msg.text}
                </div>
              )}
            </>,
          )}
        {row(
          'pc',
          t('tunePc'),
          issues === 0,
          issues === null ? '…' : issues ? t('tunePcN', { n: issues }) : t('tunePcOk'),
          !!issues && (
            <button className="button secondary small" onClick={() => document.querySelector('[data-testid="ts-checks"]')?.scrollIntoView({ behavior: 'smooth' })} data-testid="tune-pc-see">
              {t('tuneSee')}
            </button>
          ),
        )}
        {other &&
          row(
            'port',
            t('tunePort'),
            false,
            t('tunePortBest', { port: PORT_NAMES[other] }),
            <button className="button secondary small" onClick={onUpdates} data-testid="tune-port-see">
              {t('tuneSee')}
            </button>,
          )}
      </ul>
    </article>
  );
}

/** Na Visão geral: só aparece quando há algo a fazer, e dá para dispensar. */
export function TuneNote({ onOpen }: { onOpen(): void }) {
  const { t, settings, update } = useApp();
  const status = useGameStatus();
  const shaders = useShaderStatus();
  const [n, setN] = useState(0);
  const off = settings.tuneHidden || !settings.larpDir;
  useEffect(() => {
    if (off) return;
    void api.getRecommendations().then(r => setN(r.data?.items.filter(i => !i.done).length ?? 0), () => setN(0));
  }, [off, settings.larpDir, settings.profile]);
  const todo = shaders?.how === 'before' && !shaders.ready;
  if (off || status?.running || status?.preparing || (!n && !todo)) return null;
  return (
    <div className="tune-note" data-testid="tune-note">
      <div>
        <strong>{t('tuneTitle')}</strong>
        <span>{[n ? t('tuneGfxN', { n }) : null, todo ? t('tuneShTodo') : null].filter(Boolean).join(' ')}</span>
      </div>
      <button className="button primary small" onClick={onOpen} data-testid="tune-note-open">
        {t('tuneSee')}
      </button>
      <button className="button text small" onClick={() => void update({ tuneHidden: true })} data-testid="tune-note-hide">
        {t('tuneHide')}
      </button>
    </div>
  );
}
