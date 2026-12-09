/**
 * Testes de ponta a ponta do Vice Station rodando o Electron real (Playwright).
 * Cada teste usa uma pasta de dados temporária (VICE_STATION_USER_DATA), sem tocar nas
 * configurações reais do usuário.
 *
 * Executar: npm test   (faz typecheck + build antes)
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { _electron as electron } from 'playwright-core';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ELECTRON = require('electron');
const tempDirs = [];

function tempDir(name) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `vs-${name}-`));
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
    env: { ...process.env, VICE_STATION_USER_DATA: userData, ...extraEnv },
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

describe('Vice Station 0.2.7', { timeout: 240000 }, () => {
  const userData = tempDir('ab');
  const fakeGameDir = tempDir('game');
  const fakeExe = path.join(fakeGameDir, 'Game_Scarlett_Master.exe');
  fs.writeFileSync(fakeExe, Buffer.alloc(4096, 1));

  test('Cenário A: primeira execução → concluir onboarding → painel funcional', { timeout: 90000 }, async () => {
    const { app, page, errors } = await launch(userData, { VICE_STATION_TEST_PICK_EXE: fakeExe });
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
      await page.waitForSelector('[data-testid="step-finish"]');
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
      assert.equal(s.onboarding.appVersion, '0.2.7');
      assert.equal(s.gameExePath, fs.realpathSync(fakeExe));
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

      // Logs: a página de configurações mostra o log real.
      const logText = await page.locator('[data-testid="log-view"]').innerText();
      assert.match(logText, /Vice Station 0\.2\.7 iniciado/);
      assert.deepEqual(errors, [], `erros no console: ${errors.join('\n')}`);
    } finally {
      await safeClose(app);
    }
  });

  test('Refazer configuração inicial volta ao assistente sem perder dados', { timeout: 90000 }, async () => {
    const { app, page } = await launch(userData);
    try {
      await navigate(page, 'settings', 'Configurações');
      page.once('dialog', d => d.accept());
      await page.click('[data-testid="redo-setup"]');
      await page.waitForSelector('[data-testid="wizard"]');
      const s = readSettings(userData);
      assert.equal(s.onboarding.completed, false);
      assert.equal(s.gameExePath, fs.realpathSync(fakeExe), 'o executável continua salvo');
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
