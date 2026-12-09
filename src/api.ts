import type { ViceStationApi } from '../shared/types';

declare global {
  interface Window {
    viceStation: ViceStationApi;
  }
}

/** Acesso tipado à API do preload. Falha cedo e com mensagem clara se o preload não carregou. */
export const api: ViceStationApi = new Proxy({} as ViceStationApi, {
  get(_target, prop: keyof ViceStationApi) {
    const bridge = window.viceStation;
    if (!bridge) throw new Error('A ponte com o Electron (preload) não foi carregada.');
    return bridge[prop];
  },
});

export function errorMessage(error: unknown): string {
  const msg = error instanceof Error ? error.message : String(error);
  // O Electron prefixa erros de IPC com "Error invoking remote method '...': Error: "
  return msg.replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
}
