import { Component, type ErrorInfo, type ReactNode } from 'react';
import { LOCALES, type Locale } from '../../shared/types';
import { api } from '../api';
import { createT } from '../i18n';

interface State {
  error: Error | null;
}

/** Evita a tela vazia: se um componente quebrar, mostra o erro, registra no log e oferece recarregar. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    try {
      api.log('error', `Erro de renderização: ${error.stack ?? error.message}\n${info.componentStack ?? ''}`);
    } catch {
      /* preload indisponível */
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    // Sem o contexto do app aqui: usa o idioma que o AppContext pôs no <html lang>.
    const lang = document.documentElement.lang as Locale;
    const t = createT(LOCALES.includes(lang) ? lang : 'pt-BR');
    return (
      <div className="boot-screen">
        <div className="settings-card" role="alert">
          <h2>{t('errorTitle')}</h2>
          <p>{this.state.error.message}</p>
          <div className="muted-note">{t('errorText')}</div>
          <button className="button primary" onClick={() => location.reload()}>
            {t('reload')}
          </button>{' '}
          <button className="button secondary" onClick={() => void api.openReport(this.state.error?.message ?? '', true)}>
            {t('rpTitle')}
          </button>
        </div>
      </div>
    );
  }
}
