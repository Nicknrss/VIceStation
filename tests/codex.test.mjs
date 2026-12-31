/** VIce Codex dentro do VIceStation (4.0.0): a aba, o isolamento, a conquista tocada, as marcações trazidas, a janela pequena e a atualização. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { createRequire } from 'node:module';
import { ROOT, cleanup, launch, makeFakeVodka, navigate, safeClose, sha256, tempDir } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const { codexNewer, codexRoute } = require(path.join(ROOT, 'build/shared/codex.js'));
const { codexReleases, packageVersion } = require(path.join(ROOT, 'build/electron/codex-update.js'));
const { importProgress } = require(path.join(ROOT, 'build/electron/codex-progress.js'));
const { ACHIEVEMENTS } = await import('../shared/achievements.ts');
const APP = path.join(ROOT, 'assets/codex/app');
after(cleanup);

const until = async (fn, ms = 10000) => {
  const end = Date.now() + ms;
  while (!(await fn())) {
    if (Date.now() > end) throw new Error('tempo esgotado: ' + fn);
    await new Promise(r => setTimeout(r, 100));
  }
};

function seed(extra = {}) {
  const ud = tempDir('codex-ud');
  const dir = makeFakeVodka(path.join(tempDir('codex'), 'Vodka Continued AMD'), { version: '1.1.5' });
  const seen = Object.fromEntries(['port', 'vodkaRdna', 'clancy', 'bogdy', 'lmb', 'suspect', 'tequila', 'mandy', 'darner'].map(p => [`${p}PromptSeen`, true]));
  fs.writeFileSync(path.join(ud, 'settings.json'), JSON.stringify({ schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true, larpDir: dir, larpPort: 'vodka-rdna', ...seen, guideSeen: true, starPrompt: 'done', editionsAsked: true, onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '1.0.0' }, ...extra }));
  fs.writeFileSync(path.join(ud, 'achievements.json'), JSON.stringify({ version: 1, unlocked: { 'baited-my-tackle': { at: '2026-12-20T10:00:00.000Z', source: 'auto' } }, xboxIds: {}, pending: [] }));
  return { ud, dir };
}
const env = { VICE_STATION_LARP_API: 'http://127.0.0.1:9' };
/** Sem os avisos do console que o próprio teste provoca, e sem as fotos que a internet não entregar. */
const real = errors => errors.filter(e => !/^Failed to load resource|example\.com/.test(e));
const frameOf = async page => {
  await page.waitForSelector('[data-testid="codex-frame"]', { state: 'attached' });
  const f = await (await page.$('[data-testid="codex-frame"]')).contentFrame();
  await f.waitForSelector('main h1', { state: 'attached' });
  return f;
};

describe('regras', () => {
  test('numeração do Codex: a beta vem antes da versão final', () => {
    assert.ok(codexNewer('1.0.0-beta.2', '1.0.0-beta.1') && codexNewer('v1.0.0-beta.10', '1.0.0-beta.9') && codexNewer('1.0.0', '1.0.0-beta.10') && codexNewer('1.0.1-beta.1', '1.0.0'));
    assert.ok(!codexNewer('1.0.0-beta.1', '1.0.0-beta.1') && !codexNewer('1.0.0-beta.3', '1.0.0') && !codexNewer('1.0.0-rc', '0.9.0'));
  });
  test('só abre páginas do Codex', () => {
    assert.equal(codexRoute('conquistas/lucky-day'), 'conquistas/lucky-day');
    for (const r of ['../x', 'https://a', 'a/b/c', 'a"b', null]) assert.equal(codexRoute(r), '');
  });
  test('versões do GitHub com as notas em texto', () => {
    const entry = (t, body) => `<entry><link rel="alternate" href="https://github.com/Nicknrss/vice-codex/releases/tag/${t}"/><content type="html">${body}</content></entry>`;
    const r = codexReleases(`<feed>${entry('v1.0.0-beta.1', 'a')}${entry('teste', 'b')}${entry('v1.0.0-beta.2', '&lt;h2&gt;Novo&lt;/h2&gt;&lt;ul&gt;&lt;li&gt;&lt;strong&gt;Mapa&lt;/strong&gt; &amp;amp; mais&lt;/li&gt;&lt;/ul&gt;')}</feed>`);
    assert.deepEqual(r.map(x => x.version), ['1.0.0-beta.2', '1.0.0-beta.1']);
    assert.match(r[0].notes, /^## Novo\n+- \*\*Mapa\*\* & mais$/);
  });
  test('o pacote que vem com o VIceStation está inteiro e conhece as 55 conquistas', () => {
    assert.ok(packageVersion(APP));
    for (const f of ['web/index.html', 'web/map/map.json', 'engine/vicecodex-engine.exe', 'engine/consoles/ViceCodexConsoles.exe']) assert.ok(fs.existsSync(path.join(APP, f)), f);
    const assets = path.join(APP, 'web/assets');
    const js = fs.readdirSync(assets).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(path.join(assets, f), 'utf8')).join('');
    assert.deepEqual(ACHIEVEMENTS.filter(a => !js.includes(a.id)).map(a => a.id), []);
  });
  test('primeira vez: junta as marcações do Codex à parte e do mapa antigo; depois não mexe mais', () => {
    const [home, ud, other] = [path.join(tempDir('cx-home'), 'data'), tempDir('cx-ud'), tempDir('cx-other')];
    assert.equal(importProgress(home, ud, other), false);
    fs.writeFileSync(path.join(other, 'progress.json'), JSON.stringify({ 'vice-codex-map': { rev: 4, value: { done: { a: '1' }, notes: {}, custom: [{ id: 'x' }] } }, 'vice-codex-checks': { rev: 1, value: { k: true } }, estranho: { rev: 1, value: {} } }));
    fs.writeFileSync(path.join(ud, 'map-progress.json'), JSON.stringify({ format: 1, packs: { leonida: { done: { a: '0', b: '2' }, notes: { b: 'nota' }, custom: [{ id: 'x' }, { id: 'y' }] } } }));
    assert.equal(importProgress(home, ud, other), true);
    const p = JSON.parse(fs.readFileSync(path.join(home, 'progress.json'), 'utf8'));
    assert.deepEqual(p['vice-codex-map'], { rev: 5, value: { done: { a: '1', b: '2' }, notes: { b: 'nota' }, custom: [{ id: 'x' }, { id: 'y' }] } });
    assert.deepEqual(Object.keys(p).sort(), ['vice-codex-checks', 'vice-codex-map']);
    assert.equal(importProgress(home, ud, other), false);
  });
});

test('a conquista tocada abre no Codex; o quadro fica isolado, guarda o lugar e as marcações; a janela pequena abre e fecha', { timeout: 120000 }, async () => {
  const { ud } = seed();
  const { app, page, errors } = await launch(ud, env);
  page.setDefaultTimeout(15000);
  try {
    assert.equal(await page.locator('[data-testid="codex-frame"]').count(), 0, 'só carrega quando é aberto');
    await page.click('[data-testid="ov-latest-baited-my-tackle"]');
    const f = await frameOf(page);
    await f.waitForSelector('main h1:has-text("Isca no anzol")');
    await f.waitForSelector('.award-state.have:has-text("2026")', { timeout: 15000 });
    assert.equal(await page.textContent('[data-testid="page-title"]'), 'Conquistas');

    // O quadro não alcança o VIceStation, só os comandos do Codex e os arquivos da tela.
    const probe = await f.evaluate(async () => {
      const call = async (cmd, args = {}) => { const r = await fetch(`/__ipc/${encodeURIComponent(cmd)}?view=tab`, { method: 'POST', body: JSON.stringify(args) }); return { error: !!r.headers.get('X-Codex-Error'), v: await r.json() }; };
      const status = async u => (await fetch(u)).status;
      let up = 'livre';
      try { up = String(parent.document.title); } catch (e) { up = e.name; }
      return {
        up, bridge: typeof window.vice, node: typeof window.require,
        unknown: (await call('settings:update')).error, text: (await call('fetch_text', { url: 'https://example.com' })).error,
        out: [await status('/..%2f..%2fcodex.json'), await status('/%2e%2e/codex.json'), await status('/engine/vicecodex-engine.exe')],
        ports: (await call('get_state')).v.station.portDir,
        put: (await call('store_put', { key: 'vice-codex-checks', rev: 0, value: { teste: true } })).v[0],
        remote: await fetch('https://example.com').then(() => 'passou', () => 'barrado'),
      };
    });
    assert.deepEqual({ ...probe, ports: undefined }, { up: 'SecurityError', bridge: 'undefined', node: 'undefined', unknown: true, text: true, out: [404, 404, 404], ports: undefined, put: true, remote: 'barrado' });
    assert.equal(probe.ports, JSON.parse(fs.readFileSync(path.join(ud, 'settings.json'), 'utf8')).larpDir, 'usa o port em uso no VIceStation');
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(ud, 'vicecodex/data/progress.json'), 'utf8'))['vice-codex-checks'].value, { teste: true });

    // Uma conquista nova anotada pelo VIceStation aparece sozinha.
    const ach = JSON.parse(fs.readFileSync(path.join(ud, 'achievements.json'), 'utf8'));
    ach.unlocked.trust = { at: '2026-12-21T10:00:00.000Z', source: 'auto' };
    await f.evaluate(() => { location.hash = '/conquistas/trust'; });
    fs.writeFileSync(path.join(ud, 'achievements.json'), JSON.stringify(ach));
    await f.waitForSelector('.award-state.have');

    // Sair da aba e voltar mantém o lugar.
    await navigate(page, 'settings', 'Configurações');
    await navigate(page, 'codex', 'Conquistas');
    assert.equal(await f.evaluate(() => location.hash), '#/conquistas/trust');

    const windows = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter(w => w.webContents.getURL().startsWith('vicecodex:')).map(w => ({ url: w.webContents.getURL(), top: w.isAlwaysOnTop(), width: w.getBounds().width })));
    assert.equal(await f.evaluate(() => window.__TAURI_INTERNALS__.invoke('overlay', { on: true })), false, 'a aba continua como está');
    await until(async () => (await windows()).length === 1);
    const [mini] = await windows();
    assert.ok(mini.top && mini.width <= 420 && mini.url.includes('view=mini'));
    // Numa máquina lenta, o Playwright vê a janela um pouco depois do Electron.
    const mini2 = () => app.windows().find(w => w.url().includes('view=mini'));
    await until(() => Promise.resolve(!!mini2()));
    const small = mini2();
    await small.waitForSelector('html[data-mini] .map-page');
    await f.evaluate(() => window.__TAURI_INTERNALS__.invoke('overlay', { on: false }));
    await until(async () => (await windows()).length === 0);
    await page.click('[data-testid="codex-window"]');
    await until(async () => (await windows()).some(w => w.url.includes('view=window') && w.url.endsWith('#/conquistas/trust')));
    assert.deepEqual(real(errors), []);
  } finally {
    await safeClose(app);
  }
});

/** Um controle de mentira numa página: __press(botão) aperta e solta; __axes move os analógicos; __hold segura. */
const fakePad = p =>
  p.evaluate(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
    const axes = [0, 0, 0, 0];
    navigator.getGamepads = () => [{ id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', axes, buttons }];
    document.hasFocus = () => true;
    const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const set = (i, on) => { buttons[i] = { pressed: on, value: on ? 1 : 0 }; };
    window.__press = async i => { set(i, true); await frame(); set(i, false); await frame(); };
    window.__hold = set;
    window.__axes = (x, y, ry = 0) => Object.assign(axes, { 0: x, 1: y, 3: ry });
  });
const [A, B, X, Y, LB, RB, LT, RT, UP, DOWN, LEFT, RIGHT] = [0, 1, 2, 3, 4, 5, 6, 7, 12, 13, 14, 15];

test('a capa: blocos, onde o save parou, menu do Codex escondido, cor do tema e volta', { timeout: 120000 }, async () => {
  const { app, page, errors } = await launch(seed().ud, env);
  page.setDefaultTimeout(15000);
  try {
    // A Visão geral mostra onde as conquistas ficam agora, uma vez só.
    await page.click('[data-testid="ach-moved-open"]');
    // Aberta antes de o Codex carregar, a página certa aparece assim mesmo.
    await (await frameOf(page)).waitForSelector('.award-open');
    await navigate(page, 'overview', 'Visão geral');
    assert.equal(await page.locator('[data-testid="ach-moved"]').count(), 0);
    await page.click('[data-testid="ov-progress"]');
    await page.click('[data-testid="codex-back"]');
    // As conquistas têm o maior destaque: a última que saiu, a conta e a lista inteira.
    assert.equal(await page.textContent('[data-testid="codex-awards-count"]'), '1 de 55');
    assert.equal(await page.getAttribute('.codex-awards-row button', 'data-cover'), 'conquistas/baited-my-tackle');
    await page.click('[data-cover="conquistas"]');
    const f = await frameOf(page);
    await f.waitForSelector('.award-open');
    assert.equal(await page.textContent('[data-testid="page-title"]'), 'Conquistas');
    assert.equal(await f.isVisible('.top'), false, 'um menu só');
    assert.equal(await f.isVisible('.tour'), false, 'o passeio só abre quando a pessoa pede');
    const accent = await page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--accent').trim());
    await until(async () => (await f.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim())) === accent);
    // Outra cor escolhida no Codex vale mais que a do tema.
    await f.evaluate(() => { document.documentElement.dataset.palette = 'neon'; });
    await until(async () => (await f.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim())) === '#4fd8eb');

    await page.click('[data-testid="codex-back"]');
    await page.waitForSelector('[data-testid="codex-cover"]');
    assert.equal(await page.isVisible('[data-testid="codex-frame"]'), false);
    assert.equal(await page.textContent('[data-testid="page-title"]'), 'VIce Codex');
    // Cada bloco e cada botão abre a sua página.
    for (const [sel, hash, title, tab] of [['[data-cover="mapa"]', 'mapa', 'Mapa'], ['[data-cover="busca"]', 'busca', 'Buscar'], ['[data-cover="guia"]', 'guia', 'Guia dos 100%', 1], ['[data-cover="codigos"]', 'codigos', 'Códigos', 1], ...['dinheiro', 'itens', 'lojas', 'tatuagens', 'cabelo', 'maquiagem', 'personagens', 'animais'].map(x => [`[data-cover="dicas/${x}"]`, `dicas/${x}`, 'Dicas', 1]), ['[data-cover="armas/lendarias"]', 'armas/lendarias', 'Armas e carros', 2], ['[data-cover="armas/montar"]', 'armas/montar', 'Armas e carros', 2], ['[data-cover="armas/comprar"]', 'armas/comprar', 'Armas e carros', 2], ['[data-cover="carros"]', 'carros', 'Armas e carros', 2], ['[data-cover="comunidade"]', 'comunidade', 'Comunidade', 2], ['[data-cover="save"]', 'save', 'Ajustes do Codex', 2], ['[data-cover="missoes"]', 'missoes', 'Missões', 1]]) {
      // Voltar cai na mesma página da capa: só troca de página quando o bloco é de outra.
      if (!(await page.isVisible(sel))) await page.click(`[data-testid="codex-tab-${tab ?? 0}"]`);
      await page.click(sel);
      await until(async () => (await f.evaluate(() => location.hash)) === `#/${hash}`);
      assert.equal(await page.textContent('[data-testid="page-title"]'), title);
      if (hash === 'missoes') break;
      // A própria aba, no menu do VIceStation, também leva à capa.
      await page.click(hash === 'mapa' ? '.nav-item[data-page="codex"]' : '[data-testid="codex-back"]');
      await page.waitForSelector('[data-testid="codex-cover"]');
    }
    await page.click('[data-sibling="segredos"]');
    await until(async () => (await f.evaluate(() => location.hash)) === '#/segredos');
    await page.click('[data-testid="codex-back"]');
    await page.click('[data-testid="codex-overlay"]');
    await until(async () => app.windows().some(w => w.url().includes('view=mini')));
    assert.ok(await page.isVisible('[data-testid="codex-cover"]'), 'a capa continua');
    assert.deepEqual(real(errors), []);
  } finally {
    await safeClose(app);
  }
});

test('controle: todos os itens de todas as páginas do Codex são alcançados pelo direcional', { timeout: 120000 }, async () => {
  const { app, page, errors } = await launch(seed().ud, env);
  page.setDefaultTimeout(15000);
  try {
    await navigate(page, 'codex', 'VIce Codex');
    const f = await frameOf(page);
    await page.click('[data-cover="mapa"]');
    await f.waitForSelector('.mapv-layer');
    const missed = [];
    for (const r of ['guia', 'missoes', 'segredos', 'codigos', 'armas', 'carros', 'comunidade', 'mods', 'save', 'busca', 'dicas', 'config', 'conquistas', 'conquistas/trust', 'segredos/pe-grande']) {
      await f.evaluate(x => { location.hash = `/${x}`; }, r);
      await f.waitForSelector('main :is(button, input)');
      await page.waitForTimeout(500);
      missed.push(...(await f.evaluate(route => {
        document.scrollingElement.scrollTop = 0;
        const { list, next } = window.__vsPad;
        const all = list();
        const start = all.find(e => e.closest('main'));
        const got = new Set([start]);
        for (const e of got) for (const d of ['up', 'down', 'left', 'right']) { const n = next(e, d, all); if (n) got.add(n); }
        return all.filter(e => !got.has(e)).map(e => `${route}: ${e.outerHTML.slice(0, 80)}`);
      }, r)));
    }
    assert.deepEqual(missed, []);
    assert.deepEqual(real(errors), []);
  } finally {
    await safeClose(app);
  }
});

test('controle no Codex: páginas, abas, busca com teclado na tela, voltar e sair', { timeout: 120000 }, async () => {
  const { ud } = seed({ bigPicture: true });
  const { app, page, errors } = await launch(ud, env);
  page.setDefaultTimeout(15000);
  try {
    await page.waitForSelector('[data-testid="bp-home"]');
    await fakePad(page);
    const press = async (...keys) => { for (const i of keys) { await page.evaluate(b => window.__press(b), i); await page.waitForTimeout(130); } };
    await page.locator('.bp-tile[data-page="codex"]').focus();
    await press(A);
    const f = await frameOf(page);
    const hash = () => f.evaluate(() => location.hash);
    const focused = () => f.evaluate(() => `${document.activeElement?.className} ${document.activeElement?.getAttribute('aria-label') ?? ''}`);
    const inCodex = () => until(() => page.evaluate(() => document.activeElement?.classList.contains('codex-frame')));
    const onTile = route => until(() => page.evaluate(r => document.activeElement?.dataset.cover === r, route));
    // Chega na capa, já com um botão em foco. O direcional leva a um bloco; A abre a página, com o foco nela; B volta ao mesmo bloco.
    await until(() => page.evaluate(() => !!document.activeElement?.closest('.codex-cover')));
    for (let i = 0; i < 24 && !(await page.evaluate(() => document.activeElement?.dataset.cover === 'mapa')); i++) await press([DOWN, RIGHT, DOWN, RIGHT, UP, LEFT][i % 6]);
    await onTile('mapa');
    // RT passa à página dos guias, com o foco num bloco dela; LT volta.
    await press(RT);
    await onTile('guia');
    await press(A);
    await inCodex();
    await until(async () => (await hash()) === '#/guia');
    await until(() => f.evaluate(() => !!document.activeElement?.closest('main')));
    await press(B);
    await onTile('guia');
    await press(RT);
    await onTile('armas/lendarias');

    // O passeio, pedido em Ajustes: mostra o menu do Codex, com o foco em Continuar; B fecha e volta à capa.
    await page.evaluate(() => document.querySelector('[data-cover="save"]').focus());
    await press(A);
    await inCodex();
    await f.evaluate(() => window.dispatchEvent(new Event('tour')));
    await f.waitForSelector('.tour');
    await inCodex();
    await until(() => f.evaluate(() => !!document.activeElement?.matches('.tour .btn.main')));
    await press(A);
    await f.waitForSelector('.tour:has-text("2 / ")');
    await until(() => f.evaluate(() => !!document.activeElement?.matches('.tour .btn.main')));
    await press(B);
    await f.waitForSelector('.tour', { state: 'detached' });
    await page.waitForSelector('[data-testid="codex-cover"]');
    await press(LT, LT);
    await page.evaluate(() => document.querySelector('[data-cover="mapa"]').focus());
    await press(A);
    await inCodex();
    await f.waitForSelector('.vs-hints[data-mode="map"]');
    assert.equal(await page.locator('.pad-hints').isVisible(), false, 'uma barra de botões só');

    // RB e LB trocam de página do Codex, com o foco no conteúdo dela; antes da primeira está a capa.
    await press(LB);
    await until(async () => (await hash()) === '#/guia');
    await until(() => f.evaluate(() => !!document.activeElement?.closest('main')));
    await press(LB);
    await until(() => page.evaluate(() => !!document.activeElement?.closest('.codex-cover')));
    assert.equal(await hash(), '#/inicio');

    // Abre uma conquista e volta: o foco cai na mesma, e B de novo sai da lista.
    await f.evaluate(() => { location.hash = '/conquistas'; });
    await inCodex();
    await f.waitForSelector('.award-open');
    await page.waitForTimeout(300);
    for (let i = 0; i < 12 && !(await focused()).includes('award-open'); i++) await press(DOWN);
    await press(DOWN);
    const at = () => f.evaluate(() => [...document.querySelectorAll('.award-open')].indexOf(document.activeElement));
    const from = await at();
    assert.ok(from > 0, 'o direcional chega às conquistas');
    await press(A);
    await until(async () => /^#\/conquistas\/.+/.test(await hash()));
    await press(B);
    await until(async () => (await hash()) === '#/conquistas' && (await at()) === from);

    // LT/RT: as abas da página.
    const chip = () => f.evaluate(() => document.querySelector('main .chips [aria-pressed="true"]').textContent);
    const before = await chip();
    await press(RT);
    assert.notEqual(await chip(), before);
    await press(LT);
    assert.equal(await chip(), before);

    // Y: busca da página, com o teclado na tela. X apaga, B termina.
    await press(Y);
    await f.waitForSelector('.vs-keys');
    await f.waitForSelector('.vs-hints[data-mode="keys"]');
    await press(A, RIGHT, A, X, B);
    await f.waitForSelector('.vs-keys', { state: 'detached' });
    assert.equal(await f.inputValue('main input[type="search"]'), 'q');
    assert.match(await focused(), /Buscar conquista/);

    // Volta por onde veio: a capa, e dela para a Visão geral.
    await press(B);
    await onTile('conquistas');
    await press(B);
    await page.waitForSelector('[data-testid="bp-home"]');

    // RB na última página do Codex segue para a próxima do VIceStation.
    await page.locator('.bp-tile[data-page="codex"]').focus();
    await press(A);
    await until(() => page.evaluate(() => !!document.activeElement?.closest('.codex-cover')));
    const again = await frameOf(page);
    await again.waitForSelector('main h1', { state: 'attached' });
    await again.evaluate(() => { location.hash = '/config'; });
    await until(() => page.evaluate(() => document.activeElement?.classList.contains('codex-frame')));
    await page.waitForTimeout(400);
    await press(RB);
    await page.waitForSelector('.bp-title:has-text("Meu jogo")');
    assert.deepEqual(real(errors), []);
  } finally {
    await safeClose(app);
  }
});

test('controle no mapa do Codex e na janela própria', { timeout: 120000 }, async () => {
  const { app, page, errors } = await launch(seed().ud, env);
  page.setDefaultTimeout(15000);
  try {
    await navigate(page, 'codex', 'VIce Codex');
    const f = await frameOf(page);
    await page.click('[data-cover="mapa"]');
    await f.waitForSelector('.mapv-layer');
    await fakePad(page);
    await page.focus('[data-testid="codex-frame"]');
    const press = async (...keys) => { for (const i of keys) { await page.evaluate(b => window.__press(b), i); await page.waitForTimeout(150); } };
    const layer = () => f.evaluate(() => { const [, x, y, s] = /translate\((-?[\d.]+)px, (-?[\d.]+)px\) scale\(([\d.]+)\)/.exec(document.querySelector('.mapv-layer').style.transform).map(Number); return { x, y, s }; });
    await press(DOWN);
    await f.waitForSelector('.vs-hints[data-mode="map"]');
    // RT aproxima; o analógico move.
    const a = await layer();
    await page.evaluate(i => window.__hold(i, true), RT);
    await until(async () => (await layer()).s > a.s * 3);
    await page.evaluate(i => window.__hold(i, false), RT);
    await page.waitForTimeout(500);
    const b = await layer();
    await page.evaluate(() => window.__axes(1, 0));
    await until(async () => (await layer()).x < b.x - 100);
    await page.evaluate(() => window.__axes(0, 0));
    await page.waitForTimeout(200);
    const c = await layer();
    assert.ok(Math.abs(c.y - b.y) < 3 && c.s === b.s, 'só para o lado, sem zoom');
    // Um ponto de verdade sob a mira: A abre a ficha, X marca, B fecha.
    await f.evaluate(() => { location.hash = '/guia'; });
    await f.waitForSelector('main h1');
    await f.evaluate(() => { location.hash = '/mapa'; });
    await f.waitForSelector('.mapv-layer');
    await page.waitForTimeout(400);
    await f.fill('.mapv input[type="search"]', 'ammu');
    await f.locator('.mapv li button').first().click();
    await f.waitForSelector('.mapv-card');
    await f.locator('.mapv-card .icon-btn').first().click();
    await f.waitForSelector('.mapv-card', { state: 'detached' });
    await f.focus('[role="application"]');
    // Um grupo de pontos aproxima antes de abrir, como no mouse.
    for (let i = 0; i < 5 && !(await f.isVisible('.mapv-card')); i++) { await press(A); await page.waitForTimeout(350); }
    await f.waitForSelector('.vs-hints[data-mode="card"]', { timeout: 4000 });
    const done = () => f.getAttribute('[data-testid="map-toggle-done"]', 'aria-pressed');
    const was = await done();
    await press(X);
    await until(async () => (await done()) !== was);
    await press(X, B);
    await f.waitForSelector('.mapv-card', { state: 'detached' });
    // Direcional: os filtros de um lado, os botões do outro; B volta ao mapa.
    await press(RIGHT);
    assert.ok(await f.evaluate(() => !!document.activeElement.closest('.mapv-tools')));
    await press(B, LEFT);
    assert.ok(await f.evaluate(() => !!document.activeElement.closest('.mapv > :not(.mapv-stage)')));
    await press(B);
    assert.equal(await f.evaluate(() => document.activeElement.getAttribute('role')), 'application');

    // Na janela própria, o controle é lido por ela mesma.
    await page.click('[data-testid="codex-window"]');
    await until(async () => app.windows().some(w => w.url().includes('view=window')));
    const own = app.windows().find(w => w.url().includes('view=window'));
    await own.waitForSelector('.mapv-layer');
    await fakePad(own);
    await page.waitForTimeout(400); // o controle aparece, solto, antes do primeiro toque
    await own.evaluate(b => window.__press(b), RB);
    await until(async () => (await own.evaluate(() => location.hash)) === '#/missoes');
    await own.waitForSelector('.vs-hints[data-mode="page"]');
    assert.deepEqual(real(errors), []);
  } finally {
    await safeClose(app);
  }
});

test('atualização pelo GitHub do Codex: avisa, confere, troca a tela e o motor, e continua valendo ao reabrir', { timeout: 150000 }, async () => {
  const have = packageVersion(APP);
  const next = have.replace(/^(\d+)\.(\d+)\.(\d+).*$/, (_m, a, b) => `${a}.${+b + 1}.0`);
  const work = tempDir('codex-zip');
  fs.cpSync(path.join(APP, 'web'), path.join(work, 'web'), { recursive: true, filter: s => !s.includes(`map${path.sep}tiles`) });
  fs.mkdirSync(path.join(work, 'engine'));
  fs.copyFileSync(path.join(APP, 'engine/vicecodex-engine.exe'), path.join(work, 'engine/vicecodex-engine.exe'));
  fs.writeFileSync(path.join(work, 'codex.json'), JSON.stringify({ version: next, api: 1 }));
  const zip = path.join(tempDir('codex-pacote'), 'p.zip');
  execFileSync(path.join(process.env.SystemRoot, 'System32', 'tar.exe'), ['-a', '-cf', zip, '-C', work, 'codex.json', 'web', 'engine']);
  const body = fs.readFileSync(zip);
  let sum = 'a'.repeat(64);
  let pack = false;
  const server = http.createServer((req, res) => {
    const file = (name, hash) => `<li><a href="/Nicknrss/vice-codex/releases/download/v${next}/${name}">x</a> <span>sha256:${hash}</span> <span>2 KB</span></li>`;
    if (req.url === '/Nicknrss/vice-codex/releases.atom') return res.end(`<feed>${[have, next].map(v => `<entry><link href="x/releases/tag/v${v}"/><content type="html">&lt;p&gt;Notas ${v}&lt;/p&gt;</content></entry>`).join('')}</feed>`);
    if (req.url.endsWith(`/expanded_assets/v${next}`)) return res.end(file('VIce-Codex-Windows-setup.exe', 'b'.repeat(64)) + (pack ? file('VIce-Codex-VIceStation.zip', sum) : ''));
    if (req.url.endsWith('VIce-Codex-VIceStation.zip')) return res.end(body);
    res.statusCode = 404;
    res.end();
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const { ud } = seed();
  const e = { ...env, VICE_STATION_MODS_GITHUB: `http://127.0.0.1:${server.address().port}` };
  let s = await launch(ud, e);
  const version = () => s.page.getAttribute('[data-testid="codex-frame"]', 'data-version');
  const ask = (f, cmd) => f.evaluate(c => window.__TAURI_INTERNALS__.invoke(c).then(v => v, x => ({ failed: String(x) })), cmd);
  try {
    s.page.setDefaultTimeout(20000);
    // Sem abrir o Codex, o ponto na aba já avisa.
    await s.page.waitForSelector('[data-testid="nav-dot-codex"]');
    // Em Atualizações, junto do VIceStation e do port.
    await navigate(s.page, 'updates', 'Atualizações');
    await s.page.waitForSelector(`[data-testid="update-tile-codex-status"][data-tone="accent"]`);
    assert.match(await s.page.textContent('[data-testid="update-tile-codex"]'), new RegExp(`v${have}.*v${next}`));
    await s.page.click('[data-testid="codex-check"]');
    await s.page.waitForSelector('[data-testid="update-tile-codex"] [data-testid="codex-releases"]');
    await navigate(s.page, 'codex', 'VIce Codex');
    let f = await frameOf(s.page);
    assert.equal(await version(), have);
    const first = await ask(f, 'check_update');
    assert.deepEqual([first.version, first.auto, first.notes], [next, false, `Notas ${next}`], 'versão sem o pacote: só avisa');
    assert.ok((await ask(f, 'install_update')).failed);
    // O pacote saiu, mas alterado: nada entra.
    pack = true;
    assert.match((await ask(f, 'install_update')).failed, /SHA-256/);
    assert.ok(!fs.existsSync(path.join(ud, 'vicecodex/app/current.json')));
    sum = sha256(body);
    void ask(f, 'install_update').catch(() => undefined);
    await until(async () => (await version()) === next, 30000);
    f = await frameOf(s.page);
    assert.equal(await ask(f, 'plugin:app|version'), next);
    assert.ok((await ask(f, 'get_state')).goals.length > 30, 'o motor novo responde');
    assert.equal(await ask(f, 'check_update'), null);
    await s.page.waitForSelector('[data-testid="nav-dot-codex"]', { state: 'detached' });
    assert.deepEqual(fs.readdirSync(path.join(ud, 'vicecodex/app')).sort(), [next, 'current.json'].sort());
    assert.deepEqual(real(s.errors), []);
    await safeClose(s.app);
    // Reaberto, continua na baixada. Com o motor estragado, volta à que vem com o VIceStation.
    s = await launch(ud, e);
    await navigate(s.page, 'codex', 'VIce Codex');
    await frameOf(s.page);
    assert.equal(await version(), next);
    await safeClose(s.app);
    fs.appendFileSync(path.join(ud, 'vicecodex/app', next, 'engine/vicecodex-engine.exe'), 'x');
    s = await launch(ud, env);
    await navigate(s.page, 'codex', 'VIce Codex');
    await frameOf(s.page);
    assert.equal(await version(), have);
  } finally {
    await safeClose(s.app);
    server.close();
  }
});

test('Codex no idioma do VIceStation: em inglês, a capa lê o lugar e a janela por cima abre; a escolha feita nele vale', { timeout: 60000 }, async () => {
  const { ud } = seed({ language: 'en', achMovedSeen: true });
  const { app, page, errors } = await launch(ud, env);
  page.setDefaultTimeout(15000);
  try {
    await navigate(page, 'codex', 'VIce Codex');
    const f = await frameOf(page);
    assert.equal(await f.evaluate(() => document.documentElement.lang), 'en');
    assert.equal(await f.evaluate(async () => (await fetch('/__ipc/alive?view=tab', { method: 'POST', body: '{}' })).headers.get('X-Codex-Error')), null);
    assert.equal(await f.evaluate(async () => (await fetch('/__ipc/take_to_site?view=tab', { method: 'POST', body: JSON.stringify({ data: '"><script>' }) })).headers.get('X-Codex-Error')), '1', 'só aceita os dados do Codex');
    const mini = app.waitForEvent('window');
    await page.click('[data-testid="codex-overlay"]');
    assert.match((await mini).url(), /view=mini&lang=en&ui=en/);
    // Português escolhido no próprio Codex: vale também depois de recarregar com o endereço de antes.
    await f.evaluate(() => localStorage.setItem('vice-codex-lang', 'pt-BR'));
    await page.evaluate(() => { const q = document.querySelector('[data-testid="codex-frame"]'); q.src = q.src.replace('#', '&r=1#'); });
    await until(async () => (await (await frameOf(page)).evaluate(() => document.documentElement.lang)) === 'pt-BR');
    assert.deepEqual(real(errors), []);
  } finally {
    await safeClose(app);
  }
});
