/** Utilitários compartilhados pelos testes de ponta a ponta (não é um arquivo de teste). */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { _electron as electron } from 'playwright-core';

const require = createRequire(import.meta.url);
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ELECTRON = require('electron');
const tempDirs = [];
const running = new Set();

export function tempDir(name) {
  // Caminho completo: no GitHub Actions o TEMP vem no formato curto 8.3 (RUNNER~1), e o app grava o caminho real.
  const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), `vs-${name}-`)));
  tempDirs.push(dir);
  return dir;
}

/** Fecha o app; se não fechar em 10 s, mata o processo para o teste nunca ficar pendurado. */
export async function safeClose(app) {
  running.delete(app);
  let proc;
  try {
    proc = app.process();
  } catch {
    return; // o app já terminou sozinho
  }
  const closed = await Promise.race([app.close().then(() => true, () => false), new Promise(r => setTimeout(() => r(false), 10000))]);
  if (!closed && proc.exitCode === null) proc.kill('SIGKILL');
}

export async function cleanup() {
  for (const app of [...running]) await safeClose(app);
  for (const d of tempDirs) {
    try {
      fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
    } catch {
      /* temporário preso por antivírus/indexador: o Windows limpa depois */
    }
  }
}

export async function launch(userData, extraEnv = {}) {
  const app = await electron.launch({
    executablePath: ELECTRON,
    args: [ROOT, '--lang=pt-BR', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
    // A atualização automática do LARP fica fora dos testes, menos nos que a ligam com um atraso curto.
    // As marcações do VIce Codex instalado neste PC também.
    env: { ...process.env, VICE_STATION_USER_DATA: userData, VICE_STATION_TEST_DISABLE_THROTTLING: '1', VICE_STATION_TEST_QUIET_NEWS: '1', VICE_STATION_TEST_NO_INTRO: '1', VICE_STATION_TEST_PC_FACTS: '{}', VICE_STATION_MODS_URL: 'http://127.0.0.1:9/mods.json', VICE_STATION_SERVERS_URL: 'http://127.0.0.1:9', VICE_STATION_MODS_GITHUB: 'http://127.0.0.1:9', VICE_STATION_ACH_IMAGES: 'http://127.0.0.1:9', VICE_STATION_LARP_AUTO_UPDATE_DELAY_MS: '3600000', VICE_STATION_CODEX_APPDATA: userData, ...extraEnv },
    timeout: 30000,
  });
  running.add(app);
  const page = await app.firstWindow({ timeout: 20000 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.waitForSelector('[data-testid="wizard"], [data-testid="dashboard"]', { timeout: 20000 });
  await focusEmulation(app);
  return { app, page, errors };
}

/**
 * Janela fora de vista no runner: o Chromium pausa requestAnimationFrame e freia timers de página
 * oculta (o desenho do canvas do mapa e a gravação de combinação param de andar). Emular foco
 * pelo debugger do próprio Electron faz a página se comportar como visível/focada.
 */
export async function focusEmulation(app) {
  try {
    await app.evaluate(({ BrowserWindow }) => {
      const w = BrowserWindow.getAllWindows().find(x => !x.isDestroyed());
      if (!w) return;
      if (!w.webContents.debugger.isAttached()) w.webContents.debugger.attach('1.3');
      return w.webContents.debugger.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: true });
    });
  } catch {
    /* sem debugger: segue como estava */
  }
}

export async function navigate(page, id, expected) {
  // Páginas reunidas numa aba do menu: Meu jogo (instalação, ajustes, atualizações) e Saves e backups.
  const parent = { gameSettings: 'game', updates: 'game', news: 'game', backups: 'saves' }[id] ?? id;
  await page.click(`.nav-item[data-page="${parent}"]`);
  if (parent === 'game') await page.click(`[data-testid="page-tabs"] [data-tab="${id}"]`);
  if (parent === 'game' || parent === 'saves') return void (await page.waitForSelector(`[data-page-body="${parent === 'saves' ? 'saves' : id}"]`, { timeout: 5000 }));
  await page.waitForFunction(t => document.querySelector('[data-testid="page-title"]')?.textContent === t, expected, { timeout: 5000 });
}

export const readSettings = dir => JSON.parse(fs.readFileSync(path.join(dir, 'settings.json'), 'utf8'));
export const sha256 = buf => createHash('sha256').update(buf).digest('hex');

const VENDOR_TITLE = { AMD: 'AMD', NVIDIA: 'NVIDIA', Intel: 'Intel Arc' };

/**
 * Pasta LARP falsa com a estrutura de uma build FULL real. Os scripts imitam os oficiais:
 * configure.ps1 grava game-dir.txt; launch.ps1 lê game-dir.txt, grava logs\play.log e "roda" 8 s.
 */
export function makeFakeLarp(dir, { vendor = 'AMD', version = '9.9.9-amd', kind = 'FULL' } = {}) {
  fs.mkdirSync(path.join(dir, 'bin'), { recursive: true });
  const exe = Buffer.from(`fake larp.exe ${vendor} ${version}`);
  fs.writeFileSync(path.join(dir, 'bin', 'larp.exe'), exe);
  fs.writeFileSync(
    path.join(dir, 'BUILD.txt'),
    `LarpCity v${version} - Windows ${VENDOR_TITLE[vendor]} (${kind})\nOfficial LarpCity builds come only from https://github.com/larpcity/larp/releases\nBranch: release/v${version}\nCommit: 0123456789abcdef0123456789abcdef01234567\nShader Cache Impact: NONE\nlarp.exe SHA-256: ${sha256(exe).toUpperCase()}\n`,
  );
  fs.writeFileSync(path.join(dir, 'options.ini'), '; comentário preservado\nframe_rate = 60\n\n; outro comentário\nstream_budget = default\nfsr_fg_version = default\n');
  fs.writeFileSync(
    path.join(dir, 'bin', 'configure.ps1'),
    `param([string]$GameDir)\n$ErrorActionPreference = 'Stop'\n$here = Split-Path -Parent $PSScriptRoot\nif (-not (Test-Path (Join-Path $GameDir 'game_scarlett_master.exe'))) { throw "no game_scarlett_master.exe in $GameDir" }\n$GameDir | Set-Content -Encoding utf8 (Join-Path $here 'game-dir.txt')\nWrite-Host "game folder: $GameDir"\n`,
  );
  fs.writeFileSync(
    path.join(dir, 'bin', 'launch.ps1'),
    `param([switch]$Intro, [switch]$SeriesS)\n$ErrorActionPreference = 'Stop'\n$here = Split-Path -Parent $PSScriptRoot\n$gameDir = (Get-Content (Join-Path $here 'game-dir.txt') -TotalCount 1).Trim()\n$title = Join-Path $gameDir 'game_scarlett_master.exe'\nif (-not (Test-Path $title)) { throw "no game at $title" }\nNew-Item -ItemType Directory -Force (Join-Path $here 'logs') | Out-Null\n"fake run $gameDir series-$(if ($SeriesS) {'s'} else {'x'})" | Set-Content (Join-Path $here 'logs\\play.log')\nWrite-Host "game: $gameDir"\nStart-Sleep -Seconds 8\nexit 0\n`,
  );
  for (const f of ['series-x.cmd', 'series-s.cmd', 'configure.cmd']) fs.writeFileSync(path.join(dir, f), '@echo off\r\n');
  return dir;
}

/** Zip com uma pasta "Larp" na raiz, como os pacotes oficiais (feito com o tar.exe do Windows). */
export function makeFakeLarpZip(zipFile, opts) {
  const work = tempDir('zip');
  makeFakeLarp(path.join(work, 'Larp'), opts);
  const tar = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe');
  execFileSync(tar, ['-a', '-cf', zipFile, '-C', work, 'Larp']);
  return fs.readFileSync(zipFile);
}

/** Muda um ajuste em Ajustes do jogo, qualquer que seja o controle (botões, lista ou deslizante). */
/** Abre uma aba de Ajustes do jogo (recommended, screen, graphics, interface, system, advanced, files). */
export async function gsTab(page, id) {
  await page.click(`[data-testid="gs-tab-${id}"]`);
  await page.waitForSelector(`[data-testid="gs-tab-${id}"][aria-selected="true"]`);
}

/** Muda um ajuste do jogo, abrindo a aba onde ele está se precisar. */
export async function setGameSetting(page, key, value) {
  const row = `[data-testid="gs-${key}"]`;
  if (!(await page.locator(row).count()))
    for (const id of ['screen', 'graphics', 'interface', 'system', 'advanced']) {
      await gsTab(page, id);
      if (await page.locator(row).count()) break;
    }
  const select = page.locator(`${row} select`);
  if (await select.count()) await select.selectOption(value);
  else await page.click(`${row} [data-choice="${value}"]`);
  await page.waitForSelector(`${row}[data-value="${value}"]`);
}

const lines = s => String(s ?? '').split('\n').map(esc).join('<br>');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Imita as páginas do github.com que o VIceStation lê (releases/latest, releases.atom,
 * releases/expanded_assets/<tag>, releases/tag/<tag>) a partir de releases no formato da API.
 * Devolve true se respondeu. feedLimit imita o feed do GitHub, que só traz as mais recentes.
 */
export function serveGithubWeb(req, res, releases, { feedLimit = 10, noLatest = false, emptyAssetsFor = [] } = {}) {
  const url = req.url.split('?')[0];
  const list = releases.filter(r => !r.draft).sort((a, b) => (b.published_at ?? '').localeCompare(a.published_at ?? ''));
  const byTag = tag => list.find(r => r.tag_name === decodeURIComponent(tag));
  if (url === '/releases/latest') {
    const stable = list.find(r => !r.prerelease);
    if (!stable || noLatest) return res.writeHead(404).end(), true;
    return res.writeHead(302, { Location: `https://github.com/larpcity/larp/releases/tag/${encodeURIComponent(stable.tag_name)}` }).end(), true;
  }
  // github.com/<repo>/releases?page=N: 10 releases por página, no formato das seções do GitHub.
  if (url === '/releases') {
    const page = Number(/[?&]page=(\d+)/.exec(req.url)?.[1] ?? 1);
    const sections = list.slice((page - 1) * 10, page * 10).map(r =>
      `<section id="release-${esc(r.tag_name)}" aria-labelledby="hd" data-release-anchor="release-${esc(r.tag_name)}">` +
      `<h2 class="sr-only" id="hd">${esc(r.name ?? r.tag_name)}</h2><div class="Box"><div class="Box-body">` +
      `<a href="/larpcity/larp/releases/tag/${esc(r.tag_name)}" class="Link--primary Link">${esc(r.name ?? r.tag_name)}</a>` +
      (r.prerelease ? '<span data-view-component="true" class="Label Label--warning Label--large">Pre-release</span>' : '') +
      `<relative-time class="no-wrap" prefix="" datetime="${r.published_at}"></relative-time>` +
      `<div data-pjax="true" data-test-selector="body-content" class="markdown-body tmp-my-3"><p>${lines(r.body)}</p><div class="highlight"><pre>x</pre></div></div>` +
      `<include-fragment src="https://github.com/larpcity/larp/releases/expanded_assets/${esc(r.tag_name)}"></include-fragment></div></div></section>`).join('\n');
    return res.writeHead(200, { 'Content-Type': 'text/html' }).end(`<html><body>${sections}</body></html>`), true;
  }
  if (url === '/releases.atom') {
    const entries = list.slice(0, feedLimit).map(r =>
      `<entry><id>tag:github.com,2008:Repository/1/${esc(r.tag_name)}</id><updated>${r.published_at}</updated>` +
      `<link rel="alternate" type="text/html" href="https://github.com/larpcity/larp/releases/tag/${esc(r.tag_name)}"/>` +
      `<title>${esc(r.name ?? r.tag_name)}</title><content type="html">${esc(`<p>${lines(r.body)}</p>`)}</content></entry>`).join('');
    return res.writeHead(200, { 'Content-Type': 'application/atom+xml' }).end(`<?xml version="1.0"?><feed>${entries}</feed>`), true;
  }
  let m = /^\/releases\/expanded_assets\/(.+)$/.exec(url);
  if (m) {
    const r = byTag(m[1]);
    if (!r) return res.writeHead(404).end(), true;
    // emptyAssetsFor imita uma resposta transitória sem arquivos (cache envenenado).
    if (emptyAssetsFor.includes(r.tag_name)) return res.writeHead(200, { 'Content-Type': 'text/html' }).end('<ul></ul>'), true;
    const items = r.assets.map(a =>
      `<li class="Box-row"><a href="${esc(a.browser_download_url)}"><span>${esc(a.name)}</span></a>` +
      `${a.digest ? `<span class="Truncate-text">${esc(a.digest)}</span>` : ''}<span class="color-fg-muted">${a.size} Bytes</span></li>`).join('');
    return res.writeHead(200, { 'Content-Type': 'text/html' }).end(`<ul>${items}</ul>`), true;
  }
  m = /^\/releases\/tag\/(.+)$/.exec(url);
  if (m) {
    const r = byTag(m[1]);
    if (!r) return res.writeHead(404).end(), true;
    return res.writeHead(200, { 'Content-Type': 'text/html' }).end(
      `<html><head><title>Release ${esc(r.name ?? r.tag_name)} · larpcity/larp · GitHub</title></head><body><relative-time datetime="${r.published_at}"></relative-time>` +
      `<div class="markdown-body my-3"><p>${lines(r.body)}</p></div></body></html>`), true;
  }
  return false;
}

/**
 * Pasta do VODKA como sai do vodka-win64.zip (arquivos na raiz, sem BUILD.txt). O get-runtimes.ps1 falso
 * cria os arquivos que o VIceStation confere, no -Destination, sem baixar nada.
 */
/** Pasta do Vodka Continued; `old`: a do VODKA de antes (vodka.exe), para os testes de migração. */
export function makeFakeVodka(dir, { version = '1.1.2', exeBytes = 3, old = false } = {}) {
  fs.mkdirSync(path.join(dir, 'shader-replace'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
  fs.writeFileSync(path.join(dir, old ? 'vodka.exe' : 'vodka-continued.exe'), Buffer.alloc(4096, exeBytes));
  fs.writeFileSync(path.join(dir, old ? 'vodka-launcher.exe' : 'vodka-continued-launcher.exe'), Buffer.alloc(1024, 5));
  fs.writeFileSync(path.join(dir, 'shader-replace', '0001.compute.dxil'), Buffer.alloc(64, 7));
  fs.writeFileSync(path.join(dir, 'CHANGELOG.md'), `# Changelog\n\n## ${version} — Test build\n\n- test\n`);
  fs.writeFileSync(
    path.join(dir, 'scripts', 'get-runtimes.ps1'),
    [
      "param([string]$Destination = (Join-Path $PSScriptRoot '..'), [ValidateSet('D3D12','DLSS','DLSSRR','DLSSLATEWARP','DLSSINT8','Streamline','MFG','FSR','SDL3','XeSS')][string[]]$Components)",
      "foreach ($f in $(if (($Components -join '+') -eq 'XeSS') { 'xess\\libxess.dll' } elseif (($Components -join '+') -eq 'DLSSRR') { 'dlss\\nvngx_dlssd.dll' } else { 'D3D12\\D3D12Core.dll','dlss\\nvngx_dlss.dll','streamline\\sl.interposer.dll','mfg\\MFGUnlocker.dll','fsr\\amd_fidelityfx_loader_dx12.dll','SDL3.dll' })) {",
      '  $p = Join-Path $Destination $f; New-Item -ItemType Directory -Force (Split-Path $p) | Out-Null; Set-Content -LiteralPath $p $Components.Count',
      '}',
      "Write-Host \"fake runtimes: $($Components -join '+')\"",
      '',
    ].join('\r\n'),
  );
  return dir;
}

export function makeFakeVodkaZip(zipFile, opts) {
  const work = tempDir('vzip');
  makeFakeVodka(work, opts);
  const tar = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe');
  execFileSync(tar, ['-a', '-cf', zipFile, '-C', work, '.']);
  return fs.readFileSync(zipFile);
}

/**
 * Imita a API do Forgejo do LARP City (git.larpcity.xyz): /api/v1/repos/larpcity/larp/releases.
 * As releases vêm no formato da API; o sha256 vai nas notas (body), como o LARP City publica.
 */
export function serveForge(req, res, releases, repo = 'larpcity/larp') {
  const url = req.url.split('?')[0];
  if (url !== `/api/v1/repos/${repo}/releases`) return false;
  const list = releases.filter(r => !r.draft).sort((a, b) => (b.published_at ?? '').localeCompare(a.published_at ?? ''));
  res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(list));
  return true;
}

/** PNG pequeno e válido (cinza), para os pacotes de mapa dos testes. */
export function tinyPng(w = 8, h = 8) {
  const zlib = require('node:zlib');
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(zlib.crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // 8 bits
  ihdr[9] = 0; // tons de cinza
  const raw = Buffer.alloc((w + 1) * h, 0x80);
  for (let y = 0; y < h; y++) raw[y * (w + 1)] = 0;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

/** Pacote de mapa de teste (map.json + map.png) numa pasta. */
export function makeMapPack(dir, { id = 'test-map', markers = 3 } = {}) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'map.png'), tinyPng());
  const pack = {
    format: 1,
    id,
    name: { en: 'Test map', 'pt-BR': 'Mapa de teste' },
    credit: { text: 'Test credit', url: 'https://example.com/' },
    image: { file: 'map.png', width: 1000, height: 800 },
    categories: [
      { id: 'stunt', name: { en: 'Stunt jumps', 'pt-BR': 'Saltos' }, color: '#ff8800', group: 'Collectibles', icon: ['M20 6 9 17l-5-5'] },
      { id: 'shop', name: 'Shops', color: '#33aaff' },
    ],
    markers: Array.from({ length: markers }, (_, i) => ({ id: `m${i + 1}`, category: i % 2 ? 'shop' : 'stunt', name: `Marker ${i + 1}`, x: 100 + ((i * 50) % 800), y: 100 + ((i * 40) % 600) + Math.floor(i / 16) * 0.5, region: 'Vice City' })),
    // Região da metade esquerda, com um buraco (regra par-ímpar).
    regions: [{ id: 'west', name: { en: 'West side', 'pt-BR': 'Lado oeste' }, rings: [[[0, 0], [500, 0], [500, 800], [0, 800]], [[300, 600], [400, 600], [400, 700], [300, 700]]] }],
  };
  fs.writeFileSync(path.join(dir, 'map.json'), JSON.stringify(pack));
  return pack;
}

/** O mesmo pacote num .zip (dentro de uma pasta, como costuma vir). */
export function makeMapPackZip(zipFile, opts) {
  const src = fs.mkdtempSync(path.join(os.tmpdir(), 'vs-mapzip-'));
  makeMapPack(path.join(src, 'pack'), opts);
  execFileSync(path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe'), ['-a', '-cf', zipFile, '-C', src, 'pack']);
  fs.rmSync(src, { recursive: true, force: true });
}

/**
 * Aceita sozinho as confirmações do app (janela "Sim/Não" do VIceStation, que substituiu o window.confirm).
 * As mensagens ficam em window.__vsConfirms (confirmMessages).
 */
export async function autoConfirm(page) {
  const install = () => {
    if (window.__vsConfirmObserver) return;
    window.__vsConfirms = window.__vsConfirms ?? [];
    const check = () => {
      const yes = document.querySelector('[data-testid="confirm-dialog"]:not([data-auto]) [data-testid="confirm-yes"]');
      if (!yes) return;
      const dialog = yes.closest('[data-testid="confirm-dialog"]');
      dialog.setAttribute('data-auto', '1');
      window.__vsConfirms.push(dialog.querySelector('#confirm-text')?.textContent ?? '');
      yes.click();
    };
    window.__vsConfirmObserver = new MutationObserver(check);
    const start = () => window.__vsConfirmObserver.observe(document.documentElement, { childList: true, subtree: true });
    if (document.documentElement) start();
    else document.addEventListener('DOMContentLoaded', start);
  };
  await page.addInitScript(install);
  await page.evaluate(install);
}
export const confirmMessages = page => page.evaluate(() => window.__vsConfirms ?? []);
