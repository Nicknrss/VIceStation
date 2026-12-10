/**
 * Ajuste automático ao fechar o jogo (opcional): o interruptor na aba Recomendado e o aviso que
 * aparece em qualquer página quando o VIceStation mudou a configuração, com "Desfazer".
 */
import { useEffect, useState } from 'react';
import type { AutoTuneEntry, AutoTuneState } from '../../shared/types';
import { api, errorMessage } from '../api';
import { useApp } from '../state/AppContext';
import { useGameStatus } from '../state/useGame';
import type { StringKey } from '../i18n';

function summary(e: AutoTuneEntry, t: ReturnType<typeof useApp>['t'], locale: string) {
  const parts = [t('autoTuneDone', { n: e.changes.length })];
  if (e.fps !== null) parts.push(t('autoTuneMeasured', { fps: e.fps.toLocaleString(locale), busy: e.busy ?? '?' }));
  if (e.tier) parts.push(t('recTier', { tier: t(`recTier_${e.tier}` as StringKey) }));
  return parts.join(' ');
}

function useUndo(onDone: (s: AutoTuneState) => void) {
  const { t, setSettings } = useApp();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function undo() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api.undoAutoTune();
      if (r.ok && r.data) {
        onDone(r.data);
        setSettings(await api.getSettings());
        setMsg({ ok: true, text: t('autoTuneUndone') });
      } else setMsg({ ok: false, text: r.error ?? '' });
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }
  return { msg, busy, undo };
}

/** Interruptor e último ajuste, na aba Recomendado. */
export function AutoTuneSettings() {
  const { t, locale, settings, update } = useApp();
  const running = !!useGameStatus()?.running;
  const [state, setState] = useState<AutoTuneState | null>(null);
  const { msg, busy, undo } = useUndo(setState);
  useEffect(() => {
    void api.getAutoTune().then(setState);
    return api.onAutoTuneApplied(e => setState(s => ({ lastShift: s?.lastShift ?? null, last: e })));
  }, []);
  const last = state?.last;
  return (
    <div className="rec-autotune" data-testid="autotune">
      <label className="check-row">
        <input type="checkbox" checked={settings.autoTune} onChange={e => void update({ autoTune: e.target.checked })} data-testid="autotune-toggle" />
        <span>
          <strong>{t('autoTuneTitle')}</strong>
          <small>{t('autoTuneHint')}</small>
        </span>
      </label>
      {last && (
        <div className="muted-note" data-testid="autotune-last">
          {t('autoTuneLast', { when: new Date(last.at).toLocaleString(locale) })} {summary(last, t, locale)} {last.undone && <b>{t('autoTuneWasUndone')}</b>}
          {!last.undone && (
            <button className="button text small" disabled={busy || running} onClick={() => void undo()} data-testid="autotune-undo">
              {t('autoTuneUndo')}
            </button>
          )}
        </div>
      )}
      {msg && <div className={`inline-result ${msg.ok ? 'ok' : 'error'}`}>{msg.text}</div>}
    </div>
  );
}

/** Aviso em qualquer página logo depois de um ajuste automático. */
export function AutoTuneBanner({ onDetails }: { onDetails(): void }) {
  const { t, locale } = useApp();
  const [entry, setEntry] = useState<AutoTuneEntry | null>(null);
  const { msg, busy, undo } = useUndo(s => setEntry(s.last));
  useEffect(() => api.onAutoTuneApplied(setEntry), []);
  if (!entry) return null;
  return (
    <div className="autotune-banner" role="status" data-testid="autotune-banner">
      <div>
        <strong>{t('autoTuneBannerTitle')}</strong>
        <span>{msg ? msg.text : summary(entry, t, locale)}</span>
      </div>
      <div className="button-row">
        {!entry.undone && (
          <button className="button secondary small" disabled={busy} onClick={() => void undo()} data-testid="autotune-banner-undo">
            {t('autoTuneUndo')}
          </button>
        )}
        <button className="button text small" onClick={onDetails}>
          {t('autoTuneDetails')}
        </button>
        <button className="button text small" onClick={() => setEntry(null)} data-testid="autotune-banner-close">
          {t('autoTuneClose')}
        </button>
      </div>
    </div>
  );
}
