/**
 * Gera assets/logo.svg, assets/icon.png (1024×1024) e assets/icon-256.png: "VS" sobre o pôr do sol de Vice City.
 * Executar com: npx electron scripts/render-icon.cjs
 * O electron-builder converte o PNG no .ico do executável e do instalador. Desenho próprio, sem arte do jogo.
 */
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

// Mesmas letras de src/components/Logo.tsx (VS_PATHS); aqui, com a arte em volta.
const V = 'M0 0H66L152 146L238 0H304L178 214Q152 256 126 214Z';
const S = 'M640 0L594 58H412Q392 58 392 74.5Q392 91 412 91H534Q634 91 634 165.5Q634 240 534 240H284L330 182H540Q566 182 566 165.5Q566 149 540 149H412Q324 149 324 74.5Q324 0 412 0Z';

// Palmeira: folhas em arco com recortes e o tronco.
function palm(x,y,s,h,c,lean=0,o=1){let f='';const L=[[-172,1],[-148,1.05],[-118,.9],[-62,.9],[-32,1.05],[-8,1],[18,.72],[162,.72]];
 for(const [a,k] of L){const r=a*Math.PI/180,len=150*k,ex=Math.cos(r)*len,ey=Math.sin(r)*len*.75+38*k,cx=Math.cos(r)*len*.55,cy=Math.sin(r)*len*.75-34;
  const pt=t=>[2*(1-t)*t*cx+t*t*ex,2*(1-t)*t*cy+t*t*ey];let up='M0 0',dn='';const n=9;
  for(let i=1;i<=n;i++){const t=i/n,[px,py]=pt(t),[qx,qy]=pt((i-.55)/n);up+=`L${px.toFixed(1)} ${py.toFixed(1)}`;const d=34*Math.sin(Math.PI*Math.min(1,t*.85+.12));dn=`L${(px+Math.sign(ex)*4).toFixed(1)} ${(py+d).toFixed(1)}L${qx.toFixed(1)} ${(qy+7).toFixed(1)}`+dn}
  f+=up+dn+'Z'}
 return `<g transform="translate(${x} ${y}) scale(${s})" fill="${c}" opacity="${o}"><path d="${f}"/><path d="M-7 0Q${lean*.4-6} ${h*.5} ${lean-13} ${h}H${lean+13}Q${lean*.4+10} ${h*.5} 8 0Z"/></g>`}
const defs=`<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b5be0"/><stop offset=".34" stop-color="#8a45c4"/><stop offset=".62" stop-color="#d23f8f"/><stop offset=".84" stop-color="#f0706c"/><stop offset="1" stop-color="#f29a45"/></linearGradient>
<linearGradient id="sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset=".5" stop-color="#ff9a4d"/><stop offset="1" stop-color="#ff4d97"/></linearGradient>
<linearGradient id="rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb12e"/><stop offset=".35" stop-color="#ff5f8f"/><stop offset="1" stop-color="#d9149c"/></linearGradient>
<linearGradient id="pk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff4fa3"/><stop offset="1" stop-color="#d0108f"/></linearGradient>
<clipPath id="box"><rect x="52" y="52" width="920" height="920" rx="200"/></clipPath>
<mask id="cut"><rect width="1024" height="1024" fill="#fff"/>${[[470,10],[525,15],[585,21],[650,28],[722,36]].map(([y,h])=>`<rect x="0" y="${y}" width="1024" height="${h}" fill="#000"/>`).join('')}</mask></defs>`;
const frame=inner=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">${defs}<rect x="20" y="20" width="984" height="984" rx="232" fill="#2b0647"/><rect x="34" y="34" width="956" height="956" rx="218" fill="url(#rim)"/><rect x="48" y="48" width="928" height="928" rx="204" fill="#2b0647"/><g clip-path="url(#box)"><rect x="52" y="52" width="920" height="920" fill="url(#sky)"/>${inner}</g></svg>`;
const type=(paths,tf)=>{const p=(st,w,dx=0,dy=0)=>paths.map(d=>`<path d="${d}" fill="${st}" stroke="${st}" stroke-width="${w}" stroke-linejoin="round" transform="translate(${dx} ${dy})"/>`).join('');
 return `<g transform="${tf}">${p('#2b0647',96,10,16)}${p('url(#pk)',64)}${p('#2b0647',36)}${paths.map(d=>`<path d="${d}" fill="#fff"/>`).join('')}</g>`};
const back=`<circle cx="512" cy="480" r="318" fill="url(#sun)" mask="url(#cut)"/>${palm(176,330,1.25,560,'#4a1d86',-30,.9)}${palm(866,270,1.35,600,'#4a1d86',34,.9)}`;
const svg = frame(back + type([V, S], 'translate(128 346) scale(1.2 1.38)'));

async function render(size, file) {
  const win = new BrowserWindow({ width: size, height: size, show: false, frame: false, transparent: true, webPreferences: { offscreen: true } });
  win.webContents.setZoomFactor(1);
  const html = `<html><body style="margin:0;background:transparent">${svg.replace("<svg ", `<svg width="${size}" height="${size}" `)}</body></html>`;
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
  fs.writeFileSync(path.join(out, 'logo.svg'), svg + '\n');
  await render(1024, path.join(out, 'icon.png'));
  app.quit();
});
