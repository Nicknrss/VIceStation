/** 4.0.0: aba Servidores (lista ao vivo e servidor próprio), imagem de cada conquista e a ilha das abas. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { createRequire } from 'node:module';
import { ROOT, cleanup, launch, makeFakeLarp, navigate, safeClose, tempDir } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const { parseServers, cleanHost, hostCfg } = require(path.join(ROOT, 'build/shared/servers.js'));
const { ACHIEVEMENTS } = require(path.join(ROOT, 'build/shared/achievements.js'));
const { ACHIEVEMENT_IMAGES } = require(path.join(ROOT, 'build/shared/achievement-images.js'));
const { toastHtml } = require(path.join(ROOT, 'build/electron/overlay.js'));
after(cleanup);

const write = (f, data = 'x') => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, data);
};
const LIST = {
  updated: 1,
  servers: [
    { id: 'fm-1', p: 'fastermp', name: 'Cidade Alfa', desc: 'RP sério', n: 40, max: 100, peak: 80, mode: 'roleplay', langs: ['pt'], addr: '1.2.3.4:30120', join: 'mod sixm join 1.2.3.4:30120 aa' },
    { id: 'fm-2', p: 'fastermp', name: 'Cidade Alfa', n: 39, max: 100, addr: '1.2.3.4:30120' },
    { id: 'vi-1', p: 'vimp', name: 'Corrida', n: 5, max: 5, mode: 'racing', addr: '5.6.7.8:7788', join: 'vimp://connect/evil" --x' },
    { id: 'am-1', p: 'americasm', name: 'Vazio', n: 0, max: 32, join: 'file:///c:/x.exe', addr: null },
    { id: 'lm-1', p: 'leonidamp', name: 'Praia', n: 0, max: 32, access: 'password', addr: '9.9.9.9:49251' },
    { id: 'xx', p: 'outra', name: 'Desconhecida', n: 9, addr: '1.1.1.1:1' },
  ],
};

test('lista: sem repetidos, sem plataforma desconhecida, e só os links conhecidos', () => {
  const { servers } = parseServers(LIST);
  assert.deepEqual(servers.map(s => [s.id, s.players, s.link]), [['fm-1', 40, null], ['vi-1', 5, 'vimp://connect/5.6.7.8:7788'], ['lm-1', 0, null]]);
  assert.deepEqual(parseServers(null).servers, []);
});

test('server.cfg: as escolhas da tela no lugar das linhas do pacote, sem deixar passar outra linha', () => {
  const c = cleanHost({ name: 'Casa"\nset sv_master 1;', max: 999, password: 'a"b', who: 'friends', pvp: 'off', world: true });
  assert.deepEqual([c.name, c.max, c.password], ['Casa set sv_master 1', 255, 'ab']);
  const cfg = hostCfg('endpoint_add_udp "0.0.0.0:7788"\nset sv_hostname "My"\nset vimp_pvp "on"\nset vimp_spawn "1,2,3"\nensure chat', c);
  assert.equal(cfg.match(/endpoint_add_udp|sv_hostname|vimp_pvp/g).length, 3);
  assert.match(cfg, /^set sv_master 0$/m);
  assert.match(cfg, /vimp_spawn "1,2,3"\nensure chat/);
  assert.match(hostCfg('', cleanHost({ who: 'pc' })), /endpoint_add_udp "127\.0\.0\.1:7788"/);
});

test('conquistas: as 55 têm imagem, e o aviso sobre o jogo a mostra (ou o desenho, sem ela)', () => {
  assert.deepEqual(ACHIEVEMENTS.filter(a => !ACHIEVEMENT_IMAGES[a.id]), []);
  assert.equal(new Set(Object.values(ACHIEVEMENT_IMAGES)).size, 55);
  const toast = { id: 'trust', name: 'Confiança', subtitle: 'x', gamerscore: 10 };
  assert.match(toastHtml({ ...toast, image: 'data:image/png;base64,AAAA' }), /<img class="icon art" src="data:image\/png;base64,AAAA"/);
  assert.match(toastHtml(toast), /<div class="icon"><svg/);
});

describe('Na interface', { timeout: 200000 }, () => {
  let server;
  let base;
  before(async () => {
    const png = fs.readFileSync(path.join(ROOT, 'assets/icon-256.png'));
    server = http.createServer((req, res) => {
      if (req.url === '/api/servers/live') return res.writeHead(200).end(JSON.stringify(LIST));
      if (req.url.startsWith('/Trophies-GTAVI-')) return res.writeHead(200).end(png);
      res.writeHead(404).end();
    });
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${server.address().port}`;
  });
  after(() => server?.close());
  function seed() {
    const larp = makeFakeLarp(path.join(tempDir('srv'), 'Larp AMD'));
    const user = tempDir('srvu');
    const seen = Object.fromEntries(['port', 'vodkaRdna', 'clancy', 'bogdy', 'lmb', 'suspect', 'tequila', 'mandy', 'darner'].map(p => [`${p}PromptSeen`, true]));
    write(path.join(user, 'settings.json'), JSON.stringify({ schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true, larpDir: larp, larpPort: 'larpcity', profile: 'series-x', ...seen, onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '1.0.0' }, systemInfo: null }));
    return user;
  }

  test('quem está jogando, entrar, abrir e fechar o próprio servidor', { timeout: 90000 }, async () => {
    const src = tempDir('vimp');
    write(path.join(src, 'VI', 'vimp-server.exe'), 'falso');
    write(path.join(src, 'VI', 'server', 'server.cfg'), 'set sv_hostname "My"\nensure chat\n');
    const zip = path.join(tempDir('vimpz'), 's.zip');
    execFileSync(path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe'), ['-a', '-cf', zip, '-C', src, 'VI']);
    const fake = path.join(tempDir('vimpr'), 'f.cjs');
    write(fake, "console.log('VI:MP server on', process.argv.slice(2).join(' ')); setInterval(() => {}, 1000);");
    const user = seed();
    const { app, page, errors } = await launch(user, { VICE_STATION_SERVERS_URL: base, VICE_STATION_TEST_VIMP_ZIP: zip, VICE_STATION_TEST_VIMP_RUN: JSON.stringify([process.execPath, fake]) });
    try {
      await navigate(page, 'servers', 'Servidores');
      await page.waitForSelector('[data-testid="server-fm-1"]');
      assert.match(await page.textContent('[data-testid="servers-total"]'), /45 jogando agora em 2 servidores/);
      assert.equal(await page.locator('.srv').count(), 2, 'só os que têm gente');
      assert.ok(await page.locator('[data-testid="server-join-vi-1"]').isDisabled(), 'cheio');
      await page.click('[data-testid="server-join-fm-1"]');
      await page.waitForSelector('[data-testid="server-result"].ok:has-text("F8")');
      assert.equal(await app.evaluate(({ clipboard }) => clipboard.readText()), 'Cidade Alfa');
      await page.click('[data-testid="servers-view-all"]');
      await page.waitForSelector('[data-testid="server-lm-1"]:has-text("Com senha")');

      await page.click('[data-testid="servers-view-create"]');
      await page.fill('[data-testid="host-name"]', 'Casa');
      await page.selectOption('[data-testid="host-who"]', 'pc');
      await page.click('[data-testid="host-toggle"]');
      await page.waitForSelector('[data-testid="host-live"]', { timeout: 20000 });
      assert.equal(await page.textContent('[data-testid="host-address"]'), '127.0.0.1:7788');
      const cfg = fs.readFileSync(fs.readdirSync(path.join(user, 'vimp-server'), { recursive: true }).map(f => path.join(user, 'vimp-server', String(f))).find(f => f.endsWith('vicestation.cfg')), 'utf8');
      assert.match(cfg, /sv_hostname "Casa"[\s\S]*ensure chat/);
      assert.match(await page.locator('[data-testid="host-log"]').textContent(), /vicestation\.cfg/);
      await page.click('[data-testid="host-toggle"]');
      await page.waitForSelector('[data-testid="host-live"]', { state: 'detached' });
      assert.equal(await page.locator('[data-testid="host-crashed"]').count(), 0);
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });

  test('conquistas com imagem, e a ilha acompanha a aba e se recolhe ao rolar', { timeout: 90000 }, async () => {
    const user = seed();
    write(path.join(user, 'achievements.json'), JSON.stringify({ version: 1, unlocked: { trust: { at: '2026-12-20T10:00:00.000Z', source: 'auto' } } }));
    const { app, page, errors } = await launch(user, { VICE_STATION_ACH_IMAGES: base });
    try {
      const width = () => page.evaluate(() => [document.querySelector('.nav-pill'), document.querySelector('.nav-item.active')].map(x => Math.round(x.getBoundingClientRect().width)));
      await page.waitForTimeout(800);
      const [pill, tab] = await width();
      assert.ok(tab > 20 && Math.abs(pill - tab) <= 1, `a marca já aparece ao abrir o app (${pill}, ${tab})`);
      await page.waitForFunction(() => [...document.querySelectorAll('[data-testid="ov-latest"] img')].some(i => i.naturalWidth > 0));
      assert.ok(fs.readdirSync(path.join(user, 'achievement-images')).length > 0, 'guardada no PC');
      const gap = () => page.evaluate(() => {
        const [a, b] = ['.nav-pill', '.nav-item.active'].map(s => document.querySelector(s).getBoundingClientRect());
        return Math.max(Math.abs(a.left - b.left), Math.abs(a.width - b.width));
      });
      // Com nomes, justa e só com ícones: a ilha volta ao mesmo tamanho em todas.
      for (const width of [1760, 1500, 1100]) {
        await app.evaluate(({ BrowserWindow }, w) => BrowserWindow.getAllWindows()[0].setSize(w, 900), width);
        await page.waitForTimeout(700);
        assert.ok((await gap()) < 1.5, `a marca está na aba aberta (${await gap()})`);
        const full = await page.evaluate(() => document.querySelector('.top-nav').offsetWidth);
        await page.mouse.move(500, 500);
        await page.mouse.wheel(0, 900);
        await page.waitForSelector('.nav-hidden');
        await page.waitForFunction(w => document.querySelector('.top-nav').offsetWidth < w / 2, full, { timeout: 5000 });
        await page.waitForTimeout(700);
        assert.ok((await gap()) < 1.5);
        await page.mouse.wheel(0, -900);
        await page.waitForSelector('.nav-hidden', { state: 'detached' });
        await page.waitForTimeout(700);
        assert.equal(await page.evaluate(() => document.querySelector('.top-nav').offsetWidth), full);
      }
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });

  test('entrada do Big Picture: toca uma vez, não deixa o clique passar, pula com uma tecla e dá para desligar', { timeout: 90000 }, async () => {
    const user = seed();
    const { app, page, errors } = await launch(user, { VICE_STATION_TEST_NO_INTRO: '' });
    const enter = async () => {
      await page.click('.nav-item[data-page="settings"]');
      await page.click('[data-testid="settings-tab-pad"]');
    };
    try {
      await enter();
      await page.click('[data-testid="big-enter"]');
      await page.waitForSelector('[data-testid="bp-intro"]');
      assert.equal(await page.evaluate(() => document.elementFromPoint(innerWidth / 2, innerHeight / 2).dataset.testid), 'bp-intro');
      await page.waitForSelector('[data-testid="bp-intro"]', { state: 'detached', timeout: 15000 });
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
    // O app que abre direto no Big Picture também toca; uma tecla pula, sem chegar à página.
    const b = await launch(user, { VICE_STATION_TEST_NO_INTRO: '' });
    try {
      await b.page.waitForSelector('[data-testid="bp-intro"]');
      await b.page.keyboard.press('Enter');
      await b.page.waitForSelector('[data-testid="bp-intro"]', { state: 'detached', timeout: 1500 });
      assert.deepEqual(b.errors, []);
    } finally {
      await safeClose(b.app);
    }
    const file = path.join(user, 'settings.json');
    write(file, JSON.stringify({ ...JSON.parse(fs.readFileSync(file, 'utf8')), bigPictureIntro: false }));
    const c = await launch(user, { VICE_STATION_TEST_NO_INTRO: '' });
    try {
      await c.page.waitForTimeout(500);
      assert.equal(await c.page.locator('[data-testid="bp-intro"]').count(), 0);
    } finally {
      await safeClose(c.app);
    }
  });
});
