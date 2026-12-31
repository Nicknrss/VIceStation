/**
 * Roda antes da tela do VIce Codex. Faz o papel do Tauri: os comandos do app vão para o VIceStation por vicecodex://app/__ipc.
 * O controle fica em pad.js, servido junto.
 */
(() => {
  const view = new URLSearchParams(location.search).get('view') || 'tab';
  // Só o que a tela do Codex usa do Tauri.
  const callbacks = new Map();
  const listeners = new Map(); // id → [evento, callback]
  let last = 0;
  const post = async (cmd, args) => {
    const r = await fetch(`/__ipc/${encodeURIComponent(cmd)}?view=${view}`, { method: 'POST', body: JSON.stringify(args || {}) });
    const out = await r.json();
    if (r.headers.get('X-Codex-Error')) throw out;
    return out;
  };
  const invoke = async (cmd, args) => {
    if (cmd === 'game_art') return (await fetch('/__art')).arrayBuffer();
    if (cmd === 'plugin:event|listen') {
      listeners.set(++last, [args.event, args.handler]);
      return last;
    }
    if (cmd === 'plugin:event|unlisten') return void listeners.delete(args.eventId);
    return post(cmd, args);
  };
  // O Codex segue o idioma do VIceStation, até a pessoa escolher outro nele.
  if (localStorage.getItem('vice-codex-lang')) {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(history.state, '', url);
  }
  window.isTauri = true;
  window.__TAURI_INTERNALS__ = {
    invoke,
    transformCallback(fn, once) {
      const id = crypto.getRandomValues(new Uint32Array(1))[0];
      callbacks.set(id, v => { if (once) callbacks.delete(id); fn(v); });
      return id;
    },
    unregisterCallback: id => void callbacks.delete(id),
    convertFileSrc: (path, scheme) => (scheme === 'codeximg' ? `/__img/${encodeURIComponent(path)}` : path),
    metadata: { currentWindow: { label: 'main' }, currentWebview: { windowLabel: 'main', label: 'main' } },
  };
  window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener: (_event, id) => void listeners.delete(id) };
  (async () => {
    for (let after = -1; ; ) {
      try {
        const r = await post('events', { after });
        after = r.n;
        for (const e of r.events) for (const [id, [name, cb]] of listeners) if (name === e.event) callbacks.get(cb)?.({ event: name, id, payload: e.payload });
      } catch {
        await new Promise(f => setTimeout(f, 3000));
      }
    }
  })();

  if (view === 'mini') {
    const css = document.createElement('style');
    css.textContent = '[data-tauri-drag-region]{-webkit-app-region:drag}[data-tauri-drag-region] :is(button,a,input){-webkit-app-region:no-drag}';
    document.head.append(css);
  }
  if (view !== 'tab') return;
  // Na primeira vez, claro ou escuro como o VIceStation. Depois vale o que for escolhido no Codex.
  const look = new URLSearchParams(location.search).get('look');
  if (look && !localStorage.getItem('vice-codex-look-3')) localStorage.setItem('vice-codex-look-3', JSON.stringify({ palette: 'sunset', theme: look === 'light' ? 'light' : 'dark' }));
})();
