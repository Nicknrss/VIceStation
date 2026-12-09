import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { api } from './api';
import './styles.css';

// Erros não capturados do renderer vão para o log de diagnóstico do main process.
window.addEventListener('error', e => {
  try {
    api.log('error', `${e.message} @ ${e.filename}:${e.lineno}:${e.colno}`);
  } catch {
    /* preload indisponível */
  }
});
window.addEventListener('unhandledrejection', e => {
  try {
    api.log('error', `Promise rejeitada: ${e.reason instanceof Error ? e.reason.stack ?? e.reason.message : String(e.reason)}`);
  } catch {
    /* preload indisponível */
  }
});

const container = document.getElementById('root');
if (!container) throw new Error('Elemento #root ausente em index.html');
createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
