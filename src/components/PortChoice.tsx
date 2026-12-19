import type { LarpPort } from '../../shared/types';
import { PORT_NAMES, PORT_RELEASES } from '../../shared/types';
import { api } from '../api';
import { useApp } from '../state/AppContext';
import type { PortPick } from '../state/useReleases';

const PORT_ORDER: LarpPort[] = ['larpcity', 'vodka', 'vodka-rdna', 'clancy', 'bogdy'];

/**
 * Os ports que rodam na placa, lado a lado (LARP City sempre; Vodka Nvidia na RTX; Vodka AMD na AMD
 * dedicada; Clancy e VIctory Bogdy em qualquer placa DX12 Ultimate), cada um com a versão mais nova e a data; a que saiu por último ganha o selo "Mais recente".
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
  const { t, locale } = useApp();
  const day = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
  const ports = PORT_ORDER.filter(p => p === 'larpcity' || picks[p] || p === current || p === installed || offered?.includes(p));
  return (
    <fieldset className="port-choice" data-testid="port-choice">
      <legend>{t('portChoiceTitle')}</legend>
      <p className="muted-note">{t('portChoiceHint')}</p>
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
              <span>{t(port === 'vodka' ? 'portVodkaText' : port === 'vodka-rdna' ? 'portVodkaRdnaText' : port === 'clancy' ? 'portClancyText' : port === 'bogdy' ? 'portBogdyText' : 'portLarpText')}</span>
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
    </fieldset>
  );
}
