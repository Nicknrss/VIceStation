/**
 * Clancy (github.com/ka1qux/clancy-larp): port derivado do LARP com um pacote só para AMD, NVIDIA e Intel Arc.
 *  - regras: qualquer placa DirectX 12 Ultimate (e as GTX 16) pode usar; GTX 10, RX 5000 e Intel UHD não;
 *  - releases: Clancy-<versão>.zip pelas páginas do github.com, universal; o -linux.zip e os .sha256 ficam de fora;
 *  - pasta: reconhecida pelo bin\clancy.exe, versão pelo VERSION, BUILD.txt próprio do VIceStation;
 *  - abertura: o mesmo comando e ambiente do Clancy Launcher (play.rs), com as escolhas do launcher.ini;
 *  - launcher.ini: lido e gravado como o Clancy Launcher, sem perder comentários nem chaves desconhecidas;
 *  - backups de saves por port e versão (subpasta "Clancy", nome com Clancy-v1.9.0), cópias em "Clancy backups";
 *  - de ponta a ponta: placa AMD vê o Clancy, instala ao lado do LARP City com os saves, Meu jogo e Ajustes do
 *    jogo mostram o que é do Clancy.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { createRequire } from 'node:module';
import { ROOT, cleanup, gsTab, launch, makeFakeLarp, makeFakeLarpZip, navigate, readSettings, safeClose, serveGithubWeb, sha256, tempDir } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const releasesMod = require(path.join(ROOT, 'build/electron/larp-releases.js'));
const larpMod = require(path.join(ROOT, 'build/electron/larp.js'));
const clancyMod = require(path.join(ROOT, 'build/electron/clancy.js'));
const gameSettingsMod = require(path.join(ROOT, 'build/electron/game-settings.js'));
const backupsMod = require(path.join(ROOT, 'build/electron/backups.js'));
const larpBackups = require(path.join(ROOT, 'build/electron/larp-backups.js'));
const launcherMod = require(path.join(ROOT, 'build/electron/launcher.js'));
const gpu = require(path.join(ROOT, 'build/shared/gpu.js'));
const versions = require(path.join(ROOT, 'build/shared/versions.js'));

const NV = (name, vramGB = 12) => ({ name, vendor: 'NVIDIA', vramGB, vramSource: 'registry', driver: '1', deviceId: 'PCI\\VEN_10DE' });
const AMD = (name, vramGB = 16) => ({ name, vendor: 'AMD', vramGB, vramSource: 'registry', driver: '1', deviceId: 'PCI\\VEN_1002' });
const INTEL = name => ({ name, vendor: 'Intel', vramGB: 8, vramSource: 'registry', driver: '1', deviceId: 'PCI\\VEN_8086' });

/** Pasta do Clancy como sai do Clancy-<versão>.zip: arquivos na raiz, sem BUILD.txt, componentes à parte. */
function makeFakeClancy(dir, { version = '1.9.0', exeBytes = 3 } = {}) {
  for (const d of ['bin/shader-replace', 'bin/D3D12', 'bin/fsr']) fs.mkdirSync(path.join(dir, d), { recursive: true });
  fs.writeFileSync(path.join(dir, 'bin', 'clancy.exe'), Buffer.alloc(4096, exeBytes));
  fs.writeFileSync(path.join(dir, 'bin', 'shader-replace', '0001.compute.dxil'), Buffer.alloc(64, 7));
  fs.writeFileSync(path.join(dir, 'bin', 'D3D12', 'WHAT-GOES-HERE.txt'), 'Put D3D12Core.dll from the Microsoft.Direct3D.D3D12 1.620.2 NuGet package here.\r\n');
  fs.writeFileSync(path.join(dir, 'bin', 'fsr', 'WHAT-GOES-HERE.txt'), 'FidelityFX SDK signed DLLs go here.\r\n');
  fs.writeFileSync(path.join(dir, 'Clancy Launcher.exe'), Buffer.alloc(1024, 5));
  fs.writeFileSync(path.join(dir, 'Clancy.cmd'), '@echo off\r\n');
  fs.writeFileSync(path.join(dir, 'VERSION'), `${version}\n`);
  fs.writeFileSync(path.join(dir, 'README.txt'), 'Clancy\r\n');
  return dir;
}

function makeFakeClancyZip(zipFile, opts) {
  const work = tempDir('czip');
  makeFakeClancy(work, opts);
  const tar = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe');
  execFileSync(tar, ['-a', '-cf', zipFile, '-C', work, '.']);
  return fs.readFileSync(zipFile);
}

function savesAt(dir, text = 'meu save') {
  const saves = path.join(dir, 'data', '7952987A', 'saves', 'slot');
  fs.mkdirSync(saves, { recursive: true });
  fs.writeFileSync(path.join(saves, 'SARC0000'), text);
  fs.mkdirSync(path.join(dir, 'data', '7952987A', 'storage'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'data', '7952987A', 'storage', 'persistent.bin'), Buffer.alloc(64, 7));
}

after(cleanup);

describe('Clancy: quem pode usar', () => {
  test('qualquer placa DX12 Ultimate e as GTX 16; GTX 10, RX 5000 e Intel UHD não', () => {
    assert.equal(gpu.canUseClancy([NV('NVIDIA GeForce RTX 4070')]), true);
    assert.equal(gpu.canUseClancy([NV('NVIDIA GeForce GTX 1660 SUPER', 6)]), true);
    assert.equal(gpu.canUseClancy([AMD('AMD Radeon RX 6800')]), true);
    assert.equal(gpu.canUseClancy([INTEL('Intel(R) Arc(TM) A770 Graphics')]), true);
    assert.equal(gpu.canUseClancy([NV('NVIDIA GeForce GTX 1080', 8)]), false);
    assert.equal(gpu.canUseClancy([AMD('AMD Radeon RX 5700 XT', 8)]), false);
    assert.equal(gpu.canUseClancy([INTEL('Intel(R) UHD Graphics 630')]), false);
    assert.equal(gpu.canUseClancy([]), false);
    assert.deepEqual(gpu.availablePorts([AMD('AMD Radeon RX 9070 XT')]), ['vodka-rdna', 'clancy', 'bogdy', 'suspect', 'lmb', 'larpcity', 'darner', 'mandy', 'tequila']);
    const rtx = gpu.availablePorts([NV('NVIDIA GeForce RTX 4070')]);
    assert.ok(['vodka', 'lmb', 'darner'].includes(rtx[0]), rtx.join());
    assert.deepEqual([...rtx].sort(), ['bogdy', 'clancy', 'darner', 'larpcity', 'lmb', 'mandy', 'suspect', 'tequila', 'vodka']);
    assert.equal(gpu.effectivePort([AMD('AMD Radeon RX 9070 XT')], null, 'clancy'), 'clancy');
    assert.equal(gpu.effectivePort([NV('NVIDIA GeForce GTX 1080', 8)], null, 'clancy'), 'larpcity');
  });

  test('pacote universal: escolhido para qualquer fabricante; -linux.zip e .sha256 ficam de fora', () => {
    const asset = name => ({ name, size: 10, browser_download_url: `https://x/${name}`, digest: `sha256:${'a'.repeat(64)}` });
    const ok = releasesMod.parseAsset(asset('Clancy-1.9.0.zip'), 'clancy');
    assert.deepEqual([ok.port, ok.kind, ok.universal, ok.sha256], ['clancy', 'FULL', true, 'a'.repeat(64)]);
    assert.ok(releasesMod.parseAsset(asset('Clancy-2.0.0-rc.1.zip'), 'clancy'));
    for (const n of ['Clancy-1.9.0-linux.zip', 'Clancy-1.9.0.zip.sha256', 'Clancy-1.9.0-linux.zip.sha256', 'clancy-src.tar.gz']) {
      assert.equal(releasesMod.parseAsset(asset(n), 'clancy'), null, n);
    }
    const releases = releasesMod.parseReleases([{ tag_name: 'v1.9.0', name: 'v1.9.0', draft: false, prerelease: false, published_at: '2026-12-10T00:00:00Z', body: '', html_url: 'u', assets: [asset('Clancy-1.9.0.zip'), asset('Clancy-1.9.0-linux.zip')] }], 'clancy');
    assert.equal(releases[0].assets.length, 1);
    for (const v of ['AMD', 'NVIDIA', 'Intel']) assert.equal(versions.pickFull(releases, v, false, 'clancy')?.asset.name, 'Clancy-1.9.0.zip', v);
  });
});

describe('Clancy: pasta, launcher.ini e abertura', () => {
  test('pasta extraída à mão: reconhecida pelo bin\\clancy.exe, versão do VERSION; BUILD.txt do VIceStation confere o exe', async () => {
    const dir = makeFakeClancy(path.join(tempDir('clancy-dir'), 'Clancy'));
    let info = await larpMod.inspectLarp(dir, 'AMD');
    assert.equal(info.ok, true, info.problems.join(' '));
    assert.equal(info.build.port, 'clancy');
    assert.equal(info.build.version, '1.9.0');
    assert.equal(info.build.vendor, null, 'universal: sem fabricante');
    assert.equal(info.integrity, 'unknown');
    assert.ok(info.warnings.some(w => /componentes do Clancy/.test(w)));
    assert.equal(larpMod.larpPaths(dir).larpExe, path.join(dir, 'bin', 'clancy.exe'));

    await larpMod.writeClancyBuild(dir, '1.9.0');
    assert.match(fs.readFileSync(path.join(dir, 'BUILD.txt'), 'utf8'), /^Clancy v1\.9\.0 - Windows \(FULL\)\r\nPort: clancy/);
    info = await larpMod.inspectLarp(dir, 'NVIDIA');
    assert.equal(info.integrity, 'ok');
    // O Clancy Launcher atualizou o exe por fora: aviso, e a versão vem do VERSION.
    fs.writeFileSync(path.join(dir, 'bin', 'clancy.exe'), Buffer.alloc(4096, 9));
    fs.writeFileSync(path.join(dir, 'VERSION'), '1.9.1\n');
    info = await larpMod.inspectLarp(dir, 'NVIDIA');
    assert.equal(info.integrity, 'mismatch');
    assert.equal(info.build.version, '1.9.1');
    assert.ok(info.warnings.some(w => /clancy\.exe mudou/.test(w)));

    // Componentes: D3D12 obrigatório, FSR opcional, DLSS só com NVIDIA.
    assert.deepEqual(clancyMod.clancyComponents(dir, false).map(c => [c.id, c.ok, c.optional]), [['D3D12', false, false], ['FSR', false, true]]);
    assert.deepEqual(clancyMod.clancyComponents(dir, true).map(c => c.id), ['D3D12', 'FSR', 'DLSS']);
    assert.equal(clancyMod.agilityVersion(dir), '1.620.2');
  });

  test('launcher.ini: lido com os padrões do Clancy Launcher; gravado sem perder comentários nem chaves desconhecidas', async () => {
    const dir = makeFakeClancy(tempDir('clancy-ini'));
    let o = clancyMod.readClancyLaunch(dir);
    assert.deepEqual(o, {
      windowMode: 'borderless', screenSize: true, weatherFix: false, rtOmm: true, priority: true, mmcss: true, mods: true,
      evenPacing: false, pipelinesAll: false, metrics: false, audioLock: 'auto', streamBudget: null, fsrVersion: 'newest', extra: '',
    });
    const ini = path.join(dir, 'launcher.ini');
    fs.writeFileSync(ini, '; Clancy launcher settings (written by the Clancy launcher)\r\nlanguage = pt\r\nwindow_mode = borderless\r\nnv_heap = ask\r\n');
    await clancyMod.writeClancyIni(dir, clancyMod.clancyPatchToIni({ windowMode: 'fullscreen', streamBudget: 4000, rtOmm: false, extra: 'CLANCY_FOO=1' }));
    const text = fs.readFileSync(ini, 'utf8');
    assert.match(text, /^; Clancy launcher settings/);
    assert.match(text, /\r\nlanguage = pt\r\n/);
    assert.match(text, /\r\nwindow_mode = fullscreen\r\n/);
    assert.match(text, /\r\nnv_heap = ask\r\n/);
    assert.match(text, /\r\nstream_budget = 4000\r\n/);
    assert.equal((text.match(/window_mode/g) ?? []).length, 1);
    o = clancyMod.readClancyLaunch(dir);
    assert.equal(o.windowMode, 'fullscreen');
    assert.equal(o.streamBudget, 4000);
    assert.equal(o.rtOmm, false);
    assert.equal(o.extra, 'CLANCY_FOO=1');
    // Valores fora do que o Clancy aceita são recusados antes de gravar.
    assert.throws(() => clancyMod.clancyPatchToIni({ streamBudget: 1000 }), /2000 a 16000/);
    assert.throws(() => clancyMod.clancyPatchToIni({ windowMode: 'janela' }), /Valor inválido/);
    assert.throws(() => clancyMod.clancyPatchToIni({ mods: 'sim' }), /Valor inválido/);
    assert.throws(() => clancyMod.clancyPatchToIni({ extra: 'a\nb' }), /Valor inválido/);
    assert.deepEqual(clancyMod.clancyPatchToIni({ streamBudget: null, audioLock: 'off' }), { stream_budget: 'default', audio_lock: 'off' });
  });

  test('comando de abertura igual ao do Clancy Launcher: argumentos, pastas, componentes, escolhas e CLANCY_* do sistema fora', async () => {
    const dir = makeFakeClancy(tempDir('clancy-cmd'));
    const game = tempDir('clancy-game');
    fs.writeFileSync(path.join(game, 'game_scarlett_master.exe'), 'x');
    let c = clancyMod.clancyCommand(dir, game, 'series-x', { PATH: 'C:\\x', CLANCY_EVIL: '1', clancy_lower: '1' }, true, []);
    assert.equal(c.exe, path.join(dir, 'bin', 'clancy.exe'));
    assert.deepEqual(c.args, ['run', path.join(game, 'game_scarlett_master.exe'), '--execute', '--console', 'series-x']);
    assert.equal(c.env.PATH, 'C:\\x');
    assert.equal(c.env.CLANCY_EVIL, undefined);
    assert.equal(c.env.clancy_lower, undefined);
    assert.equal(c.env.CLANCY_GAME_DIR, game);
    assert.equal(c.env.CLANCY_DATA_DIR, path.join(dir, 'data'));
    assert.equal(c.env.CLANCY_CACHE_DIR, path.join(dir, 'cache'));
    assert.equal(c.env.CLANCY_SHADER_REPLACE, path.join(dir, 'bin', 'shader-replace'));
    assert.equal(c.env.CLANCY_SKIP_INTRO, '1');
    assert.equal(c.env.CLANCY_DISPLAY_SIZE, 'host');
    assert.equal(c.env.CLANCY_PRIORITY, 'above_normal');
    assert.equal(c.env.CLANCY_MMCSS, '1');
    for (const k of ['CLANCY_FSR_PATH', 'CLANCY_DLSS_PATH', 'CLANCY_NO_MODS', 'CLANCY_RT_OMM', 'CLANCY_DISPLAY_MODE', 'CLANCY_OWNED']) assert.equal(c.env[k], undefined, k);
    assert.ok(fs.existsSync(path.join(dir, 'data')) && fs.existsSync(path.join(dir, 'cache')));

    // Componentes presentes e escolhas do launcher.ini.
    fs.writeFileSync(path.join(dir, 'bin', 'fsr', 'amd_fidelityfx_loader_dx12.dll'), 'x');
    fs.mkdirSync(path.join(dir, 'bin', 'dlss'));
    fs.writeFileSync(path.join(dir, 'bin', 'dlss', 'nvngx_dlss.dll'), 'x');
    fs.writeFileSync(
      path.join(dir, 'launcher.ini'),
      'window_mode = fullscreen\nstream_budget = 6000\nfsr_version = 3.1\nrt_omm = off\nmods = off\nweather_fix = on\naudio_lock = on\nstore_ultimate = on\nstore_owned = 9ABCDEFGHIJK\ncache_dir = D:\\cache\\\nextra = CLANCY_FOO=1; NOT_CLANCY=2; CLANCY_PRIORITY=high\nframe_rate = 60\n',
    );
    c = clancyMod.clancyCommand(dir, game, 'series-s', {}, false, ['9PLVSSH8849X', '9PN4LLBR8RCH']);
    assert.deepEqual(c.args.slice(3), ['--console', 'series-s', '--stream-budget', '6000']);
    assert.equal(c.env.CLANCY_DISPLAY_MODE, 'fullscreen');
    assert.equal(c.env.CLANCY_FSR_PATH, path.join(dir, 'bin', 'fsr'));
    assert.equal(c.env.CLANCY_FSR_VERSION, '3');
    assert.equal(c.env.CLANCY_DLSS_PATH, path.join(dir, 'bin', 'dlss'));
    assert.equal(c.env.CLANCY_RT_OMM, '0');
    assert.equal(c.env.CLANCY_NO_MODS, '1');
    assert.equal(c.env.CLANCY_WEATHER_FIX, '1');
    assert.equal(c.env.CLANCY_AUDIO_LOCK, '1');
    assert.equal(c.env.CLANCY_SKIP_INTRO, undefined);
    assert.equal(c.env.CLANCY_CACHE_DIR, 'D:\\cache');
    assert.equal(c.env.CLANCY_OWNED, '9PLVSSH8849X,9PN4LLBR8RCH,9ABCDEFGHIJK', 'edições do VIceStation e do launcher.ini, sem repetir');
    assert.equal(c.env.CLANCY_FOO, '1');
    assert.equal(c.env.NOT_CLANCY, undefined);
    assert.equal(c.env.CLANCY_PRIORITY, 'high', 'as extras vêm por último e vencem');
    assert.equal(c.env.CLANCY_FRAME_RATE, undefined, '30/40/60 ficam no menu do jogo');

    // O escolhido nos Ajustes do jogo (settings.ini) não pode ser anulado pelo launcher.ini.
    fs.writeFileSync(path.join(dir, 'launcher.ini'), 'weather_fix = on\nframe_rate = 90\n');
    c = clancyMod.clancyCommand(dir, game, 'series-x', {});
    assert.equal(c.env.CLANCY_WEATHER_FIX, '1');
    assert.equal(c.env.CLANCY_FRAME_RATE, '90');
    await gameSettingsMod.writeGameSettings(dir, { weather_fix: 'off', frame_rate: '60' });
    c = clancyMod.clancyCommand(dir, game, 'series-x', {});
    assert.equal(c.env.CLANCY_WEATHER_FIX, undefined);
    assert.equal(c.env.CLANCY_FRAME_RATE, undefined);

    // O que o Clancy 1.10 passa e o VIceStation não passava (play.rs › environment).
    fs.mkdirSync(path.join(dir, 'bin', 'xess'), { recursive: true });
    for (const f of ['libxess_fg.dll', 'libxell.dll']) fs.writeFileSync(path.join(dir, 'bin', 'xess', f), 'x');
    fs.mkdirSync(path.join(dir, 'bin', 'sdl'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'bin', 'sdl', 'SDL3.dll'), 'x');
    fs.mkdirSync(path.join(dir, 'bin', 'dlss-3.7.20'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'bin', 'dlss-3.7.20', 'nvngx_dlss.dll'), 'x');
    fs.writeFileSync(
      path.join(dir, 'launcher.ini'),
      'frame_generation = xess 3x\nresolution = 2560x1600\nanisotropy = on\namd_texture_distance = on\nsdl_pads = on\ndlss_version = 3.7.20\npipeline_wait = 500\n',
    );
    c = clancyMod.clancyCommand(dir, game, 'series-x', {});
    assert.deepEqual([c.env.CLANCY_XESS_FG, c.env.CLANCY_XESS_PATH], ['3', path.join(dir, 'bin', 'xess')]);
    assert.equal(c.env.CLANCY_RESOLUTION, '2560x1600', 'tamanho fora da lista do jogo');
    assert.deepEqual([c.env.CLANCY_ANISOTROPY, c.env.CLANCY_AMD_TEXTURE_DISTANCE], ['16', '1']);
    assert.equal(c.env.CLANCY_SDL_PATH, path.join(dir, 'bin', 'sdl'));
    assert.deepEqual([c.env.CLANCY_DLSS_PATH, c.env.CLANCY_DLSS_PRESET], [path.join(dir, 'bin', 'dlss-3.7.20'), '0']);
    assert.equal(c.env.CLANCY_PIPELINE_WAIT_MS, '500');
    fs.writeFileSync(path.join(dir, 'launcher.ini'), 'resolution = 1920x1080\n');
    assert.equal(clancyMod.clancyCommand(dir, game, 'series-x', {}).env.CLANCY_RESOLUTION, undefined, 'tamanho da lista: o menu do jogo');
  });

  test('componentes: com o download desligado nos testes, nada é baixado; com tudo presente, nada falta', async () => {
    const dir = makeFakeClancy(tempDir('clancy-rt'));
    const saved = process.env.VICE_STATION_TEST_CLANCY_RUNTIMES;
    process.env.VICE_STATION_TEST_CLANCY_RUNTIMES = 'skip';
    try {
      assert.deepEqual(await clancyMod.installClancyRuntimes(dir, true), []);
    } finally {
      if (saved === undefined) delete process.env.VICE_STATION_TEST_CLANCY_RUNTIMES;
      else process.env.VICE_STATION_TEST_CLANCY_RUNTIMES = saved;
    }
    fs.writeFileSync(path.join(dir, 'bin', 'D3D12', 'D3D12Core.dll'), 'x');
    fs.writeFileSync(path.join(dir, 'bin', 'fsr', 'amd_fidelityfx_loader_dx12.dll'), 'x');
    assert.deepEqual(clancyMod.clancyComponents(dir, false).filter(c => !c.ok), []);
    // Nada faltando: nem chega a consultar a rede.
    assert.deepEqual(await clancyMod.installClancyRuntimes(dir, false), []);
  });

  test('abre o bin\\clancy.exe direto, como o Clancy Launcher: stderr no play.log, stdout no play-out.log', { timeout: 60000 }, async () => {
    const dir = makeFakeClancy(tempDir('clancy-launch'));
    const game = tempDir('clancy-launch-game');
    fs.writeFileSync(path.join(game, 'game_scarlett_master.exe'), 'x');
    // O "clancy.exe" é uma cópia do node: "clancy.exe run ..." roda o script "run" da pasta do Clancy.
    fs.copyFileSync(process.execPath, path.join(dir, 'bin', 'clancy.exe'));
    fs.writeFileSync(
      path.join(dir, 'run'),
      [
        "const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith('CLANCY_')));",
        "console.log('stdout ' + JSON.stringify({ args: process.argv.slice(2), env, cwd: process.cwd() }));",
        "console.error('stderr: clancy fake running');",
        'setTimeout(() => {}, 6500);',
        '',
      ].join('\n'),
    );
    fs.writeFileSync(path.join(dir, 'game-dir.txt'), `${game}\r\n`);
    const saved = process.env.VICE_STATION_TEST_CLANCY_RUNTIMES;
    process.env.VICE_STATION_TEST_CLANCY_RUNTIMES = 'skip';
    try {
      const r = await launcherMod.launch(dir, 'series-s', { skipIntro: true, ownedIds: [] });
      assert.equal(r.ok, true, r.message);
      for (let i = 0; i < 60 && (await launcherMod.getStatus()).running; i++) await new Promise(res => setTimeout(res, 250));
      assert.equal((await launcherMod.getStatus()).running, false);
      const playLog = fs.readFileSync(path.join(dir, 'logs', 'play.log'), 'utf8');
      assert.match(playLog, /^VIceStation: .* clancy\.exe run /);
      assert.match(playLog, /stderr: clancy fake running/);
      assert.doesNotMatch(playLog, /stdout /);
      const out = JSON.parse(fs.readFileSync(path.join(dir, 'logs', 'play-out.log'), 'utf8').trim().replace(/^stdout /, ''));
      assert.deepEqual(out.args, [path.join(game, 'game_scarlett_master.exe'), '--execute', '--console', 'series-s']);
      assert.equal(path.resolve(out.cwd).toLowerCase(), path.resolve(dir).toLowerCase());
      assert.equal(out.env.CLANCY_GAME_DIR, game);
      assert.equal(out.env.CLANCY_SKIP_INTRO, '1');
    } finally {
      if (saved === undefined) delete process.env.VICE_STATION_TEST_CLANCY_RUNTIMES;
      else process.env.VICE_STATION_TEST_CLANCY_RUNTIMES = saved;
    }
  });
});

describe('Clancy: backups por port e versão', () => {
  test('saves: subpasta "Clancy" e nome com Clancy-v1.9.0; legados da raiz continuam; restaurar e apagar acham a subpasta', async () => {
    const clancy = makeFakeClancy(path.join(tempDir('bk-clancy'), 'Clancy'));
    savesAt(clancy);
    const larp = makeFakeLarp(path.join(tempDir('bk-larp'), 'Larp AMD'));
    savesAt(larp, 'save do larp');
    const dir = tempDir('bk-port');
    const a = await backupsMod.createBackup({ dir, larpDir: clancy, larpVersion: '1.9.0', reason: 'manual', containers: 1 });
    const b = await backupsMod.createBackup({ dir, larpDir: larp, larpVersion: '1.3.1', reason: 'manual', containers: 1 });
    assert.match(a.id, /^VIceStation-saves-Clancy-v1\.9\.0-\d{8}-\d{6}-manual$/);
    assert.match(b.id, /^VIceStation-saves-LARP-City-v1\.3\.1-\d{8}-\d{6}-manual$/);
    assert.equal(path.dirname(a.file), path.join(dir, 'Clancy'));
    assert.equal(path.dirname(b.file), path.join(dir, 'LARP City'));
    assert.equal(a.port, 'clancy');
    assert.equal(backupsMod.portTag('vodka-rdna', null), 'Vodka-Continued-AMD');
    assert.equal(backupsMod.portTag('vodka', 'v0.9.9 beta'), 'Vodka-Continued-Nvidia-v0.9.9-beta');

    // Legado (antes da 3.1.0): na raiz, sem port nem versão no nome.
    const legacyId = 'VIceStation-saves-20260101-000000-manual';
    const sidecar = JSON.parse(fs.readFileSync(path.join(dir, 'Clancy', `${a.id}.json`), 'utf8'));
    delete sidecar.port;
    sidecar.id = legacyId;
    fs.copyFileSync(a.file, path.join(dir, `${legacyId}.zip`));
    fs.writeFileSync(path.join(dir, `${legacyId}.json`), JSON.stringify(sidecar), 'utf8');

    const list = await backupsMod.listBackups(dir, false, 'clancy');
    assert.deepEqual(list.backups.map(x => x.port ?? 'legado').sort(), ['clancy', 'legado']);
    assert.ok(list.backups.every(x => x.ok), 'os .zip das subpastas são achados');
    assert.equal((await backupsMod.listBackups(dir, false)).backups.length, 3);

    // Restaurar o do Clancy no Clancy; o do LARP City é recusado aqui.
    fs.writeFileSync(path.join(clancy, 'data', '7952987A', 'saves', 'slot', 'SARC0000'), 'mudou');
    const r = await backupsMod.restoreBackup({ dir, id: a.id, larpDir: clancy, larpVersion: '1.9.0', containers: 1 });
    assert.equal(fs.readFileSync(path.join(clancy, 'data', '7952987A', 'saves', 'slot', 'SARC0000'), 'utf8'), 'meu save');
    assert.match(r.safetyBackup.id, /^VIceStation-saves-Clancy-v1\.9\.0-.*-before-restore$/);
    await assert.rejects(() => backupsMod.restoreBackup({ dir, id: b.id, larpDir: clancy, larpVersion: '1.9.0', containers: 1 }), /outro port/);
    await backupsMod.deleteBackup(dir, a.id);
    assert.ok(!fs.existsSync(a.file));
    await backupsMod.deleteBackup(dir, legacyId);
    assert.ok(!fs.existsSync(path.join(dir, `${legacyId}.zip`)));
    await assert.rejects(() => backupsMod.deleteBackup(dir, '..\\x-manual'), /Backup inválido/);
  });

  test('cópias de versão do Clancy em "Clancy backups", separadas das do LARP City', async () => {
    assert.equal(larpBackups.backupsDirName('clancy'), 'Clancy backups');
    const parent = tempDir('bk-copies');
    const old = makeFakeClancy(path.join(parent, 'Clancy (v1.8.0 anterior)'), { version: '1.8.0' });
    await larpMod.writeClancyBuild(old, '1.8.0');
    fs.writeFileSync(path.join(old, 'launcher.ini'), 'window_mode = fullscreen\n');
    const current = makeFakeClancy(path.join(parent, 'Clancy'));
    await larpMod.writeClancyBuild(current, '1.9.0');
    const slim = await larpBackups.slimPrevious(old, current, 'Clancy');
    assert.equal(path.basename(path.dirname(slim.backup)), 'Clancy backups');
    const list = await larpBackups.listBackups(current);
    assert.deepEqual(list.map(b => [b.port, b.version]), [['clancy', '1.8.0']]);
  });
});

// ---------- github.com do LARP City e do Clancy, locais ----------
let server;
let base;
const files = new Map();
let larpReleases = [];
let clancyReleases = [];
before(async () => {
  files.set('larp-v9.9.9-windows-FULL.zip', makeFakeLarpZip(path.join(tempDir('lz'), 'l.zip'), { vendor: 'NVIDIA', version: '9.9.9' }));
  files.set('Clancy-1.9.0.zip', makeFakeClancyZip(path.join(tempDir('cz'), 'Clancy-1.9.0.zip')));
  files.set('Clancy-1.9.0-linux.zip', Buffer.from('linux'));
  server = http.createServer((req, res) => {
    const url = req.url.split('?')[0];
    if (url.startsWith('/dl/')) {
      const f = files.get(decodeURIComponent(url.split('/').pop()));
      if (!f) return res.writeHead(404).end();
      return res.writeHead(200, { 'Content-Length': f.length }).end(f);
    }
    if (url.startsWith('/larpgh/')) {
      req.url = req.url.slice('/larpgh'.length);
      if (serveGithubWeb(req, res, larpReleases)) return;
    }
    if (url.startsWith('/clancy/')) {
      req.url = req.url.slice('/clancy'.length);
      if (serveGithubWeb(req, res, clancyReleases)) return;
    }
    res.writeHead(404).end();
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
  const asset = name => ({ name, size: files.get(name).length, browser_download_url: `${base}/dl/releases/download/v/${name}`, digest: `sha256:${sha256(files.get(name))}` });
  larpReleases = [{ tag_name: 'v9.9.9', name: 'v9.9.9', draft: false, prerelease: false, published_at: '2026-12-09T00:00:00Z', body: '', assets: [asset('larp-v9.9.9-windows-FULL.zip')] }];
  clancyReleases = [{ tag_name: 'v1.9.0', name: 'Clancy 1.9.0', draft: false, prerelease: false, published_at: '2026-12-12T00:00:00Z', body: 'notes', assets: [asset('Clancy-1.9.0.zip'), asset('Clancy-1.9.0-linux.zip')] }];
});
after(() => server?.close());

describe('Clancy: releases', () => {
  test('páginas do github.com/ka1qux/clancy-larp; só o pacote do Windows; sha256 do GitHub', async () => {
    const saved = { ...process.env };
    Object.assign(process.env, { VICE_STATION_LARP_API: `${base}/larpgh`, VICE_STATION_CLANCY_API: `${base}/clancy` });
    try {
      const r = await releasesMod.fetchReleases(path.join(tempDir('crel'), 'larp-releases.json'));
      assert.equal(r.clancyError, undefined);
      const list = r.releases.filter(x => x.port === 'clancy');
      assert.equal(list.length, 1);
      assert.deepEqual(list[0].assets.map(a => [a.name, a.kind, a.universal, a.port]), [['Clancy-1.9.0.zip', 'FULL', true, 'clancy']]);
      assert.equal(list[0].assets[0].sha256, sha256(files.get('Clancy-1.9.0.zip')));
      assert.equal(list[0].htmlUrl, 'https://github.com/ka1qux/clancy-larp/releases/tag/v1.9.0');
    } finally {
      for (const k of ['VICE_STATION_LARP_API', 'VICE_STATION_CLANCY_API']) {
        if (saved[k] === undefined) delete process.env[k];
        else process.env[k] = saved[k];
      }
    }
  });
});

/** Configuração pronta com uma placa fixa e um LARP City instalado com um save e controles próprios. */
function prepared(name, gpuDetails, extra = {}) {
  const dir = tempDir(name);
  const game = tempDir('game');
  fs.writeFileSync(path.join(game, 'Game_Scarlett_Master.exe'), Buffer.alloc(4096, 1));
  const parent = tempDir('jogos');
  const larpDir = makeFakeLarp(path.join(parent, 'Larp AMD'), { vendor: 'AMD', version: '9.9.9' });
  savesAt(larpDir);
  fs.writeFileSync(path.join(larpDir, 'controls.ini'), 'profile = custom\n');
  fs.writeFileSync(
    path.join(dir, 'settings.json'),
    JSON.stringify({
      schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true,
      gameExePath: path.join(game, 'Game_Scarlett_Master.exe'), larpDir, profile: 'series-x',
      onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '3.0.3' },
      systemInfo: {
        os: 'Windows 11', osName: 'Windows 11', osVersion: '24H2', osBuild: '26100', arch: '64 bits', cpu: 'CPU', cpuName: 'CPU',
        physicalCores: 8, logicalCores: 16, ram: '32 GB', ramGB: 32, gpu: gpuDetails[0].name, gpuDetails, detectedAt: '2026-12-09T00:00:00Z',
      },
      ...extra,
    }),
  );
  return { dir, larpDir };
}

describe('Clancy na interface', { timeout: 300000 }, () => {
  const env = extra => ({ VICE_STATION_LARP_API: `${base}/larpgh`, VICE_STATION_CLANCY_API: `${base}/clancy`, VICE_STATION_TEST_CLANCY_RUNTIMES: 'skip', ...extra });

  test('placa AMD: aviso do Clancy na inicialização (depois do Vodka AMD já visto); "Agora não" não volta', { timeout: 90000 }, async () => {
    const { dir } = prepared('clancy-prompt', [AMD('AMD Radeon RX 9070 XT')], { vodkaRdnaPromptSeen: true });
    const { app, page, errors } = await launch(dir, env());
    try {
      await page.waitForSelector('[data-testid="port-prompt"]');
      await page.waitForSelector('#port-prompt-title:has-text("Clancy")');
      await page.waitForSelector('[data-testid="port-prompt"] [data-testid="port-version-clancy"]:has-text("v1.9.0")');
      assert.equal(await page.locator('[data-testid="port-clancy"] [data-testid="port-newest"]').count(), 1);
      // Tela do CI (1024x768): o aviso, agora com todos os ports, cabe na janela e rola; "Agora não" fica alcançável.
      await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows().find(x => x.isVisible()) ?? BrowserWindow.getAllWindows()[0]; w.unmaximize(); w.setMinimumSize(400, 300); w.setContentSize(1000, 640); });
      await page.click('[data-testid="port-prompt-later"]');
      await page.waitForSelector('[data-testid="port-prompt"]', { state: 'detached' });
      assert.equal(readSettings(dir).clancyPromptSeen, true);
      assert.equal(readSettings(dir).larpPort ?? null, null);
      assert.deepEqual(errors, [], errors.join('\n'));
    } finally {
      await safeClose(app);
    }
  });

  test('instala o Clancy ao lado do LARP City com os saves; Meu jogo e Ajustes do jogo mostram o que é do Clancy', { timeout: 150000 }, async () => {
    const { dir, larpDir } = prepared('clancy-install', [AMD('AMD Radeon RX 9070 XT')], { vodkaRdnaPromptSeen: true, clancyPromptSeen: true });
    const parent = path.dirname(larpDir);
    const { app, page, errors } = await launch(dir, env());
    try {
      await navigate(page, 'updates', 'Atualizações');
      await page.waitForSelector('[data-testid="port-choice"]');
      await page.click('[data-testid="port-clancy"]');
      await page.waitForSelector('[data-testid="port-eyebrow"]:has-text("CLANCY")');
      await page.waitForSelector('[data-testid="latest-version"]:has-text("v1.9.0")');
      await page.waitForSelector('[data-testid="clancy-install-note"]');
      assert.deepEqual(await page.locator('[data-testid="release-item"]').evaluateAll(els => els.map(e => e.getAttribute('data-tag'))), ['v1.9.0']);
      assert.match(await page.locator('[data-testid="release-item"]').innerText(), /Universal/);
      await page.click('[data-testid="start-install"]');
      await page.waitForSelector('[data-testid="install-result"]', { timeout: 60000 });
      assert.match(await page.locator('[data-testid="install-result"]').innerText(), /instalado em/);

      const clancyDir = path.join(parent, 'Clancy');
      const s = readSettings(dir);
      assert.equal(s.larpDir, clancyDir);
      assert.equal(s.larpPort, 'clancy');
      const build = fs.readFileSync(path.join(clancyDir, 'BUILD.txt'), 'utf8');
      assert.match(build, /^Clancy v1\.9\.0 - Windows \(FULL\)/);
      assert.match(build, /Port: clancy/);
      assert.ok(fs.existsSync(path.join(clancyDir, 'bin', 'clancy.exe')));
      assert.equal(fs.readFileSync(path.join(clancyDir, 'data', '7952987A', 'saves', 'slot', 'SARC0000'), 'utf8'), 'meu save');
      assert.ok(!fs.existsSync(path.join(clancyDir, 'controls.ini')), 'controles são de cada port');
      assert.ok(fs.existsSync(path.join(larpDir, 'bin', 'larp.exe')), 'o LARP City ficou intacto');
      assert.deepEqual(fs.readdirSync(parent).sort(), ['Clancy', 'Larp AMD'], 'sem temporários');

      // Meu jogo: universal, sem commit, componentes e o papel do launcher.
      await navigate(page, 'game', 'Meu jogo');
      await page.waitForSelector('[data-testid="larp-card-port"]:has-text("CLANCY")');
      await page.waitForSelector('[data-testid="larp-vendor"]:has-text("Universal")');
      assert.equal(await page.locator('[data-testid="larp-commit"]').count(), 0);
      await page.waitForSelector('[data-testid="port-components"]');
      assert.equal(await page.locator('[data-testid="component-D3D12"]').getAttribute('data-ok'), '0');
      assert.equal(await page.locator('[data-testid="component-DLSS"]').count(), 0, 'DLSS só com NVIDIA');
      await page.waitForSelector('[data-testid="components-install"]');
      await page.waitForSelector('[data-testid="port-launcher-note"]:has-text("launcher do Clancy")');

      // Ajustes do jogo › LARP: as opções do Clancy Launcher, gravadas no launcher.ini.
      await navigate(page, 'gameSettings', 'Ajustes do jogo');
      await gsTab(page, 'larp');
      await page.waitForSelector('[data-testid="clancy-launch-card"]');
      assert.equal(await page.locator('[data-testid="vodka-launch-card"]').count(), 0);
      await page.selectOption('[data-testid="cl-streamBudget"]', '4000');
      await page.waitForSelector('[data-testid="cl-result"]');
      await page.uncheck('[data-testid="cl-mods"]');
      await page.waitForFunction(() => !document.querySelector('[data-testid="cl-mods"]')?.checked);
      await page.waitForFunction(() => !document.querySelector('[data-testid="cl-mods"]')?.disabled);
      const ini = fs.readFileSync(path.join(clancyDir, 'launcher.ini'), 'utf8');
      assert.match(ini, /stream_budget = 4000/);
      assert.match(ini, /mods = off/);

      // Backups: o manual sai com o nome e a versão do Clancy.
      await navigate(page, 'backups', 'Backups');
      await page.click('[data-testid="backup-create"]');
      await page.waitForSelector('[data-testid="backup-port"]:has-text("Clancy v1.9.0")');
      const bdir = path.join(dir, 'backups', 'Clancy');
      assert.ok(fs.readdirSync(bdir).some(f => /^VIceStation-saves-Clancy-v1\.9\.0-.*-manual\.zip$/.test(f)), fs.readdirSync(bdir).join(' '));
      assert.deepEqual(errors, [], errors.join('\n'));
    } finally {
      await safeClose(app);
    }
  });
});
