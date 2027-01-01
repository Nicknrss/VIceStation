// "Sair do jogo" no menu de pausa: o plugin entra em todos os ports, com os textos no idioma do jogador, e sai quando desligado.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { createRequire } from 'node:module';
import { cleanup, launch, makeFakeLarp, navigate, readSettings, ROOT, safeClose, tempDir } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const ex = require(path.join(ROOT, 'build/electron/exit-row.js'));
const vm = require(path.join(ROOT, 'build/electron/vicemenu.js'));
const { setMainLocale } = require(path.join(ROOT, 'build/electron/i18n.js'));
const { LOCALES } = await import('../shared/types.ts');
const PLUGIN = path.join(ROOT, 'assets', 'viceexit');
const MENU = path.join(ROOT, 'assets', 'vicemenu');
const HOOK = path.join(MENU, 'ViceHook.dll');
after(cleanup);

const PORTS = { larpcity: ['bin/larp.exe', 'bin/mods'], vodka: ['vodka.exe', 'mods'], clancy: ['bin/clancy.exe', 'bin/mods'], bogdy: ['victory-amd.exe', 'mods'] };
function port(name) {
  const dir = tempDir(`ex-${name}`);
  const [exe, mods] = PORTS[name];
  fs.mkdirSync(path.dirname(path.join(dir, exe)), { recursive: true });
  fs.writeFileSync(path.join(dir, exe), 'x');
  return { dir, mods: path.join(dir, mods) };
}
const menu = (larpDir, enabled) => vm.prepareViceMenu({ larpDir, source: MENU, enabled, pad: 'RB+Down', locale: 'pt-BR' });
const has = (mods, f) => fs.existsSync(path.join(mods, f));

describe('instalação por port', () => {
  for (const name of Object.keys(PORTS))
    test(`${name}: funciona sem o VIceMenu; desligar tira tudo, inclusive o ViceHook`, () => {
      const { dir, mods } = port(name);
      menu(dir, false);
      assert.ok(ex.installExitRow(dir, PLUGIN, HOOK));
      assert.ok(fs.readFileSync(path.join(mods, 'VIceExit.asi')).equals(fs.readFileSync(path.join(PLUGIN, 'VIceExit.asi'))));
      assert.ok(has(mods, 'ViceHook.dll') && has(mods, 'VIceExit.ini'));
      // Com o VIceMenu desligado e a linha ligada, o ViceHook fica.
      menu(dir, false);
      assert.ok(has(mods, 'ViceHook.dll'));
      ex.removeExitRow(dir);
      menu(dir, false);
      assert.ok(!has(mods, 'VIceExit.asi') && !has(mods, 'VIceExit.ini'));
      if (name !== 'bogdy') assert.ok(!has(mods, 'ViceHook.dll'));
    });

  test('junto do VIceMenu, e um ViceHook que já está lá não é trocado', () => {
    const { dir, mods } = port('larpcity');
    assert.ok(menu(dir, true).ok);
    assert.ok(ex.installExitRow(dir, PLUGIN, HOOK));
    assert.ok(has(mods, 'VIceMenu.asi') && has(mods, 'VIceExit.asi'));
    ex.removeExitRow(dir);
    assert.ok(has(mods, 'VIceMenu.asi') && has(mods, 'ViceHook.dll'));
    const other = port('clancy');
    fs.mkdirSync(other.mods, { recursive: true });
    fs.writeFileSync(path.join(other.mods, 'ViceHook.dll'), 'de outro mod');
    ex.installExitRow(other.dir, PLUGIN, HOOK);
    assert.equal(fs.readFileSync(path.join(other.mods, 'ViceHook.dll'), 'utf8'), 'de outro mod');
  });

  test('uma falha não impede o jogo de abrir', () => {
    assert.equal(ex.installExitRow(port('larpcity').dir, tempDir('vazio'), HOOK), false);
  });

  test('textos: cinco linhas em todo idioma, dentro do que o ViceHook aceita', () => {
    for (const locale of LOCALES) {
      setMainLocale(locale);
      const lines = Object.fromEntries(ex.exitRowIni().trimEnd().split('\n').map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
      assert.deepEqual(Object.keys(lines), ['row', 'heading', 'body', 'yes', 'no']);
      for (const [k, max] of Object.entries({ row: 127, heading: 127, body: 500, yes: 63, no: 63 })) assert.ok(lines[k] && Buffer.byteLength(lines[k]) <= max, `${locale}: ${k}`);
    }
    setMainLocale('pt-BR');
    assert.match(ex.exitRowIni(), /^row=Sair do jogo$/m);
  });

  test('o plugin vai no instalador e exporta o que o ViceHook chama', () => {
    const asi = fs.readFileSync(path.join(PLUGIN, 'VIceExit.asi'));
    for (const s of ['ViceHookOnLoad', 'pauseRowAdd', 'alertOpen', '[VIceExit] ']) assert.ok(asi.includes(s), s);
    assert.ok(!/[A-Z]:\\Users\\/i.test(asi.toString('latin1')), 'sem caminhos do PC onde foi compilado');
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    assert.ok(pkg.build.extraResources.some(r => r.from === 'assets/viceexit' && r.to === 'viceexit'));
  });
});

describe('interface', () => {
  const settings = (userData, extra) =>
    fs.writeFileSync(path.join(userData, 'settings.json'), JSON.stringify({ schemaVersion: 1, language: 'pt-BR', languageChosen: true, legacyImported: true, profile: 'series-x', onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '1.0.0' }, ...extra }));
  const until = async ok => {
    for (let i = 0; i < 150 && !ok(); i++) await new Promise(r => setTimeout(r, 100));
    assert.ok(ok());
  };

  test('ligado de fábrica na aba VIceMenu; desligar e ligar vale no port na hora', { timeout: 120000 }, async () => {
    const userData = tempDir('ud-ex');
    const larpDir = makeFakeLarp(tempDir('ex-ui'));
    const mods = path.join(larpDir, 'bin', 'mods');
    settings(userData, { larpDir });
    const { app, page, errors } = await launch(userData, { VICE_STATION_LARP_API: 'http://127.0.0.1:9' });
    try {
      await navigate(page, 'modmenu', 'VIceMenu');
      assert.ok(await page.isChecked('[data-testid="exit-row-enabled"]'));
      await page.click('[data-testid="exit-row-enabled"]');
      await until(() => readSettings(userData).exitRow === false && !has(mods, 'VIceExit.asi'));
      await page.click('[data-testid="exit-row-enabled"]');
      await until(() => has(mods, 'VIceExit.asi') && has(mods, 'VIceMenu.asi'));
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });

  test('quem jogava com o VIceMenu desligado não ganha outro plugin sem pedir', { timeout: 120000 }, async () => {
    const userData = tempDir('ud-ex2');
    settings(userData, { larpDir: makeFakeLarp(tempDir('ex-ui2')), viceMenu: false });
    const { app, page } = await launch(userData, { VICE_STATION_LARP_API: 'http://127.0.0.1:9' });
    try {
      await navigate(page, 'modmenu', 'VIceMenu');
      assert.equal(await page.isChecked('[data-testid="exit-row-enabled"]'), false);
    } finally {
      await safeClose(app);
    }
  });
});
