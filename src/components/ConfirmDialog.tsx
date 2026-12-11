/**
 * Confirmação dentro do app, no lugar do window.confirm: a janela nativa do Windows não recebe o foco do
 * controle (no Big Picture só dava para responder com o mouse). Esta funciona com controle (direcional
 * escolhe, A confirma, B cancela), teclado (Enter, Esc) e mouse.
 *
 *   if (!(await askConfirm(t('stopConfirm')))) return;
 */
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../state/AppContext';

interface Request {
  id: number;
  message: string;
  resolve(ok: boolean): void;
}

let show: ((r: Request) => void) | null = null;
let nextId = 1;
const queue: Request[] = [];

/** Pergunta e espera a resposta. Sem a janela montada (não deve acontecer), cai no confirm nativo. */
export function askConfirm(message: string): Promise<boolean> {
  return new Promise(resolve => {
    const r = { id: nextId++, message, resolve };
    if (show) show(r);
    else if (typeof window.confirm === 'function') resolve(window.confirm(message));
    else queue.push(r);
  });
}

export function ConfirmHost() {
  const { t } = useApp();
  const [items, setItems] = useState<Request[]>([]);
  const before = useRef<HTMLElement | null>(null);
  useEffect(() => {
    show = r => {
      before.current ??= document.activeElement as HTMLElement | null;
      setItems(list => [...list, r]);
    };
    if (queue.length) setItems(queue.splice(0));
    return () => {
      show = null;
    };
  }, []);
  const current = items[0];
  useEffect(() => {
    if (!current) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        answer(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  function answer(ok: boolean) {
    if (!current) return;
    current.resolve(ok);
    setItems(list => {
      const rest = list.slice(1);
      // Devolve o foco ao botão que abriu a pergunta (o controle continua de onde estava).
      if (!rest.length) {
        const el = before.current;
        before.current = null;
        requestAnimationFrame(() => el?.isConnected && el.focus({ preventScroll: true }));
      }
      return rest;
    });
  }
  if (!current) return null;
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={e => e.target === e.currentTarget && answer(false)}>
      <div key={current.id} className="modal confirm-modal" role="alertdialog" aria-modal="true" aria-describedby="confirm-text" data-testid="confirm-dialog">
        <p id="confirm-text">{current.message}</p>
        <div className="button-row">
          <button className="button primary" autoFocus onClick={() => answer(true)} data-testid="confirm-yes">
            {t('confirmYes')}
          </button>
          <button className="button secondary" onClick={() => answer(false)} data-testid="confirm-no" data-gamepad-cancel>
            {t('confirmNo')}
          </button>
        </div>
      </div>
    </div>
  );
}
