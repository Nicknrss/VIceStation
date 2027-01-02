/**
 * 4.0.0, segunda rodada: novidades acumuladas, avisos nos mods, preparo do Clancy nativo, troca rápida de port na Visão
 * geral, edições pagas, guia, janela de instalar port, aviso de teste e o controle dentro das abas.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { ROOT, cleanup, launch, makeFakeLarp, navigate, readSettings, safeClose, tempDir } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const load = f => require(path.join(ROOT, 'build', f));
const { newsGroups, newsSince, NEWS_DATE, WHATS_NEW } = load('shared/whats-new.js');
const { modAdvice } = load('shared/mods.js');
const clancy = load('electron/clancy-native.js');
after(cleanup);

const write = (f, data = 'x') => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, data);
};
const slot = dir => path.join(dir, 'data', '7952987A', 'saves', 'slot', 'SARC0000');
const save = (dir, text, when) => {
  write(slot(dir), text);
  const storage = path.join(dir, 'data', '7952987A', 'storage', 's.bin');
  write(storage);
  for (const f of [slot(dir), storage]) fs.utimesSync(f, when, when);
};

describe('regras', () => {
  test('novidades: tudo desde a versão de onde a pessoa saiu', () => {
    assert.deepEqual(newsSince('3.6.1', '4.0.0').map(g => g.version), ['4.0.0', '3.7.0']);
    assert.deepEqual(newsSince('2.6.2', Object.keys(WHATS_NEW)[0]).map(g => g.version), Object.keys(WHATS_NEW));
    assert.deepEqual(newsSince(null, '4.0.0').map(g => g.version), ['4.0.0']);
    assert.deepEqual(newsSince('4.0.0', '4.0.0'), []);
    // As versões 3.8 e 3.9 nunca foram publicadas: quem está na 3.7.1 vê tudo na 4.0, por tela e sem repetir.
    assert.deepEqual(newsSince('3.7.1', '4.0.0').map(g => g.version), ['4.0.0']);
    assert.deepEqual(newsGroups(WHATS_NEW['4.0.0']).flatMap(g => g.items).sort(), [...new Set(WHATS_NEW['4.0.0'])].sort());
    assert.deepEqual(Object.keys(NEWS_DATE), Object.keys(WHATS_NEW), 'toda versão tem data na aba Novidades');
  });

  test('mods: menus indicam o VIceMenu e o que já existe no VIceStation é dito; os outros ficam sem aviso', () => {
    const a = (name, text = '', category = 'other') => modAdvice({ name, text, category });
    assert.equal(a('Obsidian', '', 'menus'), 'menu');
    assert.equal(a('GTA VI Achievements'), 'achievements');
    assert.equal(a('GTA VI RPC', 'Discord presence'), 'discord');
    assert.equal(a('Leonida', 'Interactive map overlay'), 'map');
    for (const n of ['ZQSD VI | SafeBinds', 'Minimalist Speedometer', 'Live Leonida Weather']) assert.equal(a(n, 'automatic .bak backups and save sync'), null, n);
  });
});

describe('Clancy nativo', () => {
  /** O clancy-native.exe de mentira é o próprio Node: `setup` e `compile` são scripts ao lado dele. */
  const seed = setup => {
    const dir = path.join(tempDir('clancy-n'), 'Clancy');
    const native = path.join(dir, 'bin', 'native');
    write(path.join(dir, 'bin', 'clancy.exe'));
    write(path.join(native, 'clancy_native.dll'));
    write(path.join(native, 'render.pipelines'));
    fs.copyFileSync(process.execPath, path.join(native, 'clancy-native.exe'));
    write(path.join(native, 'setup.js'), setup);
    write(path.join(native, 'compile.js'), 'process.exit(0)');
    const game = tempDir('jogo-n');
    write(path.join(game, 'game_scarlett_master.exe'));
    const steps = [];
    const run = () => clancy.prepareClancyNative(dir, { gameDir: game, version: '3.0.0', card: 'RX', driver: '1', onProgress: p => steps.push(p?.step ?? 0) });
    return { dir, native, run, steps };
  };

  test('escolha do motor: sem os arquivos, um motor só; com eles, Legacy até escolher', async () => {
    const { dir, native } = seed('');
    assert.equal(clancy.clancyMode(dir), 'legacy');
    await clancy.setClancyMode(dir, 'native');
    assert.equal(clancy.clancyMode(dir), 'native');
    fs.rmSync(path.join(native, 'render.pipelines'));
    assert.equal(clancy.clancyMode(dir), null);
    await assert.rejects(clancy.setClancyMode(dir, 'native'));
  });

  test('duas etapas na primeira vez, nenhuma na segunda', async () => {
    const { run, steps } = seed("const fs=require('fs');for(const f of ['clancy-game.exe','render.pack'])fs.writeFileSync(f,'x');fs.writeFileSync('ready.txt',process.argv[4])");
    assert.deepEqual(await run(), { fallback: null });
    assert.ok(steps.includes(1) && steps.includes(2) && steps.at(-1) === 0, steps.join());
    steps.length = 0;
    assert.deepEqual(await run(), { fallback: null });
    assert.deepEqual(steps, []);
  });

  test('recusa: abre no Legacy com o motivo do motor; pular também', async () => {
    const no = seed("console.log('refused\\tspace\\tfaltam 3 GB');process.exit(1)");
    assert.match((await no.run()).fallback, /faltam 3 GB/);
    const slow = seed("const fs=require('fs');setInterval(()=>fs.existsSync(process.argv[3]+'/prepare-stop')&&process.exit(1),20)");
    const going = slow.run();
    assert.equal(clancy.skipClancyPreparing(), true);
    assert.ok((await going).fallback);
    assert.equal(clancy.skipClancyPreparing(), false);
  });
});

describe('interface', () => {
  function seed(extra = {}) {
    const user = tempDir('ud-r380');
    const root = tempDir('ports-r380');
    const game = tempDir('jogo-r380');
    write(path.join(game, 'Game_Scarlett_Master.exe'));
    const larp = makeFakeLarp(path.join(root, 'Larp AMD'), { version: '1.4.0' });
    const other = path.join(root, 'Suspect');
    write(path.join(other, 'suspect-classic.exe'), Buffer.alloc(4096, 7));
    write(path.join(other, 'suspect.toml'), '[graphics]\n');
    save(larp, 'novo', new Date());
    save(other, 'velho', new Date(Date.now() - 864e5));
    fs.writeFileSync(path.join(user, 'settings.json'), JSON.stringify({
      schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true, starDismissed: true, hidePortNotices: true,
      gameExePath: path.join(game, 'Game_Scarlett_Master.exe'), larpDir: larp, larpPort: 'larpcity', profile: 'series-x',
      systemInfo: { os: 'Windows 11', osName: 'Windows 11', osBuild: '26300', cpuName: 'x', ram: '32 GB', ramGB: 32, gpu: 'AMD Radeon RX 9070 XT', gpuDetails: [{ name: 'AMD Radeon RX 9070 XT', vendor: 'AMD', vramGB: 16 }] },
      onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '3.6.1' }, ...extra,
    }));
    return { user, larp, other };
  }
  const env = { VICE_STATION_LARP_API: 'http://127.0.0.1:9', VICE_STATION_TEST_OVERLAY_MS: '50' };

  test('troca rápida leva o save mais novo; troféu, edições pagas, instalar outro port e aviso de teste', { timeout: 90000 }, async () => {
    const { user, larp, other } = seed();
    const { app, page, errors } = await launch(user, env);
    page.setDefaultTimeout(8000);
    try {
      assert.equal(readSettings(user).updatedFrom, '3.6.1');
      assert.equal(await page.getAttribute('[data-testid="trophy"]', 'data-value'), '0');
      assert.equal(await page.textContent('[data-testid="ov-progress-pct"]'), '0%');

      assert.ok(await page.isDisabled('[data-testid="editions-prompt-go"]'));
      await page.click('[data-testid="editions-prompt-no"]');
      await page.waitForSelector('[data-testid="editions-prompt"]', { state: 'detached' });
      assert.equal(readSettings(user).editionsAsked, true);

      await page.click('[data-testid="port-switch-item"][data-port="suspect"]');
      await page.waitForSelector('[data-testid="port-switch-result"]:has-text("O save mais novo veio junto")');
      assert.match(await page.textContent('[data-testid="port-switch-current"]'), /Suspect/);
      assert.equal(readSettings(user).larpDir, other);
      assert.equal(fs.readFileSync(slot(other), 'utf8'), 'novo');
      assert.ok(fs.existsSync(slot(larp)), 'o save do port anterior continua lá');

      // De volta: o save do port que saiu não é mais novo que o de cá, e nada é copiado por cima.
      await page.click('[data-testid="port-switch-add"]');
      await page.click('[data-testid="installer-larpcity"]');
      await page.waitForSelector('[data-testid="installer-have"]');
      await page.click('[data-testid="installer-use"]');
      await page.waitForFunction(() => /em uso/.test(document.querySelector('[data-testid="installer-have"]')?.textContent ?? ''));
      assert.equal(readSettings(user).larpDir, larp);
      await page.click('[data-testid="port-installer-close"]');

      await navigate(page, 'settings', 'Configurações');
      await page.click('[data-testid="settings-tab-play"]');
      await page.click('[data-testid="overlay-test"]');
      await page.waitForSelector('[data-testid="overlay-test-result"]:not([data-result="testing"])', { timeout: 15000 });
      assert.match(await page.getAttribute('[data-testid="overlay-test-result"]', 'data-result'), /^(shown|exclusive)$/);
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });

  test('novidades desde a versão anterior; o guia abre em Configurações e passa pelas páginas', { timeout: 150000 }, async () => {
    const { user } = seed();
    const { app, page, errors } = await launch(user, { ...env, VICE_STATION_TEST_QUIET_NEWS: '' });
    page.setDefaultTimeout(8000);
    try {
      await page.waitForSelector('[data-testid="whats-new"]');
      assert.deepEqual(await page.locator('[data-testid="news-version"]').evaluateAll(e => e.map(x => x.dataset.version)), ['4.1.1', '4.1.0', '4.0.1', '4.0.0', '3.7.0']);
      await page.click('[data-testid="whats-new-ok"]');
      assert.equal(await page.locator('[data-testid="guide"]').count(), 0, 'quem atualizou não recebe o guia sozinho');
      await navigate(page, 'settings', 'Configurações');
      await page.click('[data-testid="settings-tab-help"]');
      await page.click('[data-testid="guide-open"]');
      const total = Number((await page.textContent('[data-testid="guide-count"]')).split('/')[1]);
      const seen = new Set();
      const missing = [];
      for (let i = 0; i < total; i++) {
        await page.waitForSelector(`[data-testid="guide"][data-step="${i}"]`);
        // O destaque do passo anterior pode ainda estar na tela: espera a página deste.
        await page.waitForTimeout(400);
        const ok = await page.waitForSelector('[data-testid="guide-ring"]', { timeout: 2500 }).catch(() => null);
        if (!ok) missing.push(await page.getAttribute('[data-testid="guide"]', 'data-target'));
        seen.add(await page.getAttribute('[data-page-body]', 'data-page-body'));
        await page.click('[data-testid="guide-next"]');
      }
      assert.deepEqual([...seen], ['overview', 'codex', 'game', 'gameSettings', 'updates', 'news', 'controls', 'mods', 'modmenu', 'servers', 'saves', 'troubleshoot', 'settings']);
      assert.deepEqual(missing, [], 'cada passo destaca a função na tela');
      await page.waitForSelector('[data-testid="guide"]', { state: 'detached' });
      assert.equal(readSettings(user).guideSeen, true);
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });

  test('instalação nova: o guia abre sozinho uma vez', { timeout: 60000 }, async () => {
    const { user } = seed({ onboarding: { completed: true, completedAt: '2026-12-30T00:00:00Z', appVersion: JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version } });
    const { app, page } = await launch(user, { ...env, VICE_STATION_TEST_QUIET_NEWS: '' });
    page.setDefaultTimeout(8000);
    try {
      await page.click('[data-testid="guide-skip"]');
      await page.waitForSelector('[data-testid="guide"]', { state: 'detached' });
      assert.equal(readSettings(user).guideSeen, true);
    } finally {
      await safeClose(app);
    }
  });

  test('Big Picture: LT/RT nas partes da aba; numa lista, A entra, o direcional muda e B termina', { timeout: 60000 }, async () => {
    const { user } = seed({ bigPicture: true });
    const { app, page, errors } = await launch(user, env);
    page.setDefaultTimeout(8000);
    const press = i => page.evaluate(async b => {
      const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      window.__b[b] = { pressed: true, value: 1 };
      await frame();
      window.__b[b] = { pressed: false, value: 0 };
      await frame();
    }, i);
    try {
      await page.evaluate(() => {
        window.__b = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
        const pad = { id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', index: 0, connected: true, axes: [0, 0, 0, 0], buttons: window.__b };
        navigator.getGamepads = () => [pad];
        document.hasFocus = () => true;
      });
      await press(5);
      await press(5);
      await page.waitForSelector('[data-page-body="game"]');
      await page.waitForFunction(() => !!document.activeElement?.closest('.page-body'));
      await press(6);
      await page.waitForSelector('[data-page-body="news"]');
      await press(7);
      await page.waitForSelector('[data-page-body="game"]');

      const sel = '.page-body select:not([disabled])';
      await page.waitForSelector(sel);
      const read = () => page.$eval(sel, e => ({ i: e.selectedIndex, editing: e.hasAttribute('data-pad-editing') }));
      await page.waitForTimeout(400);
      await page.focus(sel);
      const { i } = await read();
      await press(0);
      assert.deepEqual(await read(), { i, editing: true });
      await press(13);
      await page.waitForFunction(([s, was]) => document.querySelector(s).selectedIndex === was + 1, [sel, i]);
      await press(1);
      assert.equal((await read()).editing, false);
      await page.waitForSelector('[data-page-body="game"]');
      await press(14);
      assert.equal((await read()).i, i + 1, 'fora da lista, o direcional só anda');
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });
});
