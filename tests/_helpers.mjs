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
  const proc = app.process();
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
    args: [ROOT, '--lang=pt-BR'],
    // A atualização automática do LARP fica fora dos testes, menos nos que a ligam com um atraso curto.
    env: { ...process.env, VICE_STATION_USER_DATA: userData, VICE_STATION_LARP_AUTO_UPDATE_DELAY_MS: '3600000', ...extraEnv },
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
  return { app, page, errors };
}

export async function navigate(page, id, expected) {
  await page.click(`.nav-item[data-page="${id}"]`);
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
    `param([switch]$Intro, [switch]$SeriesS)\n$ErrorActionPreference = 'Stop'\n$here = Split-Path -Parent $PSScriptRoot\n$gameDir = (Get-Content (Join-Path $here 'game-dir.txt') -TotalCount 1).Trim()\nNew-Item -ItemType Directory -Force (Join-Path $here 'logs') | Out-Null\n"fake run $gameDir series-$(if ($SeriesS) {'s'} else {'x'})" | Set-Content (Join-Path $here 'logs\\play.log')\nWrite-Host "game: $gameDir"\nStart-Sleep -Seconds 8\nexit 0\n`,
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
