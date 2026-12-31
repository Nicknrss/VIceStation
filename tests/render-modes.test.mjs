/**
 * Nativo × Legacy, Suspect e Tequila, FPS esperado e espaço em disco (4.0.0):
 *  - releases do Suspect separadas por motor; só os pacotes do Windows;
 *  - onde cada motor não roda, o padrão de cada placa e a troca com os saves mais novos;
 *  - faixas de FPS coerentes com as medições publicadas; FPS da sessão lido do log; espaço por port e motor;
 *  - de ponta a ponta: instala os dois motores do Suspect lado a lado e troca de um para o outro.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { createRequire } from 'node:module';
import { ROOT, cleanup, launch, makeFakeLarp, navigate, readSettings, safeClose, serveGithubWeb, sha256, tempDir } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const load = f => require(path.join(ROOT, 'build', f));
const rel = load('electron/larp-releases.js');
const larp = load('electron/larp.js');
const modes = load('electron/render-modes.js');
const suspect = load('electron/suspect.js');
const tequila = load('electron/tequila.js');
const history = load('electron/fps-history.js');
const { modeBlock, defaultMode } = load('shared/render-mode.js');
const { pickFull } = load('shared/versions.js');
const est = load('shared/fps-estimate.js');
const { PORTS } = load('shared/types.js');
const gpu = load('shared/gpu.js');

after(cleanup);

const RTX = { vendor: 'NVIDIA', name: 'NVIDIA GeForce RTX 3070' };
const RX = { vendor: 'AMD', name: 'AMD Radeon RX 9070 XT' };
const write = (f, data = 'x') => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, data);
};
const asset = (name, base = 'https://github.com/x/y') => ({ name, size: 4096, browser_download_url: `${base}/releases/download/v/${name}`, digest: `sha256:${'a'.repeat(64)}` });
const release = (tag, date, names) => ({ tag_name: tag, name: tag, draft: false, prerelease: false, published_at: date, body: '', assets: names.map(n => asset(n)) });

function classicDir(dir) {
  write(path.join(dir, 'suspect-classic.exe'), Buffer.alloc(4096, 7));
  write(path.join(dir, 'suspect.toml'), '[graphics]\nupscaler = "dlss"\n');
  return dir;
}
function nativeDir(dir) {
  write(path.join(dir, 'suspect-native.exe'), Buffer.alloc(4096, 8));
  return dir;
}
function saveAt(dir, text, when) {
  const f = path.join(dir, 'data', '7952987A', 'saves', 'slot', 'SARC0000');
  write(f, text);
  fs.utimesSync(f, when, when);
  return f;
}

describe('Releases, motores e estimativas', () => {
  test('Suspect: uma versão por motor, sem o código-fonte; Tequila: só o pacote do Windows', () => {
    const list = rel.parseReleases(
      [
        release('v3.2.0', '2026-12-29T00:00:00Z', ['Suspect-Native-3.2.0.exe', 'Suspect-Classic-3.1.0.zip', 'Suspect-Native-3.2.0-source.zip', 'SHA256SUMS.txt']),
        release('v3.1.0', '2026-12-26T00:00:00Z', ['Suspect-Native-3.1.0.exe', 'Suspect-Classic-3.1.0.zip']),
      ],
      'suspect',
    );
    assert.deepEqual(list.map(r => [r.mode, r.tag, r.publishedAt.slice(0, 10)]).sort(), [['legacy', 'v3.1.0', '2026-12-26'], ['native', 'v3.1.0', '2026-12-26'], ['native', 'v3.2.0', '2026-12-29']]);
    assert.equal(pickFull(list, 'AMD', false, 'suspect', 'native').release.tag, 'v3.2.0');
    assert.equal(pickFull(list, 'NVIDIA', false, 'suspect', 'legacy').asset.name, 'Suspect-Classic-3.1.0.zip');
    const teq = rel.parseReleases([release('v1.0.0', '2026-12-28T00:00:00Z', ['tequila-win64.zip', 'tequila-linux.tar.gz'])], 'tequila');
    assert.deepEqual(teq[0].assets.map(a => a.name), ['tequila-win64.zip']);
  });

  test('ordem dos ports: o indicado para a placa vem primeiro, e nenhum some da lista', () => {
    const card = (vendor, name, vramGB) => [{ vendor, name, vramGB, vramSource: 'registry' }];
    const cards = [card('AMD', RX.name, 16), card('NVIDIA', RTX.name, 8), card('NVIDIA', 'NVIDIA GeForce GTX 1660 SUPER', 6), card('Intel', 'Intel(R) Arc(TM) B580 Graphics', 12)];
    for (const c of cards) {
      const list = gpu.availablePorts(c);
      assert.equal(list[0], gpu.bestPort(c).port, c[0].name);
      assert.deepEqual([...gpu.sortPorts(PORTS, c)].sort(), [...PORTS].sort());
    }
    assert.deepEqual(gpu.availablePorts(cards[2]), ['clancy', 'bogdy', 'suspect', 'darner', 'larpcity']);
    // Os medidos pelo PortWatch vêm antes dos sem relatos, na ordem da nota.
    for (const c of cards.slice(0, 2)) {
      const list = gpu.availablePorts(c);
      const all = list.map(p => est.portScore(p, c[0].name, c[0].vramGB));
      const measured = all.filter(s => s !== null).length;
      assert.ok(measured >= 5 && all.slice(measured).every(s => s === null), `${c[0].name}: ${all}`);
      const scores = all.slice(0, measured);
      assert.deepEqual(scores, [...scores].sort((a, b) => b - a), c[0].name);
    }
    assert.deepEqual(gpu.sortPorts(PORTS, card('NVIDIA', 'NVIDIA GeForce GTX 1080', 8)), PORTS, 'sem indicação: a ordem de sempre');
  });

  test('onde cada motor não roda, e o padrão de cada placa', () => {
    assert.equal(modeBlock('suspect', 'legacy', RX, null), 'nvidia');
    assert.equal(modeBlock('suspect', 'native', RX, null), null);
    assert.deepEqual([defaultMode('suspect', RX, null), defaultMode('suspect', RTX, null), defaultMode('lmb', RTX, null), defaultMode('tequila', RX, null), defaultMode('larpcity', RX, null)], ['native', 'legacy', 'legacy', 'legacy', null]);
    // VIctory Bogdy: Nativo recomendado onde roda, com Windows 11.
    const named = (vendor, name) => ({ vendor, name });
    const GTX = named('NVIDIA', 'NVIDIA GeForce GTX 1660 SUPER');
    const ARC = named('Intel', 'Intel(R) Arc(TM) B580 Graphics');
    assert.deepEqual([RX, RTX, GTX, ARC, named('AMD', 'AMD Radeon RX 5700 XT')].map(c => [defaultMode('bogdy', c, 26100), modeBlock('bogdy', 'native', c, null), modeBlock('bogdy', 'legacy', c, null)]), [['native', null, null], ['native', null, null], ['native', null, 'gpu'], ['legacy', 'gpu', null], ['legacy', 'gpu', null]]);
    assert.equal(defaultMode('bogdy', RX, 19045), 'legacy');
    assert.deepEqual([defaultMode('vodka-rdna', RX, 26100), defaultMode('vodka-rdna', { vendor: 'AMD', name: 'AMD Radeon RX 7800 XT' }, 26100)], ['native', 'legacy']);
  });

  test('Suspect: a troca usa a pasta ao lado e leva só os saves mais novos, com backup dos outros', async () => {
    const parent = tempDir('troca');
    const classic = classicDir(path.join(parent, 'Suspect Classic'));
    const native = nativeDir(path.join(parent, 'Suspect Native'));
    const backups = tempDir('troca-bk');
    const ctx = { card: RTX, windowsBuild: 26100 };
    saveAt(native, 'antigo', new Date('2026-12-01T00:00:00Z'));
    saveAt(classic, 'novo', new Date('2026-12-20T00:00:00Z'));
    assert.deepEqual([modes.currentMode(classic), modes.currentMode(native)], ['legacy', 'native']);
    const r = await modes.switchMode(classic, 'native', ctx, backups);
    assert.deepEqual(r, { dir: native, savesCopied: true });
    assert.equal(fs.readFileSync(path.join(native, 'data', '7952987A', 'saves', 'slot', 'SARC0000'), 'utf8'), 'novo');
    assert.ok(fs.readdirSync(backups).length > 0, 'os saves substituídos viraram backup');
    // De volta sem ter jogado: nada é copiado.
    assert.deepEqual(await modes.switchMode(native, 'legacy', ctx, backups), { dir: classic, savesCopied: false });
    // Radeon não volta para o Classic.
    await assert.rejects(modes.switchMode(native, 'legacy', { card: RX, windowsBuild: 26100 }, backups), /NVIDIA/);
    // Sem a outra pasta: precisa instalar.
    const alone = nativeDir(path.join(tempDir('so'), 'Suspect Native'));
    assert.deepEqual(await modes.switchMode(alone, 'legacy', ctx, backups), { dir: null, savesCopied: false });
  });

  test('Tequila: a troca grava o motor no launcher-config.json sem perder o resto, e a abertura o usa', async () => {
    const dir = path.join(tempDir('teq'), 'Tequila');
    const game = tempDir('teq-game');
    write(path.join(dir, 'tequila.exe'));
    write(path.join(dir, 'tequila-launcher.exe'));
    write(path.join(dir, 'launcher-config.json'), JSON.stringify({ outra: 1, launch: { useMfgUnlocker: false } }));
    assert.equal(larp.larpPaths(dir).port, 'tequila');
    assert.equal(modes.currentMode(dir), 'legacy');
    const launchWith = () => tequila.tequilaCommand(dir, game, { profile: 'series-x', skipIntro: false, ownedIds: [], gpu: RX }, {});
    assert.equal(launchWith().env.LARP_ENGINE, 'classic');
    await modes.switchMode(dir, 'native', { card: RX, windowsBuild: 26100 }, tempDir('teq-bk'));
    assert.equal(modes.currentMode(dir), 'native');
    const saved = JSON.parse(fs.readFileSync(path.join(dir, 'launcher-config.json'), 'utf8'));
    assert.deepEqual([saved.outra, saved.launch.useMfgUnlocker, saved.launch.engine], [1, false, 'native']);
    assert.equal(launchWith().env.LARP_ENGINE, 'native');
  });

  test('Suspect Nativo: pasta, perfil e janela de preparo na linha de comando, sem variáveis do sistema', () => {
    const dir = nativeDir(path.join(tempDir('sn'), 'Suspect Native'));
    const { exe, args, env } = suspect.suspectNativeCommand(dir, 'C:\\Jogo', { profile: 'series-s', skipIntro: true, ownedIds: [], gpu: RX }, { SUSPECT_NATIVE_HOME: 'outra', PATH: 'p' });
    assert.equal(exe, path.join(dir, 'suspect-native.exe'));
    assert.equal(args[0], 'run');
    assert.deepEqual(args.slice(-2), ['--console', 'series-s']);
    assert.deepEqual([env.SUSPECT_NATIVE_HOME, env.SUSPECT_NATIVE_SKIP_INTRO, env.PATH], [dir, '1', 'p']);
  });

  test('FPS: as faixas contêm as medições publicadas; placa desconhecida fica sem número', () => {
    const range = (port, mode, gpuName, vendor, vramGB, width, height, profile = 'series-x') => est.estimateFps(port, mode, { gpuName, vendor, vramGB, display: { width, height }, profile });
    const holds = (r, fps, what) => assert.ok(r && r.low <= fps && fps <= r.high, `${what}: ${JSON.stringify(r)} deveria conter ${fps}`);
    holds(range('suspect', 'legacy', RTX.name, 'NVIDIA', 8, 1920, 1080), 28, 'Suspect Classic, RTX 3070 1080p');
    holds(range('suspect', 'native', RTX.name, 'NVIDIA', 8, 3840, 2160), 20.5, 'Suspect Nativo, RTX 3070 4K');
    // As medianas do PortWatch, em 1440p.
    for (const [port, name, vendor, vram] of [['vodka-rdna', RX.name, 'AMD', 16], ['bogdy', RX.name, 'AMD', 16], ['vodka', 'NVIDIA GeForce RTX 5070', 'NVIDIA', 12], ['lmb', 'NVIDIA GeForce RTX 5070', 'NVIDIA', 12]]) {
      const own = est.portReports(port, name, vram);
      assert.ok(own.tests >= 5, `${port} ${name}`);
      holds(range(port, 'native', name, vendor, vram, 2560, 1440), own.fps, `${port}, ${name}`);
    }
    assert.equal(est.portReports('larpcity', RX.name, 16), null);
    assert.equal(est.portScore('larpcity', RTX.name, 8), null);
    for (const p of ['tequila', 'mandy', 'darner']) assert.ok(est.portScore(p, RTX.name, 8) > 0, p);
    assert.equal(range('vodka', 'legacy', 'Placa Qualquer 123', 'NVIDIA', 8, 1920, 1080), null);
    assert.ok(est.cardPower('NVIDIA GeForce RTX 4070 Laptop GPU') < est.cardPower('NVIDIA GeForce RTX 4070'));
    assert.ok(est.cardPower('NVIDIA GeForce RTX 4070 Ti SUPER') > est.cardPower('NVIDIA GeForce RTX 4070 Ti'));
    for (const port of PORTS) for (const mode of ['native', 'legacy', null]) {
      const r = range(port, mode, RX.name, 'AMD', 16, 2560, 1440);
      assert.ok(r.low > 0 && r.high > r.low, `${port} ${mode}`);
      assert.ok(est.firstStartGB(port, mode).gb >= 10);
    }
    assert.deepEqual(est.communityFps(RX.name, 16), { fps: 44, tests: 158 });
    assert.deepEqual(est.communityFps('NVIDIA GeForce RTX 4060 Laptop GPU', 8), { fps: 23, tests: 14 });
    assert.equal(est.communityFps('Intel(R) Arc(TM) B580', 12), null);
    assert.equal(est.firstStartGB('lmb', 'native').gb, 65);
  });

  test('FPS medido: mediana da sessão sem menus, nos formatos de cada motor', () => {
    const line = (fps, draws) => `2026-12-30T00:29:57.0Z  INFO larp_gpu::host: ${fps} fps, 20.0 ms/frame, ${draws} draws/frame`;
    const text = [...Array(20).fill(line('300.0', 40)), ...Array(6).fill(line('30.0', 5000)), ...Array(9).fill(line('41.0', 5000))].join('\n');
    assert.deepEqual(history.measuredFps(text), { fps: 41, at: '2026-12-30T00:29:57.0Z' });
    assert.equal(history.measuredFps(Array(3).fill(line('30.0', 5000)).join('\n')), null, 'sessão curta demais');
    const beat = 'heartbeat: last 60 s: 33.3 fps average, 1% low 20.0 fps, 0 frames over 50 ms';
    assert.equal(history.measuredFps(Array(4).fill(beat).join('\n')).fps, 33);
    const user = tempDir('fps-user');
    const dir = nativeDir(path.join(tempDir('fps'), 'Suspect Native'));
    write(larp.larpPaths(dir).playLog, Array(4).fill(beat).join('\n'));
    history.recordFps(user, dir, 'native');
    assert.equal(history.measuredFor(user, 'suspect', 'native').fps, 33);
    assert.equal(history.measuredFor(user, 'suspect', 'legacy'), null);
    // Relido não conta duas vezes; várias sessões: a mediana.
    history.recordFps(user, dir, 'native');
    for (const fps of ['50.0', '52.0']) {
      write(larp.larpPaths(dir).playLog, Array(4).fill(beat.replace('33.3', fps)).join('\n'));
      history.recordFps(user, dir, 'native');
    }
    assert.equal(history.measuredFor(user, 'suspect', 'native').fps, 50);
  });
});

describe('Suspect na interface', { timeout: 200000 }, () => {
  const files = new Map();
  let server;
  let base;
  let list = [];
  before(async () => {
    const zip = path.join(tempDir('sz'), 'c.zip');
    const src = classicDir(tempDir('sw'));
    write(path.join(src, 'D3D12', 'D3D12Core.dll'));
    execFileSync(path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe'), ['-a', '-cf', zip, '-C', src, '.']);
    files.set('Suspect-Classic-3.1.0.zip', fs.readFileSync(zip));
    files.set('Suspect-Native-3.2.0.exe', Buffer.alloc(4096, 8));
    server = http.createServer((req, res) => {
      const url = req.url.split('?')[0];
      if (url.startsWith('/dl/')) {
        const f = files.get(decodeURIComponent(url.split('/').pop()));
        return f ? res.writeHead(200, { 'Content-Length': f.length }).end(f) : res.writeHead(404).end();
      }
      if (url.startsWith('/gh/')) {
        req.url = req.url.slice(3);
        if (serveGithubWeb(req, res, list)) return;
      }
      res.writeHead(404).end();
    });
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${server.address().port}`;
    const real = name => ({ name, size: files.get(name).length, browser_download_url: `${base}/dl/releases/download/v/${name}`, digest: `sha256:${sha256(files.get(name))}` });
    list = [{ tag_name: 'v3.2.0', name: 'v3.2.0', draft: false, prerelease: false, published_at: '2026-12-29T00:00:00Z', body: '', assets: [real('Suspect-Native-3.2.0.exe'), real('Suspect-Classic-3.1.0.zip')] }];
  });
  after(() => server?.close());

  test('instala o Legacy, depois o Nativo ao lado, e troca de volta; FPS e espaço aparecem', { timeout: 180000 }, async () => {
    const parent = tempDir('sus-jogos');
    const larpDir = makeFakeLarp(path.join(parent, 'Larp NVIDIA'), { vendor: 'NVIDIA', version: '9.9.9' });
    saveAt(larpDir, 'meu save', new Date('2026-12-20T00:00:00Z'));
    const dir = tempDir('sus-user');
    const game = tempDir('sus-game');
    write(path.join(game, 'game_scarlett_master.exe'));
    const gpu = { ...RTX, vramGB: 8, vramSource: 'registry' };
    fs.writeFileSync(
      path.join(dir, 'settings.json'),
      JSON.stringify({
        schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true,
        gameExePath: path.join(game, 'game_scarlett_master.exe'), larpDir, profile: 'series-x',
        portPromptSeen: true, vodkaRdnaPromptSeen: true, clancyPromptSeen: true, bogdyPromptSeen: true, lmbPromptSeen: true, suspectPromptSeen: true, tequilaPromptSeen: true, mandyPromptSeen: true, darnerPromptSeen: true,
        onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '3.1.0' },
        systemInfo: {
          os: 'Windows 11', osName: 'Windows 11', osVersion: '24H2', osBuild: '26100', arch: '64 bits', cpu: 'CPU', cpuName: 'CPU',
          physicalCores: 8, logicalCores: 16, ram: '32 GB', ramGB: 32, gpu: gpu.name, gpuDetails: [gpu], detectedAt: '2026-12-09T00:00:00Z',
        },
      }),
    );
    fs.writeFileSync(path.join(dir, 'play-stats.json'), JSON.stringify({ totalSec: 3600, sessions: 2, lastPlayedAt: '2026-12-20T00:00:00Z', lastDurationSec: 600 }));
    const { app, page, errors } = await launch(dir, { VICE_STATION_TEST_GAME_PROCESSES: 'vs-render-modes-teste.exe', VICE_STATION_LARP_API: `${base}/none`, VICE_STATION_SUSPECT_API: `${base}/gh`, VICE_STATION_TEST_SUSPECT_RUNTIMES: 'skip', VICE_STATION_TEST_DISPLAY: '1920x1080' });
    const shot = async name => process.env.VICE_STATION_TEST_SHOTS && page.screenshot({ path: path.join(process.env.VICE_STATION_TEST_SHOTS, `${name}.png`) });
    try {
      // Estrela no GitHub: aparece depois de jogar; "Agora não" some e fica guardado.
      await page.waitForSelector('[data-testid="star-card"]');
      await shot('estrela');
      await page.click('[data-testid="star-later"]');
      await page.waitForSelector('[data-testid="star-card"]', { state: 'detached' });
      assert.ok(Date.parse(readSettings(dir).starPrompt) > Date.now());
      await navigate(page, 'updates', 'Atualizações');
      const order = await page.locator('[data-testid="port-choice"] [role="radio"]').evaluateAll(els => els.map(e => e.dataset.testid));
      assert.equal(order[0], 'port-vodka', order.join());
      assert.ok(order.indexOf('port-suspect') < order.indexOf('port-larpcity'), order.join());
      await page.click('[data-testid="port-suspect"]');
      await page.waitForSelector('[data-testid="mode-choice"][data-mode="legacy"]');
      await page.waitForSelector('[data-testid="latest-version"]:has-text("v3.1.0")');
      assert.match(await page.textContent('[data-testid="mode-native"]'), /v3\.2\.0/);
      assert.match(await page.textContent('[data-testid="mode-legacy"]'), /≈ \d+–\d+ FPS/);
      assert.match(await page.textContent('[data-testid="mode-legacy"]'), /GB/);
      assert.match(await page.textContent('[data-testid="perf-note"]'), /RTX 3070 · 1920×1080.*mediana de 23 FPS/);
      await page.waitForSelector('[data-testid="disk-note"]');
      await shot('atualizacoes');
      await page.click('[data-testid="start-install"]');
      await page.waitForFunction(() => document.querySelector('[data-testid="mode-legacy"]')?.textContent?.includes('em uso'), null, { timeout: 60000 });
      const classic = readSettings(dir).larpDir;
      assert.equal(path.basename(classic), 'Suspect Classic');
      assert.equal(fs.readFileSync(path.join(classic, 'data', '7952987A', 'saves', 'slot', 'SARC0000'), 'utf8'), 'meu save');

      await page.click('[data-testid="mode-native"]');
      await page.waitForSelector('[data-testid="latest-version"]:has-text("v3.2.0")');
      await page.waitForSelector('[data-testid="suspect-install-note"]:has-text("F1")');
      await page.click('[data-testid="start-install"]');
      await page.waitForFunction(() => document.querySelector('[data-testid="mode-native"]')?.textContent?.includes('em uso'), null, { timeout: 60000 });
      const native = readSettings(dir).larpDir;
      assert.equal(path.basename(native), 'Suspect Native');
      assert.equal(path.dirname(native), path.dirname(classic));
      assert.ok(fs.existsSync(path.join(classic, 'suspect-classic.exe')), 'o Legacy continua no lugar');
      assert.equal(fs.readFileSync(path.join(native, 'data', '7952987A', 'saves', 'slot', 'SARC0000'), 'utf8'), 'meu save');

      // De volta ao Legacy por Meu jogo: a pasta já existe, sem baixar nada.
      await navigate(page, 'game', 'Meu jogo');
      await page.waitForSelector('[data-testid="mode-card"] [data-testid="mode-choice"][data-mode="native"]');
      await page.locator('[data-testid="mode-card"]').scrollIntoViewIfNeeded();
      await shot('meu-jogo');
      await page.click('[data-testid="mode-legacy"]');
      await page.waitForSelector('[data-testid="mode-choice"][data-mode="legacy"]');
      assert.equal(readSettings(dir).larpDir, classic);
      assert.deepEqual(errors.filter(e => !/404|Failed to load resource/.test(e)), []);
    } catch (e) {
      await shot('falha');
      throw e;
    } finally {
      await safeClose(app);
    }
  });
});
