import type { LarpPort } from '../../shared/types';
import { primaryGpu } from '../../shared/gpu';
import { defaultMode, portEngines } from '../../shared/render-mode';
import { useApp } from '../state/AppContext';

const LABEL = { both: 'enginesBoth', native: 'enginesNative', legacy: 'enginesLegacy' } as const;

/** Quais motores o port tem (os dois, só o Nativo ou só o Legacy) e, com os dois, qual é o recomendado neste PC. */
export function EngineTag({ port, text = false }: { port: LarpPort; text?: boolean }) {
  const { t, settings } = useApp();
  const engines = portEngines(port);
  const gpu = primaryGpu(settings.systemInfo?.gpuDetails);
  const best = engines === 'both' && gpu ? defaultMode(port, { vendor: gpu.vendor, name: gpu.name, vramGB: gpu.vramGB }, Number(settings.systemInfo?.osBuild) || null) : null;
  return (
    <span className="engine-tag" data-testid={`engines-${port}`} data-engines={engines}>
      <b>{t(LABEL[engines])}</b>
      {best && <span>{t('enginesBest', { mode: t(best === 'native' ? 'modeNative' : 'modeLegacy') })}</span>}
      {text && engines !== 'both' && <span>{t(engines === 'native' ? 'engineOnlyNativeText' : 'engineOnlyLegacyText')}</span>}
    </span>
  );
}
