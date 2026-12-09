import { useEffect, useState } from 'react';
import type { ExeResult } from '../../../shared/types';
import { api, errorMessage } from '../../api';
import { useApp } from '../../state/AppContext';

export function GamePage() {
  const { t, settings, update } = useApp();
  const [check, setCheck] = useState<ExeResult | null>(null);
  const [message, setMessage] = useState<ExeResult | null>(null);
  const exe = settings.gameExePath;

  useEffect(() => {
    let alive = true;
    setCheck(null);
    if (exe) void api.inspectGameExe(exe).then(r => alive && setCheck(r));
    return () => {
      alive = false;
    };
  }, [exe]);

  async function change() {
    try {
      const r = await api.chooseGameExe();
      if (!r) return;
      setMessage(r);
      if (r.ok && r.path) await update({ gameExePath: r.path });
    } catch (e) {
      setMessage({ ok: false, message: errorMessage(e) });
    }
  }

  const sys = settings.systemInfo;
  return (
    <div data-testid="game-page">
      <article className="settings-card">
        <div className="eyebrow">{t('originalGame')}</div>
        <h2>{t('selectedExe')}</h2>
        <p className="path">{exe ?? t('noExe')}</p>
        {exe && check && <div className={`inline-result ${check.ok ? 'ok' : 'error'}`}>{check.ok ? t('exeOk') : t('exeMissing')}</div>}
        {message && !message.ok && <div className="inline-result error">{message.message}</div>}
        <div className="muted-note">{t('gameNotice')}</div>
        <div className="button-row">
          <button className="button secondary" onClick={() => void change()}>
            {exe ? t('changeExe') : t('browseExe')}
          </button>
          {exe && check?.ok && (
            <button className="button secondary" onClick={() => void api.showInFolder(exe)}>
              {t('showInFolder')}
            </button>
          )}
        </div>
      </article>
      <article className="settings-card">
        <div className="eyebrow">{t('hardware')}</div>
        {sys ? (
          <>
            <p>{sys.gpu}</p>
            <p>{sys.cpu}</p>
            <p>{sys.ram}</p>
          </>
        ) : (
          <p>{t('notDetected')}</p>
        )}
      </article>
    </div>
  );
}
