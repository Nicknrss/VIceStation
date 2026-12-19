/**
 * VODKA/Vodka Nvidia (fork do LARP só para NVIDIA RTX), Vodka AMD (fork para AMD Radeon) e o novo site
 * do LARP City (git.larpcity.xyz, Forgejo).
 *  - regras: só RTX pode usar o Vodka Nvidia; só AMD dedicada pode usar o Vodka AMD; o resto fica no LARP City;
 *  - releases: LARP City pela API do Forgejo (sha256 das notas ou do SHA256SUMS.txt), github.com como reserva;
 *    VODKA e Vodka AMD pelas páginas do github.com (o VODKA também pelo espelho git.gtahub.st);
 *  - pasta do VODKA/RDNA: reconhecida sem BUILD.txt, versão pelo CHANGELOG.md, BUILD.txt próprio do VIceStation;
 *  - de ponta a ponta: placa RTX vê as duas opções com a mais recente marcada, instala o Vodka Nvidia ao lado do
 *    LARP City levando os saves, com componentes e launcher-config.json; placa AMD vê o Vodka AMD, nunca o Nvidia.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { createRequire } from 'node:module';
import { ROOT, cleanup, launch, makeFakeLarp, makeFakeLarpZip, makeFakeVodka, makeFakeVodkaZip, navigate, readSettings, safeClose, serveForge, serveGithubWeb, sha256, tempDir } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const releasesMod = require(path.join(ROOT, 'build/electron/larp-releases.js'));
const larpMod = require(path.join(ROOT, 'build/electron/larp.js'));
const vodkaMod = require(path.join(ROOT, 'build/electron/vodka.js'));
const gpu = require(path.join(ROOT, 'build/shared/gpu.js'));
const versions = require(path.join(ROOT, 'build/shared/versions.js'));

const NV = (name, vramGB = 12) => ({ name, vendor: 'NVIDIA', vramGB, vramSource: 'registry', driver: '1', deviceId: 'PCI\\VEN_10DE' });
const AMD = (name, vramGB = 16) => ({ name, vendor: 'AMD', vramGB, vramSource: 'registry', driver: '1', deviceId: 'PCI\\VEN_1002' });

describe('VODKA: quem pode usar', () => {
  test('só NVIDIA RTX; GTX, AMD e Intel ficam no LARP City', () => {
    assert.equal(gpu.isRtx(NV('NVIDIA GeForce RTX 4070')), true);
    assert.equal(gpu.isRtx(NV('NVIDIA RTX A4000')), true);
    assert.equal(gpu.isRtx(NV('NVIDIA GeForce GTX 1660 SUPER')), false);
    assert.equal(gpu.isRtx(AMD('AMD Radeon RX 9070 XT')), false);
    assert.equal(gpu.canUseVodka([NV('NVIDIA GeForce RTX 3060')]), true);
    assert.equal(gpu.canUseVodka([AMD('AMD Radeon RX 7800 XT')]), false);
    assert.equal(gpu.canUseVodka([NV('NVIDIA GeForce GTX 1080')]), false);
    // Notebook: integrada AMD + RTX dedicada vale; se o usuário escolheu a build AMD, não.
    const hybrid = [AMD('AMD Radeon(TM) Graphics', 2), NV('NVIDIA GeForce RTX 4060 Laptop GPU', 8)];
    assert.equal(gpu.canUseVodka(hybrid), true);
    assert.equal(gpu.canUseVodka(hybrid, 'AMD'), false);
    assert.equal(gpu.effectivePort([AMD('AMD Radeon RX 9070 XT')], null, 'vodka'), 'larpcity', 'AMD nunca usa o VODKA');
    assert.equal(gpu.effectivePort([NV('NVIDIA GeForce RTX 4090')], null, 'vodka'), 'vodka');
    assert.equal(gpu.effectivePort([NV('NVIDIA GeForce RTX 4090')], null, null, 'vodka'), 'vodka', 'sem escolha: o instalado');
    assert.equal(gpu.effectivePort([NV('NVIDIA GeForce RTX 4090')], null, null, null), 'larpcity');
    // Vodka AMD: só AMD dedicada na build escolhida; integrada e NVIDIA ficam fora.
    assert.equal(gpu.canUseVodkaRdna([AMD('AMD Radeon RX 7800 XT')]), true);
    assert.equal(gpu.canUseVodkaRdna([NV('NVIDIA GeForce RTX 3060')]), false);
    assert.equal(gpu.canUseVodkaRdna([AMD('AMD Radeon(TM) Graphics', 2)]), false, 'integrada não roda o RDNA');
    const hybridRdna = [AMD('AMD Radeon(TM) Graphics', 2), NV('NVIDIA GeForce RTX 4060 Laptop GPU', 8)];
    assert.equal(gpu.canUseVodkaRdna(hybridRdna), false, 'build escolhida é a NVIDIA');
    assert.equal(gpu.canUseVodkaRdna(hybridRdna, 'AMD'), false, 'a AMD escolhida é a integrada');
    assert.equal(gpu.effectivePort([AMD('AMD Radeon RX 9070 XT')], null, 'vodka-rdna'), 'vodka-rdna');
    assert.equal(gpu.effectivePort([AMD('AMD Radeon RX 9070 XT')], null, null, 'vodka-rdna'), 'vodka-rdna', 'sem escolha: o instalado');
    assert.equal(gpu.effectivePort([NV('NVIDIA GeForce RTX 4090')], null, 'vodka-rdna'), 'larpcity', 'RTX nunca usa o Vodka AMD');
  });

  test('versão por port e a mais recente entre os dois pela data', () => {
    const r = (tag, port, publishedAt, variant = 'NVIDIA') => ({ tag, name: tag, prerelease: false, publishedAt, body: '', htmlUrl: '', port, assets: [{ name: 'x.zip', size: 1, url: '', sha256: null, variant, kind: 'FULL', port }] });
    const list = [r('v0.5.5', 'vodka', '2026-12-11T05:00:00Z'), r('v1.3.0', 'larpcity', '2026-12-09T00:00:00Z')];
    assert.equal(versions.pickFull(list, 'NVIDIA', false).release.tag, 'v1.3.0', 'padrão: LARP City');
    assert.equal(versions.pickFull(list, 'NVIDIA', false, 'vodka').release.tag, 'v0.5.5');
    assert.equal(versions.pickFull(list, 'AMD', false, 'vodka'), null);
    assert.equal(versions.newestPort({ larpcity: { release: list[1] }, vodka: { release: list[0] } }), 'vodka');
    assert.equal(versions.newestPort({ larpcity: { release: list[1] }, vodka: null }), 'larpcity');
    const rdna = r('v1.2.3', 'vodka-rdna', '2026-12-12T00:00:00Z', 'AMD');
    assert.equal(versions.pickFull([rdna], 'AMD', false, 'vodka-rdna').release.tag, 'v1.2.3');
    assert.equal(versions.pickFull([rdna], 'NVIDIA', false, 'vodka-rdna'), null, 'o pacote do RDNA é AMD');
    assert.equal(versions.newestPort({ larpcity: { release: list[1] }, 'vodka-rdna': { release: rdna } }), 'vodka-rdna');
  });
});

describe('VODKA: pasta e abertura', () => {
  test('pasta extraída à mão (sem BUILD.txt): reconhecida, versão do CHANGELOG.md, componentes faltando só avisam', async () => {
    const dir = makeFakeVodka(path.join(tempDir('vodka-manual'), 'VODKA'), { version: '0.5.5' });
    assert.equal(larpMod.portOf(dir), 'vodka');
    assert.equal(larpMod.larpPaths(dir).larpExe, path.join(dir, 'vodka.exe'));
    const info = await larpMod.inspectLarp(dir, 'NVIDIA');
    assert.equal(info.ok, true, info.problems.join(' '));
    assert.equal(info.build.port, 'vodka');
    assert.equal(info.build.version, '0.5.5');
    assert.equal(info.build.vendor, 'NVIDIA');
    assert.equal(info.integrity, 'unknown');
    assert.ok(info.warnings.some(w => /componentes do VODKA/.test(w)));
    // Pasta-mãe com uma pasta do VODKA dentro também vale.
    assert.equal((await larpMod.inspectLarp(path.dirname(dir), 'NVIDIA')).dir, dir);
  });

  test('BUILD.txt do VIceStation: integridade conferida; vodka.exe trocado por fora vira aviso e vale o CHANGELOG', async () => {
    const dir = makeFakeVodka(tempDir('vodka-build'), { version: '0.5.5' });
    await larpMod.writeVodkaBuild(dir, '0.5.5', 'v0.5.5');
    const build = larpMod.parseBuildTxt(fs.readFileSync(path.join(dir, 'BUILD.txt'), 'utf8'));
    assert.equal(build.port, 'vodka');
    assert.equal(build.kind, 'FULL');
    assert.equal(build.vendor, 'NVIDIA');
    assert.equal(build.larpExeSha256, sha256(fs.readFileSync(path.join(dir, 'vodka.exe'))).toUpperCase());
    assert.equal((await larpMod.inspectLarp(dir, 'NVIDIA')).integrity, 'ok');
    // O launcher do VODKA se atualizou sozinho: exe e CHANGELOG novos, BUILD.txt antigo.
    fs.writeFileSync(path.join(dir, 'vodka.exe'), Buffer.alloc(4096, 9));
    fs.writeFileSync(path.join(dir, 'CHANGELOG.md'), '# Changelog\n\n## 0.5.6 — newer\n');
    const info = await larpMod.inspectLarp(dir, 'NVIDIA');
    assert.equal(info.integrity, 'mismatch');
    assert.equal(info.ok, true, 'não impede jogar');
    assert.equal(info.build.version, '0.5.6');
    // AMD: avisa que o VODKA é só para RTX. Sem shader-replace: problema.
    assert.ok((await larpMod.inspectLarp(dir, 'AMD')).warnings.some(w => /só funciona em placas NVIDIA RTX/.test(w)));
    fs.rmSync(path.join(dir, 'shader-replace'), { recursive: true });
    assert.equal((await larpMod.inspectLarp(dir, 'NVIDIA')).ok, false);
    // O LARP City continua como antes.
    const larp = makeFakeLarp(tempDir('larp-still'), { vendor: 'NVIDIA', version: '9.9.9' });
    assert.equal(larpMod.portOf(larp), 'larpcity');
    assert.equal((await larpMod.inspectLarp(larp, 'NVIDIA')).build.port, 'larpcity');
  });

  test('comando de abertura igual ao do launcher do VODKA, com options.ini do VIceStation', () => {
    const dir = makeFakeVodka(tempDir('vodka-cmd'));
    const game = tempDir('vodka-game');
    fs.writeFileSync(path.join(game, 'game_scarlett_master.exe'), 'x');
    fs.writeFileSync(path.join(dir, 'options.ini'), larpMod.VODKA_OPTIONS_INI.replace('frame_rate = default', 'frame_rate = 30').replace('stream_budget = default', 'stream_budget = 2500'));
    fs.mkdirSync(path.join(dir, 'streamline'));
    fs.writeFileSync(path.join(dir, 'streamline', 'sl.interposer.dll'), 'x');
    fs.mkdirSync(path.join(dir, 'mfg'));
    fs.writeFileSync(path.join(dir, 'mfg', 'MFGUnlocker.dll'), 'x');
    const { exe, args, env } = vodkaMod.vodkaCommand(dir, game, 'series-s', { PATH: 'p', LARP_DATA_DIR: 'C:\\outro', LARP_PIPELINE_WORKERS: '4' }, true, [], { vendor: 'NVIDIA', name: 'NVIDIA GeForce RTX 3070' });
    assert.equal(exe, path.join(dir, 'vodka.exe'));
    assert.deepEqual(args, ['run', path.join(game, 'game_scarlett_master.exe'), '--execute', '--console', 'series-s', '--stream-budget', '2500', '--', '-skipToIIS']);
    assert.equal(env.LARP_GAME_DIR, game);
    assert.equal(env.LARP_DATA_DIR, path.join(dir, 'data'), 'saves na pasta do VODKA, não no LARP_DATA_DIR do sistema');
    assert.equal(env.LARP_CACHE_DIR, path.join(dir, 'cache'));
    assert.equal(env.LARP_SHADER_REPLACE, path.join(dir, 'shader-replace'));
    assert.equal(env.LARP_STREAMLINE_DIR, path.join(dir, 'streamline'));
    assert.equal(env.LARP_MFG_UNLOCKER, path.join(dir, 'mfg', 'MFGUnlocker.dll'));
    assert.equal(env.LARP_FRAME_RATE, '30');
    assert.equal(env.LARP_PIPELINE_WORKERS, '4', 'variáveis do usuário que o VODKA não controla passam');
    assert.equal(env.PATH, 'p');
    assert.ok(fs.existsSync(path.join(dir, 'data', '7952987A')));
    // Series X e sem options: sem --stream-budget nem LARP_FRAME_RATE.
    fs.rmSync(path.join(dir, 'options.ini'));
    const x = vodkaMod.vodkaCommand(dir, game, 'series-x', {});
    assert.deepEqual(x.args.slice(3, 6), ['--console', 'series-x', '--']);
    assert.equal(x.env.LARP_FRAME_RATE, undefined);
    // "Pular a intro" desligado: sem -skipToIIS depois do --.
    assert.deepEqual(vodkaMod.vodkaCommand(dir, game, 'series-x', {}, false).args.slice(-1), ['--']);
  });

  test('DLSS como o launcher 0.8.1: MFG Unlocker só onde ele carrega, nunca com o INT8, nada de DLSS fora da NVIDIA', () => {
    const dir = makeFakeVodka(tempDir('vodka-dlss'));
    const game = tempDir('vodka-dlss-game');
    fs.writeFileSync(path.join(game, 'game_scarlett_master.exe'), 'x');
    fs.mkdirSync(path.join(dir, 'streamline'));
    fs.writeFileSync(path.join(dir, 'streamline', 'sl.interposer.dll'), 'x');
    fs.mkdirSync(path.join(dir, 'mfg'));
    fs.writeFileSync(path.join(dir, 'mfg', 'MFGUnlocker.dll'), 'x');
    const run = (name, vendor = 'NVIDIA', env = {}) => vodkaMod.vodkaCommand(dir, game, 'series-x', env, true, [], { vendor, name }).env;
    assert.equal(vodkaMod.nvidiaArch('NVIDIA GeForce RTX 3070'), 'ampere');
    assert.equal(vodkaMod.nvidiaArch('NVIDIA GeForce RTX 2060 SUPER'), 'turing');
    assert.equal(vodkaMod.nvidiaArch('NVIDIA GeForce RTX 4070 Ti'), 'ada');
    assert.equal(vodkaMod.nvidiaArch('NVIDIA GeForce RTX 5080'), 'blackwell');
    // RTX 50: o Unlocker nunca entra (o launcher não carrega; era a diferença do VIceStation até a 3.4.0).
    assert.equal(run('NVIDIA GeForce RTX 5080').LARP_MFG_UNLOCKER, undefined);
    // RTX 40 sem geração de quadros DLSS acima de 2x: sem Unlocker; com 3x de DLSS no settings.ini, com.
    assert.equal(run('NVIDIA GeForce RTX 4070').LARP_MFG_UNLOCKER, undefined);
    assert.equal(run('NVIDIA GeForce RTX 4070', 'NVIDIA', { LARP_FRAME_GENERATION: '3x', LARP_FRAME_GENERATOR: 'dlss' }).LARP_MFG_UNLOCKER, path.join(dir, 'mfg', 'MFGUnlocker.dll'));
    // XeSS escolhido: nada de plugin do DLSS, e o LARP_XESS_FG vai junto.
    const xess = run('NVIDIA GeForce RTX 3070', 'NVIDIA', { LARP_FRAME_GENERATOR: 'xess', LARP_FRAME_GENERATION: '2x' });
    assert.equal(xess.LARP_MFG_UNLOCKER, undefined);
    assert.equal(xess.LARP_XESS_FG, '2');
    // INT8 numa RTX 30: o proxy INT8 e a geração dele, sem o Unlocker.
    const cfg = path.join(dir, 'launcher-config.json');
    fs.writeFileSync(cfg, JSON.stringify({ launch: { dlssInt8: 'auto', dlssPreset: 'k' } }));
    const int8 = run('NVIDIA GeForce RTX 3060');
    assert.equal(int8.LARP_MFG_UNLOCKER, undefined);
    assert.equal(int8.LARP_DLSS_INT8, 'auto');
    assert.equal(int8.LARP_DLSS_INT8_FG, '1');
    assert.equal(int8.LARP_DLSS_PRESET, 'k');
    // Placa AMD: nada de DLSS, INT8 ou Unlocker, mesmo com eles salvos no launcher-config.
    const amd = run('AMD Radeon RX 9070 XT', 'AMD');
    for (const k of ['LARP_MFG_UNLOCKER', 'LARP_DLSS_INT8', 'LARP_DLSS_INT8_FG', 'LARP_DLSS_PRESET']) assert.equal(amd[k], undefined, k);
    // Threads de sub-render: automático sem a variável; um valor fora da faixa vai para 5 a 8.
    assert.equal(amd.LARP_SUBRENDER_WORKERS, undefined);
    fs.writeFileSync(cfg, JSON.stringify({ launch: { subrenderWorkers: 3, rainFix: true } }));
    const w = run('NVIDIA GeForce RTX 3070');
    assert.equal(w.LARP_SUBRENDER_WORKERS, '5');
    assert.equal(w.LARP_RAIN_FIX, '1');
  });

  test('abertura compatível: sem as variáveis dos Ajustes do jogo nem o options.ini do VIceStation', () => {
    const dir = makeFakeVodka(tempDir('vodka-compat'));
    const game = tempDir('vodka-compat-game');
    fs.writeFileSync(path.join(game, 'game_scarlett_master.exe'), 'x');
    fs.writeFileSync(path.join(dir, 'options.ini'), larpMod.VODKA_OPTIONS_INI.replace('frame_rate = default', 'frame_rate = 30').replace('stream_budget = default', 'stream_budget = 2500'));
    const normal = vodkaMod.vodkaCommand(dir, game, 'series-x', {}, true, [], { vendor: 'NVIDIA', name: 'NVIDIA GeForce RTX 3070' });
    const compat = vodkaMod.vodkaCommand(dir, game, 'series-x', {}, true, [], { vendor: 'NVIDIA', name: 'NVIDIA GeForce RTX 3070' }, true);
    assert.equal(normal.env.LARP_FRAME_RATE, '30');
    assert.equal(compat.env.LARP_FRAME_RATE, undefined);
    assert.ok(normal.args.includes('--stream-budget'));
    assert.ok(!compat.args.includes('--stream-budget'));
    assert.equal(compat.env.LARP_GAME_DIR, game);
    assert.equal(compat.env.LARP_DATA_DIR, path.join(dir, 'data'));
  });

  test('componentes: o get-runtimes.ps1 do pacote recebe a lista certa; launcher-config.json mantém as escolhas do usuário', async () => {
    const dir = makeFakeVodka(path.join(tempDir('vodka rt'), "pasta d'o VODKA"));
    assert.deepEqual(vodkaMod.missingRuntimes(dir), ['D3D12', 'DLSS', 'Streamline', 'MFG', 'FSR', 'SDL3']);
    await vodkaMod.installRuntimes(dir);
    assert.deepEqual(vodkaMod.missingRuntimes(dir), []);
    // O script falso grava quantos componentes recebeu: a lista chegou como array, não como um texto só.
    assert.equal(fs.readFileSync(path.join(dir, 'SDL3.dll'), 'utf8').trim(), '6');
    // O XeSS é opcional e vem num pedido à parte: se faltar, não derruba os obrigatórios.
    assert.equal(fs.readFileSync(path.join(dir, 'xess', 'libxess.dll'), 'utf8').trim(), '1');

    fs.writeFileSync(path.join(dir, 'launcher-config.json'), JSON.stringify({ paths: { gameDir: 'C:\\velho', bindings: 'C:\\b.ini' }, launch: { console: 'series-s' }, language: 'pt-BR' }));
    await vodkaMod.syncLauncherConfig(dir, 'D:\\Jogo');
    const cfg = JSON.parse(fs.readFileSync(path.join(dir, 'launcher-config.json'), 'utf8'));
    assert.equal(cfg.paths.gameDir, 'D:\\Jogo');
    assert.equal(cfg.paths.dataDir, path.join(dir, 'data'));
    assert.equal(cfg.paths.cacheDir, path.join(dir, 'cache'));
    assert.equal(cfg.paths.larpExe, path.join(dir, 'vodka.exe'));
    assert.equal(cfg.paths.bindings, 'C:\\b.ini');
    assert.deepEqual(cfg.launch, { console: 'series-s' });
    assert.equal(cfg.language, 'pt-BR');
  });
});

// ---------- Servidores locais: Forgejo do LARP City e github.com do VODKA ----------
let server;
let base;
let forgeDown = false;
const files = new Map();
let forgeReleases = [];
let larpGithubReleases = [];
let vodkaReleases = [];
let rdnaReleases = [];
const hits = [];

function file(name, buf) {
  files.set(name, buf);
  return `${base}/dl/releases/download/v/${encodeURIComponent(name)}`;
}

before(async () => {
  server = http.createServer((req, res) => {
    hits.push(req.url);
    const m = /^\/dl\/releases\/download\/v\/(.+)$/.exec(req.url);
    if (m) {
      const buf = files.get(decodeURIComponent(m[1]));
      if (!buf) return res.writeHead(404).end();
      return res.writeHead(200, { 'Content-Length': buf.length }).end(buf);
    }
    if (req.url.startsWith('/forge/')) {
      if (forgeDown) return res.writeHead(502).end();
      req.url = req.url.slice('/forge'.length);
      if (serveForge(req, res, forgeReleases)) return;
    } else if (req.url.startsWith('/vodka/')) {
      req.url = req.url.slice('/vodka'.length);
      if (serveGithubWeb(req, res, vodkaReleases)) return;
    } else if (req.url.startsWith('/rdna/')) {
      req.url = req.url.slice('/rdna'.length);
      if (serveGithubWeb(req, res, rdnaReleases)) return;
    } else if (req.url.startsWith('/larpgh/')) {
      req.url = req.url.slice('/larpgh'.length);
      if (serveGithubWeb(req, res, larpGithubReleases)) return;
    }
    res.writeHead(404).end();
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
  const z = tempDir('vzips');
  const nv = makeFakeLarpZip(path.join(z, 'nv.zip'), { vendor: 'NVIDIA', version: '9.9.9' });
  const amd = makeFakeLarpZip(path.join(z, 'amd.zip'), { vendor: 'AMD', version: '9.9.9-amd' });
  const vodka = makeFakeVodkaZip(path.join(z, 'vodka-win64.zip'), { version: '0.9.9' });
  const rdna = makeFakeVodkaZip(path.join(z, 'vodka-rdna-win64.zip'), { version: '1.2.3' });
  const nvName = 'larp-v9.9.9-windows-FULL.zip';
  const amdName = 'larp-v9.9.9-amd-windows-amd-FULL.zip';
  // Hash do pacote NVIDIA nas notas ("nome  HASH"); o do AMD só no SHA256SUMS.txt ("HASH  nome").
  const sums = Buffer.from(`${sha256(amd).toUpperCase()}  ${amdName}\n`);
  forgeReleases = [
    {
      tag_name: 'v9.9.9', name: 'LarpCity v9.9.9 - NVIDIA, AMD', draft: false, prerelease: false, published_at: '2026-12-09T00:00:00Z',
      html_url: 'https://git.larpcity.xyz/larpcity/larp/releases/tag/v9.9.9',
      body: `## SHA-256\n\n    ${nvName}                 ${sha256(nv).toUpperCase()}\n    bin\\larp.exe (NVIDIA)   ${'B'.repeat(64)}\n`,
      assets: [
        { name: nvName, size: nv.length, browser_download_url: file(nvName, nv) },
        { name: amdName, size: amd.length, browser_download_url: file(amdName, amd) },
        { name: 'SHA256SUMS.txt', size: sums.length, browser_download_url: file('SHA256SUMS.txt', sums) },
      ],
    },
    {
      tag_name: 'v9.9.9-linux', name: 'LarpCity Linux', draft: false, prerelease: false, published_at: '2026-12-09T01:00:00Z', html_url: 'x', body: '',
      assets: [{ name: 'larp-v9.9.9-linux-linux-FULL.zip', size: 1, browser_download_url: file('l.zip', Buffer.from('x')) }],
    },
  ];
  larpGithubReleases = [
    {
      tag_name: 'v9.9.8', name: 'LarpCity v9.9.8 (GitHub)', draft: false, prerelease: false, published_at: '2026-12-01T00:00:00Z', body: 'reserva',
      assets: [{ name: 'larp-v9.9.8-windows-FULL.zip', size: nv.length, browser_download_url: file('larp-v9.9.8-windows-FULL.zip', nv), digest: `sha256:${sha256(nv)}` }],
    },
  ];
  vodkaReleases = [
    {
      tag_name: 'v0.9.9', name: 'VODKA v0.9.9 — test', draft: false, prerelease: false, published_at: '2026-12-11T05:00:00Z', body: 'VODKA test notes',
      assets: [
        { name: 'vodka-win64.zip', size: vodka.length, browser_download_url: file('vodka-win64.zip', vodka), digest: `sha256:${sha256(vodka)}` },
        { name: 'SHA256SUMS.txt', size: 10, browser_download_url: file('vs.txt', Buffer.from('x')), digest: null },
      ],
    },
  ];
  rdnaReleases = [
    {
      tag_name: 'v1.2.3', name: 'Vodka AMD v1.2.3 — test', draft: false, prerelease: false, published_at: '2026-12-12T00:00:00Z', body: 'Vodka AMD test notes',
      assets: [
        { name: 'vodka-rdna-win64.zip', size: rdna.length, browser_download_url: file('vodka-rdna-win64.zip', rdna), digest: `sha256:${sha256(rdna)}` },
        { name: 'SHA256SUMS.txt', size: 10, browser_download_url: file('rs.txt', Buffer.from('x')), digest: null },
      ],
    },
  ];
});

after(async () => {
  await cleanup();
  server?.close();
});

describe('releases: LARP City no Forgejo, VODKA no GitHub', () => {
  test('Forgejo e github.com unidos por tag; sha256 das notas e do SHA256SUMS.txt; Linux de fora; VODKA com o port certo', async () => {
    const saved = { ...process.env };
    Object.assign(process.env, { VICE_STATION_LARP_API: `${base}/larpgh`, VICE_STATION_LARP_FORGE: `${base}/forge`, VICE_STATION_VODKA_API: `${base}/vodka`, VICE_STATION_VODKA_RDNA_API: `${base}/rdna` });
    try {
      const cache = path.join(tempDir('rel-cache'), 'larp-releases.json');
      hits.length = 0;
      const r = await releasesMod.fetchReleases(cache);
      assert.equal(r.error, undefined);
      assert.equal(r.vodkaError, undefined);
      assert.equal(r.vodkaRdnaError, undefined);
      const larp = r.releases.filter(x => x.port === 'larpcity');
      const vodka = r.releases.filter(x => x.port === 'vodka');
      assert.deepEqual(larp.map(x => x.tag), ['v9.9.9', 'v9.9.8'], 'do Forgejo e do github.com, unidas por tag, sem Linux');
      const nv = larp[0].assets.find(a => a.variant === 'NVIDIA');
      const amd = larp[0].assets.find(a => a.variant === 'AMD');
      assert.equal(nv.sha256, sha256(files.get('larp-v9.9.9-windows-FULL.zip')), 'das notas');
      assert.equal(amd.sha256, sha256(files.get('larp-v9.9.9-amd-windows-amd-FULL.zip')), 'do SHA256SUMS.txt');
      assert.equal(larp[0].htmlUrl, 'https://git.larpcity.xyz/larpcity/larp/releases/tag/v9.9.9');
      assert.equal(vodka.length, 1);
      assert.deepEqual(vodka[0].assets.map(a => [a.name, a.variant, a.kind, a.port]), [['vodka-win64.zip', 'NVIDIA', 'FULL', 'vodka']]);
      assert.equal(vodka[0].htmlUrl, 'https://github.com/skuza-oss/vodka/releases/tag/v0.9.9');
      const rdnaList = r.releases.filter(x => x.port === 'vodka-rdna');
      assert.equal(rdnaList.length, 1);
      assert.deepEqual(rdnaList[0].assets.map(a => [a.name, a.variant, a.kind, a.port]), [['vodka-rdna-win64.zip', 'AMD', 'FULL', 'vodka-rdna']]);
      assert.equal(rdnaList[0].htmlUrl, 'https://github.com/VGLALALA/vodka-rdna/releases/tag/v1.2.3');
      assert.equal(hits.filter(h => h.startsWith('/forge/')).length, 1, `uma só consulta ao Forgejo: ${hits.join(' ')}`);
      assert.ok(hits.some(h => h.startsWith('/larpgh/releases/latest')), 'o github.com também é consultado com o Forgejo no ar (as fontes são unidas)');
      // Na segunda consulta o SHA256SUMS.txt já está guardado.
      hits.length = 0;
      await releasesMod.fetchReleases(cache);
      assert.ok(!hits.some(h => h.endsWith('/SHA256SUMS.txt')));

      // Forgejo fora do ar: as páginas do github.com/larpcity/larp tomam o lugar.
      forgeDown = true;
      hits.length = 0;
      const g = await releasesMod.fetchReleases(cache);
      assert.equal(g.error, undefined, JSON.stringify(g).slice(0, 600) + hits.join(' '));
      assert.deepEqual(g.releases.filter(x => x.port === 'larpcity').map(x => x.tag), ['v9.9.8'], JSON.stringify(g).slice(0, 900) + ' HITS ' + hits.join(' '));
    } finally {
      forgeDown = false;
      for (const k of ['VICE_STATION_LARP_API', 'VICE_STATION_LARP_FORGE', 'VICE_STATION_VODKA_API', 'VICE_STATION_VODKA_RDNA_API']) {
        if (saved[k] === undefined) delete process.env[k];
        else process.env[k] = saved[k];
      }
    }
  });
});

/** Configuração pronta com uma placa fixa e, se pedido, um LARP City instalado com um save. */
function prepared(name, gpuDetails, { withLarp = false, extra = {} } = {}) {
  const dir = tempDir(name);
  const game = tempDir('game');
  fs.writeFileSync(path.join(game, 'Game_Scarlett_Master.exe'), Buffer.alloc(4096, 1));
  let larpDir = null;
  if (withLarp) {
    const parent = tempDir('jogos');
    larpDir = makeFakeLarp(path.join(parent, 'Larp NVIDIA'), { vendor: 'NVIDIA', version: '9.9.9' });
    const saves = path.join(larpDir, 'data', '7952987A', 'saves', 'slot');
    fs.mkdirSync(saves, { recursive: true });
    fs.writeFileSync(path.join(saves, 'SARC0000'), 'meu save');
    fs.mkdirSync(path.join(larpDir, 'data', '7952987A', 'storage'), { recursive: true });
    fs.writeFileSync(path.join(larpDir, 'controls.ini'), 'profile = custom\n');
  }
  fs.writeFileSync(
    path.join(dir, 'settings.json'),
    JSON.stringify({
      schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true,
      gameExePath: path.join(game, 'Game_Scarlett_Master.exe'), larpDir, profile: 'series-x',
      onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '2.0.1' },
      systemInfo: {
        os: 'Windows 11', osName: 'Windows 11', osVersion: '24H2', osBuild: '26100', arch: '64 bits', cpu: 'CPU', cpuName: 'CPU',
        physicalCores: 8, logicalCores: 16, ram: '32 GB', ramGB: 32, gpu: gpuDetails[0].name, gpuDetails, detectedAt: '2026-12-09T00:00:00Z',
      },
      ...extra,
    }),
  );
  return { dir, larpDir };
}

describe('VODKA na interface', { timeout: 300000 }, () => {
  const env = extra => ({ VICE_STATION_LARP_API: `${base}/larpgh`, VICE_STATION_LARP_FORGE: `${base}/forge`, VICE_STATION_VODKA_API: `${base}/vodka`, VICE_STATION_VODKA_RDNA_API: `${base}/rdna`, ...extra });

  test('RTX com LARP City: aviso na inicialização com as duas versões e a mais recente; "Agora não" não volta', { timeout: 90000 }, async () => {
    const { dir } = prepared('vodka-prompt', [NV('NVIDIA GeForce RTX 4070')], { withLarp: true });
    let { app, page, errors } = await launch(dir, env());
    try {
      await page.waitForSelector('[data-testid="port-prompt"]');
      await page.waitForSelector('[data-testid="port-prompt"] [data-testid="port-version-vodka"]:has-text("v0.9.9")');
      await page.waitForSelector('[data-testid="port-prompt"] [data-testid="port-version-larpcity"]:has-text("v9.9.9")');
      // O VODKA saiu depois (11/12 contra 09/12): é ele que leva o selo.
      assert.equal(await page.locator('[data-testid="port-vodka"] [data-testid="port-newest"]').count(), 1);
      assert.equal(await page.locator('[data-testid="port-larpcity"] [data-testid="port-newest"]').count(), 0);
      await page.click('[data-testid="port-prompt-later"]');
      await page.waitForSelector('[data-testid="port-prompt"]', { state: 'detached' });
      assert.equal(readSettings(dir).portPromptSeen, true);
      assert.equal(readSettings(dir).larpPort ?? null, null, '"Agora não" não muda o port');
      assert.deepEqual(errors, [], errors.join('\n'));
    } finally {
      await safeClose(app);
    }
    ({ app, page, errors } = await launch(dir, env()));
    try {
      await page.waitForTimeout(1500);
      assert.equal(await page.locator('[data-testid="port-prompt"]').count(), 0, 'não aparece de novo');
    } finally {
      await safeClose(app);
    }
  });

  test('RTX: escolhe o VODKA em Atualizações e instala ao lado do LARP City, com os saves, componentes e config do launcher', { timeout: 120000 }, async () => {
    const { dir, larpDir } = prepared('vodka-install', [NV('NVIDIA GeForce RTX 4070')], { withLarp: true, extra: { portPromptSeen: true } });
    const parent = path.dirname(larpDir);
    const { app, page, errors } = await launch(dir, env());
    try {
      await navigate(page, 'updates', 'Atualizações');
      await page.waitForSelector('[data-testid="port-choice"]');
      await page.waitForSelector('[data-testid="port-eyebrow"]:has-text("LARP CITY")');
      await page.waitForSelector('[data-testid="port-larpcity"][aria-checked="true"]');
      await page.click('[data-testid="port-vodka"]');
      await page.waitForSelector('[data-testid="port-eyebrow"]:has-text("VODKA")');
      await page.waitForSelector('[data-testid="latest-version"]:has-text("v0.9.9")');
      assert.match(await page.locator('[data-testid="update-status"]').innerText(), /Instalado: LARP City\. Escolhido: Vodka Nvidia\./);
      await page.waitForSelector('[data-testid="install-dir-hint"]:has-text("O Vodka Nvidia é instalado numa pasta própria")');
      await page.waitForSelector('[data-testid="vodka-install-note"]');
      // O histórico mostra só as releases do VODKA.
      assert.deepEqual(await page.locator('[data-testid="release-item"]').evaluateAll(els => els.map(e => e.getAttribute('data-tag'))), ['v0.9.9']);
      await page.click('[data-testid="start-install"]');
      await page.waitForSelector('[data-testid="install-result"]', { timeout: 60000 });
      assert.match(await page.locator('[data-testid="install-result"]').innerText(), /instalado em/);
      await page.waitForSelector('[data-testid="installed-version"]:has-text("v0.9.9")');

      const vodkaDir = path.join(parent, 'VODKA');
      const s = readSettings(dir);
      assert.equal(s.larpDir, vodkaDir);
      assert.equal(s.larpPort, 'vodka');
      const build = fs.readFileSync(path.join(vodkaDir, 'BUILD.txt'), 'utf8');
      assert.match(build, /^VODKA v0\.9\.9 - Windows NVIDIA \(FULL\)/);
      assert.match(build, /Port: vodka/);
      // Saves do LARP City vieram; controles do LARP não (são de cada port). O LARP City ficou intacto.
      assert.equal(fs.readFileSync(path.join(vodkaDir, 'data', '7952987A', 'saves', 'slot', 'SARC0000'), 'utf8'), 'meu save');
      assert.ok(!fs.existsSync(path.join(vodkaDir, 'controls.ini')));
      assert.ok(fs.existsSync(path.join(larpDir, 'data', '7952987A', 'saves', 'slot', 'SARC0000')));
      assert.ok(fs.existsSync(path.join(larpDir, 'bin', 'larp.exe')));
      // Componentes pelo get-runtimes.ps1 do pacote, options.ini e launcher-config.json do VIceStation.
      assert.deepEqual(vodkaMod.missingRuntimes(vodkaDir), []);
      assert.match(fs.readFileSync(path.join(vodkaDir, 'options.ini'), 'utf8'), /frame_rate = default/);
      const cfg = JSON.parse(fs.readFileSync(path.join(vodkaDir, 'launcher-config.json'), 'utf8'));
      assert.equal(cfg.paths.dataDir, path.join(vodkaDir, 'data'));
      assert.deepEqual(fs.readdirSync(parent).sort(), ['Larp NVIDIA', 'VODKA'], 'sem temporários');

      // Controles: o mesmo editor do LARP City, gravando no bindings.ini do VODKA.
      await navigate(page, 'controls', 'Controles');
      await page.waitForSelector('[data-testid="ctl-tabs"]');
      assert.equal(await page.locator('[data-testid="vodka-controls"]').count(), 0);
      assert.deepEqual(errors, [], errors.join('\n'));
    } finally {
      await safeClose(app);
    }
  });

  test('placa AMD dedicada: escolha entre LARP City e Vodka AMD (nada de Vodka Nvidia); instala ao lado com os saves', { timeout: 120000 }, async () => {
    const { dir, larpDir } = prepared('vodka-rdna-install', [AMD('AMD Radeon RX 9070 XT')], { withLarp: true, extra: { vodkaRdnaPromptSeen: true } });
    const parent = path.dirname(larpDir);
    const { app, page, errors } = await launch(dir, env());
    try {
      await navigate(page, 'updates', 'Atualizações');
      await page.waitForSelector('[data-testid="port-choice"]');
      await page.waitForSelector('[data-testid="port-eyebrow"]:has-text("LARP CITY")');
      assert.equal(await page.locator('[data-testid="port-vodka"]').count(), 0, 'Vodka Nvidia não roda na AMD');
      assert.equal(await page.locator('[data-testid="port-prompt"]').count(), 0);
      await page.click('[data-testid="port-vodka-rdna"]');
      await page.waitForSelector('[data-testid="port-eyebrow"]:has-text("Vodka AMD")');
      await page.waitForSelector('[data-testid="latest-version"]:has-text("v1.2.3")');
      assert.match(await page.locator('[data-testid="update-status"]').innerText(), /Instalado: LARP City\. Escolhido: Vodka AMD\./);
      assert.ok(!(await page.locator('[data-testid="release-item"]').evaluateAll(els => els.map(e => e.getAttribute('data-tag')))).includes('v0.9.9'), 'histórico é do Vodka AMD');
      await page.click('[data-testid="start-install"]');
      await page.waitForSelector('[data-testid="install-result"]', { timeout: 60000 });
      assert.match(await page.locator('[data-testid="install-result"]').innerText(), /instalado em/);
      await page.waitForSelector('[data-testid="installed-version"]:has-text("v1.2.3")');

      const rdnaDir = path.join(parent, 'Vodka AMD');
      const s = readSettings(dir);
      assert.equal(s.larpDir, rdnaDir);
      assert.equal(s.larpPort, 'vodka-rdna');
      const build = fs.readFileSync(path.join(rdnaDir, 'BUILD.txt'), 'utf8');
      assert.match(build, /^Vodka AMD v1\.2\.3 - Windows AMD \(FULL\)/);
      assert.match(build, /Port: vodka-rdna/);
      assert.equal(fs.readFileSync(path.join(rdnaDir, 'data', '7952987A', 'saves', 'slot', 'SARC0000'), 'utf8'), 'meu save');
      assert.ok(fs.existsSync(path.join(larpDir, 'bin', 'larp.exe')), 'o LARP City ficou intacto');
      assert.deepEqual(vodkaMod.missingRuntimes(rdnaDir), [], 'componentes do RDNA (Shaders, D3D12, FSR, SDL3)');
      assert.deepEqual(fs.readdirSync(parent).sort(), ['Larp NVIDIA', 'Vodka AMD'], 'sem temporários');
      await navigate(page, 'controls', 'Controles');
      await page.waitForSelector('[data-testid="ctl-tabs"]');
      assert.equal(await page.locator('[data-testid="vodka-controls"]').count(), 0);
      assert.deepEqual(errors, [], errors.join('\n'));
    } finally {
      await safeClose(app);
    }
  });
});
