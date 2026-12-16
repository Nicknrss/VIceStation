// VIceMenu em todos os ports: instalação na pasta de mods, atalho único do controle, BogdyMenu substituído.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { createRequire } from 'node:module';
import { cleanup, launch, makeFakeLarp, navigate, readSettings, ROOT, safeClose, sha256, tempDir } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const vm = require(path.join(ROOT, 'build/electron/vicemenu.js'));
const shared = require(path.join(ROOT, 'build/shared/vicemenu.js'));
const dg = require(path.join(ROOT, 'build/electron/diagnose.js'));
const SOURCE = path.join(ROOT, 'assets', 'vicemenu');
after(cleanup);

/** Pacote pequeno no lugar do real, para os testes de instalação. */
function bundle() {
  const dir = tempDir('vm-src');
  fs.mkdirSync(path.join(dir, 'VIceMenu', 'locales'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'VIceMenu.asi'), 'menu 1');
  fs.writeFileSync(path.join(dir, 'ViceHook.dll'), 'hook 1');
  fs.writeFileSync(path.join(dir, 'VIceMenu', 'vehicles.txt'), 'lista');
  fs.writeFileSync(path.join(dir, 'VIceMenu', 'locales', 'pt-BR.ini'), 'x');
  return dir;
}
const PORTS = { larpcity: ['bin/larp.exe', 'bin/mods'], vodka: ['vodka.exe', 'mods'], clancy: ['bin/clancy.exe', 'bin/mods'], bogdy: ['victory-amd.exe', 'mods'] };
function port(name) {
  const dir = tempDir(`vm-${name}`);
  const [exe, mods] = PORTS[name];
  fs.mkdirSync(path.dirname(path.join(dir, exe)), { recursive: true });
  fs.writeFileSync(path.join(dir, exe), 'x');
  return { dir, mods: path.join(dir, mods) };
}
const prepare = (larpDir, source, extra = {}) => vm.prepareViceMenu({ larpDir, source, enabled: true, pad: 'RB+Left', locale: 'pt-BR', ...extra });
const read = (...p) => fs.readFileSync(path.join(...p), 'utf8');

describe('atalho do controle', () => {
  test('2 ou 3 botões, sempre na ordem do menu; avisa do que abre os ajustes do port', () => {
    const n = shared.normalizeViceMenuPad;
    assert.equal(n('left + rb'), 'RB+Left');
    assert.equal(n('auto'), 'RB+Left');
    assert.equal(n('Y+LB+RT'), 'LB+RT+Y');
    for (const bad of ['RB', 'RB+RB', 'LB+RB+A+B', 'RB+Xbox', '', null, 3]) assert.equal(n(bad), null);
    assert.ok(shared.viceMenuPadConflict('Menu+View'));
    assert.ok(!shared.viceMenuPadConflict('RB+Left'));
  });

  test('vale o do VIceStation; o trocado dentro do jogo vence se o VIceStation não mudou', () => {
    assert.equal(vm.mergedPad('', 'LS+RS'), 'LS+RS');
    assert.equal(vm.mergedPad('menu_pad=LB+RB\nvicestation_pad=RB+Left\n', 'RB+Left'), 'LB+RB');
    assert.equal(vm.mergedPad('menu_pad=RB+Left\nvicestation_pad=RB+Left\n', 'LS+RS'), 'LS+RS');
    assert.equal(vm.mergedPad('menu_pad=LB+RB\nvicestation_pad=RB+Left\n', 'LS+RS'), 'LS+RS');
    assert.equal(vm.mergedPad('menu_pad=auto\n', 'RB+Left'), 'RB+Left');
  });
});

describe('instalação por port', () => {
  for (const name of Object.keys(PORTS))
    test(`${name}: entra na pasta de mods, com o atalho e o idioma; desligar tira`, () => {
      const source = bundle();
      const { dir, mods } = port(name);
      assert.deepEqual(prepare(dir, source, { pad: 'LS+RS' }), { ok: true, problem: null, pad: 'LS+RS' });
      assert.equal(read(mods, 'VIceMenu.asi'), 'menu 1');
      assert.equal(read(mods, 'ViceHook.dll'), 'hook 1');
      assert.equal(read(mods, 'VIceMenu', 'locales', 'pt-BR.ini'), 'x');
      assert.match(read(mods, 'VIceMenu', 'settings.ini'), /^menu_pad=LS\+RS$/m);
      assert.match(read(mods, 'VIceMenu', 'settings.ini'), /^language=pt-BR$/m);
      // O que o menu gravou fica; só o atalho muda. O idioma escolhido dentro do jogo também fica.
      const ini = path.join(mods, 'VIceMenu', 'settings.ini');
      fs.writeFileSync(ini, read(ini).replace('language=pt-BR', 'language=en-US') + 'accent=3\n# nota\n');
      prepare(dir, source, { pad: 'LB+RB' });
      assert.match(read(ini), /^menu_pad=LB\+RB$/m);
      assert.match(read(ini), /^accent=3\n# nota$/m);
      assert.match(read(ini), /^language=en-US$/m);
      // Versão nova do menu: troca o plugin e os dados, sem tocar no que é do jogador.
      fs.writeFileSync(path.join(source, 'VIceMenu.asi'), 'menu 2');
      fs.writeFileSync(path.join(source, 'VIceMenu', 'vehicles.txt'), 'lista 2');
      prepare(dir, source);
      assert.equal(read(mods, 'VIceMenu.asi'), 'menu 2');
      assert.equal(read(mods, 'VIceMenu', 'vehicles.txt'), 'lista 2');
      assert.match(read(ini), /^accent=3$/m);
      assert.ok(prepare(dir, source, { enabled: false }).ok);
      assert.ok(!fs.existsSync(path.join(mods, 'VIceMenu.asi')));
      assert.ok(fs.existsSync(ini), 'o que foi salvo no menu fica guardado');
    });

  test('VIctory Bogdy: toma o lugar do BogdyMenu e leva as roupas e os ajustes uma vez', () => {
    const source = bundle();
    const { dir, mods } = port('bogdy');
    fs.mkdirSync(path.join(mods, 'BogdyMenu', 'backup'), { recursive: true });
    fs.writeFileSync(path.join(mods, 'BogdyMenu.asi'), 'original');
    fs.writeFileSync(path.join(mods, 'ViceHook.dll'), 'hook 1');
    fs.writeFileSync(path.join(mods, 'BogdyMenu', 'outfits.ini'), 'jason_1=1');
    fs.writeFileSync(path.join(mods, 'BogdyMenu', 'backup', 'a.ini'), 'b');
    fs.writeFileSync(path.join(mods, 'BogdyMenu', 'vehicles.txt'), 'lista antiga');
    fs.writeFileSync(path.join(mods, 'BogdyMenu', 'settings.ini'), '# x\nmenu_pad=LB+Y\naccent=2\n');
    const r = prepare(dir, source);
    assert.equal(r.pad, 'LB+Y', 'o atalho que o jogador já usava no menu');
    assert.ok(!fs.existsSync(path.join(mods, 'BogdyMenu.asi')));
    assert.equal(read(mods, 'BogdyMenu.asi.off'), 'original');
    assert.equal(read(mods, 'VIceMenu', 'outfits.ini'), 'jason_1=1');
    assert.equal(read(mods, 'VIceMenu', 'backup', 'a.ini'), 'b');
    assert.equal(read(mods, 'VIceMenu', 'vehicles.txt'), 'lista');
    assert.match(read(mods, 'VIceMenu', 'settings.ini'), /^accent=2$/m);
    // Depois da primeira vez, o que está no VIceMenu manda.
    fs.rmSync(path.join(mods, 'VIceMenu', 'outfits.ini'));
    prepare(dir, source);
    assert.ok(!fs.existsSync(path.join(mods, 'VIceMenu', 'outfits.ini')));
  });

  test('trocado dentro do jogo depois de trocar pelo VIceStation: vale o do jogo', () => {
    const { dir, mods } = port('larpcity');
    prepare(dir, bundle());
    const ini = path.join(mods, 'VIceMenu', 'settings.ini');
    assert.equal(vm.padFromGame(dir, 'LS+RS'), null, 'o ini antigo não desfaz a escolha do VIceStation');
    fs.writeFileSync(ini, read(ini).replace('menu_pad=RB+Left', 'menu_pad=LB+Y'));
    assert.equal(vm.padFromGame(dir, 'LS+RS'), 'LB+Y');
    assert.equal(vm.padFromGame(dir, 'LB+Y'), null);
  });

  test('instalação nova do port (bin\\mods): as roupas e os ajustes do menu vão junto', () => {
    const source = bundle();
    const a = port('larpcity');
    const b = port('larpcity');
    prepare(a.dir, source);
    fs.writeFileSync(path.join(a.mods, 'VIceMenu', 'outfits.ini'), 'jason_1=1');
    assert.ok(vm.carryViceMenu(a.dir, b.dir));
    prepare(b.dir, source);
    assert.equal(read(b.mods, 'VIceMenu', 'outfits.ini'), 'jason_1=1');
    assert.equal(vm.carryViceMenu(port('clancy').dir, b.dir), false);
  });

  test('outro mod com ViceHook: a versão dele é guardada, e o arquivo fica ao desligar o menu', () => {
    const source = bundle();
    const { dir, mods } = port('larpcity');
    fs.mkdirSync(mods, { recursive: true });
    fs.writeFileSync(path.join(mods, 'ViceHook.dll'), 'hook de outro mod');
    fs.writeFileSync(path.join(mods, 'Outro.asi'), 'x');
    prepare(dir, source);
    assert.equal(read(mods, 'ViceHook.dll.before-vicemenu'), 'hook de outro mod');
    prepare(dir, source, { enabled: false });
    assert.ok(fs.existsSync(path.join(mods, 'ViceHook.dll')));
  });

  test('mods desligados no port ou pacote incompleto: diz o motivo, sem erro', () => {
    const { dir } = port('clancy');
    fs.writeFileSync(path.join(dir, 'launcher.ini'), 'mods = off\n');
    assert.equal(prepare(dir, bundle()).problem, 'mods-off');
    assert.equal(prepare(port('vodka').dir, tempDir('vazio')).problem, 'missing');
  });

  test('situação no jogo pelo ViceHook.log; com o jogo aberto o atalho vai por vicestation.ini', () => {
    const { dir, mods } = port('vodka');
    prepare(dir, bundle());
    const startedAt = new Date(Date.now() - 60_000).toISOString();
    const state = (extra = {}) => vm.viceMenuState({ larpDir: dir, enabled: true, pad: 'RB+Left', game: { running: true, startedAt }, last: null, ...extra });
    assert.equal(state().inGame, 'loading');
    assert.equal(state({ now: Date.now() + 10 * 60_000 }).inGame, 'failed');
    const logFile = path.join(mods, 'ViceHook.log');
    fs.writeFileSync(logFile, '[01:33:58.451] [VIceMenu] v1.0.0 ready (game 1794606036, ViceHook 000305, Vodka): F4 opens the menu\n');
    assert.equal(state().inGame, 'loaded');
    assert.ok(vm.viceMenuWasInGame(dir, Date.now() - 60_000));
    fs.utimesSync(logFile, new Date(0), new Date(0));
    assert.equal(state().inGame, 'loading', 'log de uma sessão antiga não conta');
    vm.sendPadToGame(dir, 'LS+RS', 7);
    assert.equal(read(mods, 'VIceMenu', 'vicestation.ini'), 'stamp=7\nmenu_pad=LS+RS\n');
  });
});

describe('pacote que vai no app', () => {
  test('plugin próprio, ViceHook fixado, traduções, licenças e nome', () => {
    assert.equal(sha256(fs.readFileSync(path.join(SOURCE, 'ViceHook.dll'))), 'f9925ee7590e8d06f4d4e8a0e1ea7922a268b86b993008e852df206a63cd406b');
    const asi = fs.readFileSync(path.join(SOURCE, 'VIceMenu.asi'));
    for (const s of ['[VIceMenu] ', 'vicestation.ini', 'ByBogdy']) assert.ok(asi.includes(s) || asi.includes(Buffer.from(s, 'utf16le')), s);
    for (const f of ['banner.png', 'vehicles.txt', 'locales/pt-BR.ini', 'licenses/BogdyMenu-LICENSE.txt', 'licenses/ViceHook-LICENSE.txt']) assert.ok(fs.existsSync(path.join(SOURCE, 'VIceMenu', f)), f);
    const pkg = JSON.parse(read(ROOT, 'package.json'));
    assert.ok(pkg.build.extraResources.some(r => r.from === 'assets/vicemenu' && r.to === 'vicemenu'));
  });
});

describe('diagnóstico', () => {
  test('o menu só vira suspeito quando nenhuma causa conhecida explica', () => {
    const larpDir = makeFakeLarp(tempDir('vm-diag'));
    const ctx = { session: { code: -1073741819, at: new Date().toISOString(), durationSec: 100, larpDir }, gpuVendor: 'AMD', gpuName: null, vramGB: 16, buildVendor: 'AMD', profile: 'series-x', gameExePath: null, gpuHighPerformance: true, nvHeapMb: null, port: 'larpcity' };
    const plain = dg.diagnose(ctx);
    const withMenu = dg.diagnose({ ...ctx, viceMenuInGame: true, viceMenu: true });
    assert.equal(withMenu.id, plain.id);
    if (plain.id === 'unknown') assert.equal(withMenu.actions[0].id, 'disable-modmenu-autostart');
    else assert.deepEqual(withMenu, plain);
  });
});

describe('interface', () => {
  test('aba VIceMenu: ligado de fábrica, atalho para todos os ports, aviso de conflito; Series X/S em Meu jogo e no Jogar', { timeout: 120000 }, async () => {
    const userData = tempDir('ud-vm');
    const larpDir = makeFakeLarp(tempDir('vm-ui'));
    fs.writeFileSync(
      path.join(userData, 'settings.json'),
      JSON.stringify({ schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true, larpDir, profile: 'series-x', onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '1.0.0' } }),
    );
    const { app, page, errors } = await launch(userData, { VICE_STATION_LARP_API: 'http://127.0.0.1:9' });
    try {
      await page.waitForSelector('[data-testid="play"] [data-testid="console-badge"]:has-text("Series X")');
      await navigate(page, 'game', 'Meu jogo');
      await page.click('[data-testid="console-card"] [data-profile="series-s"]');
      await page.waitForSelector('[data-testid="console-card"] [data-testid="console-badge"][data-console="series-s"]');
      assert.equal(readSettings(userData).profile, 'series-s');
      await navigate(page, 'overview', 'Visão geral');
      await page.waitForSelector('[data-testid="play"] [data-testid="console-badge"]:has-text("Series S")');

      await navigate(page, 'modmenu', 'VIceMenu');
      assert.ok(await page.isChecked('[data-testid="vicemenu-enabled"]'));
      await page.waitForSelector('[data-testid="vicemenu-pad-RB+Left"][aria-checked="true"]');
      await page.click('[data-testid="vicemenu-pad-LS+RS"]');
      await page.waitForSelector('[data-testid="vicemenu-pad-LS+RS"][aria-checked="true"]');
      assert.equal(readSettings(userData).viceMenuPad, 'LS+RS');
      const ini = path.join(larpDir, 'bin', 'mods', 'VIceMenu', 'settings.ini');
      assert.match(read(ini), /^menu_pad=LS\+RS$/m);
      assert.ok(fs.existsSync(path.join(larpDir, 'bin', 'mods', 'VIceMenu.asi')));
      assert.equal(await page.locator('[data-testid="vicemenu-pad-conflict"]').count(), 0);
      await page.evaluate(() => window.viceStation.setViceMenuPad('View+Menu'));
      await page.waitForSelector('[data-testid="vicemenu-pad-conflict"]', { timeout: 10000 });
      // Desligar tira o plugin do port.
      await page.click('[data-testid="vicemenu-enabled"]');
      for (let i = 0; i < 50 && fs.existsSync(path.join(larpDir, 'bin', 'mods', 'VIceMenu.asi')); i++) await new Promise(r => setTimeout(r, 100));
      assert.ok(!fs.existsSync(path.join(larpDir, 'bin', 'mods', 'VIceMenu.asi')) );
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });
});
