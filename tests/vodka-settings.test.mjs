/**
 * Ajustes do jogo no VODKA sem brigar com o launcher dele, VSync e fechamento pelo usuário:
 *  - settings.ini ⇄ launcher-config.json espelhados (resolução/VSync), leitura fundida;
 *  - vodkaCommand passa as variáveis dos ajustes (LARP_RESOLUTION, LARP_VSYNC, LARP_OWNED)
 *    e tira as herdadas que o launcher controla, preservando overrides do usuário;
 *  - classifyExit: parado pelo VIceStation, fechado pelo usuário (código 0 ou linha de
 *    encerramento no log) ou erro — nos dois ports, pelo mesmo caminho.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { createRequire } from 'node:module';
import { ROOT, cleanup, gsTab, launch, makeFakeVodka, navigate, safeClose, tempDir } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const gs = require(path.join(ROOT, 'build/electron/game-settings.js'));
const vodka = require(path.join(ROOT, 'build/electron/vodka.js'));
const launcher = require(path.join(ROOT, 'build/electron/launcher.js'));

after(cleanup);

function vodkaDirWith(settingsText, launch) {
  const dir = tempDir('vodka-gs');
  fs.writeFileSync(path.join(dir, 'vodka.exe'), 'x');
  const title = path.join(dir, 'data', '7952987A');
  fs.mkdirSync(title, { recursive: true });
  if (settingsText !== undefined) fs.writeFileSync(path.join(title, 'settings.ini'), settingsText, 'utf8');
  if (launch !== undefined) fs.writeFileSync(path.join(dir, 'launcher-config.json'), JSON.stringify({ paths: { dataDir: path.join(dir, 'data') }, launch }), 'utf8');
  return dir;
}

const readLaunch = dir => JSON.parse(fs.readFileSync(path.join(dir, 'launcher-config.json'), 'utf8')).launch;

describe('Ajustes do VODKA: settings.ini e launcher-config.json concordam', () => {
  test('leitura funde a resolução e o VSync do launcher-config por cima do arquivo', () => {
    const dir = vodkaDirWith('[picture]\nresolution = 1280x720\nsync_interval = 2\n', { resolution: '1920x1080', vsync: true });
    const info = gs.readGameSettings(dir, null);
    assert.equal(info.values.resolution, '1920x1080', 'launcher vence: é a env que ele passa ao jogar');
    assert.equal(info.values.sync_interval, '1');
  });

  test('gravar pelo VIceStation espelha resolução e VSync no launcher-config', async () => {
    const dir = vodkaDirWith('[picture]\nresolution = 1280x720\n', { resolution: 'default', vsync: false, console: 'series-x', keepMe: 7 });
    await gs.writeGameSettings(dir, { resolution: '2560x1440', sync_interval: '1' });
    const settings = fs.readFileSync(path.join(dir, 'data', '7952987A', 'settings.ini'), 'utf8');
    assert.match(settings, /resolution = 2560x1440/);
    assert.match(settings, /sync_interval = 1/);
    const launch = readLaunch(dir);
    assert.equal(launch.resolution, '2560x1440');
    assert.equal(launch.vsync, true);
    assert.equal(launch.console, 'series-x', 'o resto do launch fica intacto');
    assert.equal(launch.keepMe, 7);

    await gs.writeGameSettings(dir, { sync_interval: '2' });
    assert.equal(readLaunch(dir).vsync, false);
  });

  test('vodkaCommand: ajustes viram ambiente, VSync e edições também; override do usuário passa', () => {
    const dir = vodkaDirWith('[picture]\nresolution = 2560x1440\nupscaler = fsr\nsync_interval = 1\n', {});
    const game = tempDir('jogo-vodka-gs');
    fs.writeFileSync(path.join(game, 'bindings.ini'), 'Prompts = playstation\nMoveUp = W\n', 'utf8');
    const { env } = vodka.vodkaCommand(dir, game, 'series-x', { PATH: 'p', LARP_RESOLUTION: '800x600', LARP_PROMPTS: 'xbox', LARP_PIPELINE_WORKERS: '4' }, true, ['9PN4LLBR8RCH']);
    assert.equal(env.LARP_RESOLUTION, '2560x1440', 'do settings.ini, não o herdado');
    assert.equal(env.LARP_UPSCALER, 'fsr');
    assert.equal(env.LARP_VSYNC, '1');
    assert.equal(env.LARP_OWNED, '9PN4LLBR8RCH');
    assert.equal(env.LARP_PROMPTS, 'playstation', 'ícones vêm do Prompts do bindings.ini, não do ambiente herdado');
    assert.equal(env.LARP_PIPELINE_WORKERS, '4', 'override fora da lista do launcher passa');
  });
});

describe('Fechamento pelo usuário (os dois ports)', () => {
  test('classifyExit: parado, código 0 e linha de encerramento são do usuário; o resto é erro', () => {
    assert.equal(launcher.classifyExit(1, true, ''), 'stopped');
    assert.equal(launcher.classifyExit(0, false, 'qualquer log'), 'user');
    assert.equal(launcher.classifyExit(-1073741819, false, 'INFO menu: window closed by user'), 'user');
    assert.equal(launcher.classifyExit(78, false, 'ERR gpu: device removed\nshutdown initiated by window close'), 'user');
    assert.equal(launcher.classifyExit(-1073741819, false, 'ERR gpu: device removed'), 'crash');
    assert.equal(launcher.classifyExit(1, false, ''), 'crash');
  });
});

describe('Ajustes do jogo no VODKA (página)', () => {
  test('aba Tela mostra o VSync (sync_interval) com o valor do arquivo', { timeout: 120000 }, async () => {
    const userData = tempDir('ud-vodka-gs');
    const game = tempDir('jogo-vodka-page');
    fs.writeFileSync(path.join(game, 'Game_Scarlett_Master.exe'), 'x');
    const dir = makeFakeVodka(tempDir('vodka-gs-page'));
    const title = path.join(dir, 'data', '7952987A');
    fs.mkdirSync(title, { recursive: true });
    fs.writeFileSync(path.join(title, 'settings.ini'), '[picture]\nsync_interval = 1\nresolution = 1920x1080\n', 'utf8');
    fs.writeFileSync(
      path.join(userData, 'settings.json'),
      JSON.stringify({
        schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true,
        gameExePath: path.join(game, 'Game_Scarlett_Master.exe'), larpDir: dir, profile: 'series-x',
        onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '1.0.0' },
      }),
    );
    const { app, page, errors } = await launch(userData, { VICE_STATION_LARP_API: 'http://127.0.0.1:9' });
    try {
      await navigate(page, 'gameSettings', 'Ajustes do jogo');
      await gsTab(page, 'screen');
      await page.waitForSelector('[data-testid="gs-sync_interval"]');
      assert.match(await page.locator('[data-testid="gs-sync_interval"]').innerText(), /VSync/);
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });
});
