import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useGameArt } from '../state/useGame';

/**
 * Moldura dos avisos que abrem sozinhos (versão nova, port novo): a arte do jogo instalado no alto, com o título por
 * cima; o conteúdo; e os botões sempre à vista embaixo. Sem a arte (jogo não escolhido), fica só a cor da paleta.
 */
export function NoticeDialog({ role = 'dialog', wide = false, titleId, title, sub, actions, children, ...data }: {
  role?: 'dialog' | 'alertdialog';
  wide?: boolean;
  titleId: string;
  title: ReactNode;
  sub?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  'data-testid': string;
  'data-kind'?: string;
}) {
  const art = useGameArt();
  // No body: dentro de um cartão com efeito de vidro, o aviso ficaria preso ao cartão.
  return createPortal(
    <div className="modal-backdrop" role="presentation">
      <div className={`modal notice${wide ? ' wide' : ''}`} role={role} aria-modal="true" aria-labelledby={titleId} {...data}>
        <header className="notice-head">
          {art?.wide && <div className="notice-art" style={{ backgroundImage: `url("${art.wide}")` }} aria-hidden="true" />}
          <h2 id={titleId}>{title}</h2>
          {sub && <p>{sub}</p>}
        </header>
        {children && <div className="notice-body">{children}</div>}
        {actions && <footer className="notice-foot">{actions}</footer>}
      </div>
    </div>,
    document.body,
  );
}
