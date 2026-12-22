import type { LarpPort } from '../../shared/types';
import { PORT_NAMES, PORT_RELEASES } from '../../shared/types';
import { bestPort } from '../../shared/gpu';
import { api } from '../api';
import { useApp } from '../state/AppContext';
import type { PortPick } from '../state/useReleases';

const PORT_ORDER: LarpPort[] = ['larpcity', 'vodka', 'vodka-rdna', 'clancy', 'bogdy', 'lmb'];
const PORT_TEXT = { larpcity: 'portLarpText', vodka: 'portVodkaText', 'vodka-rdna': 'portVodkaRdnaText', clancy: 'portClancyText', bogdy: 'portBogdyText', lmb: 'portLmbText' } as const;
const WHY = { amd: 'portWhyAmd', rtx: 'portWhyRtx', gtx16: 'portWhyGtx16', intel: 'portWhyIntel' } as const;

/**
 * Os ports que rodam na placa, lado a lado (LARP City sempre; Vodka Nvidia na RTX; Vodka AMD na AMD
 * dedicada; Clancy, VIctory Bogdy e LARP More Better em qualquer placa DX12 Ultimate), cada um com a versão mais nova e a data; a que saiu por último ganha o selo "Mais recente".
 * Sem segundo port este componente não aparece.
 */
export function PortChoice({
  picks,
  newest,
  current,
  installed,
  loading,
  offered,
  onChange,
}: {
  picks: Record<LarpPort, PortPick>;
  newest: LarpPort | null;
  current: LarpPort;
  installed?: LarpPort | null;
  loading?: boolean;
  /** Os ports a mostrar (useReleases): todos de uma vez, mesmo os que ainda estão sendo consultados. */
  offered?: LarpPort[];
  onChange(port: LarpPort): void;
}) {
  const { t, locale, settings } = useApp();
  const best = bestPort(settings.systemInfo?.gpuDetails, settings.larpBuildVendor);
  const day = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
  const ports = PORT_ORDER.filter(p => p === 'larpcity' || picks[p] || p === current || p === installed || offered?.includes(p));
  return (
    <fieldset className="port-choice" data-testid="port-choice">
      <legend>{t('portChoiceTitle')}</legend>
      <p className="muted-note">{t('portChoiceHint')}</p>
      {best && (
        <div className="info-box port-why" data-testid="port-why">
          <span>★</span>
          <p>{t(WHY[best.family])}</p>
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
              <span>{t(PORT_TEXT[port])}</span>
              <span
                className="port-link"
                role="link"
                tabIndex={-1}
                onClick={e => {
                  e.stopPropagation();
                  void api.openExternal(PORT_RELEASES[port]);
                }}
              >
                {t('portReleases')} ↗
              </span>
            </button>
          );
        })}
      </div>
      <details className="port-guide" data-testid="port-guide">
        <summary>{t('portGuide')}</summary>
        <ul>
          {(['amd', 'rtx', 'gtx16', 'intel'] as const).map(f => (
            <li key={f}>{t(WHY[f])}</li>
          ))}
        </ul>
        <p className="muted-note">{t('portGuideNote')}</p>
      </details>
    </fieldset>
  );
}
