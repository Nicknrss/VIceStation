// PCs com placa integrada e dedicada: a dedicada manda na build, na recomendação e no que a tela mostra,
// e o Windows recebe a preferência de alto desempenho ao jogar (numa chave de teste, não na real).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { cleanup, launch, makeFakeLarp, navigate, safeClose, tempDir } from './_helpers.mjs';
const { buildChoices, chosenVariant, isHybrid, isIntegrated, primaryGpu } = createRequire(import.meta.url)('../build/shared/gpu.js');

const TEST_KEY = 'HKCU\\Software\\VIceStationTest\\UserGpuPreferences';
after(async () => {
  try {
    execFileSync('reg.exe', ['delete', 'HKCU\\Software\\VIceStationTest', '/f'], { stdio: 'ignore' });
  } catch {
    /* já removida */
  }
  await cleanup();
});

const gpu = (name, vendor, vramGB, extra = {}) => ({ name, vendor, vramGB, vramSource: 'registry', driver: '1', deviceId: null, ...extra });
const ryzenIgpu = gpu('AMD Radeon(TM) Graphics', 'AMD', 1);
const rtx = gpu('NVIDIA GeForce RTX 4060 Laptop GPU', 'NVIDIA', 8);

describe('placa principal', () => {
  test('notebook Ryzen + RTX: a NVIDIA, mesmo com a integrada AMD primeiro na lista', () => {
    assert.equal(primaryGpu([ryzenIgpu, rtx]).name, rtx.name);
    assert.equal(isHybrid([ryzenIgpu, rtx]), true);
  });
  test('Intel Core Ultra (Arc integrada) + RTX; Intel UHD + Arc A770 dedicada', () => {
    const ultra = gpu('Intel(R) Arc(TM) Graphics', 'Intel', 2);
    assert.equal(isIntegrated(ultra), true);
    assert.equal(primaryGpu([ultra, rtx]).vendor, 'NVIDIA');
    const a770 = gpu('Intel(R) Arc(TM) A770 Graphics', 'Intel', 16);
    assert.equal(isIntegrated(a770), false);
    assert.equal(primaryGpu([gpu('Intel(R) UHD Graphics 770', 'Intel', 1), a770]).name, a770.name);
  });
  test('Ryzen 7000 desktop (Radeon integrada) + RX 7800 XT; Radeon 780M; só uma placa não é híbrido', () => {
    const rx = gpu('AMD Radeon RX 7800 XT', 'AMD', 16);
    assert.equal(primaryGpu([ryzenIgpu, rx]).name, rx.name);
    assert.equal(isHybrid([ryzenIgpu, rx]), true);
    assert.equal(isIntegrated(gpu('AMD Radeon 780M Graphics', 'AMD', 4)), true);
    assert.equal(isHybrid([gpu('AMD Radeon RX 9070 XT', 'AMD', 16)]), false);
    assert.equal(primaryGpu([ryzenIgpu]).name, ryzenIgpu.name, 'sem dedicada, a integrada');
    assert.equal(primaryGpu([]), null);
  });
});

function seed(gpus, extra = {}) {
  const userData = tempDir('ud-hy');
  const larp = makeFakeLarp(tempDir('larp-hy'), { vendor: 'NVIDIA', version: '9.9.9' });
  const game = tempDir('jogo-hy');
  fs.writeFileSync(path.join(game, 'Game_Scarlett_Master.exe'), 'x');
  fs.writeFileSync(
    path.join(userData, 'settings.json'),
    JSON.stringify({
      schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true, minimizeOnLaunch: false, autoBackupBeforeLaunch: false,
      gameExePath: path.join(game, 'Game_Scarlett_Master.exe'), larpDir: larp, profile: 'series-s',
      onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '1.0.0' },
      systemInfo: {
        os: 'Windows 11', osName: 'Windows 11 Pro', osVersion: '10.0.26300', osBuild: '26300', arch: 'x64', cpu: 'CPU', cpuName: 'CPU', physicalCores: 8, logicalCores: 16,
        ram: '16 GB', ramGB: 16, gpu: gpus.map(g => g.name).join(' / '), detectedAt: '2026-12-09T00:00:00Z', gpuDetails: gpus,
      },
      ...extra,
    }),
  );
  return { userData, larp, game };
}
const regValue = exe => {
  try {
    return execFileSync('reg.exe', ['query', TEST_KEY, '/v', exe], { encoding: 'utf8' });
  } catch {
    return '';
  }
};

describe('qual build baixar', () => {
  test('Ryzen com gráfico + RTX: duas opções, a NVIDIA (dedicada) indicada; a escolha do usuário vale', () => {
    const c = buildChoices([ryzenIgpu, rtx]);
    assert.deepEqual(c.map(x => [x.variant, x.recommended, x.integrated]), [['NVIDIA', true, false], ['AMD', false, true]]);
    assert.equal(chosenVariant([ryzenIgpu, rtx], null), 'NVIDIA');
    assert.equal(chosenVariant([ryzenIgpu, rtx], 'AMD'), 'AMD');
    // Uma escolha que não é de nenhuma placa deste PC (outro PC, placa trocada) é ignorada.
    assert.equal(chosenVariant([ryzenIgpu, rtx], 'Intel'), 'NVIDIA');
  });
  test('mesmo fabricante (Ryzen 5600G + RX 9060 XT) ou uma placa só: nada a escolher', () => {
    const rx = gpu('AMD Radeon RX 9060 XT', 'AMD', 16);
    assert.deepEqual(buildChoices([ryzenIgpu, rx]).map(x => x.variant), ['AMD']);
    assert.equal(buildChoices([ryzenIgpu, rx])[0].gpu.name, rx.name);
    assert.equal(buildChoices([rtx]).length, 1);
    assert.equal(chosenVariant([], 'NVIDIA'), null);
  });
});

describe('integrada + dedicada no app', () => {
  test('build NVIDIA aceita sem aviso, Visão geral e Recomendado mostram a RTX, e ao jogar o Windows recebe a preferência para os dois executáveis', { timeout: 90000 }, async () => {
    const { userData, larp, game } = seed([ryzenIgpu, rtx]);
    const env = { VICE_STATION_LARP_API: 'http://127.0.0.1:9', VICE_STATION_TEST_GPU_PREF_KEY: TEST_KEY, VICE_STATION_TEST_DISPLAY: '1920x1080' };
    const { app, page, errors } = await launch(userData, env);
    try {
      await page.waitForSelector(`[data-testid="dashboard"]:has-text("${rtx.name}")`);
      // Sem ignoreVendorMismatch: com a regra antiga a integrada AMD fazia pedir a build AMD.
      const r = await page.evaluate(() => window.viceStation.launchGame());
      assert.equal(r.ok, true, r.message);
      assert.match(regValue(path.join(larp, 'bin', 'larp.exe')), /GpuPreference=2;/);
      assert.match(regValue(path.join(game, 'Game_Scarlett_Master.exe')), /GpuPreference=2;/);
      await page.waitForFunction(() => window.viceStation.getGameStatus().then(s => !s.running), null, { timeout: 30000, polling: 300 });

      await navigate(page, 'gameSettings', 'Ajustes do jogo');
      await page.click('[data-testid="gs-tab-recommended"]');
      await page.click('[data-testid="rec-detect"]');
      await page.waitForSelector(`[data-testid="rec-machine"]:has-text("${rtx.name}")`);
      await page.waitForSelector('[data-testid="rec-hybrid"]');
      await page.waitForSelector('[data-testid="rec-upscaler"]:has-text("DLSS")');
      await navigate(page, 'settings', 'Configurações');
      await page.click('[data-testid="settings-tab-play"]');
      await page.waitForSelector('[data-testid="prefer-dedicated-gpu"]:checked');
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });

  test('opção desligada: não grava a preferência; PC com uma placa só não mostra a opção', { timeout: 90000 }, async () => {
    try {
      execFileSync('reg.exe', ['delete', 'HKCU\\Software\\VIceStationTest', '/f'], { stdio: 'ignore' });
    } catch {
      /* não existia */
    }
    const { userData, larp } = seed([ryzenIgpu, rtx], { preferDedicatedGpu: false });
    const { app, page } = await launch(userData, { VICE_STATION_LARP_API: 'http://127.0.0.1:9', VICE_STATION_TEST_GPU_PREF_KEY: TEST_KEY });
    try {
      const r = await page.evaluate(() => window.viceStation.launchGame());
      assert.equal(r.ok, true, r.message);
      assert.equal(regValue(path.join(larp, 'bin', 'larp.exe')), '');
      await page.waitForFunction(() => window.viceStation.getGameStatus().then(s => !s.running), null, { timeout: 30000, polling: 300 });
    } finally {
      await safeClose(app);
    }
    const single = seed([gpu('AMD Radeon RX 9070 XT', 'AMD', 16)]);
    const second = await launch(single.userData, { VICE_STATION_LARP_API: 'http://127.0.0.1:9' });
    try {
      await navigate(second.page, 'settings', 'Configurações');
      await second.page.click('[data-testid="settings-tab-play"]');
      await second.page.waitForSelector('[data-testid="minimize-on-launch"]');
      assert.equal(await second.page.locator('[data-testid="prefer-dedicated-gpu"]').count(), 0);
    } finally {
      await safeClose(second.app);
    }
  });
});
