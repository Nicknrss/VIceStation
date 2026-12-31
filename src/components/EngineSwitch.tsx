import { useState } from 'react';
import { portEngines, RENDER_MODES, type RenderMode } from '../../shared/render-mode';
import { api, errorMessage } from '../api';
import { useApp } from '../state/AppContext';
import { useGameStatus, useLarpInfo, useRenderMode } from '../state/useGame';

/** Ao lado do Jogar: qual motor vai abrir (Nativo ou Legacy) e a troca num clique. Num port de um motor só, diz qual é e por que não há troca. */
export function EngineSwitch({ onOpenUpdates }: { onOpenUpdates(): void }) {
  const { t, setSettings } = useApp();
  const { info, refresh } = useLarpInfo();
  const [state, refreshMode] = useRenderMode(info);
  const running = !!useGameStatus()?.running;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const only = info?.build?.port ? portEngines(info.build.port) : 'both';
  if (info?.ok && !state && only !== 'both')
    return (
      <div className="engine-switch single" data-testid="engine-single" data-mode={only}>
        <span>{t('modeTitle')}</span>
        <strong>{t(only === 'native' ? 'enginesNative' : 'enginesLegacy')}</strong>
        <p>{t(only === 'native' ? 'engineOnlyNativeText' : 'engineOnlyLegacyText')}</p>
      </div>
    );
  if (!info?.ok || !state) return null;
  const name = (mode: RenderMode) => t(mode === 'native' ? 'modeNative' : 'modeLegacy');

  async function choose(mode: RenderMode) {
    if (busy || mode === state!.current) return;
    setBusy(true);
    setMessage(null);
    try {
      const r = await api.setRenderMode(mode);
      if (!r.ok || !r.data) return setMessage({ ok: false, text: r.error ?? '' });
      setSettings(await api.getSettings());
      // O outro motor é um pacote que ainda não foi baixado: a página Atualizações já abre com ele escolhido.
      if (r.data.needsInstall) return onOpenUpdates();
      void refresh();
      refreshMode();
      setMessage({ ok: true, text: `${t('modeSwitched', { mode: name(mode) })}${r.data.savesCopied ? ` ${t('modeSavesCopied')}` : ''}` });
    } catch (e) {
      setMessage({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="engine-switch" data-testid="engine-switch" data-mode={state.current}>
      <span id="engine-switch-label">{t('modeTitle')}</span>
      <div className="engine-options" role="radiogroup" aria-labelledby="engine-switch-label">
        {RENDER_MODES.map(mode => {
          const option = state.options.find(o => o.mode === mode);
          const current = state.current === mode;
          return (
            <button key={mode} type="button" role="radio" aria-checked={current} className={current ? 'active' : ''} disabled={!current && (running || busy || !!option?.block)} onClick={() => void choose(mode)} data-testid={`engine-${mode}`}>
              {name(mode)}
              {option && !option.installed && <small>{t('notInstalled')}</small>}
            </button>
          );
        })}
      </div>
      {message && (
        <p className={message.ok ? '' : 'error-text'} role="status" data-testid="engine-result">
          {message.text}
        </p>
      )}
    </div>
  );
}
