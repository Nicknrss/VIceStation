import { useState } from 'react';
import type { LarpPort } from '../../shared/types';
import { PORT_NAMES } from '../../shared/types';
import { canUseVodka } from '../../shared/gpu';
import { useApp } from '../state/AppContext';
import { useLarpInfo } from '../state/useGame';
import { useReleases } from '../state/useReleases';
import { PortChoice } from './PortChoice';

/**
 * Na inicialização, uma vez: quem tem placa NVIDIA RTX e usa o LARP City fica sabendo que o VODKA também
 * roda no PC dele, com as versões dos dois e qual é a mais recente. A escolha fica em Atualizações.
 */
export function PortPrompt({ onOpenUpdates }: { onOpenUpdates(): void }) {
  const { settings } = useApp();
  const rtx = canUseVodka(settings.systemInfo?.gpuDetails, settings.larpBuildVendor);
  if (!rtx || settings.portPromptSeen || settings.larpPort === 'vodka') return null;
  return <PortPromptDialog onOpenUpdates={onOpenUpdates} />;
}

function PortPromptDialog({ onOpenUpdates }: { onOpenUpdates(): void }) {
  const { t, update } = useApp();
  const larp = useLarpInfo();
  const installedPort = larp.info?.build?.port ?? null;
  const releases = useReleases(installedPort);
  const [choice, setChoice] = useState<LarpPort | null>(null);
  // Só com as duas versões em mãos: sem nenhuma release do VODKA (GitHub fora do ar, sem release publicada)
  // não há o que comparar, e o aviso fica para a próxima abertura. Também espera a consulta terminar.
  if (installedPort === 'vodka' || !releases.data || !releases.picks.vodka) return null;
  const current = choice ?? releases.port;
  const close = (port: LarpPort | null) => void update({ portPromptSeen: true, ...(port ? { larpPort: port } : {}) });
  return (
    <div className="modal-backdrop" role="presentation">
      <div className="modal port-prompt" role="dialog" aria-modal="true" aria-labelledby="port-prompt-title" data-testid="port-prompt">
        <div className="eyebrow">NVIDIA RTX</div>
        <h2 id="port-prompt-title">{t('portPromptTitle')}</h2>
        <p>{t('portPromptText')}</p>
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
