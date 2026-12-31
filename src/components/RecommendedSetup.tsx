import { isHybrid } from '../../shared/gpu';
import { useEffect, useRef, useState } from 'react';
import type { Recommendation, RecommendationsInfo } from '../../shared/types';
import { api, errorMessage } from '../api';
import { choiceLabel, settingLabel } from '../i18n/larpSettings';
import type { StringKey } from '../i18n';
import { AutoTuneSettings } from './AutoTune';
import { useApp } from '../state/AppContext';
import { useGameStatus } from '../state/useGame';

const id = (r: Recommendation) => `${r.target}:${r.key}`;

/**
 * "Melhor configuração para este PC": o main process calcula a partir da placa, da VRAM, da RAM e da
 * tela; aqui o usuário vê o valor atual, o recomendado e o motivo, e escolhe o que aplicar.
 */
export function RecommendedSetup({ onApplied, embedded = false, onInfo }: { onApplied?(): void; /** Dentro de outro cartão: já calculado e sem título. */ embedded?: boolean; onInfo?(info: RecommendationsInfo): void }) {
  const { t, locale, settings, setSettings } = useApp();
  const status = useGameStatus();
  const running = !!status?.running;
  const [info, setInfo] = useState<RecommendationsInfo | null>(null);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  function show(data: RecommendationsInfo) {
    setInfo(data);
    onInfo?.(data);
    setChosen(new Set(data.items.filter(i => !i.done).map(id)));
  }

  async function detect() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api.getRecommendations();
      if (r.ok && r.data) show(r.data);
      else setMsg({ ok: false, text: r.error ?? '' });
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }

  const asked = useRef(false);
  useEffect(() => {
    if (!embedded || asked.current) return;
    asked.current = true;
    void detect();
  });

  async function undo() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api.undoRecommendations();
      if (r.ok && r.data) {
        show(r.data);
        setSettings(await api.getSettings());
        setMsg({ ok: true, text: t('tuneUndone') });
        onApplied?.();
      } else setMsg({ ok: false, text: r.error ?? '' });
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }

  async function apply() {
    setBusy(true);
    setMsg(null);
    try {
      const n = chosen.size;
      const r = await api.applyRecommendations([...chosen]);
      if (r.ok && r.data) {
        show(r.data);
        setSettings(await api.getSettings());
        setMsg({ ok: true, text: t('recApplied', { n }) });
        onApplied?.();
      } else setMsg({ ok: false, text: r.error ?? '' });
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }

  const name = (r: Recommendation) =>
    r.target === 'settings' ? settingLabel(r.key, locale) : r.target === 'profile' ? t('profileLabel') : `${r.key} (options.ini)`;
  const val = (r: Recommendation, v: string) =>
    r.target === 'settings' ? (v === 'default' ? t('gsDefault') : choiceLabel(r.key, v, locale)) : r.target === 'profile' ? (v === 'series-s' ? 'Series S' : 'Series X') : v === 'default' ? t('gsDefault') : r.key === 'frame_rate' ? `${v} FPS` : `${v} MB`;
  const pending = info?.items.filter(i => !i.done) ?? [];
  const basic = info?.items.filter(i => !i.advanced) ?? [];
  const advanced = info?.items.filter(i => i.advanced) ?? [];
  const advPending = advanced.filter(i => !i.done && !chosen.has(id(i)));
  const advChosen = advanced.filter(i => !i.done && chosen.has(id(i)));
  const advDone = advanced.filter(i => i.done).length;
  const row = (r: Recommendation) => (
    <label key={id(r)} className={`gs-row rec-row${r.done ? ' done' : ''}`} data-testid={`rec-${r.key}`}>
      <div className="gs-text">
        <strong>{name(r)}</strong>
        <small>{t(`rec_${r.reason}` as StringKey, r.vars)}</small>
        <span className="gs-meta">
          {r.done ? (
            <b className="ok-text">{t('recAlready', { value: val(r, r.value) })}</b>
          ) : (
            <>
              {val(r, r.current)} → <b>{val(r, r.value)}</b>
            </>
          )}
        </span>
      </div>
      {!r.done && (
        <input
          type="checkbox"
          checked={chosen.has(id(r))}
          disabled={busy || running}
          onChange={e =>
            setChosen(s => {
              const n = new Set(s);
              if (e.target.checked) n.add(id(r));
              else n.delete(id(r));
              return n;
            })
          }
        />
      )}
    </label>
  );
  const input = info?.input;

  return (
    <article className={embedded ? 'rec-embedded' : 'settings-card'} data-testid="rec-card">
      {!embedded && <h2>{t('recTitle')}</h2>}
      {!embedded && <p className="muted-note">{t('recText')}</p>}
      {input && (
        <p className="path-line" data-testid="rec-machine">
          {[
            input.gpuName ?? t('recNoGpu'),
            input.vramGB !== null ? `${input.vramGB} GB VRAM` : null,
            input.ramGB !== null ? `${input.ramGB} GB RAM` : null,
            input.display ? `${input.display.width}×${input.display.height}` : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      )}
      {isHybrid(settings.systemInfo?.gpuDetails) && input?.gpuName && (
        <p className="muted-note" data-testid="rec-hybrid">
          {t('recHybrid', { gpu: input.gpuName })}
        </p>
      )}
      {info?.tier && (
        <div className="rec-tier" data-testid="rec-tier" data-tier={info.tier}>
          <strong>{t('recTier', { tier: t(`recTier_${info.tier}` as StringKey) })}</strong>
          {input?.perf ? (
            <span data-testid="rec-perf">{t('recPerf', { fps: input.perf.fps.toLocaleString(locale), busy: input.perf.busy })}</span>
          ) : (
            <span>{t('recNoPerf')}</span>
          )}
          {info.tierShift && <b className="warn-text">{t(info.tierShift === 'down' ? 'recShiftDown' : 'recShiftUp')}</b>}
          <small>{t('recTarget')}</small>
        </div>
      )}
      <AutoTuneSettings />
      {basic.length > 0 && (
        <div className="gs-list" data-testid="rec-list">
          {basic.map(row)}
        </div>
      )}
      {advanced.length > 0 && (
        <div className="rec-advanced" data-testid="rec-advanced">
          <h3>{t('recAdvTitle')}</h3>
          <p className="muted-note">{t('recAdvText')}</p>
          <div className="button-row">
            {advPending.length > 0 && (
              <button
                className="button secondary small"
                disabled={busy || running}
                onClick={() => setChosen(s => new Set([...s, ...advPending.map(id)]))}
                data-testid="rec-adv-all"
              >
                {t('recAdvAll', { n: advPending.length })}
              </button>
            )}
            {advChosen.length > 0 && (
              <button
                className="button text small"
                disabled={busy || running}
                onClick={() => setChosen(s => new Set([...s].filter(k => !advChosen.some(i => id(i) === k))))}
                data-testid="rec-adv-none"
              >
                {t('recAdvNone')}
              </button>
            )}
          </div>
          <details className="rec-adv-details" data-testid="rec-adv-details">
            <summary>{t('recAdvShow', { n: advanced.length, done: advDone })}</summary>
            <div className="gs-list">{advanced.map(row)}</div>
          </details>
        </div>
      )}
      {info && info.items.length === 0 && <p className="muted-note">{t('recNothing')}</p>}
      {info && basic.length > 0 && basic.every(i => i.done) && <div className="inline-result ok" data-testid="rec-all-done">{t('recAllDone')}</div>}
      {running && <div className="inline-result error">{t('gameRunningBlock')}</div>}
      {msg && (
        <div className={`inline-result ${msg.ok ? 'ok' : 'error'}`} data-testid="rec-result">
          {msg.text}
        </div>
      )}
      <div className="button-row">
        <button className={`button ${info ? 'secondary' : 'primary'}`} disabled={busy} onClick={() => void detect()} data-testid="rec-detect">
          {info ? t('recDetectAgain') : t('recDetect')}
        </button>
        {pending.length > 0 && (
          <button className="button primary" disabled={busy || running || chosen.size === 0} onClick={() => void apply()} data-testid="rec-apply">
            {t('recApply', { n: chosen.size })}
          </button>
        )}
        {info?.canUndo && (
          <button className="button text" disabled={busy || running} onClick={() => void undo()} data-testid="rec-undo">
            {t('tuneUndo')}
          </button>
        )}
      </div>
      {info && <p className="muted-note">{t('recNote')}</p>}
    </article>
  );
}
