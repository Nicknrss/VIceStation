/**
 * Importar uma build do usuário (4.1.0): .zip, .7z e pasta, o que é recusado, e o CNF, que só entra assim.
 * O motor do CNF é um programa de mentira, compilado aqui; os dados dele vão para uma pasta de teste.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { createRequire } from 'node:module';
import { ROOT, cleanup, launch, makeFakeLarp, makeFakeVodka, navigate, readSettings, safeClose, tempDir } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const cnfData = tempDir('imp-cnf');
process.env.VICE_STATION_TEST_CNF_DATA = cnfData;
const load = f => require(path.join(ROOT, 'build', f));
const larp = load('electron/larp.js');
const imp = load('electron/import-build.js');
const cnf = load('electron/cnf.js');
const backups = load('electron/backups.js');
const { listSaves } = load('electron/saves.js');
const { versionLabel } = load('shared/versions.js');

const TAR = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe');
const CSC = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe');
const write = (f, data = 'x') => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, data);
};
let engine;
before(() => {
  const dir = tempDir('imp-motor');
  engine = path.join(dir, 'e.exe');
  write(path.join(dir, 'e.cs'), `using System;using System.IO;using System.Threading;using System.Runtime.InteropServices;class E{
    [StructLayout(LayoutKind.Sequential)]struct SI{public int cb;public IntPtr a,b,c;public int x,y,w,h,cx,cy,fill,flags;public short show,r2;public IntPtr p,i,o,e;}
    [DllImport("kernel32.dll",EntryPoint="GetStartupInfoW")]static extern void Info(out SI s);
    static int Main(string[] a){SI s;Info(out s);if((s.flags&1)!=0&&s.show==0)return 3;/* como o CNF: sem janela visível, fecha */string d=Environment.GetEnvironmentVariable("CNF_LOG_DIR");Directory.CreateDirectory(d);File.WriteAllText(Path.Combine(d,"args.txt"),string.Join("|",a));Thread.Sleep(7000);return 0;}}`);
  execFileSync(CSC, ['/nologo', '/target:winexe', `/out:${engine}`, path.join(dir, 'e.cs')]);
});
after(cleanup);

/** Como o cnf-<commit>.7z: uma pasta com o nome do pacote e tudo dentro. */
function cnfPackage(commit = 'ee424ca0e9') {
  const dir = path.join(tempDir('imp-pkg'), `cnf-${commit}`);
  fs.mkdirSync(path.join(dir, 'bin', 'D3D12'), { recursive: true });
  fs.copyFileSync(engine, path.join(dir, 'bin', 'cnf.exe'));
  write(path.join(dir, 'bin', 'shaders.bin'));
  write(path.join(dir, 'bin', 'D3D12', 'D3D12Core.dll'));
  write(path.join(dir, 'README.txt'));
  write(path.join(dir, 'configure.cmd'));
  return dir;
}
function pack(dir, name, whole = true) {
  const file = path.join(tempDir('imp-arq'), name);
  const format = name.endsWith('.7z') ? '7zip' : 'zip';
  const from = whole ? path.dirname(dir) : dir;
  const what = whole ? path.basename(dir) : '.';
  try {
    execFileSync(TAR, [`--format=${format}`, '-cf', file, '-C', from, what], { stdio: 'pipe' });
  } catch (error) {
    // O tar.exe de alguns Windows não grava .7z: vale o 7-Zip, que o GitHub Actions tem.
    if (format !== '7zip') throw error;
    fs.rmSync(file, { force: true });
    execFileSync(path.join(process.env.ProgramFiles, '7-Zip', '7z.exe'), ['a', file, what], { cwd: from, stdio: 'pipe' });
  }
  return file;
}
const gameDir = () => {
  const game = tempDir('imp-game');
  write(path.join(game, 'game_scarlett_master.exe'), 'MZ');
  write(path.join(game, 'appdata0.rpf'));
  write(path.join(game, 'shaders.rpf'));
  return game;
};
const env = { VICE_STATION_LARP_API: 'http://127.0.0.1:9', VICE_STATION_TEST_GAME_PROCESSES: 'cnf.exe', VICE_STATION_TEST_CNF_DATA: cnfData };
function seed(over = {}) {
  const user = tempDir('imp-user');
  write(path.join(user, 'settings.json'), JSON.stringify({
    schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true, starDismissed: true, hidePortNotices: true, profile: 'series-x',
    systemInfo: { os: 'Windows 11', osName: 'Windows 11', osBuild: '26300', cpuName: 'x', ram: '32 GB', ramGB: 32, gpu: 'AMD Radeon RX 9070 XT', gpuDetails: [{ name: 'AMD Radeon RX 9070 XT', vendor: 'AMD', vramGB: 16 }] },
    onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '4.1.0' }, ...over,
  }));
  return user;
}

describe('reconhecer a build', () => {
  test('CNF em .zip e .7z: port e versão pelo nome, sem extrair tudo', async () => {
    const dir = cnfPackage();
    for (const name of ['cnf-ee424ca0e9.zip', 'outro-nome.7z']) {
      const src = await imp.inspectSource(pack(dir, name), 'archive', 'AMD');
      assert.deepEqual([src.port, src.name, src.version, src.mode, src.root], ['cnf', 'CNF', 'ee424ca0e9', 'native', null], name);
      assert.ok(src.bytes > 0);
    }
    assert.equal(versionLabel('ee424ca0e9'), 'ee424ca0e9');
    assert.equal(versionLabel('1.2.3'), 'v1.2.3');
  });

  test('pasta: a do port, a de cima ou a bin\\ dão no mesmo', async () => {
    const dir = cnfPackage();
    for (const d of [dir, path.dirname(dir), path.join(dir, 'bin')]) {
      const src = await imp.inspectSource(d, 'folder', 'AMD');
      assert.deepEqual([src.port, src.root, src.version], ['cnf', dir, 'ee424ca0e9']);
    }
  });

  test('os outros ports: LARP City pelo BUILD.txt e Vodka Continued pela placa', async () => {
    const lc = path.join(tempDir('imp-lc'), 'Larp');
    makeFakeLarp(lc, { vendor: 'AMD', version: '1.9.0-amd' });
    let src = await imp.inspectSource(pack(lc, 'x.zip'), 'archive', 'AMD');
    assert.deepEqual([src.port, src.vendor, src.version], ['larpcity', 'AMD', '1.9.0-amd']);
    const v = tempDir('imp-v');
    makeFakeVodka(v, { version: '1.3.0' });
    src = await imp.inspectSource(pack(v, 'v.zip', false), 'archive', 'AMD');
    assert.deepEqual([src.port, src.version], ['vodka-rdna', '1.3.0']);
    assert.equal((await imp.inspectSource(v, 'folder', 'NVIDIA')).port, 'vodka');
  });

  test('recusa: nada conhecido, mais de um port, arquivo que não abre e caminhos para fora', async () => {
    const empty = tempDir('imp-nada');
    write(path.join(empty, 'foto.png'));
    await assert.rejects(imp.inspectSource(empty, 'folder', 'AMD'), /Não há aqui um port/);
    await assert.rejects(imp.inspectSource(pack(empty, 'n.zip', false), 'archive', 'AMD'), /Não há aqui um port/);
    const two = tempDir('imp-dois');
    for (const c of ['aaaaaaaaaa', 'bbbbbbbbbb']) fs.cpSync(cnfPackage(c), path.join(two, `cnf-${c}`), { recursive: true });
    await assert.rejects(imp.inspectSource(two, 'folder', 'AMD'), /mais de um port/);
    const bad = path.join(empty, 'ruim.7z');
    write(bad, 'isto não é um 7z');
    await assert.rejects(imp.inspectSource(bad, 'archive', 'AMD'), /não conseguiu abrir/);
    const out = path.join(tempDir('imp-fora'), 'a', 'b');
    write(path.join(out, 'x.txt'));
    write(path.join(out, '..', 'cnf.exe'));
    const evil = path.join(tempDir('imp-evil'), 'e.zip');
    execFileSync(TAR, ['--format=zip', '-P', '-cf', evil, '-C', out, '../cnf.exe', 'x.txt']);
    await assert.rejects(imp.inspectSource(evil, 'archive', 'AMD'), /caminhos inválidos/);
  });

  test('versão no nome do arquivo', () => {
    assert.equal(imp.versionInName('Mandy-1.2.zip'), '1.2.0');
    assert.equal(imp.versionInName('tequila-v0.4.1-rc2.7z'), '0.4.1-rc2');
    assert.equal(imp.versionInName('mandy-win64.zip'), null);
  });
});

describe('CNF', () => {
  test('abertura, pasta do jogo e saves', async () => {
    const dir = cnfPackage();
    await larp.writePortBuild(dir, 'cnf', 'ee424ca0e9');
    const info = await larp.inspectLarp(dir, 'AMD');
    assert.deepEqual([info.ok, info.build.port, info.build.version, info.integrity], [true, 'cnf', 'ee424ca0e9', 'ok']);
    const game = gameDir();
    cnf.configureCnfGameDir(dir, game);
    assert.equal(fs.readFileSync(path.join(cnfData, 'game.txt'), 'utf8').trim(), path.join(game, 'game_scarlett_master.exe'));
    const c = cnf.cnfCommand(dir, game, { skipIntro: false }, { CNF_X: '1', PATH: 'p' });
    assert.deepEqual([c.exe, c.args, c.env.CNF_X, c.env.PATH], [path.join(dir, 'bin', 'cnf.exe'), [path.join(game, 'game_scarlett_master.exe')], undefined, 'p']);

    const save = path.join(cnfData, 'GameSave', '1', 'scid-7952987a', 'SAVE');
    write(save, 'antes');
    write(path.join(cnfData, 'xma', 'cache.bin'), 'c'.repeat(5000));
    assert.ok(listSaves(dir).totalBytes < 5000, 'os caches não contam como save');
    const root = tempDir('imp-bk');
    const b = await backups.createBackup({ dir: root, larpDir: dir, larpVersion: 'ee424ca0e9', reason: 'manual', containers: 1 });
    assert.ok(b, 'backup criado');
    write(save, 'depois');
    await backups.restoreBackup({ dir: root, id: b.id, larpDir: dir, larpVersion: 'ee424ca0e9', containers: 1 });
    assert.equal(fs.readFileSync(save, 'utf8'), 'antes');
    assert.ok(fs.existsSync(path.join(cnfData, 'xma', 'cache.bin')), 'os caches ficam no lugar');
    fs.rmSync(path.join(cnfData, 'GameSave'), { recursive: true });
  });

  test('pela tela: 7z ao lado do port em uso, abrir o jogo, e as telas que o CNF não tem', { timeout: 180000 }, async () => {
    const parent = tempDir('imp-ports');
    const now = path.join(parent, 'Larp');
    makeFakeLarp(now);
    const game = gameDir();
    const user = seed({ larpDir: now, larpPort: 'larpcity', gameExePath: path.join(game, 'game_scarlett_master.exe') });
    const file = pack(cnfPackage(), 'cnf-ee424ca0e9.7z');
    const { app, page, errors } = await launch(user, { ...env, VICE_STATION_TEST_PICK_BUILD: file });
    page.setDefaultTimeout(15000);
    try {
      await navigate(page, 'updates');
      await page.click('[data-testid="import-build"]');
      await page.click('[data-testid="import-file"]');
      const found = page.locator('[data-testid="import-found"]');
      await found.waitFor();
      assert.deepEqual(await found.evaluate(e => [e.dataset.port, e.dataset.version, e.dataset.replaces]), ['cnf', 'ee424ca0e9', '']);
      if (process.env.SHOTS) await page.waitForTimeout(900).then(() => page.screenshot({ path: path.join(process.env.SHOTS, 'janela.png') }));
      await page.click('[data-testid="import-run"]');
      await page.waitForSelector('[data-testid="import-result"].ok', { timeout: 60000 });
      const s = readSettings(user);
      assert.deepEqual([s.larpDir, s.larpPort], [path.join(parent, 'CNF'), 'cnf']);
      assert.ok(fs.existsSync(now) && fs.existsSync(file), 'o outro port e o original ficam');
      assert.deepEqual(fs.readdirSync(parent).filter(f => f.startsWith('.vice')), []);
      await page.click('[data-testid="import-close"]');
      await page.waitForSelector('[data-testid="import-only"]');
      assert.equal(await page.locator('[data-testid="release-history"]').count(), 0);
      if (process.env.SHOTS) await page.waitForTimeout(1200).then(() => page.screenshot({ path: path.join(process.env.SHOTS, 'atualizacoes.png') }));
      await navigate(page, 'gameSettings');
      await page.waitForSelector('[data-testid="self-managed"]');
      await navigate(page, 'game');
      await page.waitForSelector('[data-testid="self-managed"]');
      const r = await page.evaluate(() => window.viceStation.launchGame());
      assert.equal(r.ok, true, r.message);
      assert.match(fs.readFileSync(path.join(parent, 'CNF', 'logs', 'args.txt'), 'utf8'), /game_scarlett_master\.exe/);
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });

  test('pela tela: pasta já ao lado dos ports é usada no lugar; outra versão por pasta substitui', { timeout: 180000 }, async () => {
    const parent = tempDir('imp-lugar');
    makeFakeLarp(path.join(parent, 'Larp'));
    const here = path.join(parent, 'cnf-aaaaaaaaaa');
    fs.cpSync(cnfPackage('aaaaaaaaaa'), here, { recursive: true });
    const user = seed({ larpDir: path.join(parent, 'Larp') });
    let s = await launch(user, { ...env, VICE_STATION_TEST_PICK_BUILD: here });
    try {
      const p = await s.page.evaluate(() => window.viceStation.pickBuild('folder'));
      assert.deepEqual([p.ok, p.data?.inPlace, p.data?.dir], [true, true, here], p.error);
      const r = await s.page.evaluate(() => window.viceStation.importBuild());
      assert.equal(r.ok, true, r.message);
      assert.equal(readSettings(user).larpDir, here);
    } finally {
      await safeClose(s.app);
    }
    const next = cnfPackage('bbbbbbbbbb');
    s = await launch(user, { ...env, VICE_STATION_TEST_PICK_BUILD: next });
    try {
      const p = await s.page.evaluate(() => window.viceStation.pickBuild('folder'));
      assert.deepEqual([p.data?.dir, p.data?.replaces], [here, 'aaaaaaaaaa'], p.error);
      const r = await s.page.evaluate(() => window.viceStation.importBuild());
      assert.equal(r.ok, true, r.message);
      assert.equal((await larp.inspectLarp(readSettings(user).larpDir, 'AMD')).build.version, 'bbbbbbbbbb');
      assert.ok(fs.existsSync(path.join(next, 'bin', 'cnf.exe')), 'a pasta de origem não muda');
      assert.equal((await s.page.evaluate(() => window.viceStation.importBuild())).ok, false, 'sem escolher de novo, não repete');
    } finally {
      await safeClose(s.app);
    }
  });
});
