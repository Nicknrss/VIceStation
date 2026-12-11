import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/**
 * CSP restritiva apenas no build de produção. No modo dev o Vite/React Refresh precisa de script inline
 * e de WebSocket, que essa política bloquearia.
 */
const productionCsp = (): Plugin => ({
  name: 'vice-station-csp',
  apply: 'build',
  transformIndexHtml: (html, ctx) =>
    html.replace(
      '<head>',
      // second.html é a segunda tela (celular), servida pelo próprio VIceStation por HTTP: fala com a API dele.
      // index.html é o app: sem rede; a imagem do mapa vem pelo protocolo vsmap:.
      /second\.html$/.test(ctx.filename)
        ? `<head>\n    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'" />`
        : `<head>\n    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: vsmap:; connect-src 'none'; object-src 'none'; base-uri 'none'" />`,
    ),
});

export default defineConfig({
  plugins: [react(), productionCsp()],
  // Caminhos relativos: o build é carregado via file:// pelo Electron.
  base: './',
  build: {
    outDir: 'build/renderer',
    emptyOutDir: true,
    rolldownOptions: { input: { main: 'index.html', second: 'second.html' } },
    target: 'chrome140',
  },
  server: { port: 5173, strictPort: true },
});
