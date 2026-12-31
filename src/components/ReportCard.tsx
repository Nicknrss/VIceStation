import { useEffect, useRef, useState } from 'react';
import type { ReportInfo } from '../../shared/report';
import { api } from '../api';
import { useApp } from '../state/AppContext';

/** O jogador conta o que houve, vê o que vai junto e o GitHub abre com tudo preenchido. */
function ReportForm({ onClose }: { onClose?: () => void }) {
  const { t } = useApp();
  const [what, setWhat] = useState('');
  const [withLog, setWithLog] = useState(true);
  const [info, setInfo] = useState<ReportInfo | null>(null);
  useEffect(() => {
    void api.getReport().then(setInfo, () => undefined);
  }, []);
  return (
    <>
      <textarea className="text-input" rows={5} maxLength={3000} autoFocus={!!onClose} aria-label={t('rpWhat')} placeholder={t('rpWhat')} value={what} onChange={e => setWhat(e.target.value)} data-testid="report-what" />
      <label className="check-row">
        <input type="checkbox" checked={withLog} onChange={e => setWithLog(e.target.checked)} data-testid="report-log" />
        <span>{t('rpLog')}</span>
      </label>
      {info && (
        <details data-testid="report-preview">
          <summary>{t('rpSee')}</summary>
          <pre className="log-view">{[`VIceStation ${info.version}`, info.larp, info.system, ...(withLog && info.log ? ['', info.log] : [])].filter((l, i) => l || i > 2).join('\n')}</pre>
        </details>
      )}
      <div className="button-row">
        <button
          className="button primary"
          disabled={!what.trim()}
          onClick={() => {
            void api.openReport(what, withLog);
            onClose?.();
          }}
          data-testid="report-open"
        >
          {t('rpOpen')}
        </button>
        {onClose && (
          <button className="button text" onClick={onClose} data-gamepad-cancel data-testid="report-close">
            {t('modsClose')}
          </button>
        )}
      </div>
    </>
  );
}

let show: (() => void) | null = null;
/** Abre a janela de relato por cima de qualquer tela. */
export const openReportDialog = (): void => show?.();

/** Botão de relatar, com ícone e texto: no título de todas as páginas, no Big Picture e no aviso de fechamento com erro. */
export function ReportButton({ className = 'button secondary small', testId = 'report-button' }: { className?: string; testId?: string }) {
  const { t } = useApp();
  return (
    <button className={`${className} report-button`} onClick={openReportDialog} data-testid={testId}>
      <svg className="bp-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 5h16v11h-8l-4.5 4v-4H4zM12 8v3.2M12 13.4h.01" />
      </svg>
      <span>{t('rpTitle')}</span>
    </button>
  );
}

export function ReportHost() {
  const { t } = useApp();
  const [open, setOpen] = useState(false);
  const before = useRef<HTMLElement | null>(null);
  useEffect(() => {
    show = () => {
      before.current = document.activeElement as HTMLElement | null;
      setOpen(true);
    };
    return () => {
      show = null;
    };
  }, []);
  const close = () => {
    setOpen(false);
    before.current?.focus();
  };
  if (!open) return null;
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={e => e.target === e.currentTarget && close()}>
      <div className="modal report-card" role="dialog" aria-modal="true" aria-labelledby="report-title" data-testid="report-dialog" onKeyDown={e => e.key === 'Escape' && close()}>
        <h2 id="report-title">{t('rpTitle')}</h2>
        <p>{t('rpText')}</p>
        <ReportForm onClose={close} />
      </div>
    </div>
  );
}
