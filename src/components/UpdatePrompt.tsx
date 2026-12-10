import { useState } from 'react';
import type { AppUpdateState, LarpAutoUpdateState } from '../../shared/types';
import { api } from '../api';
import { useApp } from '../state/AppContext';

/**
 * "Nova atualização encontrada, deseja atualizar?" — para o LARP City e para o próprio VIceStation.
 * Aparece quando a verificação acha uma versão nova e a opção "perguntar antes" está ligada (padrão).
 * "Agora não" vale para aquela versão até o VIceStation ser aberto de novo. Um de cada vez: LARP primeiro.
 */
export function UpdatePrompt({ larp, app, onOpenLarp, onOpenApp }: { larp: LarpAutoUpdateState | null; app: AppUpdateState | null; onOpenLarp(): void; onOpenApp(): void }) {
  const { t, settings } = useApp();
  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set());
  const [appBusy, setAppBusy] = useState(false);
  if (!settings.askBeforeUpdate) return null;

  const larpKey = larp?.status === 'available' && larp.version ? `larp:${larp.version}` : null;
  const appActive = appBusy && app && (app.status === 'downloading' || app.status === 'downloaded' || app.status === 'restarting');
  const appKey = app?.status === 'available' && app.version ? `app:${app.version}` : null;
  const which = larpKey && !dismissed.has(larpKey) ? 'larp' : appActive || (appKey && !dismissed.has(appKey)) ? 'app' : null;
  if (!which) return null;

  const dismiss = (key: string | null) => key && setDismissed(prev => new Set(prev).add(key));
  const version = which === 'larp' ? larp?.version ?? '' : app?.version ?? '';

  if (which === 'app' && appActive && app) {
    const text = app.waitingGame
      ? t('updatePromptAppWaiting')
      : app.status === 'downloading'
        ? t('updatePromptDownloading', { percent: app.percent ?? 0 })
        : t('updatePromptRestarting');
    return (
      <div className="modal-backdrop" role="presentation">
        <div className="modal update-prompt" role="alertdialog" aria-modal="true" aria-labelledby="update-prompt-title" data-testid="update-prompt" data-kind="app">
          <h2 id="update-prompt-title">{t('updatePromptAppTitle')}</h2>
          <p data-testid="update-prompt-progress">{text}</p>
          {app.status === 'downloading' && (
            <div className="progress-track big">
              <i style={{ width: `${app.percent ?? 0}%` }} />
            </div>
          )}
          {app.waitingGame && (
            <div className="button-row">
              <button className="button text" onClick={() => setAppBusy(false)} data-gamepad-cancel>
                {t('updatePromptLater')}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  const isLarp = which === 'larp';
  return (
    <div className="modal-backdrop" role="presentation">
      <div className="modal update-prompt" role="alertdialog" aria-modal="true" aria-labelledby="update-prompt-title" data-testid="update-prompt" data-kind={which}>
        <div className="eyebrow">{isLarp ? 'LARP CITY' : 'VIceStation'}</div>
        <h2 id="update-prompt-title">{isLarp ? t('updatePromptLarpTitle') : t('updatePromptAppTitle')}</h2>
        <p>{isLarp ? t('updatePromptLarpText', { version }) : t('updatePromptAppText', { version })}</p>
        <div className="button-row">
          <button
            className="button primary"
            autoFocus
            data-testid="update-prompt-yes"
            onClick={() => {
              if (isLarp) {
                dismiss(larpKey);
                void api.larpUpdateNow();
              } else {
                setAppBusy(true);
                void api.updateAndRestart();
              }
            }}
          >
            {t('updatePromptYes')}
          </button>
          <button
            className="button secondary"
            data-testid="update-prompt-details"
            onClick={() => {
              dismiss(isLarp ? larpKey : appKey);
              (isLarp ? onOpenLarp : onOpenApp)();
            }}
          >
            {t('updatePromptDetails')}
          </button>
          <button className="button text" onClick={() => dismiss(isLarp ? larpKey : appKey)} data-testid="update-prompt-no" data-gamepad-cancel>
            {t('updatePromptLater')}
          </button>
        </div>
      </div>
    </div>
  );
}
