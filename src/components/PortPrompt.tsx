import { useState } from 'react';
import type { LarpPort } from '../../shared/types';
import { PORT_NAMES } from '../../shared/types';
import { canUseVodka, canUseVodkaRdna } from '../../shared/gpu';
import { useApp } from '../state/AppContext';
import { useLarpInfo } from '../state/useGame';
import { useReleases } from '../state/useReleases';
import { PortChoice } from './PortChoice';

/**
 * Na inicialização, uma vez: quem tem NVIDIA RTX (ou AMD dedicada) e usa o LARP City fica sabendo que
 * o Vodka Nvidia (ou o Vodka AMD) também roda no PC dele, com as versões dos dois e qual é a mais
 * recente. A escolha fica em Atualizações. Cada port tem o seu "já mostrado".
 */
export function PortPrompt({ onOpenUpdates }: { onOpenUpdates(): void }) {
  const { settings } = useApp();
  const gpus = settings.systemInfo?.gpuDetails;
  const secondary: 'vodka' | 'vodka-rdna' | null = canUseVodka(gpus, settings.larpBuildVendor)
    ? 'vodka'
    : canUseVodkaRdna(gpus, settings.larpBuildVendor)
      ? 'vodka-rdna'
      : null;
  if (!secondary) return null;
  const seen = secondary === 'vodka' ? settings.portPromptSeen : settings.vodkaRdnaPromptSeen;
  if (seen || settings.larpPort === secondary) return null;
  return <PortPromptDialog secondary={secondary} onOpenUpdates={onOpenUpdates} />;
}

function PortPromptDialog({ secondary, onOpenUpdates }: { secondary: 'vodka' | 'vodka-rdna'; onOpenUpdates(): void }) {
  const { t, update } = useApp();
  const larp = useLarpInfo();
  const installedPort = larp.info?.build?.port ?? null;
  const releases = useReleases(installedPort);
  const [choice, setChoice] = useState<LarpPort | null>(null);
  // Só com a versão do segundo port em mãos: sem nenhuma release dele (GitHub fora do ar, sem release
  // publicada) não há o que comparar, e o aviso fica para a próxima abertura. Também espera a consulta.
  if (installedPort === secondary || !releases.data || !releases.picks[secondary]) return null;
  const current = choice ?? releases.port;
  const close = (port: LarpPort | null) =>
    void update(
      secondary === 'vodka' ? { portPromptSeen: true, ...(port ? { larpPort: port } : {}) } : { vodkaRdnaPromptSeen: true, ...(port ? { larpPort: port } : {}) },
    );
  const rdna = secondary === 'vodka-rdna';
  return (
    <div className="modal-backdrop" role="presentation">
      <div className="modal port-prompt" role="dialog" aria-modal="true" aria-labelledby="port-prompt-title" data-testid="port-prompt">
        <div className="eyebrow">{rdna ? 'AMD Radeon' : 'NVIDIA RTX'}</div>
        <h2 id="port-prompt-title">{t(rdna ? 'portPromptRdnaTitle' : 'portPromptTitle')}</h2>
        <p>{t(rdna ? 'portPromptRdnaText' : 'portPromptText')}</p>
        <PortChoice picks={releases.picks} newest={releases.newest} current={current} installed={installedPort} loading={false} onChange={setChoice} />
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
