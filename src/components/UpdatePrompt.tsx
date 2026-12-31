import { useState } from 'react';
import type { AppUpdateState, LarpAutoUpdateState } from '../../shared/types';
import { api } from '../api';
import type { RenderMode } from '../../shared/render-mode';
import { useApp } from '../state/AppContext';
import { useLarpInfo, useRenderMode } from '../state/useGame';
import { ModeChoice } from './ModeChoice';
import { NeverAgain } from './NeverAgain';
import { ReleaseNotes } from './ReleaseNotes';
import { useGameNotes } from './WhatsNew';
import { formatBytes, useReleases } from '../state/useReleases';
import { NoticeDialog } from './NoticeDialog';

/**
 * "Nova atualização encontrada, deseja atualizar?" — para o LARP City e para o próprio VIceStation.
 * Aparece quando a verificação acha uma versão nova e a opção "perguntar antes" está ligada (padrão).
 * "Agora não" vale para aquela versão até o VIceStation ser aberto de novo; "Nunca mais mostrar", para sempre (Configurações religa).
 * Nos ports com dois motores, o aviso do jogo também traz a escolha entre Nativo e Legacy. Um de cada vez: LARP primeiro.
 */
/** "Precisa de X GB": o pacote baixado mais ele aberto, a mesma conta da instalação. */
function UpdateDisk() {
  const { t } = useApp();
  const info = useLarpInfo().info;
  const { recommended } = useReleases(info?.build?.port, info?.build?.mode);
  return recommended ? <p className="muted-note" data-testid="update-prompt-disk">{t('diskUpdate', { need: formatBytes(recommended.asset.size * 4 + 512 * 1024 ** 2) })}</p> : null;
}

export function UpdatePrompt({ larp, app, onOpenLarp, onOpenApp }: { larp: LarpAutoUpdateState | null; app: AppUpdateState | null; onOpenLarp(): void; onOpenApp(): void }) {
  const { t, settings, setSettings, update, info: appInfo } = useApp();
  const info = useLarpInfo().info;
  const [modeState] = useRenderMode(info);
  const [picked, setPicked] = useState<RenderMode | null>(null);
  const [never, setNever] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set());
  const [appBusy, setAppBusy] = useState(false);
  const gameNotes = useGameNotes(info?.build?.port, larp?.status === 'available' ? larp.version : null);
  if (!settings.askBeforeUpdate || (settings.hideUpdateNotices && !appBusy)) return null;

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
      <NoticeDialog
        role="alertdialog"
        titleId="update-prompt-title"
        title={t('updatePromptAppTitle')}
        data-testid="update-prompt"
        data-kind="app"
        actions={
          app.waitingGame && (
            <button className="button text" onClick={() => setAppBusy(false)} data-gamepad-cancel>
              {t('updatePromptLater')}
            </button>
          )
        }
      >
        <p data-testid="update-prompt-progress">{text}</p>
        {app.status === 'downloading' && (
          <div className="progress-track big">
            <i style={{ width: `${app.percent ?? 0}%` }} />
          </div>
        )}
      </NoticeDialog>
    );
  }

  const isLarp = which === 'larp';
  const notes = isLarp ? gameNotes : app?.releaseNotes;
  /** Fecha o aviso e, se marcado, não deixa outro aparecer. */
  const close = () => {
    dismiss(isLarp ? larpKey : appKey);
    if (never) void update({ hideUpdateNotices: true });
  };
  async function updateGame() {
    // Outro motor: grava a escolha. Se ele é um pacote à parte, Atualizações mostra o que baixar.
    if (modeState && picked && picked !== modeState.current) {
      const r = await api.setRenderMode(picked);
      if (!r.ok || !r.data) return setError(r.error ?? '');
      setSettings(await api.getSettings());
      close();
      if (modeState.ownFolder) return onOpenLarp();
    } else close();
    void api.larpUpdateNow();
  }
  const from = isLarp ? info?.build?.version : appInfo.version;
  const v = (x: string) => `v${x.replace(/^v/i, '')}`;
  return (
    <NoticeDialog
      role="alertdialog"
      titleId="update-prompt-title"
      title={isLarp ? t('updatePromptLarpTitle') : t('updatePromptAppTitle')}
      sub={
        <span className="notice-versions" data-testid="update-prompt-versions">
          {from && <span>{v(from)}</span>}
          {from && (
            <svg className="bp-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          )}
          <strong>{v(version)}</strong>
        </span>
      }
      data-testid="update-prompt"
      data-kind={which}
      actions={
        <>
          <NeverAgain checked={never} onChange={setNever} testid="update-prompt-never" />
          <button className="button text" onClick={close} data-testid="update-prompt-no" data-gamepad-cancel>
            {t('updatePromptLater')}
          </button>
          <button
            className="button secondary"
            data-testid="update-prompt-details"
            onClick={() => {
              close();
              (isLarp ? onOpenLarp : onOpenApp)();
            }}
          >
            {t('updatePromptDetails')}
          </button>
          <button
            className="button primary"
            autoFocus
            data-testid="update-prompt-yes"
            onClick={() => {
              if (isLarp) {
                void updateGame();
              } else {
                if (never) void update({ hideUpdateNotices: true });
                setAppBusy(true);
                void api.updateAndRestart();
              }
            }}
          >
            {t('updatePromptYes')}
          </button>
        </>
      }
    >
      <p>{isLarp ? t('updatePromptLarpText', { version }) : t('updatePromptAppText', { version })}</p>
      {isLarp && <UpdateDisk />}
      {isLarp && modeState && <ModeChoice port={modeState.port} current={picked ?? modeState.current} state={modeState} perf={null} note={false} onPick={setPicked} />}
      {notes && (
        <>
          <h3>{t('newsWhat')}</h3>
          <div className="release-notes" data-testid="update-prompt-notes">
            <ReleaseNotes text={notes} />
          </div>
        </>
      )}
      {error && <div className="inline-result error">{error}</div>}
    </NoticeDialog>
  );
}
