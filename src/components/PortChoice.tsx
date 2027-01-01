import type { LarpPort } from '../../shared/types';
import { isImportOnly, PORT_NAMES, PORT_RELEASES, PORTS } from '../../shared/types';
import { bestPort, primaryGpu, sortPorts } from '../../shared/gpu';
import { portReports } from '../../shared/fps-estimate';
import { PORTWATCH_AT, PORTWATCH_PORTS, type WatchedBrand, type WatchedPort } from '../../shared/portwatch-data';
import { api } from '../api';
import { useApp } from '../state/AppContext';
import type { PortPick } from '../state/useReleases';
import { usePerformance } from '../state/usePerformance';
import { EngineTag } from './EngineTag';
import { PerfLines, PerfNote } from './PerfLines';

const PORT_TEXT = { larpcity: 'portLarpText', vodka: 'portVodkaText', 'vodka-rdna': 'portVodkaRdnaText', clancy: 'portClancyText', bogdy: 'portBogdyText', lmb: 'portLmbText', suspect: 'portSuspectText', tequila: 'portTequilaText', mandy: 'portMandyText', darner: 'portDarnerText', cnf: 'portCnfText' } as const;
/** Placas com relatos de menos no PortWatch: vale o suporte que cada autor declara. */
const WHY = { gtx16: 'portWhyGtx16', intel: 'portWhyIntel' } as const;
/** Os ports medidos numa marca, do melhor ao pior, com o FPS de uma placa média (força da RTX 3070) e os relatos. */
const ranking = (brand: WatchedBrand): string =>
  (Object.entries(PORTWATCH_PORTS) as [WatchedPort, (typeof PORTWATCH_PORTS)[WatchedPort]][])
    .flatMap(([port, r]) => (r?.[brand] ? [{ name: port === 'vodka' ? 'Vodka Continued' : PORT_NAMES[port], ...r[brand] }] : []))
    .sort((a, b) => b.fps * b.reached - a.fps * a.reached)
    .map(r => `${r.name} (${Math.round(r.fps)} FPS, ${r.tests})`)
    .join(' · ');

/**
 * Os ports que rodam na placa, lado a lado (LARP City sempre; Vodka Nvidia na RTX; Vodka AMD na AMD
 * dedicada; Clancy, VIctory Bogdy, LARP More Better, Suspect, Tequila, Mandy e Darner em qualquer placa DX12 Ultimate), cada um com a versão mais nova e a data; a que saiu por último ganha o selo "Mais recente".
 * A ordem é a de sortPorts: do mais ao menos indicado para a placa do PC.
 * Sem segundo port este componente não aparece.
 */
export function PortChoice({
  picks,
  newest,
  current,
  installed,
  loading,
  offered,
  compact = false,
  onChange,
}: {
  picks: Record<LarpPort, PortPick>;
  newest: LarpPort | null;
  current: LarpPort;
  installed?: LarpPort | null;
  loading?: boolean;
  /** Os ports a mostrar (useReleases): todos de uma vez, mesmo os que ainda estão sendo consultados. */
  offered?: LarpPort[];
  /** No aviso de port novo: uma linha por port (versão e FPS), sem textos longos nem o guia de placas. */
  compact?: boolean;
  onChange(port: LarpPort): void;
}) {
  const { t, locale, settings } = useApp();
  const best = bestPort(settings.systemInfo?.gpuDetails, settings.larpBuildVendor);
  const perf = usePerformance(loading);
  const gpu = primaryGpu(settings.systemInfo?.gpuDetails);
  const date = new Date(`${PORTWATCH_AT}T12:00:00`).toLocaleDateString(locale);
  const own = best ? portReports(best.port, gpu?.name, gpu?.vramGB) : null;
  const why = !best
    ? null
    : best.family === 'gtx16' || best.family === 'intel'
      ? t(WHY[best.family])
      : own
        ? t('portWhyData', { port: PORT_NAMES[best.port], gpu: gpu?.name ?? '', fps: Math.round(own.fps), tests: own.tests, date })
        : t('portWhyModel', { port: PORT_NAMES[best.port], brand: best.family === 'amd' ? 'AMD Radeon' : 'NVIDIA RTX', date });
  const day = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
  const ports = sortPorts(PORTS, settings.systemInfo?.gpuDetails, settings.larpBuildVendor).filter(p => p === 'larpcity' || picks[p] || p === current || p === installed || offered?.includes(p));
  return (
    <fieldset className={`port-choice${compact ? ' compact' : ''}`} data-testid="port-choice">
      <legend>{t('portChoiceTitle')}</legend>
      {!compact && <p className="muted-note">{t('portChoiceHint')}</p>}
      {best && (
        <div className="info-box port-why" data-testid="port-why">
          <span>★</span>
          <p>
            {why} {t('portOrder')}
          </p>
        </div>
      )}
      <div className="larp-answers" role="radiogroup">
        {ports.map(port => {
          const pick = picks[port];
          return (
            <button
              key={port}
              type="button"
              role="radio"
              aria-checked={current === port}
              className={`larp-answer port-option${current === port ? ' active' : ''}`}
              onClick={() => onChange(port)}
              data-testid={`port-${port}`}
            >
              <strong>
                {PORT_NAMES[port]}
                {best?.port === port && (
                  <span className="badge port-best" data-testid="port-best">
                    {t('portBest')}
                  </span>
                )}
                {newest === port && (
                  <span className="badge port-newest" data-testid="port-newest">
                    {t('portNewest')}
                  </span>
                )}
                {installed === port && <span className="badge">{t('installedVersion')}</span>}
              </strong>
              <span className="port-version" data-testid={`port-version-${port}`}>
                {pick ? `${pick.release.tag} · ${day(pick.release.publishedAt)}${pick.release.prerelease ? ` · ${t('testBuild')}` : ''}` : loading ? t('checkingReleases') : '—'}
              </span>
              <EngineTag port={port} text={!compact} />
              {!compact && <span>{t(PORT_TEXT[port])}</span>}
              {perf?.items.filter(i => i.port === port).map(i => <PerfLines key={i.mode ?? 'one'} item={i} showMode />)}
              {!compact && !isImportOnly(port) && <span
                className="port-link"
                role="link"
                tabIndex={-1}
                onClick={e => {
                  e.stopPropagation();
                  void api.openExternal(PORT_RELEASES[port]);
                }}
              >
                {t('portReleases')} ↗
              </span>}
            </button>
          );
        })}
      </div>
      {!compact && <PerfNote perf={perf} />}
      {!compact && <details className="port-guide" data-testid="port-guide">
        <summary>{t('portGuide')}</summary>
        <ul>
          <li>NVIDIA RTX: {ranking('nvidia')}</li>
          <li>AMD Radeon: {ranking('amd')}</li>
          {(['gtx16', 'intel'] as const).map(f => (
            <li key={f}>{t(WHY[f])}</li>
          ))}
        </ul>
        <p className="muted-note">{t('portGuideNote', { date })}</p>
      </details>}
    </fieldset>
  );
}
