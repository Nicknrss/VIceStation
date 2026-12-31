/** Ports com os dois motores no mesmo pacote: a tela diz qual está em uso, que os dois estão instalados, e troca num clique. */
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { cleanup, launch, makeFakeLarp, makeFakeVodka, navigate, readSettings, safeClose, tempDir } from './_helpers.mjs';

after(cleanup);

describe('motor em uso', () => {
  test('Vodka Continued: aparece junto do Jogar, troca sem baixar nada e vale em todas as páginas', { timeout: 120000 }, async () => {
    const jogos = tempDir('eng-jogos');
    makeFakeLarp(path.join(jogos, 'Larp AMD'));
    const larpDir = makeFakeVodka(path.join(jogos, 'Vodka Continued AMD'), { version: '1.1.5' });
    fs.mkdirSync(path.join(larpDir, 'native'));
    fs.writeFileSync(path.join(larpDir, 'native', 'vodka-native.exe'), 'x');
    const config = path.join(larpDir, 'launcher-config.json');
    fs.writeFileSync(config, JSON.stringify({ launch: { renderer: 'normal' } }));
    const game = tempDir('eng-game');
    fs.writeFileSync(path.join(game, 'game_scarlett_master.exe'), 'x');
    const user = tempDir('eng-user');
    const gpu = { name: 'AMD Radeon RX 9070 XT', vendor: 'AMD', vramGB: 16, vramSource: 'registry' };
    fs.writeFileSync(
      path.join(user, 'settings.json'),
      JSON.stringify({
        schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: process.env.VICE_STATION_TEST_THEME ?? 'dark', palette: 'vice-city', legacyImported: true, bigPictureIntro: false,
        gameExePath: path.join(game, 'game_scarlett_master.exe'), larpDir, larpPort: 'vodka-rdna', profile: 'series-x',
        portPromptSeen: true, vodkaRdnaPromptSeen: true, clancyPromptSeen: true, bogdyPromptSeen: true, lmbPromptSeen: true, suspectPromptSeen: true, tequilaPromptSeen: true, mandyPromptSeen: true, darnerPromptSeen: true,
        onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '3.1.0' },
        systemInfo: {
          os: 'Windows 11', osName: 'Windows 11', osVersion: '25H2', osBuild: '26300', arch: '64 bits', cpu: 'CPU', cpuName: 'CPU',
          physicalCores: 8, logicalCores: 16, ram: '32 GB', ramGB: 32, gpu: gpu.name, gpuDetails: [gpu], detectedAt: '2026-12-09T00:00:00Z',
        },
      }),
    );
    const renderer = () => JSON.parse(fs.readFileSync(config, 'utf8')).launch.renderer;
    const { app, page, errors } = await launch(user);
    page.setDefaultTimeout(15000);
    const shot = async name => process.env.VICE_STATION_TEST_SHOTS && page.screenshot({ path: path.join(process.env.VICE_STATION_TEST_SHOTS, `${name}.png`) });
    try {
      await page.waitForSelector('[data-testid="engine-switch"][data-mode="legacy"]');
      assert.equal(await page.getAttribute('[data-testid="engine-legacy"]', 'aria-checked'), 'true');
      // Todos os ports instalados à vista, sem abrir nada.
      await page.waitForSelector('[data-testid="port-switch-current"][data-port="vodka-rdna"]');
      await page.waitForSelector('[data-testid="port-switch-item"][data-port="larpcity"]');
      await page.click('[data-testid="engine-native"]');
      await page.waitForSelector('[data-testid="engine-switch"][data-mode="native"]');
      await page.waitForSelector('[data-testid="engine-result"]:has-text("Motor em uso: Nativo")');
      await page.waitForSelector('[data-testid="port-switch-current"]:has-text("Nativo")');
      assert.equal(renderer(), 'native');
      await page.waitForTimeout(600);
      await shot('eng-visao');

      // Abas que crescem depois da medida (a letra do app chegou tarde): a ilha se ajusta e nada fica cortado.
      const cut = () => page.evaluate(() => { const n = document.querySelector('.top-nav'); return n.scrollWidth - n.clientWidth; });
      const grow = await page.addStyleTag({ content: '.app-shell .top-nav .nav-item { letter-spacing: 3px; }' });
      await page.waitForTimeout(900);
      assert.ok((await cut()) <= 1, `a ilha passou ${await cut()} px`);
      await grow.evaluate(e => e.remove());

      await navigate(page, 'game', 'Meu jogo');
      const card = page.locator('[data-testid="mode-card"]');
      await card.locator('[data-testid="mode-choice"][data-mode="native"]').waitFor();
      await card.locator('[data-testid="mode-hint"]:has-text("Não há nada para baixar")').waitFor();
      for (const m of ['native', 'legacy']) assert.match(await card.locator(`[data-testid="mode-${m}"]`).textContent(), /v1\.1\.5 · instalado/);
      await card.locator('[data-testid="mode-legacy"]').click();
      await card.locator('[data-testid="mode-result"]:has-text("Motor em uso: Legacy")').waitFor();
      await page.waitForSelector('[data-testid="installed-port"][data-current="1"]:has-text("Legacy")');
      assert.equal(renderer(), 'normal');
      assert.equal(readSettings(user).larpDir, larpDir);
      await card.scrollIntoViewIfNeeded();
      await shot('eng-jogo');

      await navigate(page, 'settings', 'Configurações');
      await page.click('[data-testid="settings-tab-pad"]');
      await page.click('[data-testid="big-enter"]');
      await page.waitForTimeout(800);
      if (await page.locator('[data-testid="bp-home"]').count() === 0) await page.click('[data-page="overview"]');
      await page.waitForSelector('[data-testid="bp-home"] [data-testid="engine-switch"][data-mode="legacy"]');
      await page.waitForTimeout(600);
      await shot('eng-big');
      assert.deepEqual(errors, []);
    } catch (e) {
      await shot('eng-falha');
      throw e;
    } finally {
      await safeClose(app);
    }
  });
});
