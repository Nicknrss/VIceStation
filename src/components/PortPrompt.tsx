import { useState } from 'react';
import type { LarpPort } from '../../shared/types';
import { PORT_NAMES } from '../../shared/types';
import { canUseBogdy, canUseClancy, canUseLmb, canUseVodka, canUseVodkaRdna } from '../../shared/gpu';
import { useApp } from '../state/AppContext';
import { useLarpInfo } from '../state/useGame';
import { useReleases } from '../state/useReleases';
import { PortChoice } from './PortChoice';

type Secondary = 'vodka' | 'vodka-rdna' | 'clancy' | 'bogdy' | 'lmb';
const SEEN_KEY = { vodka: 'portPromptSeen', 'vodka-rdna': 'vodkaRdnaPromptSeen', clancy: 'clancyPromptSeen', bogdy: 'bogdyPromptSeen', lmb: 'lmbPromptSeen' } as const;

/**
 * Na inicialização, uma vez por port: quem usa outro port fica sabendo que o Vodka Nvidia (NVIDIA RTX), o
 * Vodka AMD (AMD dedicada) o Clancy ou o VIctory Bogdy (qualquer placa DX12 Ultimate) também roda no PC dele, com as versões
 * e qual é a mais recente. Um aviso por abertura, na ordem VODKA, Vodka AMD, Clancy, VIctory Bogdy, LARP More Better. A escolha fica em Atualizações.
 */
export function PortPrompt({ onOpenUpdates }: { onOpenUpdates(): void }) {
  const { settings } = useApp();
  const gpus = settings.systemInfo?.gpuDetails;
  const candidates: Secondary[] = [
    ...(canUseVodka(gpus, settings.larpBuildVendor) ? (['vodka'] as const) : []),
    ...(canUseVodkaRdna(gpus, settings.larpBuildVendor) ? (['vodka-rdna'] as const) : []),
    ...(canUseClancy(gpus, settings.larpBuildVendor) ? (['clancy'] as const) : []),
    ...(canUseBogdy(gpus, settings.larpBuildVendor) ? (['bogdy'] as const) : []),
    ...(canUseLmb(gpus, settings.larpBuildVendor) ? (['lmb'] as const) : []),
  ];
  const secondary = candidates.find(p => !settings[SEEN_KEY[p]] && settings.larpPort !== p);
  if (!secondary) return null;
  return <PortPromptDialog key={secondary} secondary={secondary} onOpenUpdates={onOpenUpdates} />;
}

function PortPromptDialog({ secondary, onOpenUpdates }: { secondary: Secondary; onOpenUpdates(): void }) {
  const { t, update } = useApp();
  const larp = useLarpInfo();
  const installedPort = larp.info?.build?.port ?? null;
  const releases = useReleases(installedPort);
  const [choice, setChoice] = useState<LarpPort | null>(null);
  // Só com a versão do segundo port em mãos: sem nenhuma release dele (GitHub fora do ar, sem release
  // publicada) não há o que comparar, e o aviso fica para a próxima abertura. Também espera a consulta.
  if (installedPort === secondary || !releases.data || !releases.picks[secondary]) return null;
  const current = choice ?? releases.port;
  const close = (port: LarpPort | null) => void update({ [SEEN_KEY[secondary]]: true, ...(port ? { larpPort: port } : {}) });
  const rdna = secondary === 'vodka-rdna';
  const clancy = secondary === 'clancy';
  const bogdy = secondary === 'bogdy';
  const lmb = secondary === 'lmb';
  return (
    <div className="modal-backdrop" role="presentation">
      <div className="modal port-prompt" role="dialog" aria-modal="true" aria-labelledby="port-prompt-title" data-testid="port-prompt">
        <div className="eyebrow">{clancy || bogdy || lmb ? 'AMD · NVIDIA · Intel Arc' : rdna ? 'AMD Radeon' : 'NVIDIA RTX'}</div>
        <h2 id="port-prompt-title">{t(lmb ? 'portPromptLmbTitle' : bogdy ? 'portPromptBogdyTitle' : clancy ? 'portPromptClancyTitle' : rdna ? 'portPromptRdnaTitle' : 'portPromptTitle')}</h2>
        <p>{t(lmb ? 'portPromptLmbText' : bogdy ? 'portPromptBogdyText' : clancy ? 'portPromptClancyText' : rdna ? 'portPromptRdnaText' : 'portPromptText')}</p>
        <PortChoice picks={releases.picks} newest={releases.newest} current={current} installed={installedPort} loading={releases.loading} offered={releases.offered} onChange={setChoice} />
        <div className="button-row">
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
          <button className="button text" data-testid="port-prompt-later" data-gamepad-cancel onClick={() => close(null)}>
            {t('portPromptLater')}
          </button>
        </div>
      </div>
    </div>
  );
}
