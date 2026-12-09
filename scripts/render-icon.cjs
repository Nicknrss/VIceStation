/**
 * Gera assets/icon.png (1024×1024) e assets/icon-256.png a partir do monograma VC.
 * Executar com: npx electron scripts/render-icon.cjs
 * O electron-builder converte o PNG no .ico do executável e do instalador.
 */
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

// Mesmos caminhos de src/components/Logo.tsx (VC_PATHS).
const V = 'M0 0H66L152 146L238 0H304L178 214Q152 256 126 214Z';
const C = 'M640 0L594 58H432Q376 58 376 120Q376 182 432 182H604L558 240H420Q308 240 308 120Q308 0 420 0Z';

const svg = (size) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2e2e2e"/><stop offset="1" stop-color="#1a1a1a"/></linearGradient>
    <linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fafafa"/><stop offset="1" stop-color="#9c9c9c"/></linearGradient>
    <linearGradient id="b" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fafafa"/><stop offset="1" stop-color="#9c9c9c"/></linearGradient>
  </defs>
  <rect x="24" y="24" width="976" height="976" rx="220" fill="url(#bg)"/>
  <rect x="25.5" y="25.5" width="973" height="973" rx="218.5" fill="none" stroke="#ffffff" stroke-opacity=".14" stroke-width="3"/>
  <g transform="translate(152 392) scale(1.125)">
    <path d="${V}" fill="url(#a)"/><path d="${C}" fill="url(#b)"/>
  </g>
</svg>`;

async function render(size, file) {
  const win = new BrowserWindow({ width: size, height: size, show: false, frame: false, transparent: true, webPreferences: { offscreen: true } });
  win.webContents.setZoomFactor(1);
  const html = `<html><body style="margin:0;background:transparent">${svg(size)}</body></html>`;
  const tmp = path.join(require('node:os').tmpdir(), `vs-icon-${size}.html`);
  fs.writeFileSync(tmp, html);
  await win.loadFile(tmp);
  await new Promise((r) => setTimeout(r, 400));
  const image = await win.webContents.capturePage({ x: 0, y: 0, width: size, height: size });
  const full = image.resize({ width: size, height: size, quality: 'best' });
  fs.writeFileSync(file, full.toPNG());
  // Versão 256 px para a janela/barra de tarefas, reduzida da mesma imagem.
  fs.writeFileSync(file.replace(/\.png$/, '-256.png'), full.resize({ width: 256, height: 256, quality: 'best' }).toPNG());
  win.destroy();
  fs.rmSync(tmp, { force: true });
  console.log('gerado', file, image.getSize());
}

app.disableHardwareAcceleration();
// Sem este handler o app encerraria ao destruir a janela de renderização.
app.on('window-all-closed', () => {});
app.whenReady().then(async () => {
  const out = path.join(__dirname, '..', 'assets');
  fs.mkdirSync(out, { recursive: true });
  await render(1024, path.join(out, 'icon.png'));
  app.quit();
});
