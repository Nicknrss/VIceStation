import { ReportButton } from './ReportCard';
import { gpuSupport, primaryGpu } from '../../shared/gpu';
import { useEffect, useState } from 'react';
import { api, errorMessage } from '../api';
import { useApp } from '../state/AppContext';
import { formatDuration, recommendedProfile, useGameStatus } from '../state/useGame';
import { askConfirm } from './ConfirmDialog';
import { ConsoleBadge } from './LarpPicker';

/**
 * Botão "Jogar" real: chama o main process, que valida a instalação (BUILD.txt, SHA-256 do larp.exe,
 * executável, game-dir.txt) e executa bin\launch.ps1 com o perfil escolhido.
 */
export function LaunchButton({ large = false }: { large?: boolean }) {
  const { t, settings, update } = useApp();
  const status = useGameStatus();
  const [busy, setBusy] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const ready = !!settings.gameExePath && !!settings.larpDir;
  const lastExitAt = status?.lastExit?.at;

  // Quando a sessão termina, a mensagem "Jogo iniciado" dá lugar ao resumo da última sessão.
  useEffect(() => {
    if (lastExitAt) setResult(prev => (prev?.ok ? null : prev));
  }, [lastExitAt]);

  /**
   * Antes de jogar: placa NVIDIA com o shader heap padrão do driver fecha o jogo com Device Removed.
   * Oferece a correção (PowerShell de administrador com larp.exe nv-profile). Pergunta uma vez por sessão.
   */
  async function nvidiaPreflight() {
    const nvidia = settings.systemInfo?.gpuDetails.find(g => g.vendor === 'NVIDIA');
    if (!nvidia || sessionStorage.getItem('vicestation.nvPreflightAsked')) return;
    try {
      const check = (await api.troubleshootChecks()).find(c => c.id === 'nv-heap');
      const fix = check?.actions.find(a => a.id === 'nv-profile');
      if (!check || check.status !== 'problem' || !fix) return;
      sessionStorage.setItem('vicestation.nvPreflightAsked', '1');
      const mb = /(\d{4})/.exec(fix.label)?.[1] ?? '2048';
      if (!(await askConfirm(t('nvPreflight', { gpu: nvidia.name, mb })))) return;
      const r = await api.runDiagnosisAction('nv-profile');
      setResult({ ok: r.ok, text: r.ok ? (r.data ?? '') : (r.error ?? '') });
    } catch {
      /* a verificação nunca impede de jogar */
    }
  }

  async function play(ignoreVendorMismatch = false, compat = false) {
    setBusy(true);
    setResult(null);
    try {
      // Sem perfil salvo, grava o mesmo que a interface mostra (recomendado pela VRAM ou Series X).
      if (!settings.profile) await update({ profile: recommendedProfile(settings.systemInfo) ?? 'series-x' });
      // Placa de uma família sem suporte no LARP: avisa uma vez por sessão (não impede de jogar).
      const main = primaryGpu(settings.systemInfo?.gpuDetails);
      const support = gpuSupport(main);
      if (!ignoreVendorMismatch && main && support.status === 'unsupported' && !sessionStorage.getItem('vicestation.unsupportedAsked')) {
        sessionStorage.setItem('vicestation.unsupportedAsked', '1');
        if (!(await askConfirm(t('unsupportedGpuConfirm', { gpu: main.name, family: support.family ?? '' })))) {
          setBusy(false);
          return;
        }
      }
      if (!ignoreVendorMismatch) await nvidiaPreflight();
      const r = await api.launchGame({ ignoreVendorMismatch, ...(compat ? { compat: true } : {}) });
      const mismatch = /^vendor-mismatch:(\w+):(\w+)$/.exec(r.message);
      if (mismatch) {
        setBusy(false);
        if ((await askConfirm(t('vendorMismatchConfirm', { build: mismatch[1], gpu: mismatch[2] })))) await play(true, compat);
        return;
      }
      setResult({ ok: r.ok, text: r.message });
    } catch (e) {
      setResult({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }

  const running = !!status?.running;
  const preparing = status?.preparing ?? null;

  async function stop() {
    if (!(await askConfirm(t('stopConfirm')))) return;
    setStopping(true);
    setResult(null);
    try {
      const r = await api.stopGame();
      setResult({ ok: r.ok, text: r.message });
    } catch (e) {
      setResult({ ok: false, text: errorMessage(e) });
    } finally {
      setStopping(false);
    }
  }

  // O jogo fechou sozinho numa abertura normal: oferece abrir como o launcher do próprio port abriria.
  const crashed = !!status?.lastExit && status.lastExit.exitKind === 'crash' && !status.lastExit.stoppedByUser && !status.lastExit.compat && !settings.compatLaunch;
  const label = preparing ? t('prepButton') : busy ? t('launching') : running ? (status?.source === 'external' ? t('gameRunningExternal') : t('gameRunning')) : t('play');

  return (
    <div className={`launch${large ? ' large' : ''}`}>
      <div className="launch-row">
      <button className="button primary play-button" disabled={!ready || busy || running || !!preparing} onClick={() => void play()} data-testid="play">
        <span className={`play-icon${running ? ' running' : ''}`} aria-hidden="true">
          {running ? '' : '▶'}
        </span>
        <span>{label}</span>
        <ConsoleBadge />
      </button>
      {running && (
        <button className="button secondary stop-button" disabled={stopping} onClick={() => void stop()} data-testid="stop">
          <span className="stop-icon" aria-hidden="true" />
          <span>{stopping ? t('stopping') : t('stop')}</span>
        </button>
      )}
      </div>
      {preparing && (
        <div className="progress-block prep" data-testid="preparing">
          <div className="progress-head">
            <span>{t('prepTitle')}</span>
            {preparing.done !== null && <b>{Math.round(preparing.done * 100)}%</b>}
          </div>
          <div className={`progress-track big${preparing.done === null ? ' indeterminate' : ''}`}>
            <i style={{ width: preparing.done === null ? '35%' : `${Math.round(preparing.done * 100)}%` }} />
          </div>
          <button className="button secondary small" onClick={() => window.dispatchEvent(new Event('vs-prep-show'))} data-testid="preparing-show">
            {t('prepShow')}
          </button>
        </div>
      )}
      {!ready && <div className="launch-note">{t('playNeedsSetup')}</div>}
      {result && (
        <div className={`inline-result ${result.ok ? 'ok' : 'error'}`} data-testid="launch-result">
          {result.text}
        </div>
      )}
      {!result && !running && status?.lastExit && !status.lastExit.prepOnly && (
        <div className="launch-note">
          {status.lastExit.stoppedByUser
            ? t('lastSessionStopped', { duration: formatDuration(status.lastExit.durationSec) })
            : status.lastExit.exitKind === 'user'
              ? t('closedByUser', { duration: formatDuration(status.lastExit.durationSec) })
              : t('lastSession', { duration: formatDuration(status.lastExit.durationSec), code: status.lastExit.code ?? '?' })}
        </div>
      )}
      {!result && !running && crashed && (
        <div className="launch-note" data-testid="crash-compat">
          {t('crashCompatHint')}{' '}
          <button className="button secondary small" disabled={!ready || busy} onClick={() => void play(false, true)} data-testid="crash-compat-play">
            {t('crashCompatButton')}
          </button>{' '}
          <ReportButton testId="crash-report" />
        </div>
      )}
    </div>
  );
}
