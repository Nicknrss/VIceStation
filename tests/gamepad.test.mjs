// Navegação pelo controle e modo Big Picture, com um controle simulado (navigator.getGamepads).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { cleanup, launch, makeFakeLarp, navigate, readSettings, safeClose, tempDir } from './_helpers.mjs';

after(cleanup);

function seed(extra = {}) {
  const userData = tempDir('ud-pad');
  const game = tempDir('jogo-pad');
  fs.writeFileSync(path.join(game, 'Game_Scarlett_Master.exe'), 'x');
  const larp = makeFakeLarp(tempDir('larp-pad'));
  fs.writeFileSync(
    path.join(userData, 'settings.json'),
    JSON.stringify({
      schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true,
      gameExePath: path.join(game, 'Game_Scarlett_Master.exe'), larpDir: larp, profile: 'series-x',
      onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '1.0.0' }, ...extra,
    }),
  );
  return userData;
}

/** Controle falso: window.__pad.press(i) aperta e solta o botão i em quadros seguidos. */
async function fakePad(page, id = 'Xbox 360 Controller (XInput STANDARD GAMEPAD)') {
  await page.evaluate(padId => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    const pad = { id: padId, index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons };
    navigator.getGamepads = () => [pad, null, null, null];
    document.hasFocus = () => true;
    const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    window.__pad = {
      async press(i) {
        buttons[i] = { pressed: true, touched: true, value: 1 };
        await frame();
        buttons[i] = { pressed: false, touched: false, value: 0 };
        await frame();
      },
    };
  }, id);
}
async function until(fn, ms = 5000) {
  const end = Date.now() + ms;
  while (!(await fn())) {
    if (Date.now() > end) throw new Error('tempo esgotado: ' + fn);
    await new Promise(r => setTimeout(r, 50));
  }
}
const press = (page, i) => page.evaluate(b => window.__pad.press(b), i);
const B = { a: 0, b: 1, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, back: 8, start: 9, up: 12, down: 13, left: 14, right: 15 };
const activeTestId = page => page.evaluate(() => document.activeElement?.closest('[data-testid]')?.getAttribute('data-testid') ?? document.activeElement?.getAttribute('data-page') ?? null);

describe('controle', () => {
  test('RB/LB trocam de página, LT/RT trocam de aba, direcional + A aciona, B volta; barra com os botões do Xbox', { timeout: 90000 }, async () => {
    const userData = seed();
    const { app, page, errors } = await launch(userData, { VICE_STATION_LARP_API: 'http://127.0.0.1:9' });
    try {
      await fakePad(page);
      await press(page, B.rb);
      await page.waitForSelector('.nav-item.active[data-page="map"]');
      await press(page, B.rb);
      await page.waitForSelector('.nav-item.active[data-page="game"]');
      await page.waitForSelector('[data-testid="pad-hints"][data-kind="xbox"]:has-text("LB RB")');
      await press(page, B.rb);
      await page.waitForSelector('.nav-item.active[data-page="gameSettings"]');
      await page.waitForSelector('[data-testid="gs-tab-screen"][aria-selected="true"]');
      // Gatilhos: próxima aba (Tela -> Gráficos) e de volta.
      await press(page, B.rt);
      await page.waitForSelector('[data-testid="gs-tab-graphics"][aria-selected="true"]');
      await press(page, B.lt);
      await page.waitForSelector('[data-testid="gs-tab-screen"][aria-selected="true"]');
      // Direcional move o foco a partir do menu; A aciona o item em foco.
      await press(page, B.down);
      const focused = await activeTestId(page);
      assert.ok(focused, 'algum item ganhou foco');
      await page.locator('[data-testid="gs-tab-files"]').focus();
      await press(page, B.a);
      await page.waitForSelector('[data-testid="gs-tab-files"][aria-selected="true"]');
      // B volta para a Visão geral.
      await press(page, B.b);
      await page.waitForSelector('.nav-item.active[data-page="overview"]');
      // LB a partir da primeira página vai para a última.
      await press(page, B.lb);
      await page.waitForSelector('.nav-item.active[data-page="settings"]');
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });

  test('controle de PlayStation mostra ✕ ○ △; Start liga e desliga o Big Picture em tela cheia; teste de botões pausa a navegação', { timeout: 90000 }, async () => {
    const userData = seed();
    const { app, page, errors } = await launch(userData, { VICE_STATION_LARP_API: 'http://127.0.0.1:9' });
    try {
      await fakePad(page, 'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)');
      await press(page, B.start);
      await page.waitForSelector('body[data-big-picture]');
      await page.waitForSelector('[data-testid="pad-hints"][data-kind="playstation"]:has-text("✕")');
      await until(() => readSettings(userData).bigPicture === true);
      await page.waitForFunction(() => window.innerHeight >= screen.height - 2, null, { timeout: 5000 }).catch(() => {});
      assert.equal(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isFullScreen()), true);
      await press(page, B.start);
      await page.waitForFunction(() => !document.body.hasAttribute('data-big-picture'));
      await until(() => readSettings(userData).bigPicture === false);

      // Controles > teste: enquanto grava os botões, RB não troca de página; Back + Start encerra.
      await navigate(page, 'controls', 'Controles');
      await page.click('[data-testid="ctl-tab-tester"]');
      await page.click('[data-testid="pad-capture"]');
      await page.waitForSelector('[data-gamepad-capture="on"]');
      await press(page, B.rb);
      await page.waitForSelector('[data-testid="pad-btn-5"].ok');
      assert.equal(await page.locator('.nav-item.active[data-page="controls"]').count(), 1, 'continua em Controles');
      await page.evaluate(() => {
        const pad = navigator.getGamepads()[0];
        pad.buttons[8] = pad.buttons[9] = { pressed: true, touched: true, value: 1 };
      });
      await page.waitForSelector('[data-gamepad-capture="off"]');
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });

  test('Big Picture: layout próprio sempre em tela cheia; Jogar em foco, blocos abrem páginas, B volta, Sair volta à janela', { timeout: 90000 }, async () => {
    const userData = seed({ bigPicture: true });
    const { app, page, errors } = await launch(userData, { VICE_STATION_LARP_API: 'http://127.0.0.1:9' });
    const fullScreen = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isFullScreen());
    try {
      // Abre direto no Big Picture (estava ligado), em tela cheia e sem o menu de cima da janela normal.
      await page.waitForSelector('[data-testid="bp-home"]');
      await until(async () => await fullScreen());
      assert.equal(await page.locator('.top-nav').count(), 0);
      await page.waitForSelector('.bp-tile[data-page="achievements"]');
      await fakePad(page);
      await page.waitForFunction(() => document.activeElement?.getAttribute('data-testid') === 'play');
      // Direcional desce até os blocos; A abre a página na moldura do Big Picture.
      await page.locator('.bp-tile[data-page="controls"]').focus();
      await press(page, B.a);
      await page.waitForSelector('[data-testid="bp-page"]'); await page.waitForSelector('.bp-title:has-text("Controles")');
      await press(page, B.rb);
      await page.waitForSelector('[data-testid="page-title"]:has-text("Mod menu")');
      await press(page, B.b);
      await page.waitForSelector('[data-testid="bp-home"]');
      // Tirar da tela cheia por fora (F11, Win+Seta): ela volta sozinha.
      await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setFullScreen(false));
      await until(async () => await fullScreen(), 8000);
      // Sair do Big Picture: volta ao layout normal, fora da tela cheia.
      await page.click('[data-testid="bp-exit"]');
      await page.waitForSelector('.top-nav');
      await until(async () => !(await fullScreen()), 8000);
      await until(() => readSettings(userData).bigPicture === false);
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });

  test('Big Picture: a confirmação (desmarcar conquista) responde ao controle: A confirma, B cancela', { timeout: 90000 }, async () => {
    const userData = seed({ bigPicture: true });
    const { app, page, errors } = await launch(userData, { VICE_STATION_LARP_API: 'http://127.0.0.1:9' });
    const unlocked = () => page.getAttribute('[data-testid="ach-baited-my-tackle"]', 'data-unlocked');
    try {
      await page.waitForSelector('[data-testid="bp-home"]');
      await fakePad(page);
      await page.locator('.bp-tile[data-page="achievements"]').focus();
      await press(page, B.a);
      await page.waitForSelector('[data-testid="bp-rail"] .bp-rail-item.active[data-page="achievements"]');
      await page.click('[data-testid="ach-unlock-baited-my-tackle"]');
      await page.waitForSelector('[data-testid="ach-baited-my-tackle"][data-unlocked="true"]');
      await page.waitForSelector('[data-testid="ach-toast"]', { state: 'detached', timeout: 15000 });
      // A no "Desmarcar": abre a pergunta do próprio app (não a janela do Windows), com o foco no "Sim".
      await page.locator('[data-testid="ach-relock-baited-my-tackle"]').focus();
      await press(page, B.a);
      await page.waitForSelector('[data-testid="confirm-dialog"]');
      await until(async () => (await activeTestId(page)) === 'confirm-yes');
      // B cancela: nada muda e o foco volta ao botão.
      await press(page, B.b);
      await page.waitForSelector('[data-testid="confirm-dialog"]', { state: 'detached' });
      assert.equal(await unlocked(), 'true');
      await until(async () => (await activeTestId(page)) === 'ach-relock-baited-my-tackle');
      // O direcional fica dentro da pergunta; A confirma.
      await press(page, B.a);
      await page.waitForSelector('[data-testid="confirm-dialog"]');
      await press(page, B.right);
      await until(async () => (await activeTestId(page)) === 'confirm-no');
      await press(page, B.left);
      await until(async () => (await activeTestId(page)) === 'confirm-yes');
      await press(page, B.a);
      await page.waitForSelector('[data-testid="ach-baited-my-tackle"][data-unlocked="false"]');
      assert.equal(await page.locator('[data-testid="confirm-dialog"]').count(), 0);
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });

  test('Big Picture: menu lateral; nas páginas longas o direcional desce até o fim e volta ao topo; analógico direito rola', { timeout: 120000 }, async () => {
    const userData = seed({ bigPicture: true });
    const { app, page, errors } = await launch(userData, { VICE_STATION_LARP_API: 'http://127.0.0.1:9' });
    const top = () => page.locator('[data-testid="bp-page"]').evaluate(e => e.scrollTop);
    const max = () => page.locator('[data-testid="bp-page"]').evaluate(e => e.scrollHeight - e.clientHeight);
    try {
      await page.waitForSelector('[data-testid="bp-home"]');
      await fakePad(page);
      await page.locator('.bp-tile[data-page="achievements"]').focus();
      await press(page, B.a);
      await page.waitForSelector('[data-testid="bp-rail"] .bp-rail-item.active[data-page="achievements"]');
      await page.waitForSelector('[data-testid="ach-list"] > li');
      assert.ok((await max()) > 200, 'a página de conquistas rola');
      // Desce até o fim só com o direcional.
      await page.locator('[data-testid="ach-sound"]').focus();
      const tap = async b => { await press(page, b); await new Promise(r => setTimeout(r, 120)); };
      for (let i = 0; i < 80 && (await top()) < (await max()) - 2; i++) await tap(B.down);
      await until(async () => (await top()) >= (await max()) - 2, 8000);
      // E volta ao topo: a página rola de volta antes de o foco sair dela.
      for (let i = 0; i < 120 && (await top()) > 1; i++) await tap(B.up);
      await until(async () => (await top()) <= 1, 8000);
      // Mais para cima chega no "Voltar"; para a esquerda, no menu lateral.
      for (let i = 0; i < 10 && (await activeTestId(page)) !== 'bp-back'; i++) await tap(B.up);
      assert.equal(await activeTestId(page), 'bp-back');
      await page.locator('[data-testid="ach-search"]').focus();
      const inRail = () => page.evaluate(() => !!document.activeElement?.closest('[data-testid="bp-rail"]'));
      for (let i = 0; i < 6 && !(await inRail()); i++) await tap(B.left); // passa pelos filtros e chega ao menu
      assert.ok(await inRail(), 'o direcional para a esquerda chega ao menu lateral');
      // O menu lateral abre outra página.
      await page.locator('.bp-rail-item[data-page="controls"]').focus();
      await press(page, B.a);
      await page.waitForSelector('.bp-title:has-text("Controles")');
      await page.waitForSelector('[data-testid="ctl-tab-general"][aria-selected="true"]');
      // Analógico direito rola a página do Big Picture, mesmo com o foco no menu lateral e o menu
      // com rolagem própria (tela pequena, como o monitor de 1024x768 do CI).
      await page.locator('.bp-rail-item[data-page="achievements"]').click();
      await page.addStyleTag({ content: '.bp-rail { max-height: 200px; }' });
      await page.waitForSelector('[data-testid="ach-list"] > li');
      await page.evaluate(() => { navigator.getGamepads()[0].axes[3] = 1; });
      await until(async () => (await top()) > 100, 5000);
      await page.evaluate(() => { navigator.getGamepads()[0].axes[3] = -1; });
      await until(async () => (await top()) <= 1, 8000);
      await page.evaluate(() => { navigator.getGamepads()[0].axes[3] = 0; });
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });

  test('Configurações: desligar a navegação pelo controle; paleta XBOX', { timeout: 90000 }, async () => {
    const userData = seed();
    const { app, page, errors } = await launch(userData, { VICE_STATION_LARP_API: 'http://127.0.0.1:9' });
    try {
      await navigate(page, 'settings', 'Configurações');
      await page.click('[data-palette-choice="xbox"]');
      await page.waitForSelector('body[data-palette="xbox"]');
      await until(() => readSettings(userData).palette === 'xbox');
      await page.click('[data-testid="gamepad-nav"]');
      await page.waitForSelector('[data-testid="gamepad-nav"]:not(:checked)');
      await until(() => readSettings(userData).gamepadNav === false);
      await fakePad(page);
      await press(page, B.rb);
      await press(page, B.rb);
      assert.equal(await page.locator('.nav-item.active[data-page="settings"]').count(), 1, 'controle desligado não navega');
      assert.equal(await page.locator('[data-testid="pad-hints"]').count(), 0);
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });
});
