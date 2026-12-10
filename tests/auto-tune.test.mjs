// Ajuste automático ao fechar o jogo: só quando o usuário liga; mede, recalcula, grava com cópia e desfaz.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { createRequire } from 'node:module';
import { ROOT, cleanup, launch, makeFakeLarp, readSettings, safeClose, tempDir } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const at = require(path.join(ROOT, 'build/electron/auto-tune.js'));
after(cleanup);

const now = new Date('2026-12-10T12:00:00Z');
const info = (over = {}) => ({
  input: { perf: { fps: 22, busy: 99, samples: 30, at: '2026-12-10T11:59:00Z' } },
  tier: 'medium', tierShift: 'down',
  items: [{ target: 'settings', key: 'lighting_quality', value: 'medium', current: 'high', done: false, reason: 'advTier', vars: {} }, { target: 'settings', key: 'upscaler', value: 'fsr', current: 'fsr', done: true, reason: 'upscalerAmd', vars: {} }],
  ...over,
});
const session = (over = {}) => ({ at: now.toISOString(), durationSec: 600, code: 0, ...over });
const none = { last: null, lastShift: null };

describe('ajuste automático: decisão', () => {
  test('aplica só o que mudou; não mexe com erro, sessão curta, sem medição desta sessão ou nada a mudar', () => {
    assert.deepEqual(at.decideAutoTune(info(), session(), none, 120).items.map(i => i.key), ['lighting_quality']);
    assert.equal(at.decideAutoTune(info(), session({ code: -1073740791 }), none, 120).skip, 'crash');
    assert.ok(at.decideAutoTune(info(), session({ code: 1, stoppedByUser: true }), none, 120).items, 'Parar pelo VIceStation conta como fechar normal');
    assert.equal(at.decideAutoTune(info(), session({ durationSec: 30 }), none, 120).skip, 'short');
    assert.equal(at.decideAutoTune(info({ input: { perf: null } }), session(), none, 120).skip, 'no-perf');
    assert.equal(at.decideAutoTune(info({ input: { perf: { fps: 22, busy: 99, samples: 30, at: '2026-12-09T10:00:00Z' } } }), session(), none, 120).skip, 'old-perf');
    assert.equal(at.decideAutoTune(info({ items: [] }), session(), none, 120).skip, 'nothing');
  });

  test('depois de descer um nível sozinho, não sobe de novo sozinho', () => {
    assert.equal(at.decideAutoTune(info({ tierShift: 'up' }), session(), { last: null, lastShift: 'down' }, 120).skip, 'hold');
    assert.ok(at.decideAutoTune(info({ tierShift: 'up' }), session(), none, 120).items);
  });

  test('cópia e restauração dos arquivos (settings.ini que não existia é removido)', () => {
    const ud = tempDir('at-ud');
    const larp = tempDir('at-larp');
    const settings = path.join(larp, 'settings.ini');
    const options = path.join(larp, 'options.ini');
    fs.writeFileSync(options, 'frame_rate = 60\n');
    const stamp = at.backupConfig(ud, { settings, options }, 'series-x');
    fs.writeFileSync(options, 'frame_rate = 30\n');
    fs.writeFileSync(settings, 'lighting_quality = medium\n');
    assert.equal(at.restoreConfig(ud, stamp), 'series-x');
    assert.equal(fs.readFileSync(options, 'utf8'), 'frame_rate = 60\n');
    assert.equal(fs.existsSync(settings), false);
    assert.throws(() => at.restoreConfig(ud, '../x'));
  });
});

/** launch.ps1 falso: grava linhas de FPS como as do LARP e fecha normalmente. */
function fakeSession(larp, fps = 22.5, busy = 99) {
  fs.writeFileSync(
    path.join(larp, 'bin', 'launch.ps1'),
    `param([switch]$Intro, [switch]$SeriesS)\n$here = Split-Path -Parent $PSScriptRoot\nNew-Item -ItemType Directory -Force (Join-Path $here 'logs') | Out-Null\n` +
      `$t = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ss.fffZ')\n` +
      `1..12 | ForEach-Object { "$t INFO larp_gpu::host: ${fps} fps, 44.4 ms/frame (x) the card about ${busy}% busy" } | Set-Content (Join-Path $here 'logs\\play.log')\n` +
      `Start-Sleep -Seconds 3\nexit 0\n`,
  );
}

function seed(autoTune) {
  const userData = tempDir('ud-at');
  const larp = makeFakeLarp(tempDir('larp-at'));
  const game = tempDir('jogo-at');
  fs.writeFileSync(path.join(game, 'Game_Scarlett_Master.exe'), 'x');
  fs.writeFileSync(path.join(larp, 'game-dir.txt'), game);
  fakeSession(larp);
  fs.writeFileSync(
    path.join(userData, 'settings.json'),
    JSON.stringify({
      schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true, autoTune, minimizeOnLaunch: false,
      gameExePath: path.join(game, 'Game_Scarlett_Master.exe'), larpDir: larp, profile: 'series-x', autoBackupBeforeLaunch: false,
      onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '1.0.0' },
      systemInfo: {
        os: 'Windows 11', osName: 'Windows 11 Pro', osVersion: '10.0.26300', osBuild: '26300', arch: 'x64', cpu: 'CPU', cpuName: 'CPU', physicalCores: 8, logicalCores: 16,
        ram: '32 GB', ramGB: 32, gpu: 'AMD Radeon RX 7600', detectedAt: '2026-12-09T00:00:00Z',
        gpuDetails: [{ name: 'AMD Radeon RX 7600', vendor: 'AMD', vramGB: 8, vramSource: 'registry', driver: '1', deviceId: null }],
      },
    }),
  );
  return { userData, larp, ini: path.join(larp, 'data', '7952987A', 'settings.ini') };
}
const env = { VICE_STATION_LARP_API: 'http://127.0.0.1:9', VICE_STATION_TEST_DISPLAY: '1920x1080', VICE_STATION_AUTOTUNE_MIN_SEC: '0' };

describe('ajuste automático: de ponta a ponta', () => {
  test('desligado (padrão): o jogo fecha e nada muda', { timeout: 90000 }, async () => {
    const { userData, larp, ini } = seed(false);
    const before = fs.readFileSync(path.join(larp, 'options.ini'), 'utf8');
    const { app, page } = await launch(userData, env);
    try {
      const r = await page.evaluate(() => window.viceStation.launchGame({ ignoreVendorMismatch: true }));
      assert.equal(r.ok, true, r.message);
      await page.waitForFunction(() => window.viceStation.getGameStatus().then(s => !s.running && !!s.lastExit), null, { timeout: 30000, polling: 300 });
      await new Promise(r => setTimeout(r, 3000));
      assert.equal(fs.existsSync(ini), false);
      assert.equal(fs.readFileSync(path.join(larp, 'options.ini'), 'utf8'), before);
      assert.equal(await page.locator('[data-testid="autotune-banner"]').count(), 0);
    } finally {
      await safeClose(app);
    }
  });

  test('ligado: ao fechar, grava a recomendação com cópia, avisa e desfaz (desligando o ajuste)', { timeout: 90000 }, async () => {
    const { userData, larp, ini } = seed(true);
    const optionsBefore = fs.readFileSync(path.join(larp, 'options.ini'), 'utf8');
    const { app, page, errors } = await launch(userData, env);
    try {
      const r = await page.evaluate(() => window.viceStation.launchGame({ ignoreVendorMismatch: true }));
      assert.equal(r.ok, true, r.message);
      await page.waitForSelector('[data-testid="autotune-banner"]', { timeout: 30000 });
      await page.waitForSelector('[data-testid="autotune-banner"]:has-text("22,5 FPS")');
      const text = fs.readFileSync(ini, 'utf8');
      assert.match(text, /^lighting_quality = low$/m, 'RX 7600 de 8 GB: placa de entrada');
      assert.match(text, /^frame_generation = 2x$/m);
      assert.match(text, /^rt_local_shadows = low$/m);
      assert.match(fs.readFileSync(path.join(larp, 'options.ini'), 'utf8'), /^frame_rate = 30$/m);
      assert.equal(readSettings(userData).profile, 'series-s');
      const state = JSON.parse(fs.readFileSync(path.join(userData, 'auto-tune.json'), 'utf8'));
      assert.equal(state.last.fps, 22.5);
      assert.ok(state.last.changes.length > 10);

      await page.click('[data-testid="autotune-banner-undo"]');
      await page.waitForSelector('[data-testid="autotune-banner"]:has-text("desligado")');
      assert.equal(fs.existsSync(ini), false, 'o settings.ini não existia antes');
      assert.equal(fs.readFileSync(path.join(larp, 'options.ini'), 'utf8'), optionsBefore);
      const s = readSettings(userData);
      assert.equal(s.autoTune, false);
      assert.equal(s.profile, 'series-x');
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });
});
