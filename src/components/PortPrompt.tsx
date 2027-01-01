import { useState } from 'react';
import type { LarpPort } from '../../shared/types';
import { PORT_NAMES } from '../../shared/types';
import { availablePorts } from '../../shared/gpu';
import { useApp } from '../state/AppContext';
import { useLarpInfo } from '../state/useGame';
import { useReleases } from '../state/useReleases';
import { NeverAgain } from './NeverAgain';
import { NoticeDialog } from './NoticeDialog';
import { PortChoice } from './PortChoice';

type Secondary = Exclude<LarpPort, 'larpcity' | 'cnf'>;
const SEEN_KEY = { vodka: 'portPromptSeen', 'vodka-rdna': 'vodkaRdnaPromptSeen', clancy: 'clancyPromptSeen', bogdy: 'bogdyPromptSeen', lmb: 'lmbPromptSeen', suspect: 'suspectPromptSeen', tequila: 'tequilaPromptSeen', mandy: 'mandyPromptSeen', darner: 'darnerPromptSeen' } as const;

/**
 * Na inicialização, uma vez por port: quem usa outro port fica sabendo que o Vodka Nvidia (NVIDIA RTX), o
 * Vodka AMD (AMD dedicada) o Clancy ou o VIctory Bogdy (qualquer placa DX12 Ultimate) também roda no PC dele, com as versões
 * e qual é a mais recente. Um aviso por abertura, do port mais ao menos indicado para a placa. A escolha fica em Atualizações.
 */
export function PortPrompt({ onOpenUpdates }: { onOpenUpdates(): void }) {
  const { settings } = useApp();
  const [done, setDone] = useState(false);
  const gpus = settings.systemInfo?.gpuDetails;
  const candidates = availablePorts(gpus, settings.larpBuildVendor).filter((p): p is Secondary => p !== 'larpcity' && p !== 'cnf');
  const unseen = candidates.filter(p => !settings[SEEN_KEY[p]] && settings.larpPort !== p);
  if (done || !unseen.length || settings.hidePortNotices) return null;
  return <PortPromptDialog unseen={unseen} onOpenUpdates={onOpenUpdates} onClosed={() => setDone(true)} />;
}

function PortPromptDialog({ unseen, onOpenUpdates, onClosed }: { unseen: Secondary[]; onOpenUpdates(): void; onClosed(): void }) {
  const { t, update } = useApp();
  const larp = useLarpInfo();
  const installedPort = larp.info?.build?.port ?? null;
  const releases = useReleases(installedPort);
  const [never, setNever] = useState(false);
  const [choice, setChoice] = useState<LarpPort | null>(null);
  // Só um port com versão em mãos: sem nenhuma release dele (site fora do ar, nada publicado) não há o que comparar, e o
  // aviso é do próximo da lista. Também espera a consulta.
  const secondary = releases.data ? unseen.find(p => p !== installedPort && releases.picks[p]) : undefined;
  if (!secondary) return null;
  const current = choice ?? releases.port;
  const close = (port: LarpPort | null) => {
    onClosed();
    void update({ [SEEN_KEY[secondary]]: true, ...(never ? { hidePortNotices: true } : {}), ...(port ? { larpPort: port } : {}) });
  };
  const rdna = secondary === 'vodka-rdna';
  const clancy = secondary === 'clancy';
  const bogdy = secondary === 'bogdy';
  const lmb = secondary === 'lmb';
  const other = ['suspect', 'tequila', 'mandy', 'darner'].includes(secondary);
  return (
    <NoticeDialog
      wide
      titleId="port-prompt-title"
      title={t(other ? 'portPromptNewTitle' : lmb ? 'portPromptLmbTitle' : bogdy ? 'portPromptBogdyTitle' : clancy ? 'portPromptClancyTitle' : rdna ? 'portPromptRdnaTitle' : 'portPromptTitle', { port: PORT_NAMES[secondary] })}
      sub={t(other ? 'portPromptNewText' : lmb ? 'portPromptLmbText' : bogdy ? 'portPromptBogdyText' : clancy ? 'portPromptClancyText' : rdna ? 'portPromptRdnaText' : 'portPromptText', { port: PORT_NAMES[secondary] })}
      data-testid="port-prompt"
      actions={
        <>
          <NeverAgain checked={never} onChange={setNever} testid="port-prompt-never" />
          <button className="button text" data-testid="port-prompt-later" data-gamepad-cancel onClick={() => close(null)}>
            {t('portPromptLater')}
          </button>
          <button
            className="button primary"
            autoFocus
            data-testid="port-prompt-go"
            onClick={() => {
              close(current);
              onOpenUpdates();
            }}
          >
            {current === installedPort ? t('portPromptKeep', { port: PORT_NAMES[current] }) : t('portPromptSwitch', { port: PORT_NAMES[current] })}
          </button>
        </>
      }
    >
      <PortChoice compact picks={releases.picks} newest={releases.newest} current={current} installed={installedPort} loading={releases.loading} offered={releases.offered} onChange={setChoice} />
    </NoticeDialog>
  );
}
