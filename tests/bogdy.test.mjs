/**
 * VIctory Bogdy (victorybogdy.xyz, reserva git.gtahub.st) e os ajustes do jogo por port (XeSS e companhia):
 *  - regras de placa, pacote universal e releases (as tags launcher-v* do repositório ficam de fora);
 *  - pasta reconhecida pelo victory-amd.exe, BUILD.txt próprio, integridade pelo build-info.json do pacote;
 *  - abertura direta do victory-amd.exe, com o ambiente que o launcher e os scripts PLAY do pacote montam;
 *  - catálogo do menu F10 de cada port: o XeSS aparece e é gravado onde existe, e é recusado onde não existe;
 *  - de ponta a ponta: instala ao lado do LARP City com os saves, e as telas mostram o que é do port.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { createRequire } from 'node:module';
import { ROOT, cleanup, gsTab, launch, makeFakeLarp, makeFakeLarpZip, makeFakeVodka, navigate, readSettings, safeClose, serveGithubWeb, sha256, tempDir } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const load = f => require(path.join(ROOT, 'build', f));
const releasesMod = load('electron/larp-releases.js');
const larpMod = load('electron/larp.js');
const bogdyMod = load('electron/bogdy.js');
const gs = load('electron/game-settings.js');
const controls = load('electron/controls.js');
const editions = load('electron/editions.js');
const backupsMod = load('electron/backups.js');
const larpBackups = load('electron/larp-backups.js');
const launcherMod = load('electron/launcher.js');
const catalogs = load('shared/larp/port-settings.js');
const gpu = load('shared/gpu.js');
const versions = load('shared/versions.js');

const card = (vendor, name, vramGB) => ({ name, vendor, vramGB, vramSource: 'registry', driver: '1', deviceId: `PCI\\VEN_${{ NVIDIA: '10DE', AMD: '1002', Intel: '8086' }[vendor]}` });
const RX = card('AMD', 'AMD Radeon RX 9070 XT', 16);
const RTX = card('NVIDIA', 'NVIDIA GeForce RTX 4070', 12);
const HOST = { vendor: 'AMD', gpuName: 'AMD Radeon RX 9070 XT', vramGB: 16, ramGB: 32, logicalCores: 16, hybrid: false, display: { width: 2560, height: 1440 } };
const PACKAGE = 'victory-bogdy-v2.4.0-windows-x64-x86-64-v3.zip';

const DEFAULTS = ['; VIctory', '[display]', 'resolution = 2560x1440', 'upscaler = fsr', 'frame_generator = xess', 'antilag2 = on', 'ray_tracing = off', 'vsync = off', ''].join('\r\n');

/** Pasta como sai do zip do VIctory Bogdy: tudo na raiz, componentes incluídos, sem BUILD.txt. */
function makeFakeBogdy(dir, exe = Buffer.alloc(4096, 3)) {
  for (const d of ['D3D12', 'fsr', 'xess', 'mods/BogdyMenu', 'shader-replace', 'scripts']) fs.mkdirSync(path.join(dir, d), { recursive: true });
  fs.writeFileSync(path.join(dir, 'victory-amd.exe'), exe);
  fs.writeFileSync(path.join(dir, 'build-info.json'), JSON.stringify({ sha256: sha256(exe) }));
  for (const f of ['SDL3.dll', 'D3D12/D3D12Core.dll', 'fsr/amd_fidelityfx_loader_dx12.dll', 'xess/libxess.dll', 'mods/BogdyMenu.asi', 'shader-replace/0001.compute.dxil']) fs.writeFileSync(path.join(dir, f), 'novo');
  fs.writeFileSync(path.join(dir, 'scripts', 'default-settings.ini'), DEFAULTS);
  return dir;
}

function savesAt(dir) {
  const saves = path.join(dir, 'data', '7952987A', 'saves', 'slot');
  fs.mkdirSync(saves, { recursive: true });
  fs.writeFileSync(path.join(saves, 'SARC0000'), 'meu save');
  fs.mkdirSync(path.join(dir, 'data', '7952987A', 'storage'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'data', '7952987A', 'storage', 'persistent.bin'), Buffer.alloc(64, 7));
}

function gameFolder() {
  const game = tempDir('bogdy-game');
  fs.writeFileSync(path.join(game, 'game_scarlett_master.exe'), Buffer.alloc(4096, 1));
  return game;
}

const iniOf = dir => path.join(dir, 'data', '7952987A', 'settings.ini');

/** Capturas, quando pedidas (VICE_STATION_TEST_SHOTS). */
const shot = async (page, name) => process.env.VICE_STATION_TEST_SHOTS && page.screenshot({ path: path.join(process.env.VICE_STATION_TEST_SHOTS, `${name}.png`), fullPage: true });

after(cleanup);

describe('VIctory Bogdy: placa e pacote', () => {
  test('qualquer placa DirectX 12 Ultimate e as GTX 16 (motor nativo); GTX 10, RX 5000 e Intel UHD não', () => {
    assert.equal(gpu.canUseBogdy([card('NVIDIA', 'NVIDIA GeForce GTX 1660 SUPER', 6)]), true);
    assert.equal(gpu.canUseLmb([card('NVIDIA', 'NVIDIA GeForce GTX 1660 SUPER', 6)]), false);
    for (const g of [RX, RTX, card('Intel', 'Intel(R) Arc(TM) A770 Graphics', 8)]) assert.equal(gpu.canUseBogdy([g]), true, g.name);
    for (const g of [card('NVIDIA', 'NVIDIA GeForce GTX 1080', 8), card('AMD', 'AMD Radeon RX 5700 XT', 8), card('Intel', 'Intel(R) UHD Graphics 630', 1)]) assert.equal(gpu.canUseBogdy([g]), false, g.name);
    assert.equal(gpu.effectivePort([RX], null, 'bogdy'), 'bogdy');
    assert.equal(gpu.effectivePort([card('NVIDIA', 'NVIDIA GeForce GTX 1080', 8)], null, 'bogdy'), 'larpcity');
  });

  test('só o zip do Windows conta; o launcher e o pacote do Linux ficam de fora', () => {
    const asset = name => ({ name, size: 10, browser_download_url: `https://x/${name}`, digest: `sha256:${'a'.repeat(64)}` });
    const ok = releasesMod.parseAsset(asset(PACKAGE), 'bogdy');
    assert.deepEqual([ok.port, ok.kind, ok.universal, ok.sha256], ['bogdy', 'FULL', true, 'a'.repeat(64)]);
    for (const n of ['VIctory-Bogdy-Launcher.exe', 'victory-bogdy-v2.4.0-linux-x64.zip', `${PACKAGE}.sha256`, 'Source code.zip', 'victory-bogdy-nvidia-1.0.2-windows-x64.zip']) assert.equal(releasesMod.parseAsset(asset(n), 'bogdy'), null, n);
    const list = releasesMod.parseReleases([{ tag_name: 'v2.4.0', name: 'v2.4.0', draft: false, prerelease: false, published_at: '2026-12-10T00:00:00Z', body: '', html_url: 'u', assets: [asset(PACKAGE)] }], 'bogdy');
    for (const v of ['AMD', 'NVIDIA', 'Intel']) assert.equal(versions.pickFull(list, v, false, 'bogdy')?.asset.name, PACKAGE, v);
  });

  test('zip em partes: unidas em ordem num pacote só; com uma parte faltando no meio, não é oferecido', () => {
    const part = n => ({ name: `${PACKAGE}.00${n}`, size: n * 10, browser_download_url: `https://x/${n}` });
    const joined = releasesMod.joinZipParts([part(2), { name: 'LICENSE', size: 1, browser_download_url: 'https://x/l' }, part(1), part(3)]).find(a => a.name === PACKAGE);
    assert.deepEqual([joined.size, joined.parts], [60, [1, 2, 3].map(n => ({ url: `https://x/${n}`, size: n * 10 }))]);
    assert.deepEqual(releasesMod.joinZipParts([part(1), part(3)]), []);
    assert.deepEqual(releasesMod.joinZipParts([part(2), part(3)]), []);
    const whole = { name: PACKAGE, size: 5, browser_download_url: 'https://x/z' };
    assert.deepEqual(releasesMod.joinZipParts([part(1), whole]), [whole]);
  });
});

const DELUXE_PACKAGE = 'victory-bogdy-v3.2.0-deluxe-windows-x64-x86-64-v3.zip';
/** Pasta da DELUXE: deluxe.json na raiz, sem shader-replace. */
function makeFakeDeluxe(dir) {
  makeFakeBogdy(dir);
  fs.rmSync(path.join(dir, 'shader-replace'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'deluxe.json'), '{}');
  fs.writeFileSync(path.join(dir, 'scripts', 'default-settings.ini'), '[picture]\r\nresolution = 2560x1440\r\nray_tracing = hardware\r\n');
  return dir;
}

const NVIDIA_PACKAGE = 'victory-bogdy-nvidia-1.1.0-windows-x64.zip';
/** Pasta da edição NVIDIA do motor nativo: outro programa e outra marca. */
function makeFakeNvidia(dir) {
  makeFakeBogdy(dir);
  fs.rmSync(path.join(dir, 'shader-replace'), { recursive: true });
  fs.renameSync(path.join(dir, 'victory-amd.exe'), path.join(dir, 'victory-nvidia.exe'));
  fs.writeFileSync(path.join(dir, 'nativa.json'), '{"vendor":"nvidia"}');
  fs.writeFileSync(path.join(dir, 'scripts', 'default-settings.ini'), '[picture]\r\nresolution = 2560x1440\r\nupscaler = dlss\r\n');
  return dir;
}

describe('VIctory Bogdy: motor nativo', () => {
  test('Nativo × Legacy pela versão, com a edição da marca da placa', () => {
    const { bogdyMode, bogdyNativeVendor } = load('shared/render-mode.js');
    assert.deepEqual(['v2.4.0', 'v3.1.1', 'v3.2.0', '1.0.2-nvidia'].map(bogdyMode), Array(4).fill('legacy'));
    assert.deepEqual(['v3.2.0-deluxe', '3.2.0-deluxe', 'v3.3.0', 'v3.4.1', 'v4.0.0', 'v1.1.0-nvidia'].map(bogdyMode), Array(6).fill('native'));
    for (const n of ['AMD Radeon RX 6600', 'AMD Radeon RX 7800 XT', 'AMD Radeon RX 9070 XT']) assert.equal(bogdyNativeVendor(n), 'AMD', n);
    for (const n of [RTX.name, 'NVIDIA GeForce GTX 1660 SUPER']) assert.equal(bogdyNativeVendor(n), 'NVIDIA', n);
    for (const n of ['AMD Radeon RX 5700 XT', 'AMD Radeon RX 580', 'AMD Radeon(TM) Graphics', 'NVIDIA GeForce GTX 1080', 'Intel(R) Arc(TM) A770 Graphics']) assert.equal(bogdyNativeVendor(n), null, n);

    const rel = (tag, at, name) => ({ tag_name: tag, name: tag, draft: false, prerelease: false, published_at: at, body: '', html_url: 'u', assets: [{ name, size: 1, browser_download_url: 'https://x/z', digest: null }] });
    const list = releasesMod.parseReleases([
      rel('v3.4.1', '2026-12-29T14:00:00Z', 'victory-bogdy-v3.4.1-windows-x64-x86-64-v3.zip'),
      rel('v1.1.0-nvidia', '2026-12-28T14:00:00Z', NVIDIA_PACKAGE),
      rel('v3.2.0-deluxe', '2026-12-27T14:00:00Z', DELUXE_PACKAGE),
      rel('v3.2.0', '2026-12-26T19:00:00Z', 'victory-bogdy-v3.2.0-windows-x64-x86-64-v3.zip'),
      rel('v1.0.2-nvidia', '2026-12-26T14:00:00Z', 'victory-bogdy-nvidia-1.0.2-windows-x64.zip'),
    ], 'bogdy');
    assert.deepEqual(list.map(r => [r.tag, r.mode]), [['v3.4.1', 'native'], ['v1.1.0-nvidia', 'native'], ['v3.2.0-deluxe', 'native'], ['v3.2.0', 'legacy']]);
    const tag = (v, mode, l = list) => versions.pickFull(l, v, false, 'bogdy', mode)?.release.tag ?? null;
    // Uma GeForce nunca recebe a V3.4.1 (só Radeon), nem o Legacy vira Nativo sozinho.
    assert.deepEqual(['AMD', 'NVIDIA', 'Intel'].map(v => [tag(v, 'native'), tag(v, 'legacy')]), [['v3.4.1', 'v3.2.0'], ['v1.1.0-nvidia', 'v3.2.0'], [null, 'v3.2.0']]);
    // Lista guardada por uma versão antiga do VIceStation: sem `mode` e com o pacote marcado como universal.
    const old = list.filter(r => r.tag !== 'v1.1.0-nvidia').map(({ mode: _mode, ...r }) => ({ ...r, assets: r.assets.map(a => ({ ...a, variant: 'AMD', universal: true })) }));
    assert.deepEqual([tag('NVIDIA', 'native', old), tag('NVIDIA', 'legacy', old), tag('AMD', 'native', old)], [null, 'v3.2.0', 'v3.4.1']);
  });

  test('edição NVIDIA: nativa.json, victory-nvidia.exe, DLSS do pacote e ajustes próprios', async () => {
    const dir = makeFakeNvidia(path.join(tempDir('bnv'), 'VIctory Bogdy Native'));
    await larpMod.writeBogdyBuild(dir, 'v1.1.0-nvidia', 'v1.1.0-nvidia');
    const info = await larpMod.inspectLarp(dir, 'NVIDIA');
    assert.deepEqual([info.ok, info.build.port, info.build.version, info.build.vendor, info.build.mode, info.integrity, info.warnings], [true, 'bogdy', '1.1.0-nvidia', 'NVIDIA', 'native', 'ok', []]);
    const game = gameFolder();
    const c = bogdyMod.bogdyCommand(dir, game, 'series-x', { PATH: 'x' }, { host: { ...HOST, vendor: 'NVIDIA' }, ownedIds: [] });
    assert.equal(path.basename(c.exe), 'victory-nvidia.exe');
    assert.deepEqual([c.env.BOGDY_DLSS_PATH, c.env.BOGDY_ENGINE, c.args], [path.join(dir, 'dlss'), 'native', []]);
    assert.equal(gs.settingsPortOf(dir), 'bogdy-nvidia');
    assert.ok(gs.validatePatch({ upscaler: 'dlss' }, 'bogdy-nvidia'));
    assert.throws(() => gs.validatePatch({ upscaler: 'dlss' }, 'bogdy-deluxe'));
    await launcherMod.configureGameDir(dir, game);
    assert.equal((await bogdyMod.prepareBogdyLaunch(dir, { ...HOST, vendor: 'NVIDIA' })).ok, true);
    assert.equal((await bogdyMod.prepareBogdyLaunch(dir, HOST)).ok, false, 'numa Radeon, a edição é outra');
  });

  test('edição NVIDIA: o Diagnóstico usa o nv-profile do victory-nvidia.exe, com o tamanho pela placa', () => {
    const dg = load('electron/diagnose.js');
    const dir = makeFakeNvidia(tempDir('bnv-diag'));
    fs.mkdirSync(path.join(dir, 'logs'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'logs', 'play.log'), 'game: x\n');
    const heap = (larpDir, vramGB) => {
      const session = { code: 2289696773, at: new Date().toISOString(), durationSec: 120, larpDir };
      const d = dg.diagnose({ session, port: 'bogdy', gpuVendor: 'NVIDIA', buildVendor: 'NVIDIA', vramGB, ramGB: 32, profile: 'series-x' });
      assert.equal(d.id, 'device-removed');
      return d.actions.find(a => a.id === 'nv-profile').confirm;
    };
    assert.match(heap(dir, 8), /victory-nvidia\.exe nv-profile --mb 1024[\s\S]*"Bogdy \(shader heap\)"/);
    assert.match(heap(dir, 16), /victory-nvidia\.exe nv-profile --mb 2048/);
    const legacy = makeFakeBogdy(tempDir('blg-diag'));
    assert.match(heap(legacy, 8), /victory-amd\.exe nvprofile/);
    assert.equal(dg.parseNvHeap('victory-nvidia.exe: profile "Bogdy (shader heap)", matched application "x", shader heap 2048 MiB (0x80000000), power management x\n').mb, 2048);
  });

  test('uma pasta por motor, sem tocar na que já existe com o nome comum', () => {
    const { modeFolder } = load('electron/larp-install.js');
    const { siblingDir } = load('electron/render-modes.js');
    const at = (parent, ...a) => path.basename(modeFolder(parent, 'AMD', 'bogdy', ...a));
    const parent = tempDir('motores');
    assert.deepEqual([at(parent, 'native'), at(parent, 'legacy')], ['VIctory Bogdy Native', 'VIctory Bogdy']);
    // A DELUXE instalada pela 3.7: fica onde está, e o Legacy ganha outro nome.
    const native = makeFakeDeluxe(path.join(parent, 'VIctory Bogdy'));
    assert.deepEqual([at(parent, 'native'), at(parent, 'legacy'), siblingDir(native, 'legacy')], ['VIctory Bogdy', 'VIctory Bogdy Legacy', null]);
    const legacy = makeFakeBogdy(path.join(parent, 'VIctory Bogdy Legacy'));
    assert.deepEqual([siblingDir(native, 'legacy'), siblingDir(legacy, 'native')], [legacy, native]);
  });

  test('pasta íntegra, abertura só por variáveis e ajustes que trocam com a versão', async () => {
    const dir = makeFakeDeluxe(path.join(tempDir('dlx'), 'VIctory Bogdy'));
    savesAt(dir);
    await larpMod.writeBogdyBuild(dir, 'v3.2.0-deluxe', 'v3.2.0-deluxe');
    const info = await larpMod.inspectLarp(dir, 'AMD');
    assert.deepEqual([info.ok, info.build.version, info.integrity, info.warnings], [true, '3.2.0-deluxe', 'ok', []]);
    const game = gameFolder();
    const c = bogdyMod.bogdyCommand(dir, game, 'series-s', { PATH: 'x', BOGDY_EVIL: '1' }, { host: HOST, ownedIds: ['A'] });
    assert.deepEqual(c.args, []);
    assert.deepEqual([c.env.BOGDY_EVIL, c.env.BOGDY_HOME, c.env.BOGDY_DATA_DIR, c.env.BOGDY_CACHE_DIR, c.env.BOGDY_CONSOLE, c.env.BOGDY_ENGINE, c.env.BOGDY_SKIP_INTRO, c.env.BOGDY_OWNED], [undefined, dir, path.join(dir, 'data'), path.join(dir, 'cache-deluxe'), 'series-s', 'native', '1', 'A']);
    assert.equal(c.env.BOGDY_VRAM_TARGET_PCT, undefined, 'nada dos ajustes do motor antigo');

    // Veio da versão comum: o settings.ini dela fica guardado e volta com ela.
    fs.writeFileSync(iniOf(dir), 'upscaler = dlss\n');
    bogdyMod.ensureFirstSettings(dir, { ...HOST, display: { width: 3440, height: 1440 } });
    assert.match(fs.readFileSync(iniOf(dir), 'utf8'), /resolution = 3440x1440/);
    await gs.writeGameSettings(dir, gs.validatePatch({ ray_tracing: 'off' }, gs.settingsPortOf(dir)));
    assert.deepEqual([gs.readGameSettings(dir, null).port, gs.readGameSettings(dir, null).values.ray_tracing], ['bogdy-deluxe', 'off']);
    assert.throws(() => gs.validatePatch({ ray_tracing: 'lite' }, 'bogdy-deluxe'));
    fs.rmSync(path.join(dir, 'deluxe.json'));
    bogdyMod.ensureFirstSettings(dir, HOST);
    assert.equal(fs.readFileSync(iniOf(dir), 'utf8'), 'upscaler = dlss\n');
    fs.writeFileSync(path.join(dir, 'deluxe.json'), '{}');
    bogdyMod.ensureFirstSettings(dir, HOST);
    assert.match(fs.readFileSync(iniOf(dir), 'utf8'), /ray_tracing = off/);
    assert.equal(fs.readFileSync(path.join(dir, 'data', '7952987A', 'saves', 'slot', 'SARC0000'), 'utf8'), 'meu save');
    const nv = await bogdyMod.prepareBogdyLaunch((await launcherMod.configureGameDir(dir, game), dir), { ...HOST, vendor: 'NVIDIA' });
    assert.equal(nv.ok, false);
  });

  test('o victory-amd.exe termina e o jogo segue na native: continua "em execução" até ele fechar', { timeout: 60000 }, async () => {
    const dir = makeFakeDeluxe(tempDir('dlx-run'));
    fs.copyFileSync(process.execPath, path.join(dir, 'victory-amd.exe'));
    fs.mkdirSync(path.join(dir, 'native'));
    fs.copyFileSync(process.execPath, path.join(dir, 'native', 'victory-amd.exe'));
    const boot = path.join(dir, 'boot.cjs');
    fs.writeFileSync(path.join(dir, 'game.js'), "require('fs').writeFileSync(process.argv[2] + '/logs/bogdy-play-x-native.log', 'native: jogo aberto\\n'); setTimeout(() => process.exit(3), 9000);");
    fs.writeFileSync(boot, "const p = require('path'); if (!/native/i.test(p.basename(p.dirname(process.execPath)))) { require('child_process').spawn(p.join(__dirname, 'native', 'victory-amd.exe'), [p.join(__dirname, 'game.js'), __dirname], { detached: true, stdio: 'ignore' }).unref(); }");
    await launcherMod.configureGameDir(dir, gameFolder());
    const saved = process.env.NODE_OPTIONS;
    process.env.NODE_OPTIONS = `--require "${boot.replace(/\\/g, '/')}"`;
    try {
      const r = await launcherMod.launch(dir, 'series-x', { host: HOST });
      assert.equal(r.ok, true, r.message);
      assert.equal((await launcherMod.getStatus()).running, true, 'o victory-amd.exe já saiu; o jogo não');
    } finally {
      if (saved === undefined) delete process.env.NODE_OPTIONS;
      else process.env.NODE_OPTIONS = saved;
    }
    for (let i = 0; i < 120 && (await launcherMod.getStatus()).running; i++) await new Promise(res => setTimeout(res, 250));
    const st = await launcherMod.getStatus();
    assert.deepEqual([st.running, st.lastExit.code], [false, 3], 'o código é o do jogo');
    assert.match(fs.readFileSync(path.join(dir, 'logs', 'play.log'), 'utf8'), /native: jogo aberto/);
  });
});

describe('VIctory Bogdy: pasta e abertura', () => {
  test('pasta extraída à mão: reconhecida pelo exe, integridade pelo build-info.json; a versão vem do BUILD.txt do VIceStation', async () => {
    const dir = makeFakeBogdy(path.join(tempDir('bogdy-dir'), 'VIctory Bogdy'));
    let info = await larpMod.inspectLarp(dir, 'AMD');
    assert.equal(info.ok, true, info.problems.join(' '));
    assert.deepEqual([info.build.port, info.build.version, info.build.vendor, info.integrity], ['bogdy', null, null, 'ok']);
    await larpMod.writeBogdyBuild(dir, 'v2.4.0', 'v2.4.0');
    info = await larpMod.inspectLarp(dir, 'NVIDIA');
    assert.deepEqual([info.build.version, info.integrity, info.warnings], ['2.4.0', 'ok', []]);
    // O executável foi trocado por fora: a versão deixa de ser conhecida.
    fs.writeFileSync(path.join(dir, 'victory-amd.exe'), Buffer.alloc(4096, 9));
    info = await larpMod.inspectLarp(dir, 'AMD');
    assert.deepEqual([info.build.version, info.integrity], [null, 'mismatch']);
    assert.ok(info.warnings.some(w => /trocado fora/.test(w)));
    fs.rmSync(path.join(dir, 'D3D12'), { recursive: true });
    assert.equal((await larpMod.inspectLarp(dir, 'AMD')).ok, false);
  });

  test('componentes: DLSS e Streamline só são pedidos com placa NVIDIA', () => {
    const dir = makeFakeBogdy(tempDir('bogdy-comp'));
    assert.deepEqual(bogdyMod.bogdyComponents(dir, false).map(c => [c.id, c.ok]), [['D3D12', true], ['FSR', true], ['XeSS', true], ['SDL3', true]]);
    assert.deepEqual(bogdyMod.bogdyComponents(dir, true).filter(c => !c.ok).map(c => [c.id, c.optional]), [['DLSS', true], ['Streamline', true]]);
  });

  test('comando: ambiente limpo, pastas, console pelo picture_mode e resolução escolhida', () => {
    const dir = makeFakeBogdy(tempDir('bogdy-cmd'));
    const game = gameFolder();
    let c = bogdyMod.bogdyCommand(dir, `${game}\\`, 'series-x', { PATH: 'C:\\x', BOGDY_EVIL: '1', victory_lower: '1' }, { host: { ...HOST, vendor: 'NVIDIA' }, ownedIds: ['9PLVSSH8849X'] });
    assert.equal(c.exe, path.join(dir, 'victory-amd.exe'));
    assert.deepEqual(c.args, ['run', path.join(game, 'game_scarlett_master.exe'), '--execute', '--console', 'series-x', '--', '-skipToIIS']);
    assert.equal(c.env.PATH, 'C:\\x');
    assert.equal(c.env.BOGDY_EVIL, undefined);
    assert.equal(c.env.victory_lower, undefined);
    assert.equal(c.env.BOGDY_GAME_DIR, game, 'sem barra no fim');
    assert.equal(c.env.BOGDY_DATA_DIR, path.join(dir, 'data'));
    assert.equal(c.env.BOGDY_CACHE_DIR, path.join(dir, 'cache'));
    assert.equal(c.env.BOGDY_OWNED, '9PLVSSH8849X');
    assert.equal(c.env.VICTORY_ULTRAWIDE, 'auto');
    for (const k of ['BOGDY_CORE_THREADS', 'BOGDY_DLSS_PATH', 'BOGDY_RESOLUTION', 'BOGDY_D3D12_DRED', 'BOGDY_GPU_VENDOR']) assert.equal(c.env[k], undefined, k);

    fs.writeFileSync(iniOf(dir), 'picture_mode = series-s\r\nresolution = 1920x1080\r\nultrawide = on\r\nhost_ray_tracing = off\r\n');
    c = bogdyMod.bogdyCommand(dir, game, 'series-x', {}, { host: HOST, skipIntro: false, dred: true });
    assert.deepEqual(c.args.slice(3), ['--console', 'series-s', '--']);
    assert.deepEqual([c.env.BOGDY_RESOLUTION, c.env.VICTORY_RESOLUTION_SOURCE, c.env.VICTORY_ULTRAWIDE], ['1920x1080', 'picked', 'on']);
    assert.deepEqual([c.env.BOGDY_CORE_THREADS, c.env.BOGDY_KEPT_MIPS_MB, c.env.BOGDY_KEEP_QUAD], ['main', '2048', 'all']);
    assert.deepEqual([c.env.BOGDY_RT, c.env.BOGDY_RT_PRESET, c.env.BOGDY_D3D12_DRED], ['hardware', 'off', '1']);
    // 1920x1080 numa tela Full HD é o padrão dela, não uma escolha; placa de 8 GB recebe orçamento menor.
    c = bogdyMod.bogdyCommand(dir, game, 'series-x', {}, { host: { ...HOST, vramGB: 8, ramGB: 16, logicalCores: 12, display: { width: 1920, height: 1080 } } });
    assert.equal(c.env.VICTORY_RESOLUTION_SOURCE, 'default');
    assert.deepEqual(c.args.slice(5, 7), ['--stream-budget', '2500']);
    assert.deepEqual([c.env.BOGDY_SUBRENDER_WORKERS, c.env.BOGDY_KEEP_QUAD], ['6', undefined]);
    // Abertura compatível: sem os ajustes Radeon copiados da v2.4.0; o resto igual.
    c = bogdyMod.bogdyCommand(dir, game, 'series-x', {}, { host: { ...HOST, vramGB: 8, ramGB: 16, logicalCores: 12 }, compat: true });
    assert.deepEqual([c.env.BOGDY_CORE_THREADS, c.env.BOGDY_HOST_MAX_WAVE, c.env.BOGDY_SUBRENDER_WORKERS], [undefined, undefined, undefined]);
    assert.equal(c.env.BOGDY_GAME_DIR, game);
  });

  test('escolhas de abertura: gravadas, validadas e aplicadas; as variáveis extras vencem', async () => {
    const dir = makeFakeBogdy(tempDir('bogdy-opts'));
    const game = gameFolder();
    assert.deepEqual(bogdyMod.readBogdyLaunch(dir), { streamBudget: null, mods: true, amdTuning: true, extra: '' });
    for (const bad of [{ streamBudget: 100 }, { mods: 'sim' }, { extra: 'a\nb' }, { outra: 1 }, null]) await assert.rejects(() => bogdyMod.writeBogdyLaunch(dir, bad), undefined, JSON.stringify(bad));
    await bogdyMod.writeBogdyLaunch(dir, { streamBudget: 4000, mods: false, amdTuning: false });
    await bogdyMod.writeBogdyLaunch(dir, { extra: 'BOGDY_PROMPTS=xbox; PATH=x; VICTORY_FOO=1' });
    const c = bogdyMod.bogdyCommand(dir, game, 'series-x', {}, { host: HOST });
    assert.deepEqual(c.args.slice(5, 7), ['--stream-budget', '4000']);
    assert.deepEqual([c.env.BOGDY_NO_MODS, c.env.BOGDY_CORE_THREADS, c.env.BOGDY_PROMPTS, c.env.VICTORY_FOO, c.env.PATH], ['1', undefined, 'xbox', '1', undefined]);
  });

  test('primeira abertura: settings.ini do pacote, acertado para a placa; um que já exista não é tocado', () => {
    const amd = bogdyMod.firstSettings(DEFAULTS, { ...HOST, display: { width: 1920, height: 1080 } });
    assert.match(amd, /resolution = 1920x1080\r\nupscaler = fsr\r\nframe_generator = xess/);
    const nv = bogdyMod.firstSettings(DEFAULTS, { ...HOST, vendor: 'NVIDIA' });
    assert.match(nv, /resolution = 2560x1440\r\nupscaler = default\r\nframe_generator = default\r\nantilag2 = default\r\nray_tracing = default\r\nvsync = off/);
    const dir = makeFakeBogdy(tempDir('bogdy-first'));
    bogdyMod.ensureFirstSettings(dir, HOST);
    assert.equal(fs.readFileSync(iniOf(dir), 'utf8'), DEFAULTS);
    fs.writeFileSync(iniOf(dir), 'meu');
    bogdyMod.ensureFirstSettings(dir, HOST);
    assert.equal(fs.readFileSync(iniOf(dir), 'utf8'), 'meu');
  });

  test('depois de instalar: pasta do jogo e ajustes iniciais prontos; Visual C++ procurado na pasta e no Windows', () => {
    const dir = makeFakeBogdy(tempDir('bogdy-ready'));
    const game = gameFolder();
    bogdyMod.finishBogdyInstall(dir, path.join(game, 'game_scarlett_master.exe'), HOST);
    for (const f of ['game-dir.txt', 'game-folder.txt']) assert.equal(fs.readFileSync(path.join(dir, f), 'utf8'), game, f);
    assert.equal(fs.readFileSync(iniOf(dir), 'utf8'), DEFAULTS);
    const other = makeFakeBogdy(tempDir('bogdy-ready2'));
    bogdyMod.finishBogdyInstall(other, null, HOST);
    assert.ok(!fs.existsSync(path.join(other, 'game-dir.txt')) && fs.existsSync(iniOf(other)));
    const system = tempDir('sys32');
    assert.equal(bogdyMod.vcRuntimeMissing(dir, system), true);
    for (const f of ['msvcp140.dll', 'vcruntime140.dll', 'vcruntime140_1.dll']) fs.writeFileSync(path.join(system, f), '');
    assert.equal(bogdyMod.vcRuntimeMissing(dir, system), false);
  });

  test('travamento da placa: a abertura seguinte liga o DRED uma vez só', async () => {
    const dir = makeFakeBogdy(tempDir('bogdy-dred'));
    fs.mkdirSync(path.join(dir, 'logs'));
    bogdyMod.configureBogdyGameDir(dir, gameFolder());
    const dred = async () => (await bogdyMod.prepareBogdyLaunch(dir, HOST)).dred;
    bogdyMod.noteBogdyExit(dir, 1, 'host GPU device removed', true);
    bogdyMod.noteBogdyExit(dir, 0xc000013a, 'host GPU device removed', false);
    bogdyMod.noteBogdyExit(dir, 1, 'outro erro', false);
    assert.equal(await dred(), false);
    bogdyMod.noteBogdyExit(dir, 1, 'x DXGI_ERROR_DEVICE_HUNG', false);
    assert.equal(await dred(), true);
    assert.equal(await dred(), false);
  });

  test('Radeon: ajustes do ENV_AMD da v2.7 (RX 9000 com a cadeia da AMD; placa de 8 GB compila sob demanda)', () => {
    const env = bogdyMod.amdEnv(HOST);
    for (const k of ['BOGDY_EMPTY_LIST_FAST', 'BOGDY_RETIRE_HOLD', 'BOGDY_ASYNC_SAVES', 'BOGDY_CARD_HEAP_AHEAD']) assert.equal(env[k], '1', k);
    assert.deepEqual([env.BOGDY_FSR_FG_PROXY, env.BOGDY_FSR_HUDLESS, env.BOGDY_FSR_FG_PROXY_HUDLESS], ['1', '1', '1']);
    assert.deepEqual([env.BOGDY_KEPT_MIPS_MB, env.BOGDY_KEEP_QUAD, env.BOGDY_PIPELINE_FAMILY], ['2048', 'all', undefined]);
    const older = bogdyMod.amdEnv({ ...HOST, gpuName: 'AMD Radeon RX 7800 XT' });
    assert.deepEqual([older.BOGDY_FSR_FG_PROXY, older.BOGDY_FSR_HUDLESS], ['0', undefined]);
    const small = bogdyMod.amdEnv({ ...HOST, gpuName: 'AMD Radeon RX 9060 XT', vramGB: 8 });
    assert.deepEqual([small.BOGDY_KEPT_MIPS_MB, small.BOGDY_KEEP_DRAWN_PIPELINES, small.BOGDY_KEEP_QUAD], [undefined, undefined, undefined]);
    assert.deepEqual([small.BOGDY_PIPELINE_FAMILY, small.BOGDY_PIPELINE_HOLD], ['1', 'drawn']);
  });

  test('rede de segurança: travamento com o reuso de cópias ligado → 3 aberturas sem ele, depois volta', async () => {
    const dir = makeFakeBogdy(tempDir('bogdy-slab'));
    fs.mkdirSync(path.join(dir, 'logs'));
    bogdyMod.configureBogdyGameDir(dir, gameFolder());
    const play = path.join(dir, 'logs', 'play.log');
    const marker = path.join(dir, 'logs', 'gpu-hang-slab-reuse-off.txt');
    const slabOff = async (host = HOST) => (await bogdyMod.prepareBogdyLaunch(dir, host)).slabOff;
    const hang = 'ERROR bogdy_gpu::host: host GPU device removed after 11 submissions\n  removal summary: reason 0x887A0006 DXGI_ERROR_DEVICE_HUNG';
    // O motor diz que o reuso estava ligado: anota 3 aberturas.
    fs.writeFileSync(play, 'host copies: ... (BOGDY_COPY_SLAB_REUSE; AMD only, on by default, 0 = V2.5) on=true amd=true asked=false\n' + hang);
    bogdyMod.noteBogdyExit(dir, 1, hang, false, { vendor: 'AMD', slab: { forcedOff: false, asked: undefined } });
    assert.match(fs.readFileSync(marker, 'utf8'), /^3\r\nplay\.log: .*DEVICE_HUNG/);
    assert.equal(await slabOff({ ...HOST, vendor: 'NVIDIA' }), false, 'só AMD');
    assert.equal(await slabOff(), true);
    const c = bogdyMod.bogdyCommand(dir, gameFolder(), 'series-x', {}, { host: HOST, slabOff: true });
    assert.equal(c.env.BOGDY_COPY_SLAB_REUSE, '0');
    // Um travamento numa abertura da própria rede não reinicia a contagem.
    bogdyMod.noteBogdyExit(dir, 1, hang, false, { vendor: 'AMD', slab: { forcedOff: true, asked: '0' } });
    assert.equal(await slabOff(), true);
    assert.equal(await slabOff(), true);
    assert.equal(await slabOff(), false, 'depois de 3, volta ao normal');
    assert.equal(fs.existsSync(marker), false);
    // Reuso desligado pelo motor: o travamento não é culpa dele.
    fs.writeFileSync(play, '(BOGDY_COPY_SLAB_REUSE; AMD only) on=false\n' + hang);
    bogdyMod.noteBogdyExit(dir, 1, hang, false, { vendor: 'AMD', slab: { forcedOff: false, asked: undefined } });
    assert.equal(fs.existsSync(marker), false);
    // Placa NVIDIA: nada muda.
    bogdyMod.noteBogdyExit(dir, 1, hang, false, { vendor: 'NVIDIA', slab: null });
    assert.equal(fs.existsSync(marker), false);
  });

  test('controles no bindings.ini da pasta do port; edições sem desbloqueio', async () => {
    const dir = makeFakeBogdy(tempDir('bogdy-ctl'));
    const info = controls.readControls(dir);
    assert.deepEqual([info.port, info.controlsFile], ['bogdy', path.join(dir, 'bindings.ini')]);
    await controls.writeControls(dir, controls.validateControlsPatch({ options: { invert_y: '1' } }, 'bogdy'));
    assert.equal(controls.readControls(dir).options.invert_y, '1');
    assert.ok(!fs.existsSync(path.join(dir, 'launcher-config.json')), 'nada do launcher do VODKA');
    assert.equal(bogdyMod.bogdyCommand(dir, gameFolder(), 'series-x', {}).env.BOGDY_MNK_BINDINGS, path.join(dir, 'bindings.ini'));
    const before = fs.readdirSync(dir).sort();
    const st = await editions.applyEditions(dir, { ultimate: true, vintage: false });
    assert.equal(st.activeIds.length, 1);
    assert.deepEqual(await editions.ensureEditions(dir, { ultimate: true, vintage: false }), { note: null });
    assert.deepEqual(fs.readdirSync(dir).sort(), before);
  });

  test('abre o victory-amd.exe direto: stderr no play.log, stdout no play-out.log', { timeout: 60000 }, async () => {
    const dir = makeFakeBogdy(tempDir('bogdy-launch'));
    const game = gameFolder();
    // O "victory-amd.exe" é uma cópia do node: "victory-amd.exe run ..." roda o script "run" da pasta.
    fs.copyFileSync(process.execPath, path.join(dir, 'victory-amd.exe'));
    fs.writeFileSync(
      path.join(dir, 'run'),
      "const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => /^(BOGDY|VICTORY)_/.test(k)));\nconsole.log(JSON.stringify({ args: process.argv.slice(2), env, cwd: process.cwd() }));\nconsole.error('stderr: bogdy fake running');\nsetTimeout(() => {}, 6500);\n",
    );
    assert.equal((await launcherMod.configureGameDir(dir, game)).ok, true);
    assert.equal(fs.readFileSync(path.join(dir, 'game-folder.txt'), 'utf8'), game);
    const r = await launcherMod.launch(dir, 'series-s', { skipIntro: true, ownedIds: [], host: HOST });
    assert.equal(r.ok, true, r.message);
    for (let i = 0; i < 60 && (await launcherMod.getStatus()).running; i++) await new Promise(res => setTimeout(res, 250));
    assert.equal((await launcherMod.getStatus()).running, false);
    const playLog = fs.readFileSync(path.join(dir, 'logs', 'play.log'), 'utf8');
    assert.match(playLog, /^VIceStation: .* victory-amd\.exe run /);
    assert.match(playLog, /stderr: bogdy fake running/);
    const out = JSON.parse(fs.readFileSync(path.join(dir, 'logs', 'play-out.log'), 'utf8').trim());
    assert.equal(path.resolve(out.cwd).toLowerCase(), path.resolve(dir).toLowerCase());
    assert.equal(out.env.BOGDY_GAME_DIR, game);
    assert.ok(out.args.includes('-skipToIIS'));
  });

  test('backups com o nome do port e cópias em pasta própria', async () => {
    const dir = makeFakeBogdy(path.join(tempDir('bogdy-bk'), 'VIctory Bogdy'));
    savesAt(dir);
    const b = await backupsMod.createBackup({ dir: tempDir('bogdy-bkd'), larpDir: dir, larpVersion: '2.4.0', reason: 'manual', containers: 1 });
    assert.match(b.id, /^VIceStation-saves-VIctory-Bogdy-v2\.4\.0-\d{8}-\d{6}-manual$/);
    assert.equal(larpBackups.backupsDirName('bogdy'), 'VIctory Bogdy backups');
  });
});

describe('ajustes do jogo por port', () => {
  const PORTS = ['larpcity', 'vodka', 'vodka-rdna', 'clancy', 'bogdy'];
  test('XeSS: oferecido e aceito no VODKA, no Vodka AMD e no VIctory Bogdy; recusado onde o port não tem', () => {
    for (const port of PORTS) {
      const has = catalogs.settingsByKeyFor(port).upscaler.choices.includes('xess');
      assert.equal(has, ['vodka', 'vodka-rdna', 'bogdy'].includes(port), port);
      if (has) assert.deepEqual(gs.validatePatch({ upscaler: 'xess' }, port), { upscaler: 'xess' });
      else assert.throws(() => gs.validatePatch({ upscaler: 'xess' }, port), undefined, port);
    }
  });

  test('VIctory Bogdy: "fullscreen" do settings.ini do pacote é mostrado como sem borda, como o motor o lê', () => {
    assert.equal(gs.parseSettings('display_mode = fullscreen', 'bogdy').display_mode, 'borderless');
  });

  test('cada port lê e grava todas as opções e valores do próprio catálogo', () => {
    for (const port of PORTS) {
      for (const def of catalogs.settingsFor(port)) {
        for (const c of def.choices) {
          const patch = gs.validatePatch({ [def.key]: c }, port);
          assert.equal(gs.parseSettings(gs.applySettings('', patch, port), port)[def.key], c, `${port}: ${def.key} = ${c}`);
        }
      }
    }
  });
});

// ---------- github.com, victorybogdy.xyz e git.gtahub.st locais ----------
let server;
let base;
const files = new Map();
let larpReleases = [];
let bogdyReleases = [];
let mirrorReleases = null;
let part2Calls = 0;
before(async () => {
  files.set('larp-v9.9.9-windows-FULL.zip', makeFakeLarpZip(path.join(tempDir('lz'), 'l.zip'), { vendor: 'NVIDIA', version: '9.9.9' }));
  const work = makeFakeBogdy(tempDir('bz'));
  const zip = path.join(tempDir('bzo'), PACKAGE);
  execFileSync(path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe'), ['-a', '-cf', zip, '-C', work, '.']);
  const whole = fs.readFileSync(zip);
  const cut = Math.ceil(whole.length / 3);
  for (let i = 0; i < 3; i++) files.set(`${PACKAGE}.00${i + 1}`, whole.subarray(i * cut, (i + 1) * cut));
  files.set('SHA256SUMS.txt', Buffer.from(`${sha256(whole)}  ${PACKAGE}\n${'c'.repeat(64)}  victory-amd.exe\n`));
  files.set('VIctory-Bogdy-Launcher.exe', Buffer.from('launcher'));
  server = http.createServer((req, res) => {
    const url = req.url.split('?')[0];
    if (url.startsWith('/dl/')) {
      const f = files.get(decodeURIComponent(url.split('/').pop()));
      // Rede ruim: a 1ª conexão da parte 2 é derrubada e a 2ª (a do Chromium) tem de dar conta da instalação.
      if (f && url.endsWith('.002') && ++part2Calls === 1) return req.socket.destroy();
      return f ? res.writeHead(200, { 'Content-Length': f.length }).end(f) : res.writeHead(404).end();
    }
    if (url === '/bogdy/api/v1/repos/victory-bogdy/victory-bogdy/releases') {
      return bogdyReleases ? res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(bogdyReleases)) : res.writeHead(503).end();
    }
    if (url === '/bogdymirror/api/v1/repos/ByBogdy/victory-bogdy/releases') {
      return mirrorReleases ? res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(mirrorReleases)) : res.writeHead(503).end();
    }
    if (url.startsWith('/larpgh/')) {
      req.url = req.url.slice('/larpgh'.length);
      if (serveGithubWeb(req, res, larpReleases)) return;
    }
    res.writeHead(404).end();
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
  const asset = name => ({ name, size: files.get(name).length, browser_download_url: `${base}/dl/releases/download/v/${name}`, digest: `sha256:${sha256(files.get(name))}` });
  larpReleases = [{ tag_name: 'v9.9.9', name: 'v9.9.9', draft: false, prerelease: false, published_at: '2026-12-09T00:00:00Z', body: '', assets: [asset('larp-v9.9.9-windows-FULL.zip')] }];
  // Como a API do Forgejo: sem digest; o hash do zip inteiro só está no SHA256SUMS.txt.
  const forge = name => ({ ...asset(name), digest: undefined });
  const page = tag => `https://victorybogdy.xyz/git/victory-bogdy/victory-bogdy/releases/tag/${tag}`;
  bogdyReleases = [
    { tag_name: 'launcher-v1.7.1', name: 'Launcher', draft: false, prerelease: false, published_at: '2026-12-16T00:56:42Z', body: '', html_url: page('launcher-v1.7.1'), assets: [forge('VIctory-Bogdy-Launcher.exe')] },
    { tag_name: 'v2.4.0', name: 'v2.4.0', draft: false, prerelease: false, published_at: '2026-12-16T00:20:04Z', body: `SHA-256 (ZIP): ${'d'.repeat(64)}`, html_url: page('v2.4.0'), assets: ['SHA256SUMS.txt', `${PACKAGE}.002`, `${PACKAGE}.001`, `${PACKAGE}.003`].map(forge) },
  ];
});
after(() => server?.close());

/** Configuração pronta com uma placa e uma instalação já feita. */
function prepared(name, gpuDetails, larpDir, extra = {}) {
  const dir = tempDir(name);
  fs.writeFileSync(
    path.join(dir, 'settings.json'),
    JSON.stringify({
      schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true,
      gameExePath: path.join(gameFolder(), 'game_scarlett_master.exe'), larpDir, profile: 'series-x',
      portPromptSeen: true, vodkaRdnaPromptSeen: true, clancyPromptSeen: true, bogdyPromptSeen: true,
      onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '3.1.0' },
      systemInfo: {
        os: 'Windows 11', osName: 'Windows 11', osVersion: '24H2', osBuild: '26100', arch: '64 bits', cpu: 'CPU', cpuName: 'CPU',
        physicalCores: 8, logicalCores: 16, ram: '32 GB', ramGB: 32, gpu: gpuDetails[0].name, gpuDetails, detectedAt: '2026-12-09T00:00:00Z',
      },
      ...extra,
    }),
  );
  return dir;
}

describe('VIctory Bogdy na interface', { timeout: 300000 }, () => {
  const env = () => ({ VICE_STATION_LARP_API: `${base}/larpgh`, VICE_STATION_BOGDY_API: `${base}/bogdy`, VICE_STATION_TEST_BOGDY_RUNTIMES: 'skip' });

  test('os dois servidores juntos: o oficial na frente, a reserva completa e vale sozinha se o oficial cair', async () => {
    const saved = { ...process.env };
    const both = { ...env(), VICE_STATION_BOGDY_MIRROR: `${base}/bogdymirror` };
    Object.assign(process.env, both);
    const online = bogdyReleases;
    const old = { ...online[1], tag_name: 'v2.3.0', name: 'v2.3.0', published_at: '2026-12-15T00:00:00Z', html_url: 'https://git.gtahub.st/ByBogdy/victory-bogdy/releases/tag/v2.3.0' };
    mirrorReleases = [{ ...online[1], html_url: 'https://git.gtahub.st/ByBogdy/victory-bogdy/releases/tag/v2.4.0' }, old];
    try {
      const cache = path.join(tempDir('bmir'), 'larp-releases.json');
      const tags = r => r.releases.filter(x => x.port === 'bogdy').map(x => [x.tag, x.htmlUrl.split('/')[2]]);
      const r = await releasesMod.fetchReleases(cache);
      assert.equal(r.bogdyError, undefined);
      assert.deepEqual(tags(r), [['v2.4.0', 'victorybogdy.xyz'], ['v2.3.0', 'git.gtahub.st']]);

      bogdyReleases = null;
      const onlyMirror = await releasesMod.fetchReleases(cache);
      assert.equal(onlyMirror.bogdyError, undefined, 'a reserva respondeu');
      assert.deepEqual(tags(onlyMirror), [['v2.4.0', 'git.gtahub.st'], ['v2.3.0', 'git.gtahub.st']]);

      mirrorReleases = null;
      const off = await releasesMod.fetchReleases(cache);
      assert.match(off.bogdyError, /VIctory Bogdy respondeu 503/);
      assert.equal(off.releases.filter(x => x.port === 'bogdy').length, 2, 'vale a última leitura');
    } finally {
      bogdyReleases = online;
      mirrorReleases = null;
      for (const k of Object.keys(both)) {
        if (saved[k] === undefined) delete process.env[k];
        else process.env[k] = saved[k];
      }
    }
  });

  test('releases pelo site oficial: partes unidas, hash do SHA256SUMS.txt, sem as do launcher; fora do ar, vale a última leitura', async () => {
    const saved = { ...process.env };
    Object.assign(process.env, env());
    try {
      const cache = path.join(tempDir('brel'), 'larp-releases.json');
      const r = await releasesMod.fetchReleases(cache);
      assert.equal(r.bogdyError, undefined);
      assert.deepEqual(r.releases.filter(x => x.port === 'bogdy').map(x => [x.tag, x.assets.map(a => a.name)]), [['v2.4.0', [PACKAGE]]]);
      const asset = r.releases.find(x => x.port === 'bogdy').assets[0];
      const whole = Buffer.concat([1, 2, 3].map(n => files.get(`${PACKAGE}.00${n}`)));
      assert.deepEqual([asset.sha256, asset.size, asset.parts.length], [sha256(whole), whole.length, 3]);

      const online = bogdyReleases;
      bogdyReleases = null;
      try {
        const off = await releasesMod.fetchReleases(cache);
        assert.match(off.bogdyError, /VIctory Bogdy respondeu 503/);
        assert.equal(off.releases.filter(x => x.port === 'bogdy').length, 1);
        // Leitura antiga do github.com (até a 3.2.0): os endereços não existem mais e não são oferecidos.
        const old = JSON.parse(fs.readFileSync(cache, 'utf8'));
        // O mesmo com o git.victorybogdy.com (até a 3.7.0).
        for (const gone of ['https://github.com/ByBogdy', 'https://git.victorybogdy.com/victory-bogdy']) {
          for (const x of old.releases) if (x.port === 'bogdy') x.htmlUrl = `${gone}/victory-bogdy/releases/tag/v2.4.0`;
          fs.writeFileSync(cache, JSON.stringify(old));
          assert.equal((await releasesMod.fetchReleases(cache)).releases.filter(x => x.port === 'bogdy').length, 0, gone);
        }
      } finally {
        bogdyReleases = online;
      }
    } finally {
      for (const k of Object.keys(env())) {
        if (saved[k] === undefined) delete process.env[k];
        else process.env[k] = saved[k];
      }
    }
  });

  test('aviso na inicialização, uma vez', { timeout: 90000 }, async () => {
    const dir = prepared('bogdy-prompt', [RX], makeFakeLarp(path.join(tempDir('j'), 'Larp AMD'), { vendor: 'AMD' }), { bogdyPromptSeen: false });
    const { app, page, errors } = await launch(dir, env());
    try {
      await page.waitForSelector('#port-prompt-title:has-text("VIctory Bogdy")');
      // Tela do CI (1024x768): o aviso, agora com todos os ports, cabe na janela e rola; "Agora não" fica alcançável.
      await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows().find(x => x.isVisible()) ?? BrowserWindow.getAllWindows()[0]; w.unmaximize(); w.setMinimumSize(400, 300); w.setContentSize(1000, 640); });
      await page.click('[data-testid="port-prompt-later"]');
      await page.waitForSelector('[data-testid="port-prompt"]', { state: 'detached' });
      assert.equal(readSettings(dir).bogdyPromptSeen, true);
      assert.deepEqual(errors, [], errors.join('\n'));
    } finally {
      await safeClose(app);
    }
  });

  test('instala ao lado do LARP City com os saves; telas com o que é do port', { timeout: 150000 }, async () => {
    const parent = tempDir('jogos');
    const larpDir = makeFakeLarp(path.join(parent, 'Larp AMD'), { vendor: 'AMD', version: '9.9.9' });
    savesAt(larpDir);
    const dir = prepared('bogdy-install', [RX], larpDir);
    const { app, page, errors } = await launch(dir, env());
    try {
      await navigate(page, 'updates', 'Atualizações');
      await page.click('[data-testid="port-bogdy"]');
      await page.waitForSelector('[data-testid="latest-version"]:has-text("v2.4.0")');
      await page.waitForSelector('[data-testid="bogdy-install-note"]');
      await page.click('[data-testid="start-install"]');
      await page.waitForSelector('[data-testid="install-result"]', { timeout: 60000 });
      const bogdyDir = path.join(parent, 'VIctory Bogdy');
      assert.equal(readSettings(dir).larpDir, bogdyDir, await page.locator('[data-testid="install-result"]').innerText());
      assert.equal(readSettings(dir).larpPort, 'bogdy');
      assert.match(fs.readFileSync(path.join(bogdyDir, 'BUILD.txt'), 'utf8'), /^VIctory Bogdy v2\.4\.0 - Windows \(FULL\)/);
      assert.equal(fs.readFileSync(path.join(bogdyDir, 'data', '7952987A', 'saves', 'slot', 'SARC0000'), 'utf8'), 'meu save');
      // Pronto para jogar: pasta do jogo registrada e ajustes iniciais criados, sem abrir o jogo antes.
      assert.equal(fs.readFileSync(path.join(bogdyDir, 'game-folder.txt'), 'utf8'), path.dirname(readSettings(dir).gameExePath));
      assert.match(fs.readFileSync(iniOf(bogdyDir), 'utf8'), /frame_generator = xess/);
      assert.deepEqual(fs.readdirSync(parent).sort(), ['Larp AMD', 'VIctory Bogdy'], 'sem temporários');

      await navigate(page, 'game', 'Meu jogo');
      await page.waitForSelector('[data-testid="larp-card-port"]:has-text("VICTORY BOGDY")');
      await page.waitForSelector('[data-testid="larp-vendor"]:has-text("Universal")');
      assert.equal(await page.locator('[data-testid="component-XeSS"]').getAttribute('data-ok'), '1');
      assert.equal(await page.locator('[data-testid="edition-install"]').count(), 0);

      await navigate(page, 'gameSettings', 'Ajustes do jogo');
      await gsTab(page, 'pad');
      await page.waitForSelector('[data-testid="gs-ds_triggers"]');
      await gsTab(page, 'graphics');
      await page.waitForSelector('[data-testid="gs-host_ray_tracing"]');
      await gsTab(page, 'larp');
      await page.selectOption('[data-testid="bg-streamBudget"]', '4000');
      await page.waitForSelector('[data-testid="bg-result"].ok');
      assert.equal(JSON.parse(fs.readFileSync(path.join(bogdyDir, 'vicestation-bogdy.json'), 'utf8')).streamBudget, 4000);

      await navigate(page, 'controls', 'Controles');
      await page.waitForSelector('[data-testid="ctl-prompts"]');
      assert.equal(await page.locator('[data-testid="ctl-tab-dualsense"]').count(), 0);
      assert.equal(await page.locator('[data-testid="ctl-mode"]').count(), 0);
      assert.ok(part2Calls >= 2, 'a parte derrubada foi pedida de novo');
      assert.deepEqual(errors, [], errors.join('\n'));
    } finally {
      await safeClose(app);
    }
  });

  test('aviso de atualização: escolha do motor com o recomendado, e "nunca mais mostrar" vale nas próximas aberturas', { timeout: 120000 }, async () => {
    const online = bogdyReleases;
    const name = 'victory-bogdy-v3.4.1-windows-x64-x86-64-v3.zip';
    bogdyReleases = [{ tag_name: 'v3.4.1', name: 'V3.4.1', draft: false, prerelease: false, published_at: '2026-12-29T14:02:50Z', body: '', html_url: 'https://victorybogdy.xyz/git/victory-bogdy/victory-bogdy/releases/tag/v3.4.1', assets: [{ name, size: 10, browser_download_url: `${base}/dl/releases/download/d/${name}` }] }, ...online];
    try {
      const dir0 = makeFakeDeluxe(path.join(tempDir('aviso'), 'VIctory Bogdy'));
      await larpMod.writeBogdyBuild(dir0, 'v3.2.0-deluxe', 'v3.2.0-deluxe');
      const dir = prepared('aviso-cfg', [RX], dir0, { larpPort: 'bogdy' });
      const soon = { ...env(), VICE_STATION_LARP_AUTO_UPDATE_DELAY_MS: '300' };
      let s = await launch(dir, soon);
      try {
        const box = s.page.locator('[data-testid="update-prompt"][data-kind="larp"]');
        await box.waitFor({ timeout: 20000 });
        assert.match(await box.locator('h2').first().innerText(), /VIctory Bogdy/);
        assert.deepEqual(await box.locator('[data-testid="update-prompt-versions"] > :not(svg)').allInnerTexts(), ['v3.2.0-deluxe', 'v3.4.1']);
        await box.locator('[data-testid="mode-choice"][data-mode="native"]').waitFor();
        await box.locator('[data-testid="mode-native"] [data-testid="mode-recommended"]').waitFor();
        await shot(s.page, 'aviso-atualizacao');
        // Marcar o outro motor aqui não troca nada antes do "Atualizar".
        await box.locator('[data-testid="mode-legacy"]').click();
        await box.locator('[data-testid="mode-choice"][data-mode="legacy"]').waitFor();
        assert.equal(readSettings(dir).portModes?.bogdy ?? null, null);
        await box.locator('[data-testid="update-prompt-never"]').check();
        await box.locator('[data-testid="update-prompt-no"]').click();
        await box.waitFor({ state: 'detached' });
        assert.equal(readSettings(dir).hideUpdateNotices, true);
      } finally {
        await safeClose(s.app);
      }
      s = await launch(dir, soon);
      try {
        await navigate(s.page, 'updates', 'Atualizações');
        await s.page.waitForSelector('[data-testid="update-status"]:has-text("v3.4.1")');
        await s.page.waitForTimeout(2500);
        assert.equal(await s.page.locator('[data-testid="update-prompt"]').count(), 0, 'nunca mais');
        assert.deepEqual(s.errors, [], s.errors.join('\n'));
      } finally {
        await safeClose(s.app);
      }
    } finally {
      bogdyReleases = online;
    }
  });

  test('Nativo recomendado na Radeon: a escolha instala ao lado, com saves; numa RTX a edição AMD não aparece', { timeout: 150000 }, async () => {
    const work = makeFakeDeluxe(tempDir('dz'));
    const zip = path.join(tempDir('dzo'), DELUXE_PACKAGE);
    execFileSync(path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe'), ['-a', '-cf', zip, '-C', work, '.']);
    files.set(DELUXE_PACKAGE, fs.readFileSync(zip));
    const online = bogdyReleases;
    const asset = { name: DELUXE_PACKAGE, size: files.get(DELUXE_PACKAGE).length, browser_download_url: `${base}/dl/releases/download/d/${DELUXE_PACKAGE}` };
    bogdyReleases = [{ tag_name: 'v3.2.0-deluxe', name: 'V3.2 DELUXE', draft: false, prerelease: false, published_at: '2026-12-27T14:02:50Z', body: `${sha256(files.get(DELUXE_PACKAGE))}  ${DELUXE_PACKAGE}`, html_url: 'https://victorybogdy.xyz/git/victory-bogdy/victory-bogdy/releases/tag/v3.2.0-deluxe', assets: [asset] }, ...online];
    try {
      const install = async (name, g) => {
        const larp = makeFakeBogdy(path.join(tempDir(name), 'VIctory Bogdy'));
        await larpMod.writeBogdyBuild(larp, 'v2.4.0', 'v2.4.0');
        savesAt(larp);
        return { larp, dir: prepared(`${name}-cfg`, [g], larp, { larpPort: 'bogdy' }) };
      };
      const rtx = await install('dlx-rtx', RTX);
      let s = await launch(rtx.dir, env());
      try {
        await navigate(s.page, 'updates', 'Atualizações');
        await s.page.waitForSelector('[data-testid="release-item"][data-tag="v2.4.0"]');
        await s.page.waitForSelector('[data-testid="mode-choice"][data-mode="legacy"]');
        assert.equal(await s.page.locator('[data-tag="v3.2.0-deluxe"]').count(), 0);
      } finally {
        await safeClose(s.app);
      }
      const rx = await install('dlx-rx', RX);
      s = await launch(rx.dir, env());
      try {
        await navigate(s.page, 'updates', 'Atualizações');
        await s.page.waitForSelector('[data-testid="latest-version"]:has-text("v2.4.0")');
        await s.page.waitForSelector('[data-testid="mode-native"] [data-testid="mode-recommended"]');
        assert.equal(await s.page.locator('[data-testid="mode-legacy"] [data-testid="mode-recommended"]').count(), 0);
        await s.page.waitForSelector('[data-testid="bogdy-native-note"]');
        await shot(s.page, 'bogdy-motores');
        await s.page.click('[data-testid="mode-native"]');
        await s.page.waitForSelector('[data-testid="latest-version"]:has-text("v3.2.0-deluxe")');
        await s.page.click('[data-testid="start-install"]');
        await s.page.waitForSelector('[data-testid="installed-version"]:has-text("v3.2.0-deluxe")', { timeout: 60000 });
        const native = path.join(path.dirname(rx.larp), 'VIctory Bogdy Native');
        assert.deepEqual([readSettings(rx.dir).larpHoldVersion, readSettings(rx.dir).larpDir, readSettings(rx.dir).portModes.bogdy], [null, native, 'native']);
        assert.ok(fs.existsSync(path.join(native, 'deluxe.json')));
        assert.ok(fs.existsSync(path.join(rx.larp, 'victory-amd.exe')) && !fs.existsSync(path.join(rx.larp, 'deluxe.json')), 'o Legacy ficou intacto');
        await s.page.waitForSelector('[data-testid="update-tile-game"]:has-text("VIctory Bogdy · Nativo")');
        assert.equal(fs.readFileSync(path.join(native, 'data', '7952987A', 'saves', 'slot', 'SARC0000'), 'utf8'), 'meu save');
        assert.match(fs.readFileSync(iniOf(native), 'utf8'), /ray_tracing = hardware/);
        await navigate(s.page, 'gameSettings', 'Ajustes do jogo');
        await gsTab(s.page, 'larp');
        await s.page.waitForSelector('[data-testid="bg-mods"]');
        assert.equal(await s.page.locator('[data-testid="bg-streamBudget"]').count(), 0);
        assert.deepEqual(s.errors, [], s.errors.join('\n'));
      } finally {
        await safeClose(s.app);
      }
    } finally {
      bogdyReleases = online;
    }
  });

  test('Vodka Continued: o XeSS aparece no upscaler e é gravado no settings.ini', { timeout: 90000 }, async () => {
    const vodkaDir = makeFakeVodka(path.join(tempDir('v'), 'VODKA'));
    const dir = prepared('xess-ui', [RTX], vodkaDir, { larpPort: 'vodka' });
    const { app, page, errors } = await launch(dir, env());
    try {
      await navigate(page, 'gameSettings', 'Ajustes do jogo');
      await gsTab(page, 'graphics');
      const row = page.locator('[data-testid="gs-upscaler"]');
      await row.waitFor();
      assert.match(await row.innerHTML(), /XeSS/);
      const select = row.locator('select');
      if (await select.count()) await select.selectOption('xess');
      else await row.locator('button', { hasText: 'XeSS' }).first().click();
      await page.click('[data-testid="gs-save"]');
      await page.waitForSelector('[data-testid="gs-result"].ok');
      assert.match(fs.readFileSync(iniOf(vodkaDir), 'utf8'), /upscaler\s*=\s*xess/);
      assert.equal(await page.locator('[data-testid="gs-tab-pad"]').count(), 1, 'o Continued guarda o DualSense no settings.ini');
      assert.deepEqual(errors, [], errors.join('\n'));
    } finally {
      await safeClose(app);
    }
  });
});
