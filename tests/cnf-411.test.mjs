/**
 * 4.1.1: saves entre o CNF e os outros ports sem perder nenhum, mods de port para port, controle ou mouse, a pasta ao importar
 * e o preparo dos shaders do CNF. O motor é um programa de mentira, e os dados do CNF vão para uma pasta de teste.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { createRequire } from 'node:module';
import { ROOT, cleanup, launch, makeFakeLarp, makeFakeVodka, navigate, readSettings, safeClose, tempDir } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const cnfData = tempDir('c411-data');
process.env.VICE_STATION_TEST_CNF_DATA = cnfData;
const load = f => require(path.join(ROOT, 'build', f));
const sv = load('electron/cnf-saves.js');
const { cnfStage } = load('electron/cnf-prep.js');
const cnfMods = load('electron/cnf-mods.js');
const CFG = '00000000-0000-0000-0000-00007952987a';
const write = (f, d = 'x') => (fs.mkdirSync(path.dirname(f), { recursive: true }), fs.writeFileSync(f, d));
after(cleanup);

const str = s => { const b = Buffer.from(s, 'utf8'); const n = Buffer.alloc(4); n.writeUInt32LE(b.length); return Buffer.concat([n, b]); };
/** Um save de qualquer dos dois formatos. */
function save(root, cnf, name, body, { v = 1, at = 1_800_000_000, display = name } = {}) {
  const blobs = cnf ? [['Save Game Header', `h:${body}`], ['Save Game Data', `d:${body}`]] : [['Save Game Data', `d:${body}`], ['Save Game Header', `h:${body}`]];
  const hash = sv.containerHash(name);
  const dir = path.join(root, cnf ? `000900002C4E0001/scid-${CFG}/${hash}` : `0009000000000001/${CFG}/${name}~${hash}`, `v${v}`);
  const n = Buffer.alloc(4); n.writeUInt32LE(blobs.length);
  blobs.forEach(([, d], i) => write(path.join(dir, String(i)), d));
  write(path.join(dir, 'manifest'), Buffer.concat([str(name), str(display), ...(cnf ? [n] : []), ...blobs.map(b => str(b[0]))]));
  if (!cnf) write(path.join(dir, 'blobs'), n);
  for (const f of fs.readdirSync(dir)) fs.utimesSync(path.join(dir, f), at, at);
}
const snap = d => Object.fromEntries(fs.readdirSync(d, { recursive: true, withFileTypes: true }).filter(e => e.isFile()).map(e => { const f = path.join(e.parentPath, e.name); return [path.relative(d, f), fs.readFileSync(f).toString('hex')]; }));
/** nome → conteúdo */
const has = (d, cnf) => Object.fromEntries(sv.readContainers(d, cnf).map(c => [c.name, fs.readFileSync(c.blobs.find(b => b.name === 'Save Game Data').file, 'utf8').slice(2)]).sort());
function kept(before, dir) {
  const now = snap(dir);
  for (const [f, d] of Object.entries(before)) assert.equal(now[f], d, `mudou ou sumiu: ${f}`);
}
const world = () => { const d = tempDir('c411-saves'); return { larp: path.join(d, 'saves'), cnf: path.join(d, 'GameSave'), links: path.join(d, 'links.json') }; };
const toCnf = (w, dry) => sv.mergeSaves({ from: w.larp, to: w.cnf, toCnf: true, links: w.links, dry });
const toLarp = w => sv.mergeSaves({ from: w.cnf, to: w.larp, toCnf: false, links: w.links });

describe('saves entre o CNF e os outros ports', () => {
  test('o nome da pasta é o FNV-1a do nome, com 16 dígitos', () => {
    assert.equal(sv.containerHash('SARC0000'), 'f3a9b4e1a0576c96');
    assert.equal(sv.containerHash('SettingsProfileSettings'), '0b4e25fca06268d0');
  });

  test('CNF vazio: vai tudo, com perfil e datas, e repetir não muda nada', async () => {
    const w = world();
    for (const n of ['SARC0000', 'SARC0015', 'Player']) save(w.larp, false, n, n);
    assert.deepEqual(await toCnf(w, true), { added: 3, updated: 0, leftOut: [] });
    assert.ok(!fs.existsSync(w.cnf), 'só contar não escreve');
    await toCnf(w);
    assert.deepEqual(has(w.cnf, true), { Player: 'Player', SARC0000: 'SARC0000', SARC0015: 'SARC0015' });
    assert.equal(Math.round(sv.readContainers(w.cnf, true)[0].newest / 1000), 1_800_000_000);
    const before = snap(w.cnf);
    assert.deepEqual(await toCnf(w), { added: 0, updated: 0, leftOut: [] });
    assert.deepEqual(await toLarp(w), { added: 0, updated: 0, leftOut: [] });
    assert.deepEqual(snap(w.cnf), before);
  });

  test('quem já tem saves no CNF: nenhum é trocado, e os de slot repetido vão para um vazio', async () => {
    const w = world();
    save(w.cnf, true, 'SARC0000', 'do cnf', { at: 1_700_000_000 });
    save(w.cnf, true, 'Player', 'perfil do cnf');
    // O importador do próprio CNF pôs este noutro slot.
    save(w.cnf, true, 'SARC0005', 'já importado');
    save(w.larp, false, 'SARC0000', 'do larp', { at: 1_900_000_000 });
    save(w.larp, false, 'SARC0001', 'já importado');
    save(w.larp, false, 'Player', 'perfil do larp', { at: 1_900_000_000 });
    const before = snap(w.cnf);
    assert.deepEqual(await toCnf(w), { added: 1, updated: 0, leftOut: [] });
    kept(before, w.cnf);
    const now = has(w.cnf, true);
    assert.equal(now.SARC0000, 'do cnf');
    assert.equal(now.Player, 'perfil do cnf');
    assert.equal(Object.values(now).filter(v => v === 'já importado').length, 1, 'sem cópia repetida');
    assert.ok(Object.values(now).includes('do larp'));
  });

  test('continuar num lado leva só o que andou; continuar nos dois guarda as duas histórias', async () => {
    const w = world();
    save(w.larp, false, 'SARC0000', 'a1');
    await toCnf(w);
    save(w.cnf, true, 'SARC0000', 'a2', { v: 2, at: 1_810_000_000 });
    let before = snap(w.larp);
    assert.deepEqual(await toLarp(w), { added: 0, updated: 1, leftOut: [] });
    kept(before, w.larp);
    assert.equal(has(w.larp, false).SARC0000, 'a2');
    // O destino andou, a origem não: nada volta atrás.
    save(w.larp, false, 'SARC0000', 'a3', { v: 3, at: 1_820_000_000 });
    assert.equal((await toLarp(w)).updated, 0);
    assert.equal(has(w.larp, false).SARC0000, 'a3');
    // Os dois andaram.
    save(w.cnf, true, 'SARC0000', 'b3', { v: 3, at: 1_830_000_000 });
    before = snap(w.larp);
    assert.deepEqual(await toLarp(w), { added: 1, updated: 0, leftOut: [] });
    kept(before, w.larp);
    assert.deepEqual(Object.values(has(w.larp, false)).sort(), ['a3', 'b3']);
  });

  test('sem slot vazio: o destino fica inteiro e o que sobrou é dito', async () => {
    const w = world();
    for (let i = 0; i < 15; i++) save(w.cnf, true, `SARC${String(i).padStart(4, '0')}`, `cnf${i}`);
    save(w.larp, false, 'SARC0003', 'outro', { display: 'Missão' });
    const before = snap(w.cnf);
    assert.deepEqual(await toCnf(w), { added: 0, updated: 0, leftOut: ['Missão'] });
    assert.deepEqual(snap(w.cnf), before);
  });
});

test('o log do CNF: tela inicial, espera, andamento e fim', () => {
  assert.deepEqual(cnfStage('   11.6 INFO  title   [1] front end: start screen'), { at: 'start' });
  assert.deepEqual(cnfStage('x the loading screen stays for 5288 pipelines, all that are queued or being made'), { at: 'hold', total: 5288 });
  assert.deepEqual(cnfStage('x pipelines: 85096 of 20539 programs (2820 made, 4606 loaded, in 398040 ms; …'), { at: 'made', n: 7426 });
  assert.deepEqual(cnfStage('x the loading screen stayed 52.1 s for pipelines'), { at: 'done' });
  assert.equal(cnfStage('x binds: lists waited 3 times'), null);
});

const CSC = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe');
let engine;
before(() => {
  const dir = tempDir('c411-motor');
  engine = path.join(dir, 'e.exe');
  // No preparo: diz as linhas do CNF, espera o botão e só fecha quando pedem. Ao jogar: anota e fica aberto um pouco.
  write(path.join(dir, 'e.cs'), `using System;using System.IO;using System.Threading;class E{static void P(string s){Console.WriteLine("  1.0 INFO  title   [1] "+s);Console.Out.Flush();}
    static int Main(string[] a){string f=Environment.GetEnvironmentVariable("VICESTATION_CNF_PREP");string d=Environment.GetEnvironmentVariable("CNF_LOG_DIR");Directory.CreateDirectory(d);
    string px=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"xinput1_4.dll");
    File.AppendAllText(Path.Combine(d,"calls.txt"),(f==null?"play":"prep")+"|"+(File.Exists(px)?new FileInfo(px).Length:0)+"|"+string.Join("|",a)+"\\n");
    if(f==null){Thread.Sleep(6500);return 0;}
    P("front end: start screen");for(int i=0;i<300&&!File.Exists(f);i++)Thread.Sleep(50);if(!File.Exists(f))return 5;File.Delete(f);
    P("the loading screen stays for 1000 pipelines, all that are queued or being made");P("pipelines: 9 of 9 programs (500 made, 0 loaded, in 1 ms)");Thread.Sleep(400);P("the loading screen stayed 0.4 s for pipelines");
    for(int i=0;i<300&&!File.Exists(f+".quit");i++)Thread.Sleep(50);return File.Exists(f+".quit")?0:6;}}`);
  execFileSync(CSC, ['/nologo', '/target:winexe', `/out:${engine}`, path.join(dir, 'e.cs')]);
});
function cnfPort(dir) {
  fs.mkdirSync(path.join(dir, 'bin', 'D3D12'), { recursive: true });
  fs.copyFileSync(engine, path.join(dir, 'bin', 'cnf.exe'));
  write(path.join(dir, 'bin', 'shaders.bin'));
  write(path.join(dir, 'bin', 'D3D12', 'D3D12Core.dll'));
  write(path.join(dir, 'README.txt'));
  write(path.join(dir, 'configure.cmd'));
  return dir;
}
/** Um mod anotado, como a instalação deixa. */
function withMod(mods, id, name, file) {
  write(path.join(mods, file), `MOD ${name}`);
  const rec = path.join(mods, '.vicestation-mods.json');
  const list = fs.existsSync(rec) ? JSON.parse(fs.readFileSync(rec)) : [];
  write(rec, JSON.stringify([...list, { id, name, tag: 'v1', at: '2027-01-01T00:00:00Z', files: [{ rel: file, sha256: '0' }] }]));
}
function seed(over = {}) {
  const user = tempDir('c411-user');
  const game = tempDir('c411-game');
  for (const f of ['game_scarlett_master.exe', 'appdata0.rpf', 'shaders.rpf']) write(path.join(game, f), 'MZ');
  write(path.join(user, 'settings.json'), JSON.stringify({
    schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true, starDismissed: true, hidePortNotices: true, profile: 'series-x', gameExePath: path.join(game, 'game_scarlett_master.exe'), minimizeOnLaunch: false,
    systemInfo: { os: 'Windows 11', osName: 'Windows 11', osBuild: '26300', cpuName: 'x', ram: '32 GB', ramGB: 32, gpu: 'AMD Radeon RX 9070 XT', gpuDetails: [{ name: 'AMD Radeon RX 9070 XT', vendor: 'AMD', vramGB: 16 }] },
    onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '4.1.1' }, ...over,
  }));
  return user;
}
const env = { VICE_STATION_LARP_API: 'http://127.0.0.1:9', VICE_STATION_MODS_URL: 'http://127.0.0.1:9', VICE_STATION_TEST_GAME_PROCESSES: 'cnf.exe', VICE_STATION_TEST_CNF_DATA: cnfData, VICE_STATION_TEST_CNF_SPEED: '10', VICE_STATION_TEST_PAD: '1' };

test('ViceHook do CNF: o mais novo dos dois; e o carregador só com mods, sem tocar no de outra pessoa', () => {
  const dir = cnfPort(path.join(tempDir('c411-hook'), 'CNF'));
  const own = path.join(ROOT, 'assets', 'vicehook');
  const menu = path.join(ROOT, 'assets', 'vicemenu', 'ViceHook.dll');
  assert.equal(cnfMods.dllVersion(path.join(own, 'ViceHook.dll')), '0.40.1');
  assert.equal(cnfMods.hookFor(dir, menu, own), path.join(own, 'ViceHook.dll'));
  const proxy = path.join(dir, 'bin', 'xinput1_4.dll');
  assert.equal(cnfMods.syncCnfLoader(dir, own), false);
  assert.ok(!fs.existsSync(proxy));
  write(path.join(dir, 'mods', 'ViceHook.dll'));
  assert.equal(cnfMods.syncCnfLoader(dir, own), true);
  assert.ok(fs.readFileSync(proxy).equals(fs.readFileSync(path.join(own, 'xinput1_4.dll'))));
  // O do preparo, esquecido ali por uma queda de energia, dá lugar a ele.
  fs.copyFileSync(path.join(ROOT, 'assets', 'viceprep', 'xinput1_4.dll'), proxy);
  assert.equal(cnfMods.syncCnfLoader(dir, own), true);
  assert.ok(fs.readFileSync(proxy).equals(fs.readFileSync(path.join(own, 'xinput1_4.dll'))));
  write(proxy, 'de outra pessoa');
  assert.equal(cnfMods.syncCnfLoader(dir, own), false);
  assert.equal(fs.readFileSync(proxy, 'utf8'), 'de outra pessoa');
});

test('controle ou mouse: some o ponteiro, desliga tudo e devolve o que era do jogador', async () => {
  const { applyInputMode } = load('electron/input-mode.js');
  const { readMenu, writeControls } = load('electron/controls.js');
  const user = tempDir('c411-input');
  const larp = path.join(tempDir('c411-larp'), 'Larp');
  makeFakeLarp(larp, { vendor: 'AMD', version: '1.9.0-amd' });
  const mode = () => readMenu(larp).get('controls') ?? 'auto';
  await applyInputMode(larp, 'auto', true, user);
  assert.equal(mode(), 'auto');
  await applyInputMode(larp, 'pad', true, user);
  assert.equal(mode(), 'pad');
  await applyInputMode(larp, 'pad', false, user);
  assert.equal(mode(), 'auto', 'sem controle, teclado e mouse voltam');
  await applyInputMode(larp, 'pad', true, user);
  await writeControls(larp, { menu: { controls: 'mnk' } });
  await applyInputMode(larp, 'port', false, user);
  assert.equal(mode(), 'mnk', 'o que o jogador mudou depois fica');

  const v = tempDir('c411-vodka');
  const game = tempDir('c411-vgame');
  makeFakeVodka(v, { version: '1.3.0' });
  write(path.join(v, 'game-dir.txt'), game);
  const { bindingsOf } = load('electron/controls.js');
  const vb = load('electron/vodka-bindings.js');
  const now = () => { const s = vb.readVodkaBindings(bindingsOf(v)).state; return [s.enabled, s.menuMouse]; };
  const first = now();
  await applyInputMode(v, 'auto', true, user);
  assert.deepEqual(now(), [first[0], false]);
  await applyInputMode(v, 'pad', true, user);
  assert.deepEqual(now(), [false, false]);
  await applyInputMode(v, 'port', false, user);
  assert.deepEqual(now(), first);
});

test('pela tela: importar para outra pasta leva saves e mods com o aviso, a lista mostra as duas, e os shaders vêm antes', { timeout: 180000 }, async () => {
  const parent = tempDir('c411-ports');
  const other = tempDir('c411-outro');
  const larp = path.join(parent, 'Larp');
  makeFakeLarp(larp, { vendor: 'AMD', version: '1.9.0-amd' });
  fs.rmSync(path.join(larp, 'data', '7952987A'), { recursive: true, force: true });
  save(path.join(larp, 'data', '7952987A', 'saves'), false, 'SARC0000', 'minha história');
  const mods = load('electron/vicemenu.js').viceMenuModsDir(larp);
  withMod(mods, 'vicetuberadio', 'VIceTubeRadio', 'VIceTubeRadio.asi');
  const src = cnfPort(path.join(tempDir('c411-src'), 'cnf-ee424ca0e9'));
  const user = seed({ larpDir: larp });
  const { app, page, errors } = await launch(user, { ...env, VICE_STATION_TEST_PICK_BUILD: src, VICE_STATION_TEST_PICK_INSTALL_DIR: other });
  const cnf = path.join(other, 'CNF');
  try {
    await navigate(page, 'updates');
    await page.click('[data-testid="import-build"]');
    await page.click('[data-testid="import-folder"]');
    await page.waitForSelector('[data-testid="import-found"]');
    assert.match(await page.textContent('[data-testid="import-dir"]'), new RegExp(path.basename(parent)));
    await page.click('[data-testid="import-change-dir"]');
    await page.waitForFunction(d => document.querySelector('[data-testid="import-dir"]')?.textContent.includes(d), cnf);
    await page.click('[data-testid="import-run"]');
    await page.waitForSelector('[data-testid="import-result"]', { timeout: 60000 });
    const said = await page.textContent('[data-testid="import-result"]');
    assert.match(said, /ainda não foram testados no CNF: VIceTubeRadio/);
    assert.equal(readSettings(user).larpDir, cnf);
    assert.equal(has(path.join(cnfData, 'GameSave'), true).SARC0000, 'minha história');
    assert.ok(fs.existsSync(path.join(cnf, 'mods', 'VIceTubeRadio.asi')));
    assert.equal(load('electron/cnf-mods.js').dllVersion(path.join(cnf, 'mods', 'ViceHook.dll')), '0.40.1');
    assert.ok(fs.existsSync(path.join(mods, 'VIceTubeRadio.asi')), 'o port de origem não muda');
    const list = await page.evaluate(() => window.viceStation.listInstalledPorts());
    assert.deepEqual(list.map(p => p.dir).sort(), [cnf, larp].sort());
    await page.click('[data-testid="import-close"]');

    await navigate(page, 'mods', 'Mods');
    const r = await page.evaluate(() => window.viceStation.getMods(false));
    if (r.ok) assert.match(r.data.installed.find(m => m.id === 'vicetuberadio').from, /LARP City/);

    await navigate(page, 'controls', 'Controles');
    await page.click('[data-testid="input-pad"]');
    await page.waitForFunction(() => document.querySelector('[data-testid="input-pad"]')?.getAttribute('aria-checked') === 'true');
    assert.equal(readSettings(user).inputMode, 'pad');

    const play = await page.evaluate(() => window.viceStation.launchGame());
    assert.equal(play.ok, true, play.message);
    const calls = fs.readFileSync(path.join(cnf, 'logs', 'calls.txt'), 'utf8').trim().split('\n').map(l => l.split('|'));
    assert.deepEqual(calls.map(c => c[0]), ['prep', 'play'], 'prepara e só então abre');
    assert.equal(Number(calls[0][1]), fs.statSync(path.join(ROOT, 'assets', 'viceprep', 'xinput1_4.dll')).size);
    assert.equal(Number(calls[1][1]), fs.statSync(path.join(ROOT, 'assets', 'vicehook', 'xinput1_4.dll')).size);
    assert.equal((await page.evaluate(() => window.viceStation.getShaderStatus())).ready, true);
    assert.deepEqual(errors, []);
  } finally {
    await safeClose(app);
  }
});

test('mods: o que o jogador tirou não volta na troca, e o que já está lá fica', async () => {
  const { bringMods, removeMod } = load('electron/mods.js');
  const root = tempDir('c411-mods');
  const from = path.join(root, 'Larp');
  makeFakeLarp(from, { vendor: 'AMD', version: '1.9.0-amd' });
  const to = cnfPort(path.join(root, 'CNF'));
  const mods = load('electron/vicemenu.js').viceMenuModsDir(from);
  withMod(mods, 'um', 'Um', 'um.asi');
  withMod(mods, 'dois', 'Dois', 'dois.asi');
  write(path.join(to, 'mods', 'dois.asi'), 'já estava');
  const o = { hook: path.join(ROOT, 'assets', 'vicehook', 'ViceHook.dll'), userData: tempDir('c411-ud'), fromName: 'LARP City AMD' };
  assert.deepEqual(await bringMods(from, to, o), ['Um']);
  assert.equal(fs.readFileSync(path.join(to, 'mods', 'dois.asi'), 'utf8'), 'já estava');
  removeMod(to, 'um');
  assert.deepEqual(await bringMods(from, to, o), []);
});
