import { useState } from 'react';
import { api, errorMessage } from '../api';
import { useApp } from '../state/AppContext';

/**
 * Visão geral: as edições pagas não vêm ligadas, e quase todo mundo que as tem não sabe disso. Os arquivos do jogo são iguais
 * em todas as edições, então não há como saber qual a pessoa comprou: o aviso pergunta e só liga o que ela confirmar.
 */
export function EditionsPrompt() {
  const { t, settings, update, setSettings } = useApp();
  const [ultimate, setUltimate] = useState(false);
  const [vintage, setVintage] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  if (message?.ok) return <div className="inline-result ok" role="status" data-testid="editions-prompt-done">{message.text}</div>;
  if (!settings.larpDir || settings.editionsAsked || settings.editionUltimate || settings.editionVintage) return null;

  async function activate() {
    setBusy(true);
    try {
      const r = await api.setEditions({ ultimate, vintage });
      if (!r.ok || !r.data) throw new Error(r.error ?? '');
      setSettings(r.data.settings);
      setMessage({ ok: true, text: t('edSaved') });
    } catch (e) {
      setMessage({ ok: false, text: t('edFailed', { error: errorMessage(e) }) });
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="settings-card editions-prompt" data-testid="editions-prompt">
      <div>
        <h2>{t('edAskTitle')}</h2>
        <p>{t('edAskText')}</p>
      </div>
      <div className="editions-prompt-side">
        <label className="check-row">
          <input type="checkbox" checked={ultimate} onChange={e => setUltimate(e.target.checked)} data-testid="editions-prompt-ultimate" />
          <strong>{t('edUltimate')}</strong>
        </label>
        <label className="check-row">
          <input type="checkbox" checked={vintage} onChange={e => setVintage(e.target.checked)} data-testid="editions-prompt-vintage" />
          <strong>{t('edVintage')}</strong>
        </label>
        <div className="button-row">
          <button className="button primary" disabled={busy || (!ultimate && !vintage)} onClick={() => void activate()} data-testid="editions-prompt-go">
            {t('edAskGo')}
          </button>
          <button className="button text" onClick={() => void update({ editionsAsked: true })} data-testid="editions-prompt-no">
            {t('edAskNo')}
          </button>
        </div>
        {message && <div className="inline-result error">{message.text}</div>}
      </div>
    </article>
  );
}
