/**
 * LARP More Better (github.com/larp-more-better/larp-more-better, espelho git.gtahub.st), 3.6.0:
 *  - releases: só o pacote completo do Windows; pasta reconhecida antes do LARP City; integridade pelo bin\BUILD.txt;
 *  - lmb.toml: lido e gravado sem perder o que é do launcher dele; ajustes, opções de abertura e controles;
 *  - abertura pelo "larp-launcher.exe --play", com o log do motor em logs\play.log.err;
 *  - ray tracing num controle só, em todos os ports; port indicado para cada placa;
 *  - de ponta a ponta: instala ao lado do LARP City com os saves, e as telas mostram o que é do port.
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
const load = f => require(path.join(ROOT, 'build', f));
const releasesMod = load('electron/larp-releases.js');
const larpMod = load('electron/larp.js');
const lmbMod = load('electron/lmb.js');
const toml = load('electron/lmb-toml.js');
const gs = load('electron/game-settings.js');
const controls = load('electron/controls.js');
const launcherMod = load('electron/launcher.js');
const symptoms = load('electron/symptoms.js');
const rt = load('shared/raytracing.js');
const catalogs = load('shared/larp/port-settings.js');
const gpu = load('shared/gpu.js');
const versions = load('shared/versions.js');
const { PORTS } = load('shared/types.js');

const card = (vendor, name, vramGB) => ({ name, vendor, vramGB, vramSource: 'registry', driver: '1', deviceId: `PCI\\VEN_${{ NVIDIA: '10DE', AMD: '1002', Intel: '8086' }[vendor]}` });
const RX = card('AMD', 'AMD Radeon RX 9070 XT', 16);
const RTX = card('NVIDIA', 'NVIDIA GeForce RTX 4070', 12);
const GTX16 = card('NVIDIA', 'NVIDIA GeForce GTX 1660 SUPER', 6);
const ARC = card('Intel', 'Intel(R) Arc(TM) A770 Graphics', 8);
const PACKAGE = 'LarpMoreBetter-0.8.1.zip';

/** Um lmb.toml como o launcher dele grava, com chaves que o VIceStation não conhece. */
const TOML = ['# meu comentário', '[meta]', 'setup_done = true', 'schema = 7', '', '[graphics]', 'upscaler = "dlss" # nota', 'fg_multiplier = "2x"', 'chave_nova = [1, 2]', '', '[ui]', 'perf_overlay = "mini"', ''].join('\r\n');

function makeFakeLmb(dir, exe = Buffer.alloc(4096, 5), version = '0.8.1') {
  for (const d of ['bin/D3D12', 'bin/shader-replace', 'bin/mods', 'presets']) fs.mkdirSync(path.join(dir, d), { recursive: true });
  fs.writeFileSync(path.join(dir, 'larp-launcher.exe'), 'launcher');
  fs.writeFileSync(path.join(dir, 'bin', 'larp.exe'), exe);
  fs.writeFileSync(path.join(dir, 'bin', 'larp-znver5.exe'), exe);
  fs.writeFileSync(path.join(dir, 'bin', 'version.json'), JSON.stringify({ version }));
  fs.writeFileSync(path.join(dir, 'bin', 'BUILD.txt'), `version=${version}\nbin/larp.exe.sha256=${sha256(exe).toLowerCase()}\n`);
  fs.writeFileSync(path.join(dir, 'bin', 'D3D12', 'D3D12Core.dll'), 'x');
  return dir;
}

function savesAt(dir) {
  const saves = path.join(dir, 'data', '7952987A', 'saves', 'slot');
  fs.mkdirSync(saves, { recursive: true });
  fs.writeFileSync(path.join(saves, 'SARC0000'), 'meu save');
}

function gameFolder() {
  const game = tempDir('lmb-game');
  fs.writeFileSync(path.join(game, 'game_scarlett_master.exe'), Buffer.alloc(4096, 1));
  return game;
}
const readToml = dir => toml.parseToml(fs.readFileSync(path.join(dir, 'lmb.toml'), 'utf8'));

after(cleanup);

describe('LARP More Better: pacote e pasta', () => {
  test('só o pacote completo conta; o drop-in, o do Linux e os hashes ficam de fora', () => {
    const asset = name => ({ name, size: 10, browser_download_url: `https://x/${name}`, digest: `sha256:${'a'.repeat(64)}` });
    const ok = releasesMod.parseAsset(asset(PACKAGE), 'lmb');
    assert.deepEqual([ok.port, ok.kind, ok.universal], ['lmb', 'FULL', true]);
    for (const n of ['LarpMoreBetter-0.8.1-dropin-from-0.8.0.zip', 'LarpMoreBetter-0.8.1.SHA256SUMS.txt', 'LarpMoreBetter-linux.zip', 'Source code.zip']) assert.equal(releasesMod.parseAsset(asset(n), 'lmb'), null, n);
    const list = releasesMod.parseReleases([{ tag_name: 'v0.8.1', name: 'v0.8.1', draft: false, prerelease: false, published_at: '2026-12-21T00:00:00Z', body: '', html_url: 'u', assets: [asset(PACKAGE)] }], 'lmb');
    for (const v of ['AMD', 'NVIDIA', 'Intel']) assert.equal(versions.pickFull(list, v, false, 'lmb')?.asset.name, PACKAGE, v);
  });

  test('pasta extraída à mão: é o LMB, não o LARP City; versão e integridade do próprio pacote', async () => {
    const dir = makeFakeLmb(path.join(tempDir('lmb-dir'), 'LARP More Better'));
    let info = await larpMod.inspectLarp(dir, 'AMD');
    assert.equal(info.ok, true, info.problems.join(' '));
    assert.deepEqual([info.build.port, info.build.version, info.build.vendor, info.integrity], ['lmb', '0.8.1', null, 'ok']);
    assert.equal(larpMod.larpPaths(dir).playLog, path.join(dir, 'logs', 'play.log.err'));
    assert.deepEqual(larpMod.larpExes(dir).map(f => path.basename(f)), ['larp.exe', 'larp-znver5.exe']);
    fs.writeFileSync(path.join(dir, 'bin', 'larp.exe'), 'trocado');
    info = await larpMod.inspectLarp(dir, 'AMD');
    assert.deepEqual([info.ok, info.integrity], [false, 'mismatch']);
    // O LARP City continua sendo o LARP City.
    const larp = makeFakeLarp(tempDir('lmb-larp'));
    assert.equal(larpMod.larpPaths(larp).port, 'larpcity');
  });
});

describe('LARP More Better: lmb.toml', () => {
  test('muda só o que foi pedido; comentários e chaves desconhecidas ficam', () => {
    const out = toml.applyLmb(TOML, { upscaler: 'fsr', reflex: 'boost', upscaler_sharpening: 'off', frame_generation: 'default', vsync: 'on', rt_local_shadows: 'low' });
    assert.match(out, /^# meu comentário\r$/m);
    assert.match(out, /^upscaler = "fsr" # nota\r$/m);
    assert.match(out, /^chave_nova = \[1, 2\]\r$/m);
    assert.match(out, /^schema = 7\r$/m);
    assert.doesNotMatch(out, /fg_multiplier/);
    const raw = toml.parseToml(out);
    assert.deepEqual([raw['graphics.latency_mode'], raw['graphics.sharpening'], raw['display.vsync'], raw['raw_block.rt_local_shadows']], ['reflex_boost', '0', 'true', 'low']);
    assert.deepEqual(toml.lmbValues(TOML), { upscaler: 'dlss', frame_generation: '2x', perf_overlay: 'mini' });
  });

  test('todas as opções e valores do catálogo vão e voltam', () => {
    for (const def of catalogs.settingsFor('lmb'))
      for (const choice of def.choices) {
        const back = toml.lmbValues(toml.applyLmb(TOML, { [def.key]: choice }))[def.key];
        if (choice === '0' && ['frame_rate', 'hdr_peak_nits', 'first_person_fov'].includes(def.key)) assert.equal(back, undefined);
        else assert.equal(back, choice, `${def.key} = ${choice}`);
      }
  });

  test('ajustes do jogo: sem lmb.toml ele é criado; com ele, fica a cópia anterior', async () => {
    const dir = makeFakeLmb(tempDir('lmb-gs'));
    await gs.writeGameSettings(dir, { upscaler: 'xess' });
    assert.equal(readToml(dir)['graphics.upscaler'], 'xess');
    await gs.writeGameSettings(dir, { upscaler: 'dlss' });
    assert.match(fs.readFileSync(path.join(dir, 'lmb.toml.bak'), 'utf8'), /xess/);
    assert.equal(gs.readGameSettings(dir, null).values.upscaler, 'dlss');
    assert.throws(() => gs.validatePatch({ ray_tracing: 'off' }, 'lmb'), 'opção de outro port');
  });

  test('controles: preset, tecla e opções no lmb.toml, com bindings_rev; nada em controls.ini', async () => {
    const dir = makeFakeLmb(tempDir('lmb-ctl'));
    fs.writeFileSync(path.join(dir, 'lmb.toml'), TOML);
    assert.deepEqual([controls.readControls(dir).profile, controls.readControls(dir).port], ['modern', 'lmb']);
    await controls.writeControls(dir, { profile: 'classic' });
    assert.equal(controls.readControls(dir).profile, 'classic');
    await controls.writeControls(dir, { bindings: { jump: 'J' }, options: { sensitivity: '1.5', invert_y: '1', vehicle_auto_center: '0' } });
    const info = controls.readControls(dir);
    assert.equal(info.profile, 'custom');
    assert.equal(info.bindings.jump, 'J');
    assert.equal(info.bindings.sprint, 'SPACE', 'o resto do Classic fica');
    assert.deepEqual([info.options.sensitivity, info.options.invert_y], ['1.5', '1']);
    const raw = readToml(dir);
    assert.deepEqual([raw['controls.preset'], raw['controls.bindings_rev'], raw['controls.invert_y'], raw['controls.vehicle_auto_center']], ['custom', '2', 'true', 'off']);
    assert.equal(info.options.vehicle_auto_center, '0');
    await controls.writeControls(dir, { profile: 'modern' });
    assert.equal(readToml(dir)['controls.preset'], 'default');
    assert.equal(readToml(dir)['controls.bindings.jump'], undefined);
    assert.equal(readToml(dir)['graphics.chave_nova'], '[1, 2]');
    assert.equal(fs.existsSync(path.join(dir, 'controls.ini')), false);
  });

  test('abertura: upscaler que a placa tem, edições, intro, console e mods', () => {
    const dir = makeFakeLmb(tempDir('lmb-prep'));
    assert.equal(lmbMod.prepareLmbLaunch(dir, { profile: 'series-x', skipIntro: true, ownedIds: [], gpu: RX }).ok, false, 'sem a pasta do jogo');
    lmbMod.configureLmbGameDir(dir, 'C:\\Jogos\\GTA "VI"');
    const r = lmbMod.prepareLmbLaunch(dir, { profile: 'series-s', skipIntro: true, ownedIds: ['9PLVSSH8849X'], gpu: RX });
    assert.deepEqual([r.ok, r.args, path.basename(r.exe)], [true, ['--play'], 'larp-launcher.exe']);
    let raw = readToml(dir);
    assert.equal(raw['meta.game_dir'], 'C:\\Jogos\\GTA "VI"');
    assert.deepEqual([raw['meta.setup_done'], raw['meta.console'], raw['graphics.upscaler'], raw['graphics.movies'], raw['addons.ultimate_edition'], raw['addons.vice_city_pack']], ['true', 'series-s', 'fsr', 'intro', 'false', 'true']);
    // Uma escolha que a placa aceita não é trocada.
    fs.writeFileSync(path.join(dir, 'lmb.toml'), '[graphics]\nupscaler = "xess"\n');
    lmbMod.ensureLmbToml(dir, RX);
    assert.equal(readToml(dir)['graphics.upscaler'], 'xess');
    assert.equal(lmbMod.lmbUpscaler(RTX), 'dlss');
    assert.deepEqual(lmbMod.writeLmbLaunch(dir, { streamBudget: 4000, mods: false }), { streamBudget: 4000, mods: false, amdTuning: false, extra: '' });
    assert.equal(lmbMod.writeLmbLaunch(dir, { streamBudget: null, mods: true }).streamBudget, null);
    assert.throws(() => lmbMod.writeLmbLaunch(dir, { streamBudget: 5 }));
  });

  test('aviso de conquista: o do LMB fica escondido quando o do VIceStation aparece, e volta quando não', () => {
    const dir = makeFakeLmb(tempDir('lmb-toast'));
    lmbMod.configureLmbGameDir(dir, 'C:\\Jogos\\GTA');
    const mark = path.join(dir, lmbMod.LMB_TOASTS_MARK);
    const open = ownToast => assert.equal(lmbMod.prepareLmbLaunch(dir, { profile: 'series-x', skipIntro: true, ownedIds: [], gpu: RX, ownToast }).ok, true);
    // Sem o aviso do VIceStation, nada muda no [achievements] do LMB.
    open(false);
    assert.equal(readToml(dir)['achievements.toasts'], undefined);
    open(true);
    assert.equal(readToml(dir)['achievements.toasts'], 'off');
    assert.equal(readToml(dir)['achievements.enabled'], undefined, 'o registro das conquistas do LMB segue ligado');
    assert.ok(fs.existsSync(mark));
    // Desligado o aviso do VIceStation (ou abertura compatível): o "off" que ele gravou sai.
    open(false);
    assert.equal(readToml(dir)['achievements.toasts'], undefined);
    assert.ok(!fs.existsSync(mark));
    // Um "off" escolhido no launcher do LMB fica, mesmo sem o aviso do VIceStation.
    fs.appendFileSync(path.join(dir, 'lmb.toml'), '\n[achievements]\ntoasts = "off"\nsound = false\n');
    open(true);
    assert.ok(!fs.existsSync(mark), 'já estava "off": nada a marcar');
    open(false);
    assert.deepEqual([readToml(dir)['achievements.toasts'], readToml(dir)['achievements.sound']], ['off', 'false']);
    assert.equal(readToml(dir)['meta.game_dir'], 'C:\\Jogos\\GTA', 'o resto do lmb.toml fica');
  });

  test('abre o larp-launcher.exe --play na pasta do port', { timeout: 60000 }, async () => {
    const dir = makeFakeLmb(tempDir('lmb-launch'));
    // O "larp-launcher.exe" é uma cópia do node, que recusa a opção "--play": serve para conferir o comando e que a
    // falha do launcher chega à mensagem do VIceStation.
    fs.copyFileSync(process.execPath, path.join(dir, 'larp-launcher.exe'));
    assert.equal((await launcherMod.configureGameDir(dir, gameFolder())).ok, true);
    const r = await launcherMod.launch(dir, 'series-x', { skipIntro: true, ownedIds: [], gpu: RX });
    assert.equal(r.ok, false);
    assert.match(r.message, /larp-launcher\.exe.*--play/);
    assert.equal(readToml(dir)['meta.console'], 'series-x');
  });
});

describe('ray tracing e placa, em todos os ports', () => {
  test('cada nível grava só o que o port tem, e é reconhecido depois', () => {
    for (const port of PORTS.filter(p => p !== 'cnf')) { // os ajustes do CNF só existem no menu dele
      const defs = catalogs.settingsByKeyFor(port);
      for (const level of rt.RT_LEVELS) {
        const patch = rt.rtPatch(port, level);
        assert.ok(Object.keys(patch).length >= 2, port);
        for (const [k, v] of Object.entries(patch)) assert.ok(v === 'default' || defs[k].choices.includes(v), `${port} ${k}=${v}`);
        const values = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== 'default'));
        assert.equal(rt.rtLevel(port, values), level, `${port} ${level}`);
      }
      assert.equal(rt.rtLevel(port, { rt_local_shadows: 'ultra', ray_tracing: 'off' }), null, port);
      assert.equal(rt.safePatch(port).frame_generation, 'off', port);
    }
    assert.deepEqual(rt.rtPatch('bogdy', 'off'), { ray_tracing: 'off', host_ray_tracing: 'off' });
    assert.deepEqual(PORTS.filter(rt.rtTurnsOff), ['bogdy']);
  });

  test('sintomas: ray tracing vem primeiro quando o jogo fecha; aplicado, aparece como feito', () => {
    const ctx = { port: 'bogdy', values: {}, profile: 'series-x', viceMenu: true, gpuHighPerformance: null };
    const closes = symptoms.symptomHelp(ctx).find(s => s.id === 'closes');
    assert.deepEqual(closes.actions.slice(0, 2).map(a => [a.id, a.done]), [['rt-off', false], ['safe-graphics', false]]);
    assert.match(closes.actions[0].label, /Desligar o ray tracing/);
    assert.match(symptoms.symptomHelp({ ...ctx, port: 'vodka' })[0].actions[0].label, /mínimo/);
    assert.equal(symptoms.symptomHelp({ ...ctx, values: rt.safePatch('bogdy') })[0].actions[1].done, true);
  });

  test('port indicado: Radeon, RTX, GTX 16, Arc e placa sem suporte', () => {
    assert.deepEqual([RX, RTX, GTX16, ARC].map(g => gpu.bestPort([g])?.port), ['vodka-rdna', 'darner', 'clancy', 'larpcity']);
    assert.equal(gpu.bestPort([card('NVIDIA', 'NVIDIA GeForce GTX 1080', 8)]), null);
    for (const g of [RX, RTX, GTX16, ARC]) assert.ok(gpu.availablePorts([g]).includes(gpu.bestPort([g]).port), g.name);
    assert.deepEqual([RX, RTX, ARC, GTX16].map(g => gpu.canUseLmb([g])), [true, true, true, false]);
  });
});

const files = new Map();
let server;
let base;
let larpReleases = [];
let lmbReleases = [];
before(async () => {
  files.set('larp-v9.9.9-windows-FULL.zip', makeFakeLarpZip(path.join(tempDir('lz'), 'l.zip'), { vendor: 'NVIDIA', version: '9.9.9' }));
  const zip = path.join(tempDir('lmbz'), PACKAGE);
  execFileSync(path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe'), ['-a', '-cf', zip, '-C', makeFakeLmb(tempDir('lmbw')), '.']);
  files.set(PACKAGE, fs.readFileSync(zip));
  server = http.createServer((req, res) => {
    const url = req.url.split('?')[0];
    if (url.startsWith('/dl/')) {
      const f = files.get(decodeURIComponent(url.split('/').pop()));
      return f ? res.writeHead(200, { 'Content-Length': f.length }).end(f) : res.writeHead(404).end();
    }
    for (const [prefix, list] of [['/larpgh', larpReleases], ['/lmbgh', lmbReleases]])
      if (url.startsWith(`${prefix}/`)) {
        req.url = req.url.slice(prefix.length);
        if (serveGithubWeb(req, res, list)) return;
      }
    res.writeHead(404).end();
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
  const asset = name => ({ name, size: files.get(name).length, browser_download_url: `${base}/dl/releases/download/v/${name}`, digest: `sha256:${sha256(files.get(name))}` });
  larpReleases = [{ tag_name: 'v9.9.9', name: 'v9.9.9', draft: false, prerelease: false, published_at: '2026-12-09T00:00:00Z', body: '', assets: [asset('larp-v9.9.9-windows-FULL.zip')] }];
  lmbReleases = [{ tag_name: 'v0.8.1', name: 'v0.8.1', draft: false, prerelease: false, published_at: '2026-12-21T00:00:00Z', body: '', assets: [asset(PACKAGE)] }];
});
after(() => server?.close());

describe('LARP More Better na interface', { timeout: 200000 }, () => {
  test('instala ao lado do LARP City com os saves; ray tracing em Meu jogo e no Diagnóstico', { timeout: 180000 }, async () => {
    const parent = tempDir('jogos');
    const larpDir = makeFakeLarp(path.join(parent, 'Larp AMD'), { vendor: 'AMD', version: '9.9.9' });
    savesAt(larpDir);
    const dir = tempDir('lmb-install');
    fs.writeFileSync(
      path.join(dir, 'settings.json'),
      JSON.stringify({
        schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true,
        gameExePath: path.join(gameFolder(), 'game_scarlett_master.exe'), larpDir, profile: 'series-x',
        portPromptSeen: true, vodkaRdnaPromptSeen: true, clancyPromptSeen: true, bogdyPromptSeen: true, lmbPromptSeen: true, suspectPromptSeen: true, tequilaPromptSeen: true, mandyPromptSeen: true, darnerPromptSeen: true,
        onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '3.1.0' },
        systemInfo: {
          os: 'Windows 11', osName: 'Windows 11', osVersion: '24H2', osBuild: '26100', arch: '64 bits', cpu: 'CPU', cpuName: 'CPU',
          physicalCores: 8, logicalCores: 16, ram: '32 GB', ramGB: 32, gpu: RX.name, gpuDetails: [RX], detectedAt: '2026-12-09T00:00:00Z',
        },
      }),
    );
    const { app, page, errors } = await launch(dir, { VICE_STATION_LARP_API: `${base}/larpgh`, VICE_STATION_LMB_API: `${base}/lmbgh` });
    try {
      await page.waitForSelector('[data-testid="dash-port-name"]:has-text("LARP City")');
      await navigate(page, 'updates', 'Atualizações');
      await page.waitForSelector('[data-testid="port-why"]:has-text("Vodka Continued AMD")');
      assert.match(await page.locator('[data-testid="port-why"]').innerText(), /PortWatch/);
      await page.click('[data-testid="port-lmb"]');
      await page.waitForSelector('[data-testid="latest-version"]:has-text("v0.8.1")');
      await page.waitForSelector('[data-testid="lmb-install-note"]');
      await page.click('[data-testid="start-install"]');
      await page.waitForSelector('[data-testid="install-result"]', { timeout: 60000 });
      const lmbDir = path.join(parent, 'LARP More Better');
      assert.equal(readSettings(dir).larpDir, lmbDir, await page.locator('[data-testid="install-result"]').innerText());
      assert.equal(readSettings(dir).larpPort, 'lmb');
      assert.match(fs.readFileSync(path.join(lmbDir, 'BUILD.txt'), 'utf8'), /Port: lmb/);
      assert.equal(fs.readFileSync(path.join(lmbDir, 'data', '7952987A', 'saves', 'slot', 'SARC0000'), 'utf8'), 'meu save');
      assert.equal(readToml(lmbDir)['graphics.upscaler'], 'fsr');
      assert.equal(readToml(lmbDir)['meta.game_dir'], path.dirname(readSettings(dir).gameExePath));

      // O nome do port em uso, e não "LARP City".
      await navigate(page, 'overview', 'Visão geral');
      await page.waitForSelector('[data-testid="dash-port-name"]:has-text("LARP More Better")');

      await navigate(page, 'game', 'Meu jogo');
      await page.waitForSelector('[data-testid="larp-card-port"]:has-text("LARP MORE BETTER")');
      await page.waitForSelector('[data-testid="quick-rt"][data-level="full"]');
      await page.click('[data-testid="quick-rt-off"]');
      await page.waitForSelector('[data-testid="quick-rt"][data-level="off"]');
      await page.waitForSelector('[data-testid="quick-result"].ok');
      assert.equal(readToml(lmbDir)['raw_block.rt_directional_shadows'], 'low');
      await page.click('[data-testid="quick-rt-full"]');
      await page.waitForSelector('[data-testid="quick-rt"][data-level="full"]');
      await page.waitForSelector('[data-testid="quick-result"].ok');
      assert.equal(readToml(lmbDir)['raw_block.rt_directional_shadows'], undefined);
      await page.selectOption('[data-testid="quick-frame_generation"]', '2x');
      await page.waitForSelector('[data-testid="quick-result"].ok');
      assert.equal(readToml(lmbDir)['graphics.fg_multiplier'], '2x');

      await page.click('[data-testid="quick-all"]');
      await gsTab(page, 'graphics');
      await page.waitForSelector('[data-testid="gs-rt_ultra"]:has-text("Qualidade extra")');
      await gsTab(page, 'larp');
      await page.waitForSelector('[data-testid="bogdy-launch-card"]:has-text("LARP More Better")');
      assert.equal(await page.locator('[data-testid="bg-amdTuning"]').count(), 0);

      await navigate(page, 'controls', 'Controles');
      await page.waitForSelector('[data-testid="controls-page"]:has-text("lmb.toml")');
      assert.equal(await page.locator('[data-testid="ctl-tab-dualsense"]').count(), 0);

      await navigate(page, 'troubleshoot', 'Diagnóstico');
      await page.click('[data-testid="ts-symptom-closes"]');
      await page.click('[data-testid="ts-first"] [data-testid="ts-action-rt-off"]');
      await page.waitForSelector('[data-testid="ts-result"].ok');
      assert.equal(readToml(lmbDir)['raw_block.rt_local_shadows'], 'low');
      // Aplicado: a próxima sugestão passa para o destaque.
      await page.waitForSelector('[data-testid="ts-first"] [data-testid="ts-action-safe-graphics"]');
      assert.deepEqual(errors, [], errors.join('\n'));
    } finally {
      await safeClose(app);
    }
  });
});
