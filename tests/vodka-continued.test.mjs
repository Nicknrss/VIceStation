/**
 * Vodka Continued no lugar do VODKA:
 *  - migração: a pasta do VODKA antigo segue reconhecida e recebe o Continued por cima, com saves, cache e componentes;
 *  - uma pasta sem BUILD.txt vira a variante da placa (o pacote é um só);
 *  - abertura: resolução automática pelo monitor, renderer nativo, variáveis extras e o que só o Continued entende;
 *  - componentes opcionais e MFG Unlocker antigo; bindings.ini com as regras e as ações novas; telas.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { createRequire } from 'node:module';
import { ROOT, cleanup, gsTab, launch, makeFakeVodka, makeFakeVodkaZip, navigate, safeClose, sha256, tempDir } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const load = f => require(path.join(ROOT, 'build', f));
const larp = load('electron/larp.js');
const vodka = load('electron/vodka.js');
const vb = load('electron/vodka-bindings.js');
const controls = load('electron/controls.js');
const install = load('electron/larp-install.js');
const backups = load('electron/backups.js');
const diagnose = load('electron/diagnose.js');
const { autoResolution } = load('shared/vodka/launch.js');
const { modeBlock } = load('shared/render-mode.js');

after(cleanup);

const RTX30 = { vendor: 'NVIDIA', name: 'NVIDIA GeForce RTX 3070' };
const RX = { vendor: 'AMD', name: 'AMD Radeon RX 9070 XT' };
const settingsIni = dir => path.join(dir, 'data', '7952987A', 'settings.ini');
function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}
function pair(name, launchOptions, extra = {}) {
  const dir = makeFakeVodka(tempDir(name));
  const game = tempDir(`${name}-jogo`);
  write(path.join(game, 'game_scarlett_master.exe'), 'MZ');
  if (launchOptions) write(path.join(dir, 'launcher-config.json'), JSON.stringify({ launch: launchOptions, ...extra }));
  return { dir, game };
}

describe('do VODKA antigo para o Vodka Continued', () => {
  test('a pasta antiga segue reconhecida; a atualização entra no lugar com saves, cache, componentes e ajustes', { timeout: 120000 }, async () => {
    const parent = tempDir('migra');
    const old = makeFakeVodka(path.join(parent, 'Vodka AMD'), { version: '0.9.1', old: true });
    write(path.join(old, 'BUILD.txt'), `Vodka AMD v0.9.1 - Windows AMD (FULL)\r\nPort: vodka-rdna\r\nvodka.exe SHA-256: ${sha256(fs.readFileSync(path.join(old, 'vodka.exe'))).toUpperCase()}\r\n`);
    assert.equal(larp.portOf(old), 'vodka-rdna');
    const before = await larp.inspectLarp(old, 'AMD');
    assert.deepEqual([before.ok, before.build.version, before.integrity, before.build.title], [true, '0.9.1', 'ok', 'Vodka AMD v0.9.1 - Windows AMD (FULL)']);
    assert.equal(path.basename(larp.larpPaths(old).larpExe), 'vodka.exe');
    assert.equal(larp.larpPaths(old).continued, false);

    write(path.join(old, 'data', '7952987A', 'saves', 'slot', 'SARC0000'), 'meu save');
    fs.mkdirSync(path.join(old, 'data', '7952987A', 'storage'), { recursive: true });
    write(settingsIni(old), '[picture]\nupscaler = fsr\n');
    write(path.join(old, 'cache', 'x.bin'), 'cache');
    write(path.join(old, 'fsr', 'amd_fidelityfx_loader_dx12.dll'), 'fsr baixado');
    write(path.join(old, 'launcher-config.json'), JSON.stringify({ launch: { perfOverlay: true, rainFix: false, dlssPreset: 'a' } }));
    const zip = makeFakeVodkaZip(path.join(tempDir('migra-zip'), 'vodka-continued-win64.zip'));
    const server = http.createServer((_q, res) => res.writeHead(200, { 'Content-Length': zip.length }).end(zip));
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    try {
      const url = `http://127.0.0.1:${server.address().port}/vodka-continued-win64.zip`;
      const r = await install.installLarp({
        asset: { name: 'vodka-continued-win64.zip', size: zip.length, url, sha256: sha256(zip), variant: 'AMD', kind: 'FULL', port: 'vodka-rdna' },
        version: 'v1.1.2', parentDir: parent, targetDir: old, migrateFrom: old, migrateMode: 'full', detectedVendor: 'AMD', nvidia: false, onProgress: () => {},
      });
      assert.equal(r.ok, true, r.message);
    } finally {
      server.close();
    }
    assert.equal(larp.larpPaths(old).continued, true);
    assert.ok(!fs.existsSync(path.join(old, 'vodka.exe')), 'o executável antigo não fica');
    const now = await larp.inspectLarp(old, 'AMD');
    assert.deepEqual([now.ok, now.build.version, now.build.port, now.integrity], [true, '1.1.2', 'vodka-rdna', 'ok']);
    assert.match(now.build.title, /^Vodka Continued AMD v1\.1\.2/);
    assert.equal(fs.readFileSync(path.join(old, 'data', '7952987A', 'saves', 'slot', 'SARC0000'), 'utf8'), 'meu save');
    assert.ok(fs.existsSync(path.join(old, 'cache', 'x.bin')));
    const ini = fs.readFileSync(settingsIni(old), 'utf8');
    assert.match(ini, /upscaler = fsr/);
    assert.match(ini, /perf_overlay = full/, 'o painel ligado no launcher antigo vai para o settings.ini');
    const cfg = JSON.parse(fs.readFileSync(path.join(old, 'launcher-config.json'), 'utf8'));
    assert.equal(cfg.paths.larpExe, path.join(old, 'vodka-continued.exe'));
    assert.ok(!('perfOverlay' in cfg.launch));
    const launchOptions = vb.readLaunchOptions(old);
    assert.equal(launchOptions.rainFix, true, 'o false do VODKA antigo era só o padrão dele');
    assert.equal(launchOptions.dlssPreset, 'default', 'valor que o Continued não aceita');
  });

  test('pasta sem BUILD.txt: a variante é a da placa', async () => {
    const dir = makeFakeVodka(tempDir('vc-manual'));
    assert.equal((await larp.inspectLarp(dir, 'AMD')).build.port, 'vodka-rdna');
    assert.equal((await larp.inspectLarp(dir, 'NVIDIA')).build.port, 'vodka');
    // Adotada numa placa AMD: a pasta passa a dizer isso sozinha (abertura, componentes e ajustes usam o portOf).
    assert.equal(larp.portOf(dir), 'vodka');
    await larp.adoptVodkaBuild(await larp.inspectLarp(dir, 'AMD'));
    assert.equal(larp.portOf(dir), 'vodka-rdna');
    assert.deepEqual(vodka.missingRuntimes(dir), ['D3D12', 'FSR', 'SDL3']);
    assert.equal((await larp.inspectLarp(dir, 'AMD')).integrity, 'ok');
  });

  test('backups de saves das pastas com o nome antigo continuam na lista', async () => {
    const dir = tempDir('bk-old');
    const file = path.join(backups.portBackupDir(dir, 'vodka-rdna'), '..', 'Vodka AMD', 'a.zip');
    assert.equal(path.basename(backups.portBackupDir(dir, 'vodka-rdna')), 'Vodka Continued AMD');
    const port = makeFakeVodka(path.join(tempDir('bk-port'), 'Vodka AMD'));
    write(path.join(port, 'data', '7952987A', 'saves', 'slot', 'S'), 'x');
    const b = await backups.createBackup({ dir, larpDir: port, larpVersion: '1.1.2', reason: 'manual', containers: 1 });
    // Como a 3.6.1 deixava: o mesmo backup na subpasta "Vodka AMD".
    const from = path.dirname(b.file ?? path.join(dir, 'Vodka Continued AMD', b.id));
    fs.renameSync(from, path.dirname(file));
    assert.equal((await backups.listBackups(dir, false, 'vodka-rdna')).backups.length, 1);
  });
});

describe('abertura do Vodka Continued', () => {
  test('resolução automática pelo monitor, como no launcher', () => {
    for (const [w, h, s, x] of [[3840, 2400, '1920x1200', '3840x2400'], [3840, 2160, '2560x1440', '3840x2160'], [3440, 1440, '2560x1440', '3440x1440'], [2880, 1800, '1920x1200', '2560x1600'], [3840, 1080, '1920x1080', '1920x1080'], [1600, 900, '1280x720', '1280x720']]) {
      assert.equal(autoResolution('series-s', { width: w, height: h }), s, `${w}x${h} S`);
      assert.equal(autoResolution('series-x', { width: w, height: h }), x, `${w}x${h} X`);
    }
    const { dir, game } = pair('vc-res', { ultrawide: true });
    const run = (display, env = {}) => vodka.vodkaCommand(dir, game, 'series-x', env, true, [], RX, false, display).env;
    assert.equal(run({ width: 3440, height: 1440 }).LARP_ULTRAWIDE, '1');
    assert.equal(run({ width: 3440, height: 1440 }).LARP_RESOLUTION, undefined, 'com ultrawide é ele quem escolhe');
    write(settingsIni(dir), '[picture]\nresolution = 1920x1080\nupscaler = fsr\nsync_interval = 1\n');
    const env = run({ width: 2560, height: 1440 });
    assert.equal(env.LARP_RESOLUTION, '1920x1080');
    assert.equal(env.LARP_ULTRAWIDE, '0', 'resolução escolhida desliga o ultrawide');
    assert.equal(env.LARP_VSYNC, '1');
    assert.equal(env.LARP_UPSCALER, undefined, 'o jogo lê o settings.ini sozinho: o F10 continua livre');
    fs.rmSync(settingsIni(dir));
    write(path.join(dir, 'launcher-config.json'), '{}');
    assert.equal(run({ width: 2560, height: 1440 }).LARP_RESOLUTION, '2560x1440');
  });

  test('opções novas, bindings.ini criado e variáveis extras por último', () => {
    const { dir, game } = pair('vc-env', { resizableBar: false, noLetterbox: true, steadierSound: true, rrPreset: 'E', customEnv: 'LARP_FOO=1; larp_bar = dois' });
    const { env, exe } = vodka.vodkaCommand(dir, game, 'series-x', { LARP_AUDIO_BUFFER_MS: '80', LARP_RR_PRESET: 'D' }, true, [], RTX30);
    assert.equal(path.basename(exe), 'vodka-continued.exe');
    assert.deepEqual([env.LARP_RESIZABLE_BAR, env.LARP_NO_LETTERBOX, env.LARP_AUDIO_BUFFER_MS, env.LARP_AUDIO_MMCSS, env.LARP_RR_PRESET, env.LARP_RAIN_FIX], ['off', '1', '80', '1', 'E', '1']);
    assert.deepEqual([env.LARP_FOO, env.LARP_BAR], ['1', 'dois']);
    assert.equal(env.LARP_PERF_OVERLAY, undefined);
    assert.equal(env.LARP_MNK_BINDINGS, path.join(game, 'bindings.ini'));
    assert.match(fs.readFileSync(env.LARP_MNK_BINDINGS, 'utf8'), /AutoPadLayout = 1/);
    assert.equal(vodka.vodkaCommand(dir, game, 'series-x', {}, true, [], RX).env.LARP_RR_PRESET, undefined, 'fora da NVIDIA não vai');
    assert.deepEqual(vodka.parseCustomEnv(''), { vars: [] });
    assert.equal(vodka.parseCustomEnv('LARP_VSYNC=1').error, 'managed');
    assert.equal(vodka.parseCustomEnv('PATH=x').error, 'format');
    assert.equal(vodka.parseCustomEnv('LARP_A=').error, 'format');
    assert.equal(vodka.parseCustomEnv('LARP_A=1;LARP_A=2').error, 'repeated');
  });

  test('renderer nativo: outro programa, mesmo ambiente; onde não roda', () => {
    const { dir, game } = pair('vc-native', { renderer: 'native', streamBudget: 2048 });
    const { exe, args, env } = vodka.vodkaCommand(dir, game, 'series-s', {}, true, [], RTX30);
    assert.equal(exe, path.join(dir, 'native', 'vodka-native.exe'));
    assert.deepEqual(args, ['play', game, '--hosted', '--nvidia']);
    assert.deepEqual([env.LARP_CONSOLE, env.LARP_STREAM_BUDGET_MB, env.VODKA_NATIVE_ROOT], ['series-s', '2048', path.join(dir, 'cache', 'native')]);
    assert.equal(modeBlock('vodka-rdna', 'native', { name: 'AMD Radeon RX 6800 XT' }, 26100), 'gpu');
    assert.equal(modeBlock('vodka-rdna', 'native', { name: 'AMD Radeon RX 9070 XT' }, 18363), 'windows');
    assert.equal(modeBlock('vodka-rdna', 'native', { name: 'AMD Radeon RX 9070 XT' }, 26300), null);
  });

  test('MFG Unlocker: RTX 30 só com a geração de quadros DLSS; o menu dele não abre sozinho', () => {
    const { dir, game } = pair('vc-mfg', {});
    write(path.join(dir, 'mfg', 'MFGUnlocker.dll'), 'x');
    write(path.join(dir, 'streamline', 'sl.interposer.dll'), 'x');
    const run = () => vodka.vodkaCommand(dir, game, 'series-x', {}, true, [], RTX30).env.LARP_MFG_UNLOCKER;
    assert.equal(run(), undefined);
    write(settingsIni(dir), '[picture]\nupscaler = dlss\nframe_generation = 2x\nframe_generator = dlss\n');
    write(path.join(dir, 'RTX40MFG-UI.ini'), '[Overlay]\r\nScale=2\r\n[Outro]\r\nA=1\r\n');
    assert.equal(run(), path.join(dir, 'mfg', 'MFGUnlocker.dll'));
    assert.equal(fs.readFileSync(path.join(dir, 'RTX40MFG-UI.ini'), 'utf8'), '[Overlay]\r\nScale=2\r\nFirstLaunchMenuShown=1\r\n[Outro]\r\nA=1\r\n');
    assert.equal(vodka.mfgMenuSeen('[Overlay]\r\nFirstLaunchMenuShown=1\r\n'), null);
    assert.equal(vodka.mfgMenuSeen(''), '[Overlay]\r\nFirstLaunchMenuShown=1\r\n');
  });

  test('componentes opcionais: baixados quando a opção deles está ligada', { timeout: 60000 }, async () => {
    const { dir } = pair('vc-opt', {});
    assert.deepEqual(vodka.wantedOptional(dir), []);
    write(settingsIni(dir), '[picture]\nray_reconstruction = on\nupscaler = xess\n');
    assert.deepEqual(vodka.wantedOptional(dir), ['XeSS', 'DLSSRR']);
    await vodka.installOptional(dir);
    assert.ok(fs.existsSync(path.join(dir, 'dlss', 'nvngx_dlssd.dll')));
    assert.ok(fs.existsSync(path.join(dir, 'xess', 'libxess.dll')));
    assert.ok(vodka.vodkaComponents(dir).some(c => c.id === 'DLSSRR' && c.ok && c.optional));
  });

  test('Diagnóstico: os shaders do pacote novo são legítimos', () => {
    const dir = tempDir('vc-shaders');
    for (const ext of ['dxil', 'views', 'interface', 'cbvs', 'srvs', 'tsrvs', 'tuavs']) write(path.join(dir, `0123456789abcdef.compute.${ext}`), 'x');
    fs.mkdirSync(path.join(dir, 'nvidia-od'));
    const audit = diagnose.auditForeignShaders(dir);
    assert.deepEqual([audit.legit, audit.foreign], [7, []]);
    assert.equal(diagnose.isVodkaExe('C:\\x\\vodka-continued.exe'), true);
    assert.equal(diagnose.isVodkaExe('C:\\x\\vodka.exe'), true);
  });
});

describe('controles do Vodka Continued (bindings.ini)', () => {
  test('regras do launcher: nomes de tecla, nomes antigos, o que falta e AutoPadLayout', () => {
    const s = vb.parseVodkaBindings('MoveUp = w\nquick_throw = semicolon\nHeadlights = H\nHeadlights = J\nAircraftPitchUp = LCONTROL, 0x4e\nPrompts = dualsense\nVehicleAutoCenter = never\nGasFallMs = 200 # meu\nGasRiseMs = 700\n', true);
    assert.deepEqual(s.keys.MoveUp, ['W']);
    assert.deepEqual(s.keys.MoveDown, [], 'lacuna de propósito: só as ações novas ganham o padrão');
    assert.deepEqual(s.keys.QuickThrow, ['0xBA']);
    assert.deepEqual(s.keys.Headlights, ['J'], 'ação de uma tecla: vale a última linha');
    assert.deepEqual(s.keys.AircraftPitchBack, ['LCtrl', '0x4E']);
    assert.deepEqual(s.keys.AircraftPitchForward, [], 'com um dos dois definido, o outro não é preenchido');
    assert.deepEqual(s.keys.Horn, [], 'N já está em uso');
    assert.deepEqual([s.prompts, s.vehicleAutoCenter, s.gasRiseMs, s.sensitivity, s.autoPadLayout], ['playstation', 'off', 700, 0.045, false]);
    const out = vb.formatVodkaBindings(s);
    assert.match(out, /GasFallMs = 200 # meu/, 'linha que o VIceStation não edita fica como estava');
    assert.match(out, /Nitro = none/);
    assert.match(out, /AutoPadLayout = 0/);
    assert.equal(vb.formatVodkaBindings(vb.parseVodkaBindings(out, true)), out, 'ida e volta estável');
    assert.equal(vb.parseVodkaBindings(vb.formatVodkaBindings(vb.defaultVodkaBindings(true)).replace(/AutoPadLayout.*\r\n/, ''), true).autoPadLayout, true);
    assert.equal(vb.normalizeVodkaKey('0xFF'), null);
    assert.equal(vb.normalizeVodkaKey('NUMADD'), '0x6B');
  });

  test('ações e opções novas só no Continued; o VODKA antigo fica como era', async () => {
    const { dir, game } = pair('vc-ctl', {});
    write(path.join(dir, 'game-dir.txt'), game);
    const info = controls.readControls(dir);
    assert.equal(info.extended, true);
    assert.equal(info.bindings.Nitro, 'none');
    const patch = { bindings: { Nitro: 'MINUS', AircraftRollLeft: 'J, K' }, options: { gas_rise_ms: '700', aircraft_bumper_yaw: '1', sprint_mode: 'holda' } };
    await controls.writeControls(dir, controls.validateControlsPatch(patch, 'vodka', true));
    const text = fs.readFileSync(path.join(game, 'bindings.ini'), 'utf8');
    for (const re of [/Nitro = 0xBD/, /AircraftRollLeft = J, K/, /GasRiseMs = 700/, /AircraftBumperYaw = 1/, /SprintMode = holda/]) assert.match(text, re);
    assert.throws(() => controls.validateControlsPatch({ options: { gas_rise_ms: '9000' } }, 'vodka', true), /Valor inválido/);
    assert.throws(() => controls.validateControlsPatch({ bindings: { Nitro: 'TeclaQueNaoExiste' } }, 'vodka', true), /Tecla inválida/);
    assert.throws(() => controls.validateControlsPatch({ bindings: { Nitro: 'N' } }, 'vodka'), /Ação desconhecida/);
    const old = makeFakeVodka(tempDir('vc-ctl-old'), { old: true });
    const oldInfo = controls.readControls(old);
    assert.equal(oldInfo.extended, false);
    assert.ok(!('Nitro' in oldInfo.bindings) && !('gas_rise_ms' in oldInfo.options));
  });
});

describe('telas do Vodka Continued', () => {
  test('ajustes do controle em grupos, opções de abertura e controles novos', { timeout: 120000 }, async () => {
    const { dir, game } = pair('vc-ui', {});
    write(path.join(dir, 'game-dir.txt'), game);
    write(path.join(dir, 'BUILD.txt'), larp.vodkaBuildTxt('1.1.2', sha256(fs.readFileSync(path.join(dir, 'vodka-continued.exe'))), 'vodka-rdna'));
    const userData = tempDir('ud-vc-ui');
    write(path.join(userData, 'settings.json'), JSON.stringify({
      schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true,
      gameExePath: path.join(game, 'game_scarlett_master.exe'), larpDir: dir, larpPort: 'vodka-rdna', profile: 'series-x',
      portPromptSeen: true, vodkaRdnaPromptSeen: true, clancyPromptSeen: true, bogdyPromptSeen: true, lmbPromptSeen: true, suspectPromptSeen: true, tequilaPromptSeen: true, mandyPromptSeen: true, darnerPromptSeen: true,
      onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '1.0.0' },
    }));
    const { app, page, errors } = await launch(userData, { VICE_STATION_LARP_API: 'http://127.0.0.1:9' });
    try {
      await navigate(page, 'gameSettings', 'Ajustes do jogo');
      await gsTab(page, 'pad');
      await page.waitForSelector('[data-testid="gs-controller_light_bar"]');
      assert.equal(await page.locator('[data-testid="gs-controller_remap_cross"]').count(), 0);
      await page.click('[data-testid="gs-pad-drive"]');
      assert.match(await page.locator('[data-testid="gs-controller_remap_drive_cross"]').innerText(), /✕ \/ A · Dirigindo/);
      await gsTab(page, 'larp');
      await page.waitForSelector('[data-testid="vl-rebar"]');
      assert.equal(await page.locator('[data-testid="vl-old"]').count(), 0);
      await page.uncheck('[data-testid="vl-rebar"]');
      await page.waitForSelector('[data-testid="vl-result"].ok');
      await page.fill('[data-testid="vl-custom-env"]', 'LARP_VSYNC=1');
      await page.locator('[data-testid="vl-custom-env"]').blur();
      await page.waitForSelector('[data-testid="vl-result"].error:has-text("LARP_VSYNC")');
      const cfg = JSON.parse(fs.readFileSync(path.join(dir, 'launcher-config.json'), 'utf8'));
      assert.equal(cfg.launch.resizableBar, false);
      assert.equal(cfg.launch.customEnv, undefined);
      assert.equal(await page.locator('[data-testid="vl-int8"]').count(), 0, 'DLSS não aparece na AMD');
      await navigate(page, 'controls', 'Controles');
      await page.selectOption('[data-testid="ctl-gas-ramp"]', '700');
      await page.waitForSelector('[data-testid="ctl-result"].ok');
      assert.match(fs.readFileSync(path.join(game, 'bindings.ini'), 'utf8'), /GasRiseMs = 700/);
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });
});
