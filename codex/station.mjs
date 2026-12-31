/**
 * Monta o VIce-Codex-VIceStation.zip, o pacote que a aba VIce Codex do VIceStation baixa sozinha da release do Codex:
 * codex.json, web/ (a tela) e engine/ (o leitor do save e o ajudante dos consoles). Só no Windows.
 *
 *   node station.mjs [pasta do vice-codex] [arquivo .zip]
 *
 * Antes: "npm run build" e "python consoles/build.py" no vice-codex.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const src = path.resolve(process.argv[2] ?? '.');
const out = path.resolve(process.argv[3] ?? 'VIce-Codex-VIceStation.zip');
const station = path.join(src, 'station');
// Rodando de dentro do VIceStation, o motor vem da pasta ao lado.
const engine = path.join(path.dirname(fileURLToPath(import.meta.url)), 'engine');
if (!fs.existsSync(station) && fs.existsSync(engine)) fs.cpSync(engine, station, { recursive: true });

const need = f => { if (!fs.existsSync(path.join(src, f))) throw new Error(`Falta ${f} em ${src}`); return path.join(src, f); };
const web = need('dist');
need('dist/index.html');
const consoles = need('src-tauri/consoles/ViceCodexConsoles.exe');
const { version } = JSON.parse(fs.readFileSync(need('package.json'), 'utf8'));

execFileSync('cargo', ['build', '--release', '--locked'], { cwd: station, stdio: 'inherit' });

const temp = fs.mkdtempSync(path.join(path.dirname(out), 'station-'));
try {
  // O que só serve ao site fica de fora.
  const site = new Set(['robots.txt', 'sitemap.xml', 'share.jpg', 'sw.js', 'save.wasm']);
  fs.cpSync(web, path.join(temp, 'web'), { recursive: true, filter: f => !(path.dirname(f) === web && site.has(path.basename(f))) });
  fs.mkdirSync(path.join(temp, 'engine', 'consoles'), { recursive: true });
  fs.copyFileSync(path.join(station, 'target', 'release', 'vicecodex-engine.exe'), path.join(temp, 'engine', 'vicecodex-engine.exe'));
  fs.copyFileSync(consoles, path.join(temp, 'engine', 'consoles', 'ViceCodexConsoles.exe'));
  fs.writeFileSync(path.join(temp, 'codex.json'), JSON.stringify({ version, api: 1 }));
  fs.rmSync(out, { force: true });
  execFileSync(path.join(process.env.SystemRoot, 'System32', 'tar.exe'), ['-a', '-cf', out, '-C', temp, 'codex.json', 'web', 'engine']);
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
console.log(`${out}: ${version}, ${Math.round(fs.statSync(out).size / 1048576)} MB`);
