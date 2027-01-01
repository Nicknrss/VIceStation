/**
 * Mandy e Darner (4.0.0): releases, instalação, os motores de cada um, abertura com o preparo no VIceStation, e o que a tela diz
 * sobre os motores. Os motores são programas de mentira, compilados aqui.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { createRequire } from 'node:module';
import { ROOT, cleanup, launch, navigate, readSettings, safeClose, sha256, tempDir } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const load = f => require(path.join(ROOT, 'build', f));
const rel = load('electron/larp-releases.js');
const larp = load('electron/larp.js');
const modes = load('electron/render-modes.js');
const mandy = load('electron/mandy.js');
const darner = load('electron/darner.js');
const prep = load('electron/shader-prep.js');
const install = load('electron/larp-install.js');
const { portEngines, defaultMode, hasRenderModes } = load('shared/render-mode.js');
const { compareVersions, pickFull } = load('shared/versions.js');
const { PORTS } = load('shared/types.js');
const { settingsFor } = load('shared/larp/port-settings.js');

const CSC = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe');
const RX = { vendor: 'AMD', name: 'AMD Radeon RX 9070 XT', vramGB: 16 };
const write = (f, data = 'x') => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, data);
};
let engine;
before(() => {
  const dir = tempDir('md-motor');
  engine = path.join(dir, 'm.exe');
  write(path.join(dir, 'm.cs'), `using System;using System.IO;using System.Threading;using System.Diagnostics;class M{
    static void Note(string root,string s){File.AppendAllText(Path.Combine(root,"chamadas.txt"),s+"\\n");}
    static int Main(string[] a){
    string me=Process.GetCurrentProcess().MainModule.FileName,here=Path.GetDirectoryName(me),name=Path.GetFileName(me).ToLower();
    if(name=="leonida.exe"){string nat=Environment.GetEnvironmentVariable("LEONIDA_NATIVE");Note(here,a[0]+(nat=="1"?" nativo":" legacy"));
      if(a[0]=="first-start"){foreach(var s in new[]{"shaders","pipelines"})for(int i=0;i<=30;i++){Console.WriteLine("@progress "+s+" "+i+" 30 1");Thread.Sleep(40);}return 0;}
      if(nat=="1")Console.WriteLine("native: the game begins");Thread.Sleep(7000);return 0;}
    if(Path.GetFileName(here)=="native"){Note(Path.GetDirectoryName(here),"jogo");Thread.Sleep(9000);return 0;}
    Note(here,a[0]+" mnk="+Environment.GetEnvironmentVariable("DARNER_MNK"));
    for(int s=1;s<=2;s++)for(int i=0;i<=30;i++){Console.WriteLine("step "+s+" 2 native.step.programs "+i+" 30 "+i*7+" 210");Thread.Sleep(120);}
    Console.WriteLine("steps done");Directory.CreateDirectory(Path.Combine(here,"native"));string g=Path.Combine(here,"native","darner.exe");File.Copy(me,g,true);
    var p=Process.Start(new ProcessStartInfo(g,"run"){UseShellExecute=false});p.WaitForExit();return 0;}}`);
  execFileSync(CSC, ['/nologo', `/out:${engine}`, path.join(dir, 'm.cs')]);
});
after(cleanup);

/** O conteúdo do mandy-win64.zip, com o motor nativo em scripts\native, como no pacote publicado. */
function mandyPackage(dir) {
  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(engine, path.join(dir, 'leonida.exe'));
  write(path.join(dir, 'mandy-launcher.exe'));
  write(path.join(dir, 'shader-replace', 'a.bin'));
  for (const f of larp.MANDY_NATIVE_FILES) write(path.join(dir, 'scripts', f));
  return dir;
}
function zipOf(dir) {
  const zip = path.join(tempDir('md-zip'), 'p.zip');
  execFileSync(path.join(process.env.SystemRoot, 'System32', 'tar.exe'), ['-a', '-cf', zip, '-C', dir, '.']);
  return fs.readFileSync(zip);
}
const gameDir = () => {
  const game = tempDir('md-game');
  write(path.join(game, 'game_scarlett_master.exe'), 'MZ');
  write(path.join(game, 'appdata0.rpf'));
  return game;
};
async function serve(files) {
  const server = http.createServer((q, res) => {
    const hit = files[path.basename(q.url)];
    return hit ? res.writeHead(200, { 'Content-Length': hit.length }).end(hit) : res.writeHead(404).end();
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  return { server, base: `http://127.0.0.1:${server.address().port}` };
}
async function installPort(port, name, data, version, over = {}) {
  process.env.VICE_STATION_TEST_MANDY_RUNTIMES = 'skip';
  process.env.VICE_STATION_TEST_DARNER_RUNTIMES = 'skip';
  const { server, base } = await serve({ [name]: data });
  try {
    return await install.installLarp({
      asset: { name, size: data.length, url: `${base}/${name}`, sha256: sha256(data), variant: 'NVIDIA', kind: 'FULL', port, universal: true, ...over },
      version, parentDir: tempDir('md-inst'), migrateFrom: null, detectedVendor: 'AMD', nvidia: false, onProgress: () => {},
    });
  } finally {
    server.close();
  }
}
const calls = dir => (fs.existsSync(path.join(dir, 'chamadas.txt')) ? fs.readFileSync(path.join(dir, 'chamadas.txt'), 'utf8').trim().split('\n').map(l => l.trim()) : []);

describe('Mandy e Darner', () => {
  test('todo port diz os motores que tem', () => {
    assert.deepEqual(Object.fromEntries(PORTS.map(p => [p, portEngines(p)])), {
      larpcity: 'legacy', vodka: 'both', 'vodka-rdna': 'both', clancy: 'both', bogdy: 'both', lmb: 'both', suspect: 'both', tequila: 'both', mandy: 'both', darner: 'native', cnf: 'native',
    });
    for (const p of PORTS) assert.equal(portEngines(p) === 'both', hasRenderModes(p), p);
    assert.equal(defaultMode('mandy', RX, 26100), 'native');
    assert.equal(defaultMode('mandy', { vendor: 'NVIDIA', name: 'NVIDIA GeForce RTX 3050 Laptop GPU', vramGB: 4 }, 26100), 'legacy');
    assert.equal(defaultMode('darner', RX, 26100), null);
  });

  test('releases: só o pacote do Windows; versões do Darner com quatro partes', () => {
    const asset = name => ({ name, size: 1, browser_download_url: `https://x/${name}`, digest: null });
    const r = (tag, names, at = '2026-12-30T00:00:00Z') => ({ tag_name: tag, name: tag, draft: false, prerelease: false, published_at: at, body: '', assets: names.map(asset) });
    assert.deepEqual(rel.parseReleases([r('v2.2.6', ['mandy-win64.zip', 'Mandy.exe', 'Mandy.pkg', 'mandy-linux64.tar.gz'])], 'mandy')[0].assets.map(a => a.name), ['mandy-win64.zip']);
    const list = rel.parseReleases([r('v2026.12.30.01', ['darner.exe']), r('v2026.12.30.02', ['darner.exe'], '2026-12-30T09:00:00Z')], 'darner');
    assert.equal(pickFull(list, 'AMD', false, 'darner').release.tag, 'v2026.12.30.02');
    assert.ok(compareVersions('v2026.12.30.02', '2026.12.30.01') > 0);
    assert.equal(compareVersions('1.2.3', 'v1.2.3'), 0);
    assert.ok(settingsFor('mandy').length > 100 && settingsFor('darner').length > 100);
  });

  test('Mandy: instala com o motor nativo no lugar, troca de motor e monta a abertura', async () => {
    const r = await installPort('mandy', 'mandy-win64.zip', zipOf(mandyPackage(tempDir('md-pkg'))), 'v2.2.6');
    assert.equal(r.ok, true, r.message);
    const dir = r.larpDir;
    assert.equal(path.basename(dir), 'Mandy');
    assert.ok(mandy.mandyNativeThere(dir));
    const info = await larp.inspectLarp(dir, 'AMD');
    assert.deepEqual([info.ok, info.build.port, info.build.version, info.integrity], [true, 'mandy', '2.2.6', 'ok']);
    const game = gameDir();
    const cmd = () => mandy.mandyCommand(dir, game, { profile: 'series-s', skipIntro: true, ownedIds: ['1'], language: 'pt-BR' }, { LEONIDA_OUTRA: 'x', PATH: 'p' });
    assert.deepEqual([modes.currentMode(dir), cmd().env.LEONIDA_NATIVE], ['legacy', undefined]);
    await modes.switchMode(dir, 'native', { card: RX, windowsBuild: 26100 }, tempDir('md-bk'));
    const { env, args } = cmd();
    assert.deepEqual([modes.currentMode(dir), env.LEONIDA_NATIVE, env.LEONIDA_OUTRA, env.PATH, env.LEONIDA_LANGUAGE, env.LEONIDA_ULTIMATE_EDITION], ['native', '1', undefined, 'p', 'pt-BR', '1']);
    assert.deepEqual(args.slice(1), [path.join(game, 'game_scarlett_master.exe'), '--execute', '--console', 'series-s', '--', '-skipToIIS']);
    assert.deepEqual(prep.prepCommand(dir, game, 'series-s', cmd()).args, ['first-start', path.join(game, 'game_scarlett_master.exe')]);
    assert.deepEqual(prep.prepProgress('@progress pipelines 5 10 3'), { step: 2, steps: 2, done: 0.5 });
    // Um arquivo do nativo a menos: não troca, e diz por quê.
    await modes.switchMode(dir, 'legacy', { card: RX, windowsBuild: 26100 }, tempDir('md-bk'));
    fs.rmSync(path.join(dir, larp.MANDY_NATIVE_FILES[0]));
    await assert.rejects(modes.switchMode(dir, 'native', { card: RX, windowsBuild: 26100 }, tempDir('md-bk')), /motor nativo/);
  });

  test('Darner: instala o .exe, é só Nativo, e um arquivo trocado é recusado', async () => {
    const exe = fs.readFileSync(engine);
    const bad = await installPort('darner', 'darner.exe', exe, 'v2026.12.30.01', { sha256: 'a'.repeat(64) });
    assert.equal(bad.ok, false);
    const r = await installPort('darner', 'darner.exe', exe, 'v2026.12.30.01');
    assert.equal(r.ok, true, r.message);
    const info = await larp.inspectLarp(r.larpDir, 'AMD');
    assert.deepEqual([info.build.port, info.build.version, info.build.mode, modes.currentMode(r.larpDir)], ['darner', '2026.12.30.01', 'native', 'native']);
    assert.equal(await modes.renderModeState(r.larpDir, { card: RX, windowsBuild: 26100, releases: [], vendor: 'AMD' }), null);
    const { env, args } = darner.darnerCommand(r.larpDir, 'C:\\Jogo', { profile: 'series-x', skipIntro: true, ownedIds: ['A', 'B'] }, { DARNER_HOME: 'outra', PATH: 'p' });
    assert.deepEqual([env.DARNER_HOME, env.DARNER_SKIP_INTRO, env.DARNER_DLC_OWNED, env.DARNER_MNK, env.PATH], [r.larpDir, '1', 'A,B', '1', 'p']);
    assert.ok(fs.existsSync(env.DARNER_MNK_BINDINGS));
    assert.deepEqual(args.slice(-3), ['--execute', '--console', 'series-x']);
    assert.deepEqual(darner.darnerStep('step 1 2 native.step.programs 30 120 4 90'), { step: 1, steps: 2, done: 30, of: 120 });
    assert.equal(darner.darnerStep('steps done'), null);
    // A native\ que ele cria não é outra instalação.
    write(path.join(r.larpDir, 'native', 'darner.exe'));
    assert.equal(larp.hasPortExe(path.join(r.larpDir, 'native')), false);
  });

  async function open(port) {
    const parent = tempDir('md-e2e');
    const m = mandyPackage(path.join(parent, 'Mandy'));
    await mandy.settleMandyNative(m);
    await larp.writeMandyBuild(m, 'v2.2.6');
    mandy.setMandyMode(m, 'native');
    for (const f of ['D3D12\\D3D12Core.dll', 'SDL3.dll', 'fsr\\amd_fidelityfx_loader_dx12.dll']) write(path.join(m, f));
    const d = path.join(parent, 'Darner');
    fs.mkdirSync(d);
    fs.copyFileSync(engine, path.join(d, 'darner.exe'));
    await larp.writeDarnerBuild(d, 'v2026.12.30.01');
    const ud = tempDir('md-ud');
    const seen = Object.fromEntries(['port', 'vodkaRdna', 'clancy', 'bogdy', 'lmb', 'suspect', 'tequila', 'mandy', 'darner'].map(p => [`${p}PromptSeen`, true]));
    fs.writeFileSync(path.join(ud, 'settings.json'), JSON.stringify({
      schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: process.env.VS_THEME ?? 'dark', palette: 'vice-city', legacyImported: true, larpDir: port === 'mandy' ? m : d, larpPort: port, gameExePath: path.join(gameDir(), 'game_scarlett_master.exe'),
      profile: 'series-x', minimizeOnLaunch: false, viceMenu: false, achievementOverlay: false, autoBackupBeforeLaunch: false, preferDedicatedGpu: false, ...seen, guideSeen: true, starPrompt: 'done', editionsAsked: true,
      onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '1.0.0' },
      systemInfo: { os: 'Windows 11', osBuild: '26100', cpu: 'x', cpuName: 'x', physicalCores: 8, logicalCores: 16, ram: '32 GB', ramGB: 32, gpu: RX.name, gpuDetails: [{ ...RX, vramSource: 'registry' }], detectedAt: '2026-12-09T00:00:00Z' },
    }));
    const s = await launch(ud, { VICE_STATION_LARP_API: 'http://127.0.0.1:9', VICE_STATION_TEST_GAME_PROCESSES: 'vs-md-teste.exe', VICE_STATION_TEST_DARNER_RUNTIMES: 'skip', VICE_STATION_TEST_MANDY_RUNTIMES: 'skip', VICE_STATION_TEST_DISPLAY: '2560x1440' });
    return { ...s, m, d, ud };
  }
  const shot = (page, name) => (process.env.VS_CAP ? page.screenshot({ path: path.join(process.env.VS_CAP, `${name}-${process.env.VS_THEME ?? 'dark'}.png`) }) : null);

  test('Mandy na tela: motor ao lado do nome, preparo antes de abrir, troca para o Legacy', { timeout: 150000 }, async () => {
    const s = await open('mandy');
    try {
      await s.page.waitForSelector('[data-testid="port-switch-current"]:has-text("Mandy Nativo")');
      await s.page.waitForSelector('[data-testid="port-switch-item"]:has-text("Darner Nativo")');
      assert.equal(await s.page.textContent('[data-testid="brand-credit"]'), 'Made by Nicknrss');
      assert.ok(await s.page.isVisible('[data-testid="brand-credit"]'));
      await shot(s.page, 'mandy-visao');
      await s.page.click('[data-testid="play"]');
      await s.page.waitForSelector('[data-testid="prep-screen"]', { timeout: 60000 });
      await s.page.waitForSelector('[data-testid="launch-result"]:has-text("Jogo iniciado")', { timeout: 40000 });
      assert.deepEqual(calls(s.m), ['first-start nativo', 'run nativo']);
      await s.page.waitForSelector('[data-testid="play"]:not([disabled])', { timeout: 30000 });
      await s.page.click('[data-testid="engine-legacy"]');
      await s.page.waitForSelector('[data-testid="port-switch-current"]:has-text("Mandy Legacy")');
      assert.equal(mandy.mandyMode(s.m), 'legacy');
      // Atualizações: cada cartão diz os motores.
      await navigate(s.page, 'updates', 'Atualizações');
      assert.match(await s.page.textContent('[data-testid="engines-mandy"]'), /Legacy e Nativo.*Recomendado no seu PC: Nativo/);
      assert.match(await s.page.textContent('[data-testid="engines-larpcity"]'), /Só Legacy/);
      await s.page.locator('[data-testid="engines-mandy"]').scrollIntoViewIfNeeded();
      await shot(s.page, 'mandy-motores');
      assert.deepEqual(s.errors, []);
    } finally {
      await safeClose(s.app);
    }
  });

  test('Darner na tela: só Nativo, com o andamento dele no VIceStation', { timeout: 150000 }, async () => {
    const s = await open('darner');
    try {
      await s.page.waitForSelector('[data-testid="engine-single"][data-mode="native"]:has-text("Só Nativo")');
      assert.equal(await s.page.locator('[data-testid="engine-switch"]').count(), 0);
      await shot(s.page, 'darner-visao');
      await s.page.click('[data-testid="play"]');
      await s.page.waitForSelector('[data-testid="prep-screen"]', { timeout: 60000 });
      await shot(s.page, 'darner-preparo');
      for (let i = 0; i < 150 && !calls(s.d).includes('jogo'); i++) await new Promise(r => setTimeout(r, 200));
      assert.deepEqual(calls(s.d), ['run mnk=1', 'jogo']);
      await s.page.waitForSelector('[data-testid="prep-screen"]', { state: 'detached', timeout: 30000 });
      await navigate(s.page, 'game', 'Meu jogo');
      assert.equal(await s.page.locator('[data-testid="edition-install"]').count(), 0);
      await s.page.waitForSelector('[data-testid="mode-card"] [data-testid="engines-darner"]:has-text("Não há Legacy")');
      await shot(s.page, 'darner-jogo');
      assert.equal(readSettings(s.ud).larpPort, 'darner');
      assert.deepEqual(s.errors, []);
    } finally {
      await safeClose(s.app);
    }
  });
});
