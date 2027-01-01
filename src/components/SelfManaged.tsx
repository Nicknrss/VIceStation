import { PORT_NAMES, type LarpPort } from '../../shared/types';
import { useApp } from '../state/AppContext';

/** No lugar de uma tela que o port não deixa o VIceStation fazer (isSelfManaged): diz onde aquilo fica no jogo. */
export function SelfManaged({ port, what }: { port: LarpPort; what: 'selfSettings' | 'selfControls' | 'selfMods' | 'selfSaves' }) {
  const { t } = useApp();
  return (
    <article className="settings-card" data-testid="self-managed" data-what={what}>
      <h2>{PORT_NAMES[port]}</h2>
      <p>{t(what, { port: PORT_NAMES[port] })}</p>
    </article>
  );
}
