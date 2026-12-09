import { useEffect, useState } from 'react';
import { api, errorMessage } from '../api';
import { useApp } from '../state/AppContext';
import { formatDuration, recommendedProfile, useGameStatus } from '../state/useGame';

/**
 * Botão "Jogar" real: chama o main process, que valida a instalação (BUILD.txt, SHA-256 do larp.exe,
 * executável, game-dir.txt) e executa bin\launch.ps1 com o perfil escolhido.
 */
export function LaunchButton({ large = false }: { large?: boolean }) {
  const { t, settings, update } = useApp();
  const status = useGameStatus();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const ready = !!settings.gameExePath && !!settings.larpDir;
  const lastExitAt = status?.lastExit?.at;

  // Quando a sessão termina, a mensagem "Jogo iniciado" dá lugar ao resumo da última sessão.
  useEffect(() => {
    if (lastExitAt) setResult(prev => (prev?.ok ? null : prev));
  }, [lastExitAt]);

  async function play(ignoreVendorMismatch = false) {
    setBusy(true);
    setResult(null);
    try {
      // Sem perfil salvo, grava o mesmo que a interface mostra (recomendado pela VRAM ou Series X).
      if (!settings.profile) await update({ profile: recommendedProfile(settings.systemInfo) ?? 'series-x' });
      const r = await api.launchGame({ ignoreVendorMismatch });
      const mismatch = /^vendor-mismatch:(\w+):(\w+)$/.exec(r.message);
      if (mismatch) {
        setBusy(false);
        if (window.confirm(t('vendorMismatchConfirm', { build: mismatch[1], gpu: mismatch[2] }))) await play(true);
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
  const label = busy ? t('launching') : running ? (status?.source === 'external' ? t('gameRunningExternal') : t('gameRunning')) : t('play');

  return (
    <div className={`launch${large ? ' large' : ''}`}>
      <button className="button primary play-button" disabled={!ready || busy || running} onClick={() => void play()} data-testid="play">
        <span className={`play-icon${running ? ' running' : ''}`} aria-hidden="true">
          {running ? '' : '▶'}
        </span>
        <span>{label}</span>
      </button>
      {!ready && <div className="launch-note">{t('playNeedsSetup')}</div>}
      {result && (
        <div className={`inline-result ${result.ok ? 'ok' : 'error'}`} data-testid="launch-result">
          {result.text}
        </div>
      )}
      {!result && !running && status?.lastExit && (
        <div className="launch-note">
          {t('lastSession', { duration: formatDuration(status.lastExit.durationSec), code: status.lastExit.code ?? '?' })}
        </div>
      )}
    </div>
  );
}
