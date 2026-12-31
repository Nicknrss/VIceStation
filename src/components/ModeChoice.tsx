import { useState } from 'react';
import { PORT_NAMES, type LarpPort } from '../../shared/types';
import { defaultMode, modeBlock, modeHasOwnFolder, RENDER_MODES, type ModeBlock, type RenderMode, type RenderModeState } from '../../shared/render-mode';
import type { PerformanceInfo } from '../../shared/fps-estimate';
import { primaryGpu } from '../../shared/gpu';
import { api, errorMessage } from '../api';
import { useApp } from '../state/AppContext';
import { PerfLines, PerfNote } from './PerfLines';

const BLOCK_TEXT = { nvidia: 'modeBlockNvidia', gpu: 'modeBlockGpu', windows: 'modeBlockWindows' } as const satisfies Record<ModeBlock, string>;

/**
 * Nativo × Legacy, com a versão, o FPS esperado e o espaço de cada um. Na instalação atual (`state`), a escolha troca na
 * hora; antes de instalar, ela diz qual pacote baixar.
 */
export function ModeChoice({
  port,
  current,
  state,
  perf,
  versions,
  disabled = false,
  note = true,
  onPick,
  onChanged,
}: {
  port: LarpPort;
  current: RenderMode;
  state: RenderModeState | null;
  perf: PerformanceInfo | null;
  /** Versão disponível de cada motor (antes de instalar). */
  versions?: Partial<Record<RenderMode, string | null>>;
  disabled?: boolean;
  /** De onde vêm os números; fora quando a escolha do port, logo acima, já o diz. */
  note?: boolean;
  /** Só marca a escolha, sem trocar nada: quem chama decide quando (o aviso de atualização). */
  onPick?(mode: RenderMode): void;
  /** `needsInstall`: o outro motor é um pacote que ainda não foi baixado. */
  onChanged?(r: { mode: RenderMode; needsInstall: boolean }): void;
}) {
  const { t, settings, setSettings } = useApp();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const gpu = primaryGpu(settings.systemInfo?.gpuDetails);
  const card = { vendor: gpu?.vendor, name: gpu?.name, vramGB: gpu?.vramGB };
  const windowsBuild = Number(settings.systemInfo?.osBuild) || null;
  const recommended = defaultMode(port, card, windowsBuild);

  async function choose(mode: RenderMode) {
    if (mode === current || busy) return;
    if (onPick) return onPick(mode);
    setBusy(true);
    setMessage(null);
    try {
      if (!state) {
        setSettings(await api.chooseRenderMode(port, mode));
        onChanged?.({ mode, needsInstall: true });
        return;
      }
      const r = await api.setRenderMode(mode);
      if (!r.ok || !r.data) return setMessage({ ok: false, text: r.error ?? '' });
      setSettings(await api.getSettings());
      setMessage({ ok: true, text: r.data.needsInstall ? t('modeNeedsInstall', { mode: t(mode === 'native' ? 'modeNative' : 'modeLegacy') }) : `${t('modeSwitched', { mode: t(mode === 'native' ? 'modeNative' : 'modeLegacy') })}${r.data.savesCopied ? ` ${t('modeSavesCopied')}` : ''}` });
      onChanged?.({ mode, needsInstall: r.data.needsInstall });
    } catch (e) {
      setMessage({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <fieldset className="port-choice mode-choice" data-testid="mode-choice" data-mode={current}>
      <legend>{t('modeTitle')}</legend>
      <p className="muted-note" data-testid="mode-hint">{t(modeHasOwnFolder(port) ? 'modeHint' : state ? 'modeHintBoth' : 'modeHintPackage', { port: PORT_NAMES[port] })}</p>
      <div className="larp-answers" role="radiogroup">
        {RENDER_MODES.map(mode => {
          const option = state?.options.find(o => o.mode === mode);
          const block = option ? option.block : modeBlock(port, mode, card, windowsBuild);
          const version = option?.version ?? versions?.[mode] ?? null;
          const item = perf?.items.find(p => p.port === port && p.mode === mode);
          return (
            <button
              key={mode}
              type="button"
              role="radio"
              aria-checked={current === mode}
              className={`larp-answer port-option${current === mode ? ' active' : ''}`}
              disabled={disabled || busy || (!!block && current !== mode)}
              onClick={() => void choose(mode)}
              data-testid={`mode-${mode}`}
            >
              <strong>
                {t(mode === 'native' ? 'modeNative' : 'modeLegacy')}
                {recommended === mode && (
                  <span className="badge port-best" data-testid="mode-recommended">
                    {t('modeRecommended')}
                  </span>
                )}
                {state?.current === mode && <span className="badge">{t('modeInUse')}</span>}
              </strong>
              {version && <span className="port-version">{option && !option.installed ? t('modeNotInstalled', { version: `v${version.replace(/^v/i, '')}` }) : `v${version.replace(/^v/i, '')}${option ? ` · ${t('modeInstalled')}` : ''}`}</span>}
              <span>{t(mode === 'native' ? 'modeNativeText' : 'modeLegacyText')}</span>
              {block ? <span className="error-text" data-testid={`mode-block-${mode}`}>{t(BLOCK_TEXT[block])}</span> : item && <PerfLines item={item} showMode={false} />}
            </button>
          );
        })}
      </div>
      {message && (
        <div className={`inline-result ${message.ok ? 'ok' : 'error'}`} role="status" data-testid="mode-result">
          {message.text}
        </div>
      )}
      {port === 'bogdy' && !modeBlock(port, 'native', card, windowsBuild) && <p className="muted-note" data-testid="bogdy-native-note">{t('bogdyNativeNote')}</p>}
      {note && <PerfNote perf={perf} />}
    </fieldset>
  );
}
