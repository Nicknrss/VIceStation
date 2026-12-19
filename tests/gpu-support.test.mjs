/**
 * Placas sem suporte (DirectX 12 Ultimate) e as regras do Diagnóstico tiradas de logs reais (1.2.6).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { cleanup, makeFakeLarp, tempDir } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { gpuSupport } = require(path.join(ROOT, 'build/shared/gpu.js'));
const dg = require(path.join(ROOT, 'build/electron/diagnose.js'));

after(cleanup);

describe('gpuSupport', () => {
  const st = name => gpuSupport({ name }).status;
  test('famílias sem DirectX 12 Ultimate', () => {
    for (const n of [
      'AMD Radeon RX 580 2048SP',
      'Radeon RX 570 Series',
      'AMD Radeon RX 5500 XT',
      'AMD Radeon RX 5700 XT',
      'AMD Radeon RX Vega 56',
      'AMD Radeon(TM) Vega 8 Graphics',
      'NVIDIA GeForce GTX 1060 6GB',
      'NVIDIA GeForce GTX 1660 SUPER',
      'NVIDIA GeForce GTX 970',
      'Intel(R) UHD Graphics 630',
      'Intel(R) Iris(R) Xe Graphics',
      'AMD Radeon R9 390',
    ]) assert.equal(st(n), 'unsupported', n);
    assert.equal(gpuSupport({ name: 'AMD Radeon RX 5500 XT' }).family, 'AMD Radeon RX 5000 (RDNA 1)');
    assert.equal(gpuSupport({ name: 'AMD Radeon RX 580 2048SP' }).family, 'AMD Radeon RX 400/500 (Polaris)');
  });
  test('placas com DirectX 12 Ultimate', () => {
    for (const n of ['NVIDIA GeForce RTX 3060', 'NVIDIA GeForce RTX 2060', 'AMD Radeon RX 6600', 'AMD Radeon RX 7900 XTX', 'AMD Radeon RX 9070 XT', 'Intel(R) Arc(TM) A770 Graphics', 'AMD Radeon 780M Graphics'])
      assert.equal(st(n), 'ok', n);
  });
  test('nome desconhecido ou vazio não é afirmado', () => {
    assert.equal(st('Microsoft Basic Render Driver'), 'unknown');
    assert.equal(gpuSupport(null).status, 'unknown');
  });
});

describe('diagnóstico: logs reais', () => {
  const larp = makeFakeLarp(tempDir('larp-gpu'));
  const title = path.join(larp, 'data', '7952987A');
  const at = new Date().toISOString();
  const ctx = (code, extra = {}) => ({
    session: { code, at, durationSec: 30, larpDir: larp },
    gpuVendor: 'AMD',
    gpuName: null,
    vramGB: 8,
    buildVendor: 'AMD',
    profile: 'series-x',
    gameExePath: null,
    gpuHighPerformance: false,
    nvHeapMb: null,
    ...extra,
  });
  const write = (play, crashes = null, options = null) => {
    fs.mkdirSync(path.join(larp, 'logs'), { recursive: true });
    fs.writeFileSync(path.join(larp, 'logs', 'play.log'), play);
    fs.mkdirSync(title, { recursive: true });
    const c = path.join(title, 'crashes.log');
    if (crashes === null) fs.rmSync(c, { force: true });
    else fs.writeFileSync(c, crashes);
    const o = path.join(larp, 'options.ini');
    if (options === null) fs.rmSync(o, { force: true });
    else fs.writeFileSync(o, options);
  };

  test('RX 5500 XT: "unsupported GPU" vira placa sem suporte, com o nome da placa', () => {
    write('\x1b[32mINFO\x1b[0m d3d12: adapter=AMD Radeon RX 5500 XT vendor=0x1002\nERROR unsupported GPU: no SV_Barycentrics and mesh shaders (SM 6.6)\n');
    const d = dg.diagnose(ctx(-1073741819));
    assert.equal(d.id, 'unsupported-gpu');
    assert.match(d.cause, /RX 5500 XT/);
    assert.ok(d.evidence.some(e => /RDNA 1/.test(e)));
    assert.deepEqual(d.actions.map(a => a.id), ['zip-logs', 'open-logs']);
  });

  test('RX 580: enhanced barriers ganha do WaterTarget que aparece depois', () => {
    write('gpu AMD Radeon RX 580 2048SP (vendor 0x1002)\nWARN skipping adapter without enhanced barriers (0x887A0004)\nframe 1\nWaterTarget: no host copy\n');
    const d = dg.diagnose(ctx(-1073740791));
    assert.equal(d.id, 'unsupported-gpu');
    assert.match(d.cause, /RX 580/);
    assert.match(d.cause, /WaterTarget/);
  });

  test('+0x2279daa: stream_budget baixo, com ação para voltar ao automático', () => {
    write('ok\n', 'breakpoint at game_scarlett_master.exe+0x2279daa\n', '[streaming]\nstream_budget = 2000\n');
    const d = dg.diagnose(ctx(-2147483645, { gpuVendor: 'NVIDIA', buildVendor: 'NVIDIA', gpuName: 'NVIDIA GeForce RTX 3060' }));
    assert.equal(d.id, 'stream-budget-low');
    const a = d.actions.find(x => x.id === 'stream-budget-default');
    assert.equal(a.done, false);
    assert.equal(d.actions[0].id, 'reinstall-larp', 'reinstalar do zero é a primeira opção para 0x80000003');
    assert.ok(d.actions[0].confirm);
  });

  test('+0x2219650: Series S com DLAA nativo', () => {
    write('ok\n', 'breakpoint at game_scarlett_master.exe+0x2219650\n');
    const d = dg.diagnose(ctx(-2147483645, { profile: 'series-s' }));
    assert.equal(d.id, 'series-s-native');
    assert.ok(d.actions.some(x => x.id === 'upscaler-mode-default'));
    assert.equal(d.actions[0].id, 'reinstall-larp');
  });

  test('parada fora do guia com stream_budget manual: sugere default, sem afirmar a causa', () => {
    write('ok\n', 'breakpoint at game_scarlett_master.exe+0x1330a44\n', '[streaming]\nstream_budget = 2500\n');
    const d = dg.diagnose(ctx(-2147483645));
    assert.equal(d.id, 'unknown');
    assert.deepEqual(d.actions.slice(0, 2).map(a => a.id), ['reinstall-larp', 'stream-budget-default']);
    assert.match(d.steps[0], /reinstalar o LARP City do zero/);
    assert.match(d.steps[1], /2500/);
    write('ok\n', 'breakpoint at game_scarlett_master.exe+0x1330a44\n');
    assert.deepEqual(dg.diagnose(ctx(-2147483645)).actions.slice(0, 2).map(a => a.id), ['reinstall-larp', 'zip-logs']);
    // Outros códigos não oferecem a reinstalação.
    assert.ok(!dg.diagnose(ctx(-1)).actions.some(a => a.id === 'reinstall-larp'));
  });

  test('DLL do jogo ausente (log real: amd_fidelityfx_loader_xbox.dll): diz qual, sem oferecer reinstalar o LARP', () => {
    const head = [
      'larp           build v1.3.0-amd (AMD build), commit 5abf5e339654',
      'title dll      xboxbvhbuilder.dll at 0x7fffa3500000',
      'bound          xboxbvhbuilder.dll: 9 hle, 48 host, 0 title, 0 missing',
      'bound          game_scarlett_master.exe: 96 hle, 419 host, 68 title, 4 missing',
      '  missing      amd_fidelityfx_loader_xbox.dll!ffxCreateContext',
      '  missing      amd_fidelityfx_loader_xbox.dll!ffxDestroyContext',
      '  missing      amd_fidelityfx_loader_xbox.dll!ffxDispatch',
      '  missing      amd_fidelityfx_loader_xbox.dll!ffxQuery',
      'larp: unhandled exception 0x80000003 at larp-image-b99f876b74d4a77f.dll+0x2237178',
    ].join('\n');
    write(head + '\n', 'breakpoint at game_scarlett_master.exe+0x2237178\n');
    const d = dg.diagnose(ctx(-2147483645));
    assert.equal(d.id, 'game-files-incomplete');
    assert.match(d.cause, /amd_fidelityfx_loader_xbox\.dll/);
    assert.match(d.cause, /reinstalar o LARP City não resolve/);
    assert.deepEqual(d.actions.map(a => a.id), ['open-game-folder', 'open-logs']);
    assert.ok(d.evidence.some(e => /4 missing/.test(e)));
    // Log que funciona: o DLL aparece em "bound" e o exe tem 0 missing; aí vale a regra geral do 0x80000003.
    write('bound          amd_fidelityfx_loader_xbox.dll: 4 hle, 18 host, 0 title, 0 missing\nbound          game_scarlett_master.exe: 96 hle, 419 host, 72 title, 0 missing\n', 'breakpoint at game_scarlett_master.exe+0x2237178\n');
    const ok = dg.diagnose(ctx(-2147483645));
    assert.equal(ok.id, 'unknown');
    assert.equal(ok.actions[0].id, 'reinstall-larp');
  });

  test('verificação preventiva da placa', async () => {
    const bad = await dg.systemChecks({ larpDir: larp, gpus: [{ name: 'AMD Radeon RX 580 2048SP', vendor: 'AMD', vramGB: 8 }], profile: null, gameExePath: null });
    assert.equal(bad.find(c => c.id === 'gpu-support').status, 'problem');
    const good = await dg.systemChecks({ larpDir: larp, gpus: [{ name: 'AMD Radeon RX 6700 XT', vendor: 'AMD', vramGB: 12 }], profile: null, gameExePath: null });
    assert.equal(good.find(c => c.id === 'gpu-support').status, 'ok');
    const unknown = await dg.systemChecks({ larpDir: larp, gpus: [{ name: 'Placa X', vendor: 'Other', vramGB: null }], profile: null, gameExePath: null });
    assert.equal(unknown.find(c => c.id === 'gpu-support'), undefined);
  });
});
