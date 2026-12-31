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
/** Mexe o mouse de verdade (no Big Picture, depois do controle, o mouse só volta a agir quando se mexe). */
async function wakeMouse(page) {
  await page.mouse.move(20, 20);
  await page.mouse.move(60, 50);
}
const B = { a: 0, b: 1, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, back: 8, start: 9, up: 12, down: 13, left: 14, right: 15 };
const activeTestId = page => page.evaluate(() => document.activeElement?.closest('[data-testid]')?.getAttribute('data-testid') ?? document.activeElement?.getAttribute('data-page') ?? null);

describe('controle', () => {
  test('RB/LB trocam de página, LT/RT trocam de aba, direcional + A aciona, B volta; barra com os botões do Xbox', { timeout: 90000 }, async () => {
    const userData = seed();
    const { app, page, errors } = await launch(userData, { VICE_STATION_LARP_API: 'http://127.0.0.1:9' });
    try {
      await fakePad(page);
      await press(page, B.rb);
      await page.waitForSelector('.nav-item.active[data-page="codex"]');
      await press(page, B.rb);
      await page.waitForSelector('.nav-item.active[data-page="game"]');
      await page.waitForSelector('[data-testid="pad-hints"][data-kind="xbox"]:has-text("LB RB")');
      await press(page, B.rb);
      await page.waitForSelector('[data-tab="gameSettings"][aria-current="page"]');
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

      // Controles > teste: já abre gravando os botões; RB não troca de página; Back + Start também encerra.
      await navigate(page, 'controls', 'Controles');
      await page.click('[data-testid="ctl-tab-tester"]');
      await page.waitForSelector('[data-gamepad-capture="on"]');
      await press(page, B.rb);
      await page.waitForSelector('[data-testid="pad-btn-5"].ok');
      assert.equal(await page.locator('.nav-item.active[data-page="controls"]').count(), 1, 'continua em Controles');
      await page.evaluate(() => {
        const pad = navigator.getGamepads()[0];
        pad.buttons[8] = pad.buttons[9] = { pressed: true, touched: true, value: 1 };
      });
      await page.waitForSelector('[data-testid="ctl-tab-general"][aria-selected="true"]');

      // Um toque no ○ só conta como teste; segurado, sai para a aba Geral, e soltar não volta a página.
      const hold = on => page.evaluate(v => { navigator.getGamepads()[0].buttons.forEach((_b, i, all) => { all[i] = { pressed: v && i === 1, touched: false, value: v && i === 1 ? 1 : 0 }; }); }, on);
      await hold(false);
      await page.click('[data-testid="ctl-tab-tester"]');
      await page.waitForSelector('[data-testid="pad-leave"]:has-text("Segure ○ para sair do teste")');
      await press(page, B.b);
      await page.waitForSelector('[data-testid="pad-btn-1"].ok');
      assert.equal(await page.locator('[data-gamepad-capture="on"]').count(), 1);
      await hold(true);
      await page.waitForSelector('[data-testid="ctl-tab-general"][aria-selected="true"]');
      await page.waitForTimeout(400);
      await hold(false);
      await page.waitForTimeout(300);
      assert.equal(await activeTestId(page), 'ctl-tab-general');
      await press(page, B.b);
      await page.waitForSelector('.nav-item.active[data-page="overview"]');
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
      await page.waitForSelector('.bp-tile[data-page="codex"]');
      await fakePad(page);
      await page.waitForFunction(() => document.activeElement?.getAttribute('data-testid') === 'play');
      // Direcional desce até os blocos; A abre a página na moldura do Big Picture.
      await page.locator('.bp-tile[data-page="controls"]').focus();
      await press(page, B.a);
      await page.waitForSelector('[data-testid="bp-page"]'); await page.waitForSelector('.bp-title:has-text("Controles")');
      await press(page, B.rb);
      await page.waitForSelector('[data-testid="page-title"]:has-text("Mods")');
      await press(page, B.b);
      await page.waitForSelector('[data-testid="bp-home"]');
      // Tirar da tela cheia por fora (F11, Win+Seta): ela volta sozinha.
      await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setFullScreen(false));
      await until(async () => await fullScreen(), 8000);
      // Sair do Big Picture: volta ao layout normal, fora da tela cheia.
      await wakeMouse(page);
      await page.click('[data-testid="bp-exit"]');
      await page.waitForSelector('.top-nav');
      await until(async () => !(await fullScreen()), 8000);
      await until(() => readSettings(userData).bigPicture === false);
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });

  test('Big Picture: a confirmação (refazer a configuração) responde ao controle: A confirma, B cancela', { timeout: 90000 }, async () => {
    const userData = seed({ bigPicture: true });
    const { app, page, errors } = await launch(userData, { VICE_STATION_LARP_API: 'http://127.0.0.1:9' });
    try {
      await page.waitForSelector('[data-testid="bp-home"]');
      await fakePad(page);
      await page.locator('.bp-tile[data-page="settings"]').focus();
      await press(page, B.a);
      await page.waitForSelector('[data-testid="bp-rail"] .bp-rail-item.active[data-page="settings"]');
      await page.waitForTimeout(250); // a página nova põe o foco no primeiro item dela
      await page.locator('[data-testid="settings-tab-help"]').focus();
      await press(page, B.a);
      // A no "Refazer": abre a pergunta do próprio app (não a janela do Windows), com o foco no "Sim".
      const remove = page.locator('[data-testid="redo-setup"]');
      await remove.focus();
      const opener = await activeTestId(page);
      await press(page, B.a);
      await page.waitForSelector('[data-testid="confirm-dialog"]');
      await until(async () => (await activeTestId(page)) === 'confirm-yes');
      // B cancela: nada muda e o foco volta ao botão.
      await press(page, B.b);
      await page.waitForSelector('[data-testid="confirm-dialog"]', { state: 'detached' });
      assert.equal(readSettings(userData).onboarding.completed, true);
      await until(async () => (await activeTestId(page)) === opener);
      // O direcional fica dentro da pergunta; A confirma.
      await press(page, B.a);
      await page.waitForSelector('[data-testid="confirm-dialog"]');
      await press(page, B.right);
      await until(async () => (await activeTestId(page)) === 'confirm-no');
      await press(page, B.left);
      await until(async () => (await activeTestId(page)) === 'confirm-yes');
      await press(page, B.a);
      await page.waitForSelector('[data-testid="wizard"]');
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
      await page.locator('.bp-tile[data-page="game"]').focus();
      await press(page, B.a);
      await page.waitForSelector('[data-testid="bp-rail"] .bp-rail-item.active[data-page="game"]');
      const openNews = async () => { await page.locator('[data-testid="page-tabs"] [data-tab="news"]').focus(); await press(page, B.a); await page.waitForSelector('[data-testid="news-page"]'); };
      await openNews();
      const firstButton = page.locator('.page-body button').first();
      assert.ok((await max()) > 200, 'a página de novidades rola');
      // Desce até o fim só com o direcional.
      await firstButton.focus();
      const tap = async b => { await press(page, b); await new Promise(r => setTimeout(r, 120)); };
      for (let i = 0; i < 80 && (await top()) < (await max()) - 2; i++) await tap(B.down);
      await until(async () => (await top()) >= (await max()) - 2, 8000);
      // E volta ao topo: a página rola de volta antes de o foco sair dela.
      for (let i = 0; i < 120 && (await top()) > 1; i++) await tap(B.up);
      await until(async () => (await top()) <= 1, 8000);
      // Mais para cima chega no "Voltar"; para a esquerda, no menu lateral.
      for (let i = 0; i < 10 && (await activeTestId(page)) !== 'bp-back'; i++) await tap(B.up);
      assert.equal(await activeTestId(page), 'bp-back');
      await firstButton.focus();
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
      await wakeMouse(page);
      await page.locator('.bp-rail-item[data-page="game"]').click();
      await page.addStyleTag({ content: '.bp-rail { max-height: 200px; }' });
      await openNews();
      await page.locator('.bp-rail-item[data-page="game"]').focus();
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

  test('Big Picture: subir e descer na página nunca cai no menu lateral; esquerda/direita trocam de área; sons de navegação', { timeout: 120000 }, async () => {
    const userData = seed({ bigPicture: true });
    const { app, page, errors } = await launch(userData, { VICE_STATION_LARP_API: 'http://127.0.0.1:9' });
    const tap = async b => { await press(page, b); await new Promise(r => setTimeout(r, 90)); };
    const zone = () => page.evaluate(() => { const a = document.activeElement; return a?.closest('[data-testid="bp-rail"]') ? 'rail' : a?.closest('.bp-top') ? 'top' : a?.closest('[data-testid="bp-page"]') ? 'page' : 'none'; });
    const scrollTop = () => page.locator('[data-testid="bp-page"]').evaluate(e => e.scrollTop);
    // Conta os sons (cada som cria ao menos um oscilador).
    const countSounds = () => page.evaluate(() => {
      if (!window.__osc) {
        window.__osc = { n: 0 };
        const orig = AudioContext.prototype.createOscillator;
        AudioContext.prototype.createOscillator = function () { window.__osc.n++; return orig.call(this); };
      }
      return window.__osc.n;
    });
    try {
      await page.waitForSelector('[data-testid="bp-home"]');
      await countSounds();
      await fakePad(page);
      await page.locator('.bp-tile[data-page="settings"]').focus();
      await tap(B.a);
      await page.waitForSelector('[data-testid="bp-rail"] .bp-rail-item.active[data-page="settings"]');
      // Aparência é a aba que abre primeiro: os sons ficam nela.
      await page.waitForSelector('[data-testid="settings-tab-look"][aria-selected="true"]');
      await page.waitForSelector('[data-testid="sounds-card"]');
      // Um item da página encostado à esquerda, no meio da página: subindo até o topo, o foco nunca vai ao menu.
      await page.locator('[data-testid="nav-sounds"]').focus();
      await page.locator('[data-testid="nav-sounds"]').evaluate(e => e.scrollIntoView({ block: 'center' }));
      const sounds0 = await countSounds();
      for (let i = 0; i < 60 && (await zone()) === 'page'; i++) {
        await tap(B.up);
        assert.notEqual(await zone(), 'rail', 'subir na página não cai no menu lateral');
      }
      assert.equal(await activeTestId(page), 'bp-back', 'acima da página fica o Voltar');
      assert.ok((await countSounds()) > sounds0, 'mover faz som');
      // Descendo do Voltar, volta para a página (não para o menu).
      await tap(B.down);
      assert.equal(await zone(), 'page');
      // Esquerda sai da página para o menu, na página aberta.
      await page.locator('[data-testid="nav-sounds"]').focus();
      let leftFrom = null;
      for (let i = 0; i < 6 && (await zone()) !== 'rail'; i++) {
        leftFrom = await activeTestId(page);
        await tap(B.left);
      }
      assert.equal(await zone(), 'rail');
      assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-page')), 'settings', 'cai na página aberta');
      // No menu, para cima/baixo ficam no menu e não rolam a página.
      // Espera a rolagem suave anterior terminar antes de medir.
      let prevTop = -1;
      for (let i = 0; i < 40 && (await scrollTop()) !== prevTop; i++) {
        prevTop = await scrollTop();
        await new Promise(r => setTimeout(r, 150));
      }
      const before = await scrollTop();
      await tap(B.down);
      await tap(B.up);
      await tap(B.up);
      assert.equal(await zone(), 'rail');
      await new Promise(r => setTimeout(r, 600));
      assert.equal(await scrollTop(), before, 'o menu não rola a página');
      // Direita volta para o item da página de onde saiu.
      await tap(B.right);
      assert.equal(await zone(), 'page');
      assert.equal(await activeTestId(page), leftFrom, 'volta ao último item da página');
      // Desligar os sons (padrão: ligado).
      assert.equal(readSettings(userData).navSounds ?? true, true);
      await wakeMouse(page);
      await page.click('[data-testid="nav-sounds"]');
      await until(() => readSettings(userData).navSounds === false);
      // A tela já com a opção desligada (no CI, mais lento, o arquivo grava antes de a tela atualizar).
      await page.waitForFunction(() => !document.querySelector('[data-testid="nav-sounds"]').checked);
      const sounds1 = await countSounds();
      await tap(B.down);
      await tap(B.up);
      assert.equal(await countSounds(), sounds1, 'sem som com a opção desligada');
      // Volume: 0 deixa mudo mesmo com os sons ligados (padrão 50).
      // Depois de navegar com o controle, o Big Picture desliga os eventos de ponteiro: acorda o mouse antes de clicar.
      await wakeMouse(page);
      await page.click('[data-testid="nav-sounds"]');
      await until(() => readSettings(userData).navSounds === true);
      assert.equal(readSettings(userData).soundVolume, 50);
      await page.locator('[data-testid="sound-volume"]').focus();
      await page.keyboard.press('Home');
      await until(() => readSettings(userData).soundVolume === 0);
      await page.waitForFunction(() => document.querySelector('[data-testid="sound-test"]').disabled);
      // Assenta o volume novo (o arquivo grava antes de o renderer aplicar, ainda mais no CI): um vai-e-vem de sacrifício.
      await tap(B.down);
      await tap(B.up);
      await page.waitForTimeout(300);
      const sounds2 = await countSounds();
      await page.locator('[data-testid="nav-sounds"]').focus();
      await tap(B.down);
      await tap(B.up);
      assert.equal(await countSounds(), sounds2, 'volume 0: sem som');
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });

  test('Big Picture: o controle esconde o cursor e o mouse parado não interfere; mexer o mouse devolve', { timeout: 90000 }, async () => {
    const userData = seed({ bigPicture: true });
    const { app, page, errors } = await launch(userData, { VICE_STATION_LARP_API: 'http://127.0.0.1:9' });
    const input = () => page.evaluate(() => document.body.dataset.input ?? '');
    const shell = () => page.locator('.bp-shell').evaluate(e => ({ pe: getComputedStyle(e).pointerEvents, cursor: getComputedStyle(document.querySelector('.bp-tile')).cursor }));
    try {
      await page.waitForSelector('[data-testid="bp-home"]');
      await fakePad(page);
      // Mouse parado em cima de um bloco: com o controle, o bloco não fica destacado nem recebe o clique.
      // O bloco precisa estar dentro da janela (no CI a tela é 1024×768 e ele fica abaixo da borda).
      await page.locator('.bp-tile[data-page="settings"]').scrollIntoViewIfNeeded();
      const box = await page.locator('.bp-tile[data-page="settings"]').boundingBox();
      const view = await page.evaluate(() => [innerWidth, innerHeight]);
      // Ponto dentro do bloco e da janela, com folga para o movimento de 30 px.
      const tile = { x: box.x, y: box.y, width: Math.min(box.width, (view[0] - 40 - box.x) * 2), height: Math.min(box.height, (view[1] - 20 - box.y) * 2) };
      await page.mouse.move(tile.x + tile.width / 2, tile.y + tile.height / 2);
      await press(page, B.down);
      await until(async () => (await input()) === 'pad');
      assert.deepEqual(await shell(), { pe: 'none', cursor: 'none' });
      // O mouse parado não destaca: com o controle, os efeitos de hover do Big Picture não valem (o Chromium nem
      // sempre recalcula o :hover sem o mouse se mexer, então o CSS só aplica hover com data-input diferente de pad).
      assert.equal(await page.evaluate(() => document.querySelectorAll('body:not([data-input="pad"]) .bp-tile:hover').length), 0, 'o mouse parado não destaca');
      // Movimento "fantasma" (na mesma posição, como quando a tela rola sob o cursor parado) não devolve o mouse.
      await page.mouse.move(tile.x + tile.width / 2, tile.y + tile.height / 2);
      assert.equal(await input(), 'pad');
      // Mexer o mouse de verdade devolve o cursor e os cliques.
      await page.evaluate(() => {
        window.__moves = [];
        window.addEventListener('mousemove', e => window.__moves.push([e.clientX, e.clientY, e.screenX, e.screenY, e.movementX, e.movementY]));
      });
      await page.mouse.move(tile.x + tile.width / 2 + 30, tile.y + tile.height / 2 + 10, { steps: 3 });
      try {
        await until(async () => (await input()) === 'mouse');
      } catch (error) {
        throw new Error(`o mouse não voltou; mousemove recebidos: ${JSON.stringify(await page.evaluate(() => window.__moves))}`, { cause: error });
      }
      assert.equal((await shell()).pe, 'auto');
      await page.click('.bp-tile[data-page="settings"]');
      await page.waitForSelector('[data-testid="settings-tabs"]');
      // A rodinha também devolve.
      await press(page, B.down);
      await until(async () => (await input()) === 'pad');
      await page.mouse.wheel(0, 100);
      await until(async () => (await input()) === 'mouse');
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
      await page.click('[data-testid="settings-tab-pad"]');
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
