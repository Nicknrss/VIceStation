import { Component, type ErrorInfo, type ReactNode } from 'react';
import { api } from '../api';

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
    return (
      <div className="boot-screen">
        <div className="settings-card" role="alert">
          <h2>Algo deu errado</h2>
          <p>{this.state.error.message}</p>
          <div className="muted-note">O erro foi registrado no log de diagnóstico.</div>
          <button className="button primary" onClick={() => location.reload()}>
            Recarregar
          </button>
        </div>
      </div>
    );
  }
}
