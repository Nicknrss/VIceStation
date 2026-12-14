/**
 * settings.ini do LARP (ajustes do F10) e o diagnóstico de fechamentos (Diagnóstico).
 * Unidade sobre o código compilado em build/ + e2e das páginas novas.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { cleanup, gsTab, launch, makeFakeLarp, navigate, safeClose, tempDir, setGameSetting } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const gs = require(path.join(ROOT, 'build/electron/game-settings.js'));
const dg = require(path.join(ROOT, 'build/electron/diagnose.js'));
const lc = require(path.join(ROOT, 'build/electron/log-catalog.js'));
const { LARP_SETTINGS, LARP_SETTINGS_BY_KEY } = require(path.join(ROOT, 'build/shared/larp/catalog.js'));

after(cleanup);

// Trecho do default_text() do LARP v1.3.0 (crates/larp-hle/src/settings/file.rs), com BOM e CRLF.
const SAMPLE = '﻿; `default` leaves the title\'s own value.\r\n[picture]\r\n; Upscaler\r\nupscaler = default\r\nframe_generation = 2x ; meu comentário\r\nlod_scale = high\r\n\r\n[untested]\r\ntexture_quality = default\r\n\r\n[layer]\r\npipeline_cache_dir = default\r\n';

describe('settings.ini (ajustes do F10)', () => {
  test('catálogo do LARP v1.3.0: 22 de imagem, 81 não testados, 1 da camada', () => {
    assert.equal(LARP_SETTINGS.filter(s => s.section === 'picture').length, 22);
    assert.equal(LARP_SETTINGS.filter(s => s.section === 'untested').length, 81);
    assert.deepEqual(LARP_SETTINGS_BY_KEY.upscaler.choices, ['off', 'dlss', 'fsr', 'dittosr']);
    assert.deepEqual(LARP_SETTINGS_BY_KEY.frame_generator.choices, ['dlss', 'fsr', 'mvfg', 'ditto']);
  });

  test('lê valores, ignora comentários e converte chaves antigas', () => {
    const v = gs.parseSettings(SAMPLE);
    assert.equal(v.upscaler, 'default');
    assert.equal(v.frame_generation, '2x');
    assert.equal(v.object_detail_distance, 'high', 'lod_scale → object_detail_distance');
    assert.equal(v.lod_scale, undefined);
  });

  test('altera só a linha, mantém comentário, CRLF e o resto do arquivo; chave nova vai para a seção', () => {
    const out = gs.applySettings(SAMPLE, { frame_generation: '4x', upscaler: 'fsr', reflex: 'on', water_quality: 'high' });
    assert.ok(!out.startsWith('﻿'));
    assert.ok(out.includes('\r\n') && !/[^\r]\n/.test(out), 'mantém CRLF');
    assert.match(out, /^frame_generation = 4x ; meu comentário\r$/m);
    assert.match(out, /^upscaler = fsr\r$/m);
    assert.match(out, /^; Upscaler\r$/m);
    const lines = out.split('\r\n');
    const reflexAt = lines.indexOf('reflex = on');
    assert.ok(reflexAt > lines.indexOf('[picture]') && reflexAt < lines.indexOf('[untested]'), 'reflex no fim de [picture]');
    const anisoAt = lines.indexOf('water_quality = high');
    assert.ok(anisoAt > lines.indexOf('[untested]') && anisoAt < lines.indexOf('[layer]'), 'water_quality em [untested]');
    assert.deepEqual(gs.parseSettings(out).object_detail_distance, 'high');
  });

  test('chave antiga é trocada no lugar; arquivo vazio ganha a seção', () => {
    assert.match(gs.applySettings(SAMPLE, { object_detail_distance: 'low' }), /^object_detail_distance = low\r$/m);
    assert.equal(gs.applySettings('', { upscaler: 'dlss' }), '\n[picture]\nupscaler = dlss\n');
  });

  test('recusa chave desconhecida e valor fora da lista', () => {
    assert.throws(() => gs.validatePatch({ nao_existe: 'on' }), /desconhecido/);
    assert.throws(() => gs.validatePatch({ upscaler: 'xess' }), /inválido/);
    assert.deepEqual(gs.validatePatch({ upscaler: 'default', reflex: 'boost' }), { upscaler: 'default', reflex: 'boost' });
  });
});

describe('diagnóstico (crashes.txt)', () => {
  const larp = makeFakeLarp(tempDir('larp-dg'));
  const at = new Date().toISOString();
  const session = code => ({ code, at, durationSec: 120, larpDir: larp });
  const ctx = (code, extra = {}) => ({
    session: session(code),
    gpuVendor: 'NVIDIA',
    gpuName: 'NVIDIA GeForce RTX 3060 Ti',
    vramGB: 8,
    buildVendor: 'NVIDIA',
    profile: 'series-x',
    gameExePath: null,
    gpuHighPerformance: false,
    nvHeapMb: null,
    ...extra,
  });
  const log = text => {
    fs.mkdirSync(path.join(larp, 'logs'), { recursive: true });
    fs.writeFileSync(path.join(larp, 'logs', 'play.log'), text);
  };

  test('códigos chegam sem sinal do Windows e são lidos como no guia', () => {
    assert.equal(dg.signedCode(2289696773), -2005270523);
    assert.equal(dg.hex(-2005270523), '0x887A0005');
    assert.equal(dg.hex(-1073741819), '0xC0000005');
    assert.equal(dg.diagnose(ctx(0)), null);
  });

  test('fechou com o VIceMenu dentro do jogo: diagnóstico do menu, com autostart desligável', () => {
    log('ok\n');
    const zroxLog = path.join(tempDir('zrox-dg'), 'Data', 'zrox.log');
    fs.mkdirSync(path.dirname(zroxLog), { recursive: true });
    fs.writeFileSync(zroxLog, '[  0.0] Z-ROX loader\nmenu: movie loaded\n');
    const withMenu = dg.diagnose(ctx(-1073741819, { modMenuLogFile: zroxLog, modMenuAutoStart: true }));
    assert.equal(withMenu.id, 'modmenu-crash');
    assert.deepEqual(withMenu.actions.map(a => a.id), ['disable-modmenu-autostart', 'unload-modmenu', 'open-logs']);
    assert.equal(withMenu.actions[0].done, false);
    assert.equal(dg.diagnose(ctx(-1073741819, { modMenuLogFile: zroxLog, modMenuAutoStart: false })).actions[0].done, true);
    // Sem o log do menu na sessão, o mesmo código cai no diagnóstico genérico.
    assert.equal(dg.diagnose(ctx(-1073741819)).id, 'unknown');
    fs.rmSync(path.dirname(path.dirname(zroxLog)), { recursive: true, force: true });
  });

  test('fechamento pelo usuário não vira diagnóstico de erro, nem com código de teardown', () => {
    log('ok\n');
    const closed = { session: { ...session(-1073741819), userClosed: true }, gpuVendor: 'NVIDIA', gpuName: 'NVIDIA GeForce RTX 3060 Ti', vramGB: 8, buildVendor: 'NVIDIA', profile: 'series-x', gameExePath: null, gpuHighPerformance: false, nvHeapMb: null };
    assert.equal(dg.diagnose(closed), null);
    assert.equal(lc.classifyLogLine('larp_hle::window', 'window closed by user').id, 'user-shutdown');
    assert.equal(lc.classifyLogLine('larp_hle::window', 'window closed by user').severity, 'info');
  });

  test('PC Setup do VODKA: pagefile/commit vira diagnóstico com a correção; exceção DLSS/MFG idem', () => {
    log('ERROR host: os error 1455 (commit limit)\n');
    const d1 = dg.diagnose(ctx(-520026781, { port: 'vodka' }));
    assert.equal(d1.id, 'pagefile-commit');
    assert.ok(d1.actions.some(a => a.id === 'pagefile-system-managed'));
    assert.ok(d1.actions.some(a => a.id === 'zip-logs'), 'agora o VODKA também gera pacote de logs');

    log('larp: unhandled exception 0xe06d7363 at sl.interposer.dll+0x1234\n');
    const d2 = dg.diagnose(ctx(-520026781, { port: 'vodka' }));
    assert.equal(d2.id, 'dlss-mfg-crash');
    assert.ok(d2.actions.some(a => a.id === 'disable-mfg-unlocker'));
    // No LARP City a mesma exceção não vira diagnóstico de MFG (o catálogo explica no log).
    assert.notEqual(dg.diagnose(ctx(-520026781)).id, 'dlss-mfg-crash');
    assert.equal(lc.classifyLogLine('larp_hle::modules::xsteam', 'unhandled exception in mfgunlocker.dll').id, 'dlss-mfg-exception');
    assert.equal(lc.classifyLogLine('larp_hle::modules::dstorage', 'dstorage: request failed: zlib (invalid stored block lengths) archive="packs.rpf"').id, 'archive-zero-reads');
    log('ok\n');
  });

  test('parsePagingFiles e auditoria de shaders estrangeiros (PC Setup do VODKA)', async () => {
    assert.deepEqual(dg.parsePagingFiles('C:\\pagefile.sys 0 0'), { kind: 'managed' });
    assert.deepEqual(dg.parsePagingFiles('?:\\pagefile.sys 0 0'), { kind: 'managed' });
    assert.deepEqual(dg.parsePagingFiles('C:\\pagefile.sys 1024 4096'), { kind: 'custom', mb: 4096 });
    assert.deepEqual(dg.parsePagingFiles(''), { kind: 'none' });
    assert.equal(dg.parsePagingFiles(null), null);

    const dir = tempDir('shaders-audit');
    fs.mkdirSync(path.join(dir, 'shader-replace'), { recursive: true });
    const legit = '0123456789abcdef.compute.dxil';
    fs.writeFileSync(path.join(dir, 'shader-replace', legit), 'x');
    fs.writeFileSync(path.join(dir, 'shader-replace', 'extra-shader.dxil'), 'x');
    fs.writeFileSync(path.join(dir, 'shader-replace', '.shader-pack-version'), 'victory');
    fs.writeFileSync(path.join(dir, 'vodka.exe'), 'x');
    const audit = dg.auditForeignShaders(path.join(dir, 'shader-replace'));
    assert.equal(audit.legit, 1);
    assert.equal(audit.marker, true);
    assert.deepEqual(audit.foreign.sort(), ['.shader-pack-version', 'extra-shader.dxil']);
    assert.equal(dg.removeForeignShaders(dir), 2);
    assert.ok(fs.existsSync(path.join(dir, 'shader-replace', legit)), 'o shader do VODKA fica');
  });

  test('zip-logs do VODKA: o VIceStation monta o pacote (logs + configurações)', async () => {
    const dir = tempDir('vodka-zip');
    fs.mkdirSync(path.join(dir, 'logs'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'data', '7952987A'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'vodka.exe'), 'x');
    fs.writeFileSync(path.join(dir, 'logs', 'play.log'), 'linha de log\n');
    fs.writeFileSync(path.join(dir, 'logs', 'play.log.err'), 'erro\n');
    fs.writeFileSync(path.join(dir, 'options.ini'), 'frame_rate = default\n');
    fs.writeFileSync(path.join(dir, 'data', '7952987A', 'settings.ini'), '[picture]\n');
    const zip = await dg.runZipLogs(path.join(dir, 'vodka.exe'), dir);
    assert.ok(zip && fs.existsSync(zip), 'zip criado');
    assert.match(path.basename(zip), /^vodka-logs-.*\.zip$/);
  });

  test('Device Removed em NVIDIA de 8 GB: nv-profile 1024 MiB + Series S + stream_budget 2500', () => {
    log('game: x\n');
    const d = dg.diagnose(ctx(2289696773));
    assert.equal(d.id, 'device-removed');
    assert.deepEqual(d.actions.map(a => a.id), ['nv-profile', 'series-s', 'stream-budget-2500', 'zip-logs']);
    assert.match(d.actions[0].confirm, /nv-profile --mb 1024/);
    assert.equal(dg.diagnose(ctx(-2005270523, { vramGB: 16 })).actions[0].label, 'Corrigir: shader heap 2048 MiB');
    assert.equal(dg.diagnose(ctx(-2005270523, { nvHeapMb: 1024 })).actions[0].done, true);
  });

  test('device removed como no crashes.log real (0x887A0006, com espaço) também é reconhecido', () => {
    log('ok\n');
    const title = path.join(larp, 'data', '7952987A');
    fs.mkdirSync(title, { recursive: true });
    fs.writeFileSync(path.join(title, 'crashes.log'), 'larp: host GPU failure: host GPU device removed after 1 submissions; device removed: (0x887A0006)\n');
    const d = dg.diagnose(ctx(1, { gpuVendor: 'AMD', vramGB: 16, buildVendor: 'AMD' }));
    assert.equal(d.id, 'device-removed');
    fs.rmSync(path.join(title, 'crashes.log'));
  });

  test('WaterTarget: GPU de alto desempenho + stream_budget 2000', () => {
    log('frame 10\nWaterTarget: no host copy\n');
    const d = dg.diagnose(ctx(-1073740791, { gpuVendor: 'AMD' }));
    assert.equal(d.id, 'water-target');
    assert.deepEqual(d.actions.map(a => a.id), ['gpu-high-performance', 'series-s', 'stream-budget-2000', 'zip-logs']);
  });

  test('amdxc64 na RX 9070: build de teste + limpar cache (com confirmação)', () => {
    log('fault in amdxc64.dll+0x1234 while compiling\n');
    const d = dg.diagnose(ctx(-1073741819, { gpuVendor: 'AMD', gpuName: 'AMD Radeon RX 9070 XT' }));
    assert.equal(d.id, 'amd-shader-compiler');
    assert.ok(d.actions.find(a => a.id === 'clear-cache').confirm);
  });

  test('pacote incompleto e ttdb ausente', () => {
    log('Error: no replacement shaders: none of these folders exists\n');
    assert.equal(dg.diagnose(ctx(1)).id, 'no-replacement-shaders');
    log('ok\n');
    const game = tempDir('jogo');
    fs.writeFileSync(path.join(game, 'Game_Scarlett_Master.exe'), 'x');
    const d = dg.diagnose(ctx(-2147483645, { gameExePath: path.join(game, 'Game_Scarlett_Master.exe') }));
    assert.equal(d.id, 'ttdb-missing');
  });

  test('desconhecido: oferece o pacote de logs', () => {
    log('ok\n');
    const d = dg.diagnose(ctx(-1));
    assert.equal(d.id, 'unknown');
    assert.equal(d.actions[0].id, 'zip-logs');
  });

  test('nv-profile: leitura da saída e valor recomendado pela VRAM', () => {
    assert.deepEqual(dg.parseNvHeap('larp.exe: profile "Larp (shader heap)", shader heap 1024 MiB (0x40000000)\n').mb, 1024);
    assert.equal(dg.parseNvHeap("larp.exe: in no profile, shader heap not set (the driver's 512 MiB)\n").mb, null);
    assert.equal(dg.recommendedHeapMb(6), 1024);
    assert.equal(dg.recommendedHeapMb(8), 1024);
    assert.equal(dg.recommendedHeapMb(10), 1024);
    assert.equal(dg.recommendedHeapMb(12), 2048);
    assert.equal(dg.recommendedHeapMb(null), 2048);
  });
});

describe('páginas Ajustes do jogo e Diagnóstico', () => {
  test('edita o settings.ini pela interface e diagnostica o último fechamento', { timeout: 90000 }, async () => {
    const userData = tempDir('ud-ts');
    const larp = makeFakeLarp(tempDir('larp-ts'));
    const game = tempDir('jogo-ts');
    fs.writeFileSync(path.join(game, 'Game_Scarlett_Master.exe'), 'x');
    const title = path.join(larp, 'data', '7952987A');
    fs.mkdirSync(title, { recursive: true });
    fs.writeFileSync(path.join(title, 'settings.ini'), SAMPLE);
    fs.writeFileSync(
      path.join(userData, 'settings.json'),
      JSON.stringify({
        schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true,
        gameExePath: path.join(game, 'Game_Scarlett_Master.exe'), larpDir: larp, profile: 'series-x',
        onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '0.6.0' },
        systemInfo: null,
      }),
    );
    fs.mkdirSync(path.join(larp, 'logs'), { recursive: true });
    fs.writeFileSync(path.join(larp, 'logs', 'play.log'), 'WaterTarget: no host copy\n');
    fs.writeFileSync(path.join(userData, 'last-session.json'), JSON.stringify({ code: -1073740791, at: new Date().toISOString(), durationSec: 30, larpDir: larp }));

    const { app, page, errors } = await launch(userData, { VICE_STATION_LARP_API: 'http://127.0.0.1:9' });
    try {
      await navigate(page, 'gameSettings', 'Ajustes do jogo');
      await page.waitForSelector('[data-testid="gs-frame_rate"]');
      assert.equal(await page.locator('[data-testid="gs-frame_rate"] [data-choice="40"]').isDisabled(), true, 'frame_rate vem do options.ini');
      await gsTab(page, 'graphics');
      await page.waitForSelector('[data-testid="gs-upscaler"]');
      assert.equal(await page.locator('[data-testid="gs-frame_generation"] select').inputValue(), '2x');
      await setGameSetting(page, 'upscaler', 'fsr');
      await setGameSetting(page, 'texture_detail', '1 level down');
      await page.click('[data-testid="gs-save"]');
      await page.waitForSelector('[data-testid="gs-result"]:has-text("settings.ini")');
      const text = fs.readFileSync(path.join(title, 'settings.ini'), 'utf8');
      assert.match(text, /^upscaler = fsr\r$/m);
      assert.match(text, /^texture_detail = 1 level down\r$/m);
      assert.match(text, /^frame_generation = 2x ; meu comentário\r$/m);
      assert.equal(fs.readFileSync(path.join(title, 'settings.ini.bak'), 'utf8'), SAMPLE, 'cópia anterior');

      // Erros e avisos do log, já explicados (catálogo do LARP/VODKA).
      fs.mkdirSync(path.join(larp, 'logs'), { recursive: true });
      fs.writeFileSync(
        path.join(larp, 'logs', 'play.log.err'),
        [
          '\x1b[2m2026-12-11T18:13:16Z\x1b[0m \x1b[33m WARN\x1b[0m larp_hle::settings: settings: x\\settings.ini line 3: unknown key `darner_mouse`, ignored',
          '2026-12-11T18:13:17Z  WARN larp_hle::modules::gameinput: host pads: from XInput, which sees no DualShock 4 or DualSense: SDL3.dll not loaded',
          '2026-12-11T18:13:18Z ERROR larp_gpu::copyback: (WaterTarget): no host copy of the texture; stopping',
          '2026-12-11T18:13:18Z  INFO larp_gpu::pipeline: tudo certo',
        ].join('\r\n'),
      );
      await navigate(page, 'troubleshoot', 'Diagnóstico');
      await page.waitForSelector('[data-diagnosis="water-target"]');
      await page.waitForSelector('[data-testid="ts-log-water-target"][data-severity="crash"]:has-text("Faltou memória de vídeo")');
      await page.waitForSelector('[data-testid="ts-log-pads"][data-severity="problem"]');
      // O que pode ser ignorado fica escondido até pedir.
      assert.equal(await page.locator('[data-testid="ts-log-settings-ignored"]').count(), 0);
      await page.click('[data-testid="ts-log-minor"]');
      await page.waitForSelector('[data-testid="ts-log-settings-ignored"]:has-text("1×")');
      // A primeira é a que pode fechar o jogo.
      assert.equal(await page.locator('.ts-log-list > li').first().getAttribute('data-testid'), 'ts-log-water-target');
      await page.click('[data-testid="ts-action-stream-budget-2000"]');
      await page.waitForSelector('[data-testid="ts-result"]:has-text("stream_budget = 2000")');
      assert.match(fs.readFileSync(path.join(larp, 'options.ini'), 'utf8'), /^stream_budget = 2000$/m);

      // Sombras locais com ray tracing acima de Baixo: blocos quadrados (larpcity/larp#2806). Uma ação volta para Baixo.
      await page.waitForSelector('[data-testid="ts-check-rt-local-shadows"][data-status="ok"]');
      fs.appendFileSync(path.join(title, 'settings.ini'), 'rt_local_shadows = high\r\n');
      await page.click('[data-testid="ts-recheck"]');
      await page.waitForSelector('[data-testid="ts-check-rt-local-shadows"][data-status="problem"]:has-text("high")');
      await page.click('[data-testid="ts-action-rt-local-low"]');
      await page.waitForSelector('[data-testid="ts-result"]:has-text("rt_local_shadows = low")');
      assert.match(fs.readFileSync(path.join(title, 'settings.ini'), 'utf8'), /^rt_local_shadows = low\r?$/m);
      await page.waitForSelector('[data-testid="ts-check-rt-local-shadows"][data-status="ok"]');
      assert.deepEqual(errors, [], `erros no console: ${errors.join('\n')}`);
    } finally {
      await safeClose(app);
    }
  });
});

describe('erros e avisos do log (catálogo)', () => {
  const ls = require(path.join(ROOT, 'build/electron/log-scan.js'));
  const { setMainLocale } = require(path.join(ROOT, 'build/electron/i18n.js'));
  test('lê WARN/ERROR e "Error:", tira as cores e ignora INFO', () => {
    const lines = ls.parseLogLines('\x1b[2mT\x1b[0m \x1b[33m WARN\x1b[0m larp_gpu::x: a\nT  INFO larp_gpu::x: b\nError: no replacement shaders: none of these folders exists\n');
    assert.deepEqual(lines.map(l => [l.level, l.module, l.message]), [['warn', 'larp_gpu::x', 'a'], ['error', null, 'no replacement shaders: none of these folders exists']]);
  });
  test('agrupa pela família, conta, guarda exemplos e põe o que fecha o jogo primeiro; traduz pelo idioma', () => {
    setMainLocale('en');
    const g = ls.groupLogLines(
      ls.parseLogLines(
        [
          'T  WARN larp_hle::settings: settings: a.ini line 3: unknown key `x`, ignored',
          'T  WARN larp_hle::settings: settings: a.ini line 4: unknown key `y`, ignored',
          'T  WARN larp_gpu::slfg: Streamline frame generation (LARP_FG_BACKEND=streamline): no sl.interposer.dll found (<exe>\\dlss)',
          'T ERROR larp_gpu::device: device removed: 0x887A0005',
          'T  WARN larp_hle::modules::kernel: host DLL: outside the host policy, refused dll="rpcrt4.dll"',
          'T  WARN larp_gpu::descriptor::host: host view heap: title slots past 1 read a null slot',
          'T  WARN larp_hle::modules::xyz: something brand new',
        ].join('\n'),
      ),
    );
    setMainLocale('pt-BR');
    assert.deepEqual(
      g.map(f => [f.id, f.severity, f.count]),
      [
        ['gpu-removed', 'crash', 1],
        ['settings-ignored', 'info', 2],
        ['streamline', 'info', 1],
        ['host-policy', 'info', 1],
        ['gpu-internal', 'info', 1],
        ['console-internal', 'info', 1],
      ],
    );
    assert.equal(g[0].errors, 1);
    assert.equal(g[1].samples.length, 2);
    assert.match(g[0].title, /graphics card stopped responding/);
  });
});

describe('ao jogar', () => {
  test('minimiza ao iniciar, volta quando o jogo fecha e abre o Diagnóstico se fechou com erro', { timeout: 90000 }, async () => {
    const userData = tempDir('ud-min');
    const larp = makeFakeLarp(tempDir('larp-min'));
    const game = tempDir('jogo-min');
    fs.writeFileSync(path.join(game, 'Game_Scarlett_Master.exe'), 'x');
    // launch.ps1 falso que "fecha" como no guia: WaterTarget no play.log e código -1073740791.
    fs.writeFileSync(
      path.join(larp, 'bin', 'launch.ps1'),
      `param([switch]$Intro, [switch]$SeriesS)\n$here = Split-Path -Parent $PSScriptRoot\nNew-Item -ItemType Directory -Force (Join-Path $here 'logs') | Out-Null\n"WaterTarget: no host copy" | Set-Content (Join-Path $here 'logs\\play.log')\nStart-Sleep -Seconds 8\nexit -1073740791\n`,
    );
    fs.writeFileSync(
      path.join(userData, 'settings.json'),
      JSON.stringify({
        schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true,
        gameExePath: path.join(game, 'Game_Scarlett_Master.exe'), larpDir: larp, profile: 'series-x', autoBackupBeforeLaunch: false,
        onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '0.6.0' },
        systemInfo: null,
      }),
    );
    const { app, page } = await launch(userData, { VICE_STATION_LARP_API: 'http://127.0.0.1:9' });
    // Minimizar/restaurar no Windows é assíncrono: espera até 5 s pelo estado esperado.
    const minimized = async (expected = true) => {
      let v;
      for (let i = 0; i < 25; i++) {
        // Janela principal pelo título (o overlay de conquistas também é BrowserWindow).
        v = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(w => w.getTitle() === 'VIceStation')?.isMinimized());
        if (v === expected) break;
        await new Promise(r => setTimeout(r, 200));
      }
      return v;
    };
    try {
      await page.waitForSelector('[data-testid="dashboard"]');
      const r = await page.evaluate(() => window.viceStation.launchGame({ ignoreVendorMismatch: true }));
      assert.equal(r.ok, true, r.message);
      assert.equal(await minimized(), true, 'minimizado durante o jogo');
      await page.waitForSelector('[data-diagnosis="water-target"]', { timeout: 30000 });
      assert.equal(await minimized(false), false, 'restaurado quando o jogo fechou');
      const session = JSON.parse(fs.readFileSync(path.join(userData, 'last-session.json'), 'utf8'));
      assert.equal(session.code, -1073740791);
    } finally {
      await safeClose(app);
    }
  });
});
