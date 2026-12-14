/**
 * Testes de ponta a ponta do VIceStation rodando o Electron real (Playwright).
 * Cada teste usa uma pasta de dados temporária (VICE_STATION_USER_DATA), sem tocar nas
 * configurações reais do usuário.
 *
 * Executar: npm test   (faz typecheck + build antes)
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { _electron as electron } from 'playwright-core';
import { autoConfirm } from './_helpers.mjs';

const VERSION = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ELECTRON = require('electron');
const tempDirs = [];

function tempDir(name) {
  // Caminho completo: no GitHub Actions o TEMP vem no formato curto 8.3 (RUNNER~1), e o app grava o caminho real.
  const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), `vs-${name}-`)));
  tempDirs.push(dir);
  return dir;
}

const running = new Set();

/** Fecha o app; se não fechar em 10 s, mata o processo para o teste nunca ficar pendurado. */
async function safeClose(app) {
  running.delete(app);
  const proc = app.process();
  const closed = await Promise.race([app.close().then(() => true, () => false), new Promise(r => setTimeout(() => r(false), 10000))]);
  if (!closed && proc.exitCode === null) {
    console.warn('[teste] Electron não fechou em 10 s; encerrando à força');
    proc.kill('SIGKILL');
  }
}

after(async () => {
  for (const app of [...running]) await safeClose(app);
  for (const d of tempDirs) {
    try {
      fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
    } catch (e) {
      console.warn(`[teste] não foi possível apagar ${d}: ${e.message}`);
    }
  }
});

async function launch(userData, extraEnv = {}) {
  const app = await electron.launch({
    executablePath: ELECTRON,
    args: [ROOT, '--lang=pt-BR'],
    env: { ...process.env, VICE_STATION_LARP_API: 'http://127.0.0.1:9', VICE_STATION_USER_DATA: userData, ...extraEnv },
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

const readSettings = dir => JSON.parse(fs.readFileSync(path.join(dir, 'settings.json'), 'utf8'));
const title = page => page.locator('[data-testid="page-title"]').innerText();

async function navigate(page, id, expected) {
  await page.click(`.nav-item[data-page="${id}"]`);
  await page.waitForFunction(t => document.querySelector('[data-testid="page-title"]')?.textContent === t, expected, { timeout: 5000 });
}

/**
 * Pasta LARP falsa com a mesma estrutura de uma build FULL real. Os scripts imitam os oficiais:
 * configure.ps1 grava game-dir.txt; launch.ps1 lê game-dir.txt/options.ini, grava logs\play.log e
 * "roda" 8 s. O larp.exe é um arquivo qualquer cujo SHA-256 vai no BUILD.txt.
 */
function makeFakeLarp(root) {
  const dir = path.join(root, 'Larp AMD 9.9.9');
  fs.mkdirSync(path.join(dir, 'bin'), { recursive: true });
  const exe = Buffer.from('fake larp.exe para testes do VIceStation');
  fs.writeFileSync(path.join(dir, 'bin', 'larp.exe'), exe);
  const sha = createHash('sha256').update(exe).digest('hex').toUpperCase();
  fs.writeFileSync(path.join(dir, 'BUILD.txt'), `LarpCity v9.9.9-amd - Windows AMD (FULL)\nOfficial LarpCity builds come only from https://github.com/larpcity/larp/releases\nBranch: release/amd-v9.9.9\nCommit: 0123456789abcdef0123456789abcdef01234567\nShader Cache Impact: NONE\nlarp.exe SHA-256: ${sha}\n`);
  fs.writeFileSync(path.join(dir, 'options.ini'), '; comentário preservado\nframe_rate = 60\n\n; outro comentário\nstream_budget = default\nfsr_fg_version = default\n');
  fs.writeFileSync(path.join(dir, 'bin', 'configure.ps1'), `param([string]$GameDir)\n$ErrorActionPreference = 'Stop'\n$here = Split-Path -Parent $PSScriptRoot\nif (-not (Test-Path (Join-Path $GameDir 'game_scarlett_master.exe'))) { throw "no game_scarlett_master.exe in $GameDir" }\n$GameDir | Set-Content -Encoding utf8 (Join-Path $here 'game-dir.txt')\nWrite-Host "game folder: $GameDir"\n`);
  fs.writeFileSync(path.join(dir, 'bin', 'launch.ps1'), `param([switch]$Intro, [switch]$SeriesS)\n$ErrorActionPreference = 'Stop'\n$here = Split-Path -Parent $PSScriptRoot\n$gameDir = (Get-Content (Join-Path $here 'game-dir.txt') -TotalCount 1).Trim()\nNew-Item -ItemType Directory -Force (Join-Path $here 'logs') | Out-Null\n"fake run $gameDir series-$(if ($SeriesS) {'s'} else {'x'}) intro-$([bool]$Intro)" | Set-Content (Join-Path $here 'logs\\play.log')\nWrite-Host "game: $gameDir"\nStart-Sleep -Seconds 8\nexit 0\n`);
  for (const f of ['series-x.cmd', 'series-s.cmd', 'configure.cmd']) fs.writeFileSync(path.join(dir, f), '@echo off\r\n');
  return dir;
}

describe(`VIceStation ${VERSION}`, { timeout: 240000 }, () => {
  const userData = tempDir('ab');
  const fakeGameDir = tempDir('game');
  const fakeExe = path.join(fakeGameDir, 'Game_Scarlett_Master.exe');
  fs.writeFileSync(fakeExe, Buffer.alloc(4096, 1));
  const larpDir = makeFakeLarp(tempDir('larp'));

  test('Cenário A: primeira execução → concluir onboarding → painel funcional', { timeout: 90000 }, async () => {
    const { app, page, errors } = await launch(userData, { VICE_STATION_TEST_PICK_EXE: fakeExe, VICE_STATION_TEST_PICK_LARP: path.dirname(larpDir) });
    try {
      assert.equal(await page.locator('[data-testid="wizard"]').count(), 1, 'o assistente deve aparecer na primeira execução');
      await page.click('[data-testid="next-welcome"]');
      await page.waitForSelector('[data-testid="step-language"]');
      await page.click('[data-testid="next-language"]');
      await page.waitForSelector('[data-testid="step-game"]');

      // O botão real chama o main process; o gancho de teste substitui apenas o diálogo nativo.
      await page.click('text=Selecionar EXE');
      await page.waitForSelector('text=Verificar e continuar >> xpath=ancestor::button[not(@disabled)]');
      await page.click('text=Verificar e continuar');

      await page.waitForSelector('[data-testid="step-system"]');
      // Detecção real do hardware (PowerShell); pode levar alguns segundos.
      await page.waitForSelector('[data-testid="next-system"]:not([disabled])', { timeout: 60000 });
      await page.click('[data-testid="next-system"]');

      // Etapa de compatibilidade: a pasta-mãe é aceita e a build dentro dela é encontrada e validada.
      await page.waitForSelector('[data-testid="step-compat"]');
      // Antes de selecionar ou baixar, a pergunta "Você já tem o LARP City?", sem resposta escolhida.
      await page.waitForSelector('[data-testid="larp-question"]:has-text("Você já tem o LARP City neste PC?")');
      assert.equal(await page.locator('[data-testid="mode-existing"]').getAttribute('aria-checked'), 'false');
      assert.equal(await page.locator('[data-testid="mode-download"]').getAttribute('aria-checked'), 'false');
      assert.equal(await page.locator('[data-testid="choose-larp"], [data-testid="install-flow"]').count(), 0);
      // "Não": aparece o download. "Sim": aparece a seleção da pasta.
      await page.click('[data-testid="mode-download"]');
      await page.waitForSelector('[data-testid="install-flow"], .inline-result.error');
      await page.click('[data-testid="mode-existing"]');
      assert.equal(await page.locator('[data-testid="mode-existing"]').getAttribute('aria-checked'), 'true');
      await page.waitForSelector('text=Selecione a pasta do LARP City');
      assert.equal(await page.locator('[data-testid="install-flow"]').count(), 0);
      await page.click('[data-testid="choose-larp"]');
      await page.waitForSelector('[data-testid="larp-checks"] li.ok', { timeout: 10000 });
      assert.match(await page.locator('[data-testid="larp-checks"]').innerText(), /SHA-256 confere/);
      await page.click('[data-testid="next-compat"]');
      await page.waitForSelector('[data-testid="step-finish"]');
      assert.match(await page.locator('.summary-card').innerText(), /LarpCity v9\.9\.9-amd/);
      await page.click('[data-testid="finish-setup"]');

      await page.waitForSelector('[data-testid="dashboard"]', { timeout: 10000 });
      assert.equal(await page.locator('[data-testid="wizard"]').count(), 0, 'o assistente deve sair da tela');
      assert.equal(await title(page), 'Visão geral');
      await page.waitForSelector('[data-testid="overview"]');

      for (const [id, expected] of [['game', 'Meu jogo'], ['updates', 'Atualizações'], ['achievements', 'Conquistas'], ['backups', 'Backups'], ['saves', 'Saves'], ['settings', 'Configurações'], ['overview', 'Visão geral']]) {
        await navigate(page, id, expected);
      }

      const s = readSettings(userData);
      assert.equal(s.onboarding.completed, true);
      assert.equal(s.onboarding.appVersion, VERSION);
      assert.equal(s.gameExePath, fs.realpathSync.native(fakeExe));
      assert.equal(s.larpDir, larpDir);
      assert.ok(s.profile === 'series-x' || s.profile === 'series-s', 'perfil salvo');
      assert.ok(s.systemInfo && s.systemInfo.os, 'informações do sistema persistidas');
      assert.deepEqual(errors, [], `erros no console: ${errors.join('\n')}`);
    } finally {
      await safeClose(app);
    }
  });

  test('Cenário B: reabrir após concluir → painel direto e navegação funcionando', { timeout: 90000 }, async () => {
    const { app, page, errors } = await launch(userData);
    try {
      assert.equal(await page.locator('[data-testid="dashboard"]').count(), 1, 'deve abrir direto no painel');
      assert.equal(await page.locator('[data-testid="wizard"]').count(), 0);
      assert.equal(await title(page), 'Visão geral');
      await navigate(page, 'backups', 'Backups');
      await navigate(page, 'settings', 'Configurações');

      // Tema: alternar e confirmar que persiste.
      const before = await page.evaluate(() => document.body.dataset.theme);
      await page.click('[data-testid="dashboard-theme"]');
      await page.waitForFunction(b => document.body.dataset.theme !== b, before, { timeout: 5000 });
      assert.equal(readSettings(userData).themeMode, before === 'dark' ? 'light' : 'dark');

      // Logs: a página de configurações mostra o log real (aba Ajuda e sobre).
      await page.click('[data-testid="settings-tab-help"]');
      const logText = await page.locator('[data-testid="log-view"]').innerText();
      assert.match(logText, new RegExp(`VIceStation ${VERSION.replace(/\./g, '\\.')} iniciado`));
      assert.deepEqual(errors, [], `erros no console: ${errors.join('\n')}`);
    } finally {
      await safeClose(app);
    }
  });

  test('Jogar: configure.ps1 + launch.ps1 reais, estado em execução e fim da sessão', { timeout: 90000 }, async () => {
    const { app, page, errors } = await launch(userData);
    await autoConfirm(page); // aceita aviso de build de outro fabricante, se a placa não for AMD
    try {
      await page.waitForSelector('[data-testid="dash-larp-version"]:has-text("v9.9.9-amd")', { timeout: 10000 });
      // Visão geral: "Pular a intro da Rockstar" vem ligado (padrão dos ports); desligado, o launch.ps1 recebe -Intro.
      await page.waitForSelector('[data-testid="skip-intro"]:checked');
      await page.click('[data-testid="skip-intro"]');
      await page.waitForSelector('[data-testid="skip-intro"]:not(:checked)');
      assert.equal(readSettings(userData).skipIntro, false);
      await page.click('[data-testid="play"]');
      await page.waitForSelector('[data-testid="launch-result"]', { timeout: 20000 });
      assert.match(await page.locator('[data-testid="launch-result"]').innerText(), /Jogo iniciado/);
      assert.equal(await page.getAttribute('[data-testid="game-indicator"]', 'aria-label'), 'Em execução');
      assert.equal(await page.locator('[data-testid="play"]').isDisabled(), true, 'não deixa iniciar duas vezes');
      // configure.ps1 gravou a pasta do jogo; launch.ps1 leu e gravou o play.log com o perfil.
      assert.equal(fs.readFileSync(path.join(larpDir, 'game-dir.txt'), 'utf8').replace(/^﻿/, '').trim(), fs.realpathSync.native(fakeGameDir));
      const profile = readSettings(userData).profile;
      await page.waitForFunction(() => !document.querySelector('[data-testid="game-indicator"]')?.classList.contains('running'), null, { timeout: 20000 });
      assert.match(fs.readFileSync(path.join(larpDir, 'logs', 'play.log'), 'utf8'), new RegExp(`series-${profile === 'series-s' ? 's' : 'x'}`));
      assert.match(fs.readFileSync(path.join(larpDir, 'logs', 'play.log'), 'utf8'), /intro-True/);
      await page.click('[data-testid="skip-intro"]');
      await page.waitForSelector('[data-testid="skip-intro"]:checked');
      // Saída limpa (código 0) agora é "Fechado pelo usuário", sem texto de erro.
      await page.waitForSelector('text=/Fechado pelo usuário/');
      await navigate(page, 'game', 'Meu jogo');
      await page.waitForSelector('.log-view:has-text("fake run")');
      assert.deepEqual(errors, [], `erros no console: ${errors.join('\n')}`);
    } finally {
      await safeClose(app);
    }
  });

  test('Opções do options.ini: salva preservando comentários e com cópia .bak', { timeout: 90000 }, async () => {
    const { app, page } = await launch(userData);
    try {
      // As opções do LARP ficam em Ajustes do jogo › Opções do LARP (não mais em Meu jogo).
      await navigate(page, 'game', 'Meu jogo');
      assert.equal(await page.locator('[data-testid="options-card"], [data-testid="launch"], .launch-card').count(), 0, 'Meu jogo sem opções nem Jogar');
      await navigate(page, 'gameSettings', 'Ajustes do jogo');
      await page.click('[data-testid="gs-tab-larp"]');
      await page.waitForSelector('[data-testid="options-card"]');
      await page.selectOption('[data-option="frame_rate"]', '40');
      await page.fill('[data-option="fsr_fg_version"]', 'abc');
      await page.click('[data-testid="save-options"]');
      await page.waitForSelector('[data-testid="options-card"] .inline-result.error');
      await page.fill('[data-option="fsr_fg_version"]', '3.1');
      await page.click('[data-testid="save-options"]');
      await page.waitForSelector('[data-testid="options-card"] .inline-result.ok');
      const ini = fs.readFileSync(path.join(larpDir, 'options.ini'), 'utf8');
      assert.match(ini, /^frame_rate = 40$/m);
      assert.match(ini, /^fsr_fg_version = 3\.1$/m);
      assert.match(ini, /; comentário preservado/);
      assert.ok(fs.existsSync(path.join(larpDir, 'options.ini.bak')));
    } finally {
      await safeClose(app);
    }
  });

  test('larp.exe alterado: integridade falha e o jogo não é iniciado', { timeout: 90000 }, async () => {
    fs.appendFileSync(path.join(larpDir, 'bin', 'larp.exe'), 'adulterado');
    const { app, page } = await launch(userData);
    try {
      await navigate(page, 'game', 'Meu jogo');
      await page.waitForSelector('[data-testid="larp-integrity"]:has-text("não confere")');
      // Jogar fica só na Visão geral.
      assert.equal(await page.locator('[data-testid="play"]').count(), 0);
      await navigate(page, 'overview', 'Visão geral');
      await page.click('[data-testid="play"]');
      await page.waitForSelector('[data-testid="launch-result"]');
      assert.match(await page.locator('[data-testid="launch-result"]').innerText(), /SHA-256/);
      assert.equal(await page.getAttribute('[data-testid="game-indicator"]', 'data-running'), 'false');
    } finally {
      await safeClose(app);
    }
  });

  test('Refazer configuração inicial volta ao assistente sem perder dados', { timeout: 90000 }, async () => {
    const { app, page } = await launch(userData);
    try {
      await navigate(page, 'settings', 'Configurações');
      await autoConfirm(page);
      await page.click('[data-testid="settings-tab-help"]');
      await page.click('[data-testid="redo-setup"]');
      await page.waitForSelector('[data-testid="wizard"]');
      const s = readSettings(userData);
      assert.equal(s.onboarding.completed, false);
      assert.equal(s.gameExePath, fs.realpathSync.native(fakeExe), 'o executável continua salvo');
      // "Configurar depois" conclui de novo e abre o painel.
      await page.click('[data-testid="skip-setup"]');
      await page.waitForSelector('[data-testid="dashboard"]');
    } finally {
      await safeClose(app);
    }
  });

  test('Atualização da 0.2.6: importa os dados do localStorage e abre o painel', { timeout: 90000 }, async () => {
    const dir = tempDir('legacy');
    let { app, page } = await launch(dir);
    await page.evaluate(exe => {
      localStorage.setItem('vs-language', 'en');
      localStorage.setItem('vs-game-exe', exe);
      localStorage.setItem('vs-theme-mode', 'light');
      localStorage.setItem('vs-setup-complete', 'true');
      // Formato exato que a 0.2.6 salvava (main.js antigo: gpuDetails sem vendor, sem cpuName/ramGB).
      localStorage.setItem('vs-system-info', JSON.stringify({ os: 'Windows 11 24H2 · 10.0.26100 (build 26100) · 64 bits', cpu: 'AMD Ryzen 7 5800X · 8 núcleos / 16 threads lógicas', ram: '32 GB', gpu: 'NVIDIA GeForce RTX 3070', gpuDetails: [{ name: 'NVIDIA GeForce RTX 3070', vramGB: 4, driver: '32.0.15.6094', deviceId: 'PCI\\VEN_10DE&DEV_2484' }], physicalCores: 8, logicalCores: 16 }));
    }, fakeExe);
    await safeClose(app);
    // Simula a primeira abertura da 0.2.7 sobre dados da 0.2.6: só o localStorage existe.
    fs.rmSync(path.join(dir, 'settings.json'), { force: true });

    let errors;
    ({ app, page, errors } = await launch(dir));
    try {
      await page.waitForSelector('[data-testid="dashboard"]');
      assert.equal(await title(page), 'Overview', 'idioma importado (en)');
      const s = readSettings(dir);
      assert.equal(s.legacyImported, true);
      assert.equal(s.language, 'en');
      assert.equal(s.themeMode, 'light');
      assert.equal(s.gameExePath, fakeExe);
      assert.equal(s.onboarding.completed, true);
      assert.equal(s.systemInfo.gpuDetails[0].vendor, 'NVIDIA', 'formato antigo convertido');
      assert.equal(s.systemInfo.cpuName, 'AMD Ryzen 7 5800X');
      assert.match(await page.locator('[data-testid="dash-gpu"]').innerText(), /RTX 3070/);
      await navigate(page, 'settings', 'Settings');
      await page.click('[data-testid="settings-tab-system"]');
      await page.waitForSelector('[data-testid="hardware-grid"]');
      assert.deepEqual(errors, [], `erros no console: ${errors.join('\n')}`);
    } finally {
      await safeClose(app);
    }
  });

  test('settings.json corrompido: app abre com padrões e preserva a cópia', { timeout: 90000 }, async () => {
    const dir = tempDir('corrupt');
    fs.writeFileSync(path.join(dir, 'settings.json'), '{ isto não é json');
    const { app, page, errors } = await launch(dir);
    try {
      await page.waitForSelector('[data-testid="wizard"]');
      assert.ok(fs.readdirSync(dir).some(f => f.startsWith('settings.corrupt-')), 'cópia do arquivo corrompido preservada');
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });
});
