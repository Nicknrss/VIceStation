/**
 * Gera assets/icon.png (1024×1024) e assets/icon-256.png a partir do monograma VC.
 * Executar com: npx electron scripts/render-icon.cjs
 * O electron-builder converte o PNG no .ico do executável e do instalador.
 */
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

// Mesmos caminhos de src/components/Logo.tsx (VC_PATHS): o V em dois braços, para a dobra do metal.
const V_LEFT = 'M0 0H66L152 146V235Q139 235 126 214Z';
const V_RIGHT = 'M152 146L238 0H304L178 214Q165 235 152 235Z';
const C = 'M640 0L594 58H432Q376 58 376 120Q376 182 432 182H604L558 240H420Q308 240 308 120Q308 0 420 0Z';

const svg = (size) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="#34363b"/><stop offset=".55" stop-color="#1b1c1f"/><stop offset="1" stop-color="#0d0d0f"/></linearGradient>
    <radialGradient id="glow" cx=".5" cy=".42" r=".55"><stop offset="0" stop-color="#ffffff" stop-opacity=".10"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
    <linearGradient id="gloss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".13"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>
    <linearGradient id="l" x1="0" y1="0" x2=".55" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#b9b9bd"/></linearGradient>
    <linearGradient id="r" x1="1" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#c9c9cd"/><stop offset="1" stop-color="#55565b"/></linearGradient>
    <linearGradient id="c" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#a9a9ae"/><stop offset="1" stop-color="#e6e6e9"/></linearGradient>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="18" stdDeviation="18" flood-color="#000" flood-opacity=".55"/></filter>
  </defs>
  <rect x="24" y="24" width="976" height="976" rx="220" fill="url(#bg)"/>
  <rect x="24" y="24" width="976" height="976" rx="220" fill="url(#glow)"/>
  <path d="M244 24H780A220 220 0 0 1 1000 244V420Q512 520 24 420V244A220 220 0 0 1 244 24Z" fill="url(#gloss)"/>
  <rect x="25.5" y="25.5" width="973" height="973" rx="218.5" fill="none" stroke="#ffffff" stroke-opacity=".16" stroke-width="3"/>
  <g transform="translate(152 386) scale(1.125)" filter="url(#shadow)">
    <path d="${V_RIGHT}" fill="url(#r)"/><path d="${V_LEFT}" fill="url(#l)"/><path d="${C}" fill="url(#c)"/>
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
