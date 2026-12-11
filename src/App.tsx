/**
 * Inicialização do renderer.
 *
 * Fluxo (corrige o painel "morto" da 0.2.6):
 *   1. Busca informações do app e as configurações no main process.
 *   2. Na primeira execução após atualizar da ≤ 0.2.6, importa os dados antigos do localStorage.
 *   3. Renderiza o onboarding ou o painel conforme settings.onboarding.completed, que é a única
 *      fonte da verdade. Concluir o onboarding grava primeiro e só então troca de tela.
 */
import { useEffect, useState } from 'react';
import type { AppInfo, LegacyLocalData, Settings } from '../shared/types';
import { api, errorMessage } from './api';
import { createT, matchLocale } from './i18n';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Dashboard } from './dashboard/Dashboard';
import { Onboarding } from './onboarding/Onboarding';
import { AppProvider, useApp } from './state/AppContext';
import { GamepadNav } from './gamepad/GamepadNav';
import { MapWindow } from './map/MapWindow';
import { ConfirmHost } from './components/ConfirmDialog';

type Boot = { status: 'loading' } | { status: 'ready'; info: AppInfo; settings: Settings } | { status: 'error'; message: string };

function readLegacyLocalStorage(): LegacyLocalData {
  try {
    return {
      language: localStorage.getItem('vs-language'),
      gameExe: localStorage.getItem('vs-game-exe'),
      systemInfo: localStorage.getItem('vs-system-info'),
      themeMode: localStorage.getItem('vs-theme-mode'),
      setupComplete: localStorage.getItem('vs-setup-complete'),
    };
  } catch {
    return {};
  }
}

export function App() {
  const [boot, setBoot] = useState<Boot>({ status: 'loading' });

  useEffect(() => {
    let alive = true;
    (async () => {
      const [info, loaded] = await Promise.all([api.getAppInfo(), api.getSettings()]);
      const settings = loaded.legacyImported ? loaded : await api.importLegacy(readLegacyLocalStorage());
      document.body.dataset.material = info.material;
      if (alive) setBoot({ status: 'ready', info, settings });
    })().catch(error => {
      const message = errorMessage(error);
      try {
        api.log('error', `Falha na inicialização: ${message}`);
      } catch {
        /* preload indisponível */
      }
      if (alive) setBoot({ status: 'error', message });
    });
    return () => {
      alive = false;
    };
  }, []);

  if (boot.status === 'loading') return <div className="boot-screen" aria-busy="true" />;
  if (boot.status === 'error') {
    // Sem as configurações: segue o idioma do Windows.
    const t = createT(matchLocale(navigator.language));
    return (
      <div className="boot-screen">
        <div className="settings-card">
          <h2>{t('bootError')}</h2>
          <p>{boot.message}</p>
          <button className="button primary" onClick={() => location.reload()}>
            {t('reload')}
          </button>
        </div>
      </div>
    );
  }
  return (
    <ErrorBoundary>
      <AppProvider info={boot.info} initial={boot.settings}>
        <Root />
      </AppProvider>
    </ErrorBoundary>
  );
}

function Root() {
  const { settings } = useApp();
  // Janela do mapa (index.html#map): só o mapa, sem o painel.
  if (location.hash === '#map') return <MapWindow />;
  return (
    <>
      {settings.onboarding.completed ? <Dashboard /> : <Onboarding />}
      <GamepadNav />
      <ConfirmHost />
    </>
  );
}
