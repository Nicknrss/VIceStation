// Mod menu (Z-ROX): leitura e escrita do "Z-ROX settings.txt" e situação no jogo pelo zrox.log.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { createRequire } from 'node:module';
import { ROOT } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const { parseZroxSettings, applyZroxPatch, zroxLogStatus } = require(path.join(ROOT, 'build/shared/modmenu.js'));

// Trecho no formato que o menu escreve (com CRLF, como no Windows).
const SAMPLE = [
  '# Z-ROX settings 1',
  '# What the menu has set, written by the menu.',
  '',
  '# Language of the menu and the settings window: en, es-MX, pt-BR, ja.',
  'language = pt-BR',
  '',
  '# The menu\'s own keys: a key (F4, Ctrl+F5, Numpad1 ...), none, or default for its usual key.',
  'key.menu = F4',
  'key.spawn_vehicle = F5',
  '',
  '# Controller buttons for them.',
  'pad.menu = none',
  'pad.spawn_vehicle = none',
  '',
  '# Values: a number, or nothing after = for the default.',
  '# Fast run speed (x), default 1.5, tried 1 to 2',
  'num.fast_run =',
  '# More power (%), default 50, tried -99 to 100',
  'num.power_percent =',
  '',
  '# Switches kept on at the start: 1 on, 0 off.',
  '# Invincible (Player)',
  'start.player.1 = 1',
  '# Hide HUD (Camera & screen)',
  'start.sw.hud = 0',
  '',
  '# More settings: a value as its note says, or nothing after = for the default.',
  '# Volume (Vehicles > My music): 0 to 100, default 100',
  'opt.music.volume = 100',
  '# Mode (Vehicles > My music): off (Radio off) or every (Over stations), default off',
  'opt.music.mode = off',
  '',
  '# Saved places: name|x,y,z|heading.',
  'place.1 = Casa|1,2,3|90',
  '',
  '# check 69072d5781cda27e',
  '',
].join('\r\n');

test('lê as configurações com rótulo, padrão, faixa e seção', () => {
  const s = parseZroxSettings(SAMPLE);
  assert.deepEqual(s.languages, ['en', 'es-MX', 'pt-BR', 'ja']);
  const by = Object.fromEntries(s.entries.map(e => [e.name, e]));
  assert.equal(by['place.1'], undefined, 'lugares salvos não são editados aqui');
  assert.deepEqual({ ...by['num.fast_run'] }, { name: 'num.fast_run', group: 'num', value: '', label: 'Fast run speed (x)', default: '1.5', min: 1, max: 2 });
  assert.equal(by['num.power_percent'].min, -99);
  assert.equal(by['start.player.1'].section, 'Player');
  assert.equal(by['start.sw.hud'].label, 'Hide HUD');
  assert.deepEqual(by['opt.music.mode'].choices, ['off', 'every']);
  assert.equal(by['opt.music.volume'].max, 100);
  assert.equal(by['key.spawn_vehicle'].label, 'spawn vehicle');
});

test('troca só os valores pedidos e mantém o resto do arquivo', () => {
  const out = applyZroxPatch(SAMPLE, { 'key.menu': 'Ctrl+F3', 'num.fast_run': '1.8', 'start.sw.hud': '1', 'pad.menu': 'RB+D-pad left', 'opt.music.mode': 'every', language: 'ja' });
  const a = SAMPLE.split('\r\n');
  const b = out.split('\r\n');
  assert.equal(a.length, b.length, 'mesmas linhas, CRLF mantido');
  const changed = b.filter((l, i) => l !== a[i]);
  assert.deepEqual(changed, ['language = ja', 'key.menu = Ctrl+F3', 'pad.menu = RB+D-pad left', 'num.fast_run = 1.8', 'start.sw.hud = 1', 'opt.music.mode = every']);
  assert.ok(out.includes('place.1 = Casa|1,2,3|90') && out.includes('# check 69072d5781cda27e'));
  // Vazio volta ao padrão.
  assert.ok(applyZroxPatch(out, { 'num.fast_run': '' }).includes('\r\nnum.fast_run =\r\n'));
});

test('recusa valores inválidos sem mudar nada', () => {
  for (const patch of [{ 'num.fast_run': 'rápido' }, { 'start.sw.hud': '2' }, { 'key.menu': 'F4\r\nstart.player.1 = 0' }, { 'key.menu': 'F4 # x' }, { language: 'xx' }, { 'opt.music.mode': 'loud' }, { 'place.1': 'x' }, { 'nao.existe': '1' }])
    assert.throws(() => applyZroxPatch(SAMPLE, patch), JSON.stringify(patch));
});

test('situação no jogo pelo zrox.log da sessão atual', () => {
  const old = '[     0.000] Z-ROX 0.2.7 running zrox-trainer 0.1.0\n[     0.086] Saved Z-ROX settings restored\n';
  const loading = old + '[     0.000] Z-ROX 0.2.7 running zrox-trainer 0.1.0 (mod 1 of 1)\n[     0.060] selfcheck: input gate call 1 ok\n';
  assert.equal(zroxLogStatus(loading, true, true).inGame, 'loading', 'sessão nova ainda sem o menu carregado');
  assert.equal(zroxLogStatus(loading, true, true).tail.some(l => l.includes('selfcheck')), false);
  assert.equal(zroxLogStatus(loading + '[     2.919] menu: on screen\n', true, true).inGame, 'loaded');
  assert.equal(zroxLogStatus(loading + '[     2.919] menu: on screen\n[   900.0] the menu has left the game and put back what it had changed\n', true, true).inGame, 'unloaded');
  assert.equal(zroxLogStatus(old, false, false).inGame, 'off', 'jogo fechado');
  assert.equal(zroxLogStatus(old, true, false).inGame, 'off', 'log de uma sessão anterior do jogo');
});

test('o instalador leva só o executável do Z-ROX (sem saves, roupas ou logs de ninguém)', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const extra = pkg.build.extraResources.find(r => r.to === 'modmenu');
  assert.deepEqual(extra.filter, ['Z-ROX.exe']);
  assert.deepEqual(fs.readdirSync(path.join(ROOT, 'assets/modmenu')), ['Z-ROX.exe']);
});

const { applyZroxTheme, readZroxTheme, findMenuMovie, ZROX_COLORS, MENU_NAME, ZROX_LANGUAGE, OVERLAY_TEXTS } = require(path.join(ROOT, 'build/shared/zroxTheme.js'));

test('visual do VIceMenu: troca nome e cores só no código do overlay, sem mudar o tamanho', () => {
  const original = fs.readFileSync(path.join(ROOT, 'assets/modmenu/Z-ROX.exe'));
  const before = readZroxTheme(original);
  assert.ok(before.strings.includes('Z-ROX'));
  const themed = applyZroxTheme(original);
  assert.equal(themed.length, original.length);
  const movie = findMenuMovie(original);
  for (let i = 0; i < original.length; i++)
    if (original[i] !== themed[i]) assert.ok(i >= movie.offset && i < movie.offset + movie.length, `byte ${i} fora do overlay`);
  assert.deepEqual(findMenuMovie(themed), movie, 'o overlay continua no mesmo lugar e do mesmo tamanho');
  const after = readZroxTheme(themed);
  assert.ok(after.strings.includes(MENU_NAME) && after.strings.includes(`${MENU_NAME}  ·  `));
  assert.ok(!after.strings.includes('Z-ROX'));
  assert.equal(after.strings.length, before.strings.length);
  for (const c of ZROX_COLORS) assert.ok(after.ints.includes(c.to) && !after.ints.includes(c.from), c.name);
  // Já com o visual (ou outra versão): recusa, e o app usa o executável como está.
  assert.throws(() => applyZroxTheme(themed));
  assert.throws(() => applyZroxTheme(new Uint8Array(4096)));
});

test('overlay do VIceMenu no idioma do menu: os textos fixos cabem em todos, sem mudar o tamanho', async () => {
  const { LOCALES } = await import('../shared/types.ts');
  for (const l of LOCALES) assert.ok(ZROX_LANGUAGE[l], `idioma do Z-ROX para ${l}`);
  const original = fs.readFileSync(path.join(ROOT, 'assets/modmenu/Z-ROX.exe'));
  const movie = findMenuMovie(original);
  for (const [lang, texts] of Object.entries(OVERLAY_TEXTS)) {
    const out = applyZroxTheme(original, lang);
    assert.equal(out.length, original.length);
    assert.deepEqual(findMenuMovie(out), movie);
    const strings = readZroxTheme(out).strings;
    for (const [from, to] of Object.entries(texts)) assert.ok(strings.includes(to) && !strings.includes(from), `${lang}: ${from} → ${to}`);
    assert.ok(strings.includes(MENU_NAME));
  }
  // Inglês (e os idiomas que o Z-ROX não tem): só o tema.
  assert.ok(readZroxTheme(applyZroxTheme(original, 'en')).strings.includes('MAIN MENU'));
});

test('nome VIceMenu nos textos do menu: mesmo tamanho, notificação no idioma, nomes de arquivo intactos', () => {
  const { applyZroxRenames, ZROX_RENAMES, ZROX_NOTICES } = require(path.join(ROOT, 'build/shared/zroxRename.js'));
  const original = fs.readFileSync(path.join(ROOT, 'assets/modmenu/Z-ROX.exe'));
  for (const [from, to] of ZROX_RENAMES) assert.equal(Buffer.byteLength(from), Buffer.byteLength(to), from);
  for (const list of Object.values(ZROX_NOTICES)) for (const [from, to] of list) assert.equal(Buffer.byteLength(from), Buffer.byteLength(to), to);
  const has = (buf, s) => Buffer.from(buf).includes(Buffer.from(s));
  const pt = applyZroxRenames(applyZroxTheme(original, 'pt-BR'), 'pt-BR');
  assert.equal(pt.length, original.length);
  assert.ok(!has(pt, 'Saved Z-ROX settings restored'));
  assert.ok(has(pt, 'VIceMenu: ajustes restaurados'), 'notificação de entrada em português');
  assert.ok(has(pt, 'Desligar VIceMenu'));
  assert.ok(has(pt, 'Z-ROX settings.txt') && has(pt, 'zrox.log'), 'os nomes de arquivo continuam');
  const en = applyZroxRenames(original);
  assert.ok(has(en, 'VIceMenu: settings restored') && has(en, 'VIceMenu off'));
  assert.throws(() => applyZroxRenames(new Uint8Array(4096)));
});
