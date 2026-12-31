// Ajustes do jogo interativos, alterações não salvas ao trocar de página e avisos de atualização.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { cleanup, gsTab, launch, makeFakeLarp, navigate, safeClose, tempDir, setGameSetting, autoConfirm } from './_helpers.mjs';

after(cleanup);

function seed() {
  const userData = tempDir('ud-gs');
  const game = tempDir('jogo-gs');
  fs.writeFileSync(path.join(game, 'Game_Scarlett_Master.exe'), 'x');
  const larp = makeFakeLarp(path.join(tempDir('larp-gs'), 'Larp AMD'));
  const ini = path.join(larp, 'data', '7952987A', 'settings.ini');
  fs.mkdirSync(path.dirname(ini), { recursive: true });
  fs.writeFileSync(ini, '[picture]\ngamma = 12\n');
  fs.writeFileSync(
    path.join(userData, 'settings.json'),
    JSON.stringify({
      schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true,
      gameExePath: path.join(game, 'Game_Scarlett_Master.exe'), larpDir: larp, profile: 'series-x',
      onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '1.0.0' },
    }),
  );
  return { userData, larp, ini };
}
const env = { VICE_STATION_LARP_API: 'http://127.0.0.1:9' };
const rows = page => page.locator('.gs-row');

describe('Ajustes do jogo', () => {
  test('controles, voltar ao padrão, busca nas Opções avançadas traduzidas e filtro de alterados', { timeout: 90000 }, async () => {
    const { userData } = seed();
    const { app, page, errors } = await launch(userData, env);
    try {
      await navigate(page, 'gameSettings', 'Ajustes do jogo');
      // Abre em Tela; as abas separam os ajustes e mostram quantos foram alterados.
      await page.waitForSelector('[data-testid="gs-tab-screen"][aria-selected="true"]');
      await page.waitForSelector('[data-testid="gs-resolution"]');
      assert.equal(await page.locator('[data-testid="gs-upscaler"]').count(), 0);
      await gsTab(page, 'graphics');
      // Botões: poucas opções curtas; nomes longos (upscaler) ficam numa lista.
      await page.click('[data-testid="gs-motion_blur"] [data-choice="on"]');
      await page.waitForSelector('[data-testid="gs-motion_blur"][data-value="on"].dirty');
      assert.equal(await page.locator('[data-testid="gs-upscaler"] select').count(), 1);
      await page.waitForSelector('[data-testid="gs-savebar"]:has-text("1 alteração")');
      await page.waitForSelector('[data-testid="gs-tab-graphics"] .gs-count:has-text("1")');
      // Deslizante: gamma vem do arquivo (12); voltar ao padrão; mover.
      await gsTab(page, 'screen');
      await page.waitForSelector('[data-testid="gs-gamma"][data-value="12"]');
      await page.click('[data-testid="gs-reset-gamma"]');
      await page.waitForSelector('[data-testid="gs-gamma"][data-value="default"]');
      await page.locator('[data-testid="gs-gamma"] input[type="range"]').fill('20');
      await page.waitForSelector('[data-testid="gs-gamma"][data-value="20"]');
      await page.waitForSelector('[data-testid="gs-savebar"]:has-text("2 alteração")');

      // Busca em todos os ajustes, inclusive nas Opções avançadas, pelo nome em português.
      await page.fill('[data-testid="gs-search"]', 'reflexo da água');
      await page.waitForSelector('[data-testid="gs-water_reflection_res_x"]:has-text("Largura do reflexo da água")');
      assert.equal(await page.locator('[data-testid="gs-advanced"] h2').innerText(), 'Opções avançadas (3/81)');
      assert.equal(await page.locator('[data-testid="gs-tabs"]').count(), 0, 'a busca mostra resultados de todas as abas');
      assert.equal(await page.locator('[data-testid="gs-upscaler"]').count(), 0);
      await page.fill('[data-testid="gs-search"]', 'zzz-nada');
      await page.waitForSelector('[data-testid="gs-no-match"]');

      // Filtro: só os alterados.
      await page.fill('[data-testid="gs-search"]', '');
      await page.click('[data-testid="gs-filter-changed"]');
      assert.deepEqual(await rows(page).evaluateAll(r => r.map(x => x.dataset.testid).sort()), ['gs-gamma', 'gs-motion_blur']);
      await page.click('[data-testid="gs-discard"]');
      await page.waitForSelector('[data-testid="gs-savebar"]', { state: 'detached' });

      // Opções avançadas divididas em grupos.
      await page.click('.gs-toolbar .segmented [role="radio"]:first-child');
      await gsTab(page, 'advanced');
      const all = await rows(page).count();
      assert.equal(all, 81);
      await page.click('[data-testid="gs-adv-water"]');
      const water = await rows(page).evaluateAll(r => r.map(x => x.dataset.testid));
      assert.ok(water.length > 3 && water.length < 20 && water.every(id => id.includes('water')), water.join());
      await gsTab(page, 'files');
      await page.waitForSelector('[data-testid="xfer-card"]');
      await page.waitForSelector('[data-testid="gs-reset"]');
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });

  test('Avançado: busca própria e predefinições Baixo/Ultra/Padrão (sombras locais sempre em Baixo)', { timeout: 90000 }, async () => {
    const { userData, ini } = seed();
    const { app, page, errors } = await launch(userData, env);
    try {
      await navigate(page, 'gameSettings', 'Ajustes do jogo');
      await gsTab(page, 'advanced');
      await page.fill('[data-testid="gs-adv-search"]', 'água');
      await page.waitForSelector('[data-testid="gs-panel-advanced"] [data-testid="gs-water_quality"]');
      assert.equal(await page.locator('[data-testid="gs-panel-advanced"] [data-testid="gs-lighting_quality"]').count(), 0);
      await page.fill('[data-testid="gs-adv-search"]', 'zzzz nada');
      await page.waitForSelector('[data-testid="gs-adv-no-match"]');
      await page.fill('[data-testid="gs-adv-search"]', '');

      await page.click('[data-testid="gs-preset-ultra"]');
      await page.waitForSelector('[data-testid="gs-preset-result"]');
      await page.waitForSelector('[data-testid="gs-lighting_quality"][data-value="ultra"]');
      await page.waitForSelector('[data-testid="gs-rt_local_shadows"][data-value="low"]');
      await page.click('[data-testid="gs-preset-low"]');
      await page.waitForSelector('[data-testid="gs-lighting_quality"][data-value="low"]');
      await page.waitForSelector('[data-testid="gs-rt_dynamic_shadows"][data-value="off"]');
      await page.click('[data-testid="gs-save"]');
      await page.waitForSelector('[data-testid="gs-result"]:has-text("settings.ini")');
      const text = fs.readFileSync(ini, 'utf8');
      assert.match(text, /^lighting_quality = low$/m);
      assert.match(text, /^water_quality = low$/m);
      assert.match(text, /^rt_local_shadows = low$/m);
      assert.match(text, /^gamma = 12$/m, 'o resto do arquivo fica como estava');
      assert.doesNotMatch(text, /^(desired_fps|graphics_quality_preset|texture_quality) =/m, 'chaves que o jogo não lê ficam de fora');

      await page.click('[data-testid="gs-preset-default"]');
      await page.waitForSelector('[data-testid="gs-lighting_quality"][data-value="default"]');
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });

  test('sair com alterações: continuar editando, cancelar as alterações ou salvar', { timeout: 90000 }, async () => {
    const { userData, ini } = seed();
    const { app, page, errors } = await launch(userData, env);
    try {
      await navigate(page, 'gameSettings', 'Ajustes do jogo');
      await setGameSetting(page, 'upscaler', 'fsr');
      await page.click('[data-tab="updates"]');
      await page.waitForSelector('[data-testid="unsaved-dialog"]:has-text("1 ajuste(s) em \\"Ajustes do jogo\\"")');
      await page.click('[data-testid="unsaved-stay"]');
      await page.waitForSelector('[data-testid="unsaved-dialog"]', { state: 'detached' });
      assert.equal(await page.locator('[data-tab="gameSettings"][aria-current="page"]').count(), 1);
      await page.waitForSelector('[data-testid="gs-upscaler"][data-value="fsr"]'); // continua na mesma aba

      // Cancelar as alterações: sai e o arquivo fica como estava.
      await page.click('[data-tab="updates"]');
      await page.click('[data-testid="unsaved-discard"]');
      await page.waitForSelector('[data-page-body="updates"]');
      assert.doesNotMatch(fs.readFileSync(ini, 'utf8'), /upscaler/);

      // Salvar: grava e então sai.
      await navigate(page, 'gameSettings', 'Ajustes do jogo');
      await page.waitForSelector('[data-testid="gs-upscaler"][data-value="default"]');
      await setGameSetting(page, 'upscaler', 'fsr');
      await page.click('.nav-item[data-page="saves"]');
      await page.click('[data-testid="unsaved-save"]');
      await page.waitForFunction(() => document.querySelector('[data-testid="page-title"]')?.textContent === 'Saves e backups');
      assert.match(fs.readFileSync(ini, 'utf8'), /^upscaler = fsr$/m);
      // Sem alterações, troca de página sem perguntar.
      await navigate(page, 'gameSettings', 'Ajustes do jogo');
      await navigate(page, 'overview', 'Visão geral');
      assert.equal(await page.locator('[data-testid="unsaved-dialog"]').count(), 0);
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });

  test('Opções do LARP: options.ini também pergunta antes de sair', { timeout: 90000 }, async () => {
    const { userData, larp } = seed();
    const { app, page } = await launch(userData, env);
    try {
      await navigate(page, 'gameSettings', 'Ajustes do jogo');
      await page.click('[data-testid="gs-tab-larp"]');
      await page.selectOption('[data-option="frame_rate"]', '40');
      await page.click('.nav-item[data-page="overview"]');
      await page.waitForSelector('[data-testid="unsaved-dialog"]');
      await page.click('[data-testid="unsaved-save"]');
      await page.waitForFunction(() => document.querySelector('[data-testid="page-title"]')?.textContent === 'Visão geral');
      assert.match(fs.readFileSync(path.join(larp, 'options.ini'), 'utf8'), /^frame_rate = 40$/m);
    } finally {
      await safeClose(app);
    }
  });
});

describe('avisos de atualização', () => {
  test('versão nova do VIceStation: aviso em todas as páginas e ponto no menu; abre Atualizações', { timeout: 90000 }, async () => {
    const { userData } = seed();
    const { app, page, errors } = await launch(userData, { ...env, VICE_STATION_TEST_APP_UPDATE_VERSION: '9.9.9' });
    try {
      // 1.5.0: primeiro a pergunta; "Agora não" deixa só o aviso no topo.
      await page.waitForSelector('[data-testid="update-prompt"][data-kind="app"]:has-text("Nova atualização do VIceStation encontrada")');
      assert.match(await page.locator('[data-testid="update-prompt"]').innerText(), /9\.9\.9[\s\S]*Deseja atualizar agora\?/);
      await page.click('[data-testid="update-prompt-no"]');
      await page.waitForSelector('[data-testid="update-prompt"]', { state: 'detached' });
      await page.waitForSelector('[data-testid="app-update-banner"]:has-text("Nova versão do VIceStation disponível: 9.9.9")');
      await page.waitForSelector('[data-testid="nav-dot-game"]');
      assert.equal(await page.locator('[data-testid="nav-dot-settings"]').count(), 0);
      await navigate(page, 'saves', 'Saves');
      await page.waitForSelector('[data-testid="app-update-banner"]');
      await page.click('[data-testid="app-update-banner"]');
      await page.waitForSelector('[data-page-body="updates"]');
      assert.equal(await page.locator('[data-testid="app-update-banner"]').count(), 0);
      // Resumo do topo: o cartão do VIceStation mostra a versão nova e o botão de atualizar.
      await page.waitForSelector('[data-testid="update-tile-app-status"]:has-text("Atualização disponível")');
      await page.waitForSelector('[data-testid="update-tile-app"]:has-text("Mais recente: v9.9.9")');
      await page.waitForSelector('[data-testid="update-tile-app-go"]:has-text("Reiniciar e atualizar")');
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });
  const appLog = userData => fs.readFileSync(path.join(userData, 'logs', 'vice-station.log'), 'utf8');

  test('"Atualizar agora" na pergunta: baixa e reinicia', { timeout: 90000 }, async () => {
    const { userData } = seed();
    const { app, page, errors } = await launch(userData, { ...env, VICE_STATION_TEST_APP_UPDATE_VERSION: '9.9.9' });
    try {
      await page.click('[data-testid="update-prompt"][data-kind="app"] [data-testid="update-prompt-yes"]');
      await page.waitForSelector('[data-testid="update-prompt-progress"]:has-text("Reiniciando para instalar")', { timeout: 10000 });
      for (let i = 0; i < 60 && !/Reiniciando para instalar/.test(appLog(userData)); i++) await new Promise(r => setTimeout(r, 250));
      assert.match(appLog(userData), /Reiniciando para instalar o VIceStation 9\.9\.9/);
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });

  test('"Perguntar antes de atualizar" desligado: sem pergunta, só o aviso no topo', { timeout: 90000 }, async () => {
    const { userData } = seed();
    const sf = path.join(userData, 'settings.json');
    fs.writeFileSync(sf, JSON.stringify({ ...JSON.parse(fs.readFileSync(sf, 'utf8')), askBeforeUpdate: false }));
    const { app, page } = await launch(userData, { ...env, VICE_STATION_TEST_APP_UPDATE_VERSION: '9.9.9' });
    try {
      await page.waitForSelector('[data-testid="app-update-banner"]');
      await page.waitForTimeout(1000);
      assert.equal(await page.locator('[data-testid="update-prompt"]').count(), 0);
      await navigate(page, 'updates', 'Atualizações');
      await page.waitForSelector('[data-testid="ask-before-update"]:not(:checked)');
    } finally {
      await safeClose(app);
    }
  });

  test('Atualizar e reiniciar: um clique baixa e reinicia sozinho', { timeout: 90000 }, async () => {
    const { userData } = seed();
    const { app, page, errors } = await launch(userData, { ...env, VICE_STATION_TEST_APP_UPDATE_VERSION: '9.9.9' });
    try {
      await page.click('[data-testid="update-prompt-no"]');
      await navigate(page, 'updates', 'Atualizações');
      await page.click('[data-testid="app-update-restart"]');
      await page.waitForSelector('[data-testid="app-update-status"]:has-text("Reiniciando para instalar a versão 9.9.9")', { timeout: 10000 });
      assert.equal(await page.locator('[data-testid="app-update-restart"]').count(), 0);
      for (let i = 0; i < 60 && !/Reiniciando para instalar/.test(appLog(userData)); i++) await new Promise(r => setTimeout(r, 250));
      assert.match(appLog(userData), /Reiniciando para instalar o VIceStation 9\.9\.9/);
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });

  test('Atualizar e reiniciar com o jogo aberto: espera o jogo fechar e então reinicia', { timeout: 90000 }, async () => {
    const { userData } = seed();
    const { app, page, errors } = await launch(userData, { ...env, VICE_STATION_TEST_APP_UPDATE_VERSION: '9.9.9' });
    await autoConfirm(page);
    try {
      await page.click('[data-testid="update-prompt-no"]');
      await page.click('[data-testid="play"]');
      await page.waitForSelector('[data-testid="game-indicator"].running', { timeout: 20000 });
      await navigate(page, 'updates', 'Atualizações');
      await page.click('[data-testid="app-update-restart"]');
      await page.waitForSelector('[data-testid="app-update-status"]:has-text("assim que o jogo fechar")', { timeout: 10000 });
      assert.doesNotMatch(appLog(userData), /Reiniciando para instalar/);
      // O launch.ps1 falso "roda" 8 s.
      await page.waitForSelector('[data-testid="app-update-status"]:has-text("Reiniciando para instalar a versão 9.9.9")', { timeout: 30000 });
      for (let i = 0; i < 60 && !/Reiniciando para instalar/.test(appLog(userData)); i++) await new Promise(r => setTimeout(r, 250));
      assert.match(appLog(userData), /Reiniciando para instalar o VIceStation 9\.9\.9/);
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });
});
