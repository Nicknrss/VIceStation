/**
 * Importar/exportar configurações (formato do F10) e saves; configuração recomendada.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { cleanup, gsTab, launch, makeFakeLarp, navigate, safeClose, tempDir, autoConfirm } from './_helpers.mjs';
const { LARP_SETTINGS_BY_KEY } = await import('../shared/larp/catalog.ts');

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tr = require(path.join(ROOT, 'build/electron/transfer.js'));
const { recommend, recommendFull, gpuTier } = require(path.join(ROOT, 'build/electron/recommend.js'));
const { parsePerf } = require(path.join(ROOT, 'build/electron/perf.js'));
const TAR = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe');

after(cleanup);

const title = dir => path.join(dir, 'data', '7952987A');
function larp() {
  return makeFakeLarp(tempDir('larp-tr'));
}
function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}

describe('configurações no formato do F10', () => {
  test('exporta e importa em outra instalação: mesmos valores, nada da máquina', async () => {
    const a = larp();
    write(path.join(title(a), 'settings.ini'), '[picture]\nupscaler = fsr\ntexture_detail = 1 level down\n[layer]\nkeep_graphics_pipelines = on\npipeline_cache_dir = D:\\pso\n');
    write(path.join(title(a), 'menu_style.ini'), 'console = series-s\nprompts = playstation\nstyle = new\n');
    write(path.join(a, 'controls.ini'), 'profile = custom\nsprint = K\nsensitivity = 1.5\n');
    const text = tr.renderSettingsExport(a);
    assert.match(text, /^\[larp-settings\]\nformat = larp-settings\nversion = 1$/m);
    assert.match(text, /^upscaler = fsr$/m);
    assert.match(text, /^gamma = default$/m);
    assert.doesNotMatch(text, /keep_graphics_pipelines|pipeline_cache_dir|D:\\/, 'nada específico da máquina');
    assert.match(text, /^prompts = playstation$/m);
    assert.match(text, /^\[controls\]\nprofile = custom$/m);
    assert.match(text, /^sprint = K$/m);

    const b = larp();
    const report = await tr.importSettingsText(b, text);
    assert.equal(report.skipped.length, 0);
    const ini = fs.readFileSync(path.join(title(b), 'settings.ini'), 'utf8');
    assert.match(ini, /^upscaler = fsr$/m);
    assert.match(ini, /^texture_detail = 1 level down$/m);
    assert.match(fs.readFileSync(path.join(title(b), 'menu_style.ini'), 'utf8'), /^console = series-s\nprompts = playstation\nstyle = new\n$/);
    const ctl = fs.readFileSync(path.join(b, 'controls.ini'), 'utf8');
    assert.match(ctl, /^sprint = K$/m);
    assert.match(ctl, /^sensitivity = 1\.5$/m);
    assert.match(ctl, /^profile = custom$/m);
  });

  test('arquivo feito pelo F10 (com 1.00, on/off, chaves antigas): valores ruins pulados, desconhecidos ignorados', async () => {
    const dir = larp();
    const f10 =
      '; LarpCity settings export (F10 menu).\n\n[larp-settings]\nformat = larp-settings\nversion = 1\n\n[settings]\nupscaler = dlss\ngamma = banana\ntex_lod_scale_global = 0.75\nresolution = D:\\x\nstream_budget = 4000\n\n[menu]\nsee = 40\nstyle = classic\nfuture_thing = 1\n\n[controls]\nprofile = modern\nenabled = 1\nsensitivity = 2.00\ninvert_y = on\nmove_up = Up\n';
    const r = await tr.importSettingsText(dir, f10);
    assert.deepEqual(r.skipped.map(s => `${s.key}:${s.why}`).sort(), ['settings.gamma:value', 'settings.resolution:path', 'settings.stream_budget:machine']);
    assert.ok(r.ignored.includes('menu.future_thing'));
    const ini = fs.readFileSync(path.join(title(dir), 'settings.ini'), 'utf8');
    assert.match(ini, /^upscaler = dlss$/m);
    assert.match(ini, /^texture_distance_all = 0\.75$/m, 'chave antiga trocada pela nova');
    const ctl = fs.readFileSync(path.join(dir, 'controls.ini'), 'utf8');
    assert.match(ctl, /^profile = modern$/m);
    assert.match(ctl, /^sensitivity = 2$/m);
    assert.match(ctl, /^invert_y = 1$/m);
    assert.doesNotMatch(ctl, /move_up/, 'tecla de perfil não personalizado não é gravada');
    assert.match(fs.readFileSync(path.join(title(dir), 'menu_style.ini'), 'utf8'), /^see = 40\nstyle = classic\n$/);
  });

  test('recusa o que não é exportação de configurações', async () => {
    await assert.rejects(tr.importSettingsText(larp(), '[picture]\nupscaler = fsr\n'), /não é uma exportação/);
    await assert.rejects(tr.importSettingsText(larp(), '[larp-settings]\nversion = 2\n'), /Versão 2/);
  });
});

describe('saves', () => {
  function withSaves(dir) {
    write(path.join(title(dir), 'saves', '0009000000000001', 'perfil', 'blob1'), 'A'.repeat(100));
    write(path.join(title(dir), 'storage', 'GA411_1', 'x.dat'), 'S');
    write(path.join(title(dir), 'settings.ini'), '[picture]\nupscaler = fsr\n');
  }

  test('instalação nova sem data\\: cria data\\7952987A\\saves', async () => {
    const dir = larp();
    assert.equal(fs.existsSync(path.join(dir, 'data')), false);
    const created = await tr.ensureSavesFolder(dir);
    assert.equal(created, path.join(dir, 'data', '7952987A', 'saves'));
    assert.ok(fs.statSync(created).isDirectory());
  });

  test('exporta saves e storage; importa numa instalação sem data\\, sem tocar o settings.ini', async () => {
    const a = larp();
    withSaves(a);
    const zip = path.join(tempDir('exp'), 'saves.zip');
    assert.equal((await tr.exportSaves(a, zip)).files, 2);
    const entries = execFileSync(TAR, ['-tf', zip], { encoding: 'utf8' }).split(/\r?\n/).filter(Boolean);
    assert.ok(entries.every(e => /^7952987A\/(saves|storage)/.test(e)), entries.join(','));

    const b = larp();
    const backups = tempDir('bk');
    const r = await tr.importSaves({ larpDir: b, source: zip, backupsDir: backups, larpVersion: '1.3.0', containers: 0 });
    assert.deepEqual(r.parts, ['saves', 'storage']);
    assert.equal(r.safetyBackup, null, 'não havia saves');
    assert.equal(r.warning, null);
    assert.equal(fs.readFileSync(path.join(title(b), 'saves', '0009000000000001', 'perfil', 'blob1'), 'utf8').length, 100);
    assert.ok(fs.existsSync(path.join(title(b), 'storage', 'GA411_1', 'x.dat')));
    assert.deepEqual(fs.readdirSync(path.join(b, 'data')), ['7952987A'], 'nada temporário sobrou');
  });

  test('importar por cima: backup de segurança antes, saves trocados', async () => {
    const a = larp();
    withSaves(a);
    const b = larp();
    write(path.join(title(b), 'saves', 'antigo', 'blob'), 'velho');
    write(path.join(title(b), 'settings.ini'), '[picture]\nupscaler = dlss\n');
    const backups = tempDir('bk');
    // Importa a pasta 7952987A diretamente.
    const r = await tr.importSaves({ larpDir: b, source: title(a), backupsDir: backups, larpVersion: '1.3.0', containers: 1 });
    assert.ok(r.safetyBackup, 'backup de segurança criado');
    assert.ok(fs.existsSync(r.safetyBackup.file));
    assert.equal(path.dirname(r.safetyBackup.file), path.join(backups, 'LARP City'), 'na subpasta do port');
    assert.equal(fs.existsSync(path.join(title(b), 'saves', 'antigo')), false);
    assert.ok(fs.existsSync(path.join(title(b), 'saves', '0009000000000001')));
    assert.match(fs.readFileSync(path.join(title(b), 'settings.ini'), 'utf8'), /dlss/, 'ajustes não mudam');
  });

  test('só saves (sem storage): importa e avisa; zip sem saves é recusado', async () => {
    const src = tempDir('so-saves');
    write(path.join(src, 'meus saves', 'saves', 'x', 'blob'), 'b');
    const b = larp();
    const r = await tr.importSaves({ larpDir: b, source: src, backupsDir: tempDir('bk'), larpVersion: null, containers: 0 });
    assert.equal(r.warning, 'no-storage');
    assert.ok(fs.existsSync(path.join(title(b), 'saves', 'x', 'blob')));

    const junk = tempDir('junk');
    write(path.join(junk, 'leia.txt'), 'nada');
    const zip = path.join(tempDir('jz'), 'nada.zip');
    execFileSync(TAR, ['-a', '-c', '-f', zip, '-C', junk, 'leia.txt']);
    await assert.rejects(tr.importSaves({ larpDir: b, source: zip, backupsDir: tempDir('bk'), larpVersion: null, containers: 0 }), /Nenhuma pasta "saves"/);
  });

  test('onde estão os saves no zip', () => {
    assert.equal(tr.findSaveRoot(['7952987A/saves/a/b', '7952987A/storage/c']), '7952987A');
    assert.equal(tr.findSaveRoot(['data/7952987A/saves/a']), 'data/7952987A');
    assert.equal(tr.findSaveRoot(['saves/a', 'storage/b']), '');
    assert.equal(tr.findSaveRoot(['backup/saves/a']), 'backup');
    assert.equal(tr.findSaveRoot(['readme.txt']), null);
    assert.throws(() => tr.findSaveRoot(['../saves/a']), /inválidos/);
  });
});

describe('configuração recomendada', () => {
  const base = { gpuName: null, ramGB: 32, display: { width: 2560, height: 1440 }, settings: {}, options: {}, profile: 'series-x' };
  const byKey = items => Object.fromEntries(items.map(i => [i.key, i.value]));
  const adv = items => byKey(items.filter(i => i.advanced));
  const assertValid = items => {
    for (const i of items.filter(x => x.target === 'settings')) {
      assert.ok(LARP_SETTINGS_BY_KEY[i.key], i.key);
      assert.ok(LARP_SETTINGS_BY_KEY[i.key].choices.includes(i.value), `${i.key}=${i.value}`);
    }
  };

  test('nível da placa: pelo modelo, pela VRAM quando o modelo é desconhecido, e a VRAM limita', () => {
    assert.equal(gpuTier('AMD Radeon RX 9070 XT', 16), 'strong');
    assert.equal(gpuTier('NVIDIA GeForce RTX 4070 Ti SUPER', 16), 'strong');
    assert.equal(gpuTier('NVIDIA GeForce RTX 4070', 12), 'medium');
    assert.equal(gpuTier('NVIDIA GeForce RTX 4060', 8), 'weak');
    assert.equal(gpuTier('AMD Radeon RX 7600 XT', 16), 'medium');
    assert.equal(gpuTier('Intel(R) UHD Graphics', 2), 'weak');
    assert.equal(gpuTier('Placa X', 16), 'strong');
    assert.equal(gpuTier('Placa X', 10), 'medium');
    assert.equal(gpuTier('NVIDIA GeForce RTX 4080 Laptop', 6), 'weak', '6 GB: fraca, seja qual for o modelo');
    assert.equal(gpuTier(null, null), null);
  });

  test('NVIDIA RTX 4060 de 8 GB em 1080p: DLSS, Reflex, Series S, 60 na tela com geração do DLSS, tudo em Baixo', () => {
    const items = recommend({ ...base, gpuName: 'NVIDIA GeForce RTX 4060', gpuVendor: 'NVIDIA', vramGB: 8, display: { width: 1920, height: 1080 } });
    assert.deepEqual(byKey(items.filter(i => !i.advanced)), {
      upscaler: 'dlss', resolution: '1920x1080', upscaler_mode: 'balanced', texture_detail: '1 level down',
      frame_rate: '30', frame_generation: '2x', frame_generator: 'dlss', reflex: 'on', profile: 'series-s', stream_budget: '2500',
    });
    const a = adv(items);
    assert.equal(a.lighting_quality, 'low');
    assert.equal(a.texture_streaming_quality, 'low');
    assert.equal(a.rt_local_shadows, 'low');
    assert.equal(a.rt_dynamic_shadows, 'off');
    assert.equal(a.vehicle_hd_count, '3');
    assert.equal(a.water_reflection_res_x, '512');
    assert.ok(Object.values(a).every(v => v !== 'ultra'));
    assertValid(items);
  });

  test('RX 9070 XT de 16 GB em 1440p: forte = Alto, as pesadas em Médio, nunca Ultra, sombras locais em Baixo', () => {
    const items = recommend({ ...base, gpuName: 'AMD Radeon RX 9070 XT', gpuVendor: 'AMD', vramGB: 16, settings: { upscaler: 'fsr' } });
    const r = byKey(items.filter(i => !i.advanced));
    assert.deepEqual(r, { upscaler: 'fsr', resolution: '2560x1440', upscaler_mode: 'quality', texture_detail: 'full', frame_rate: '30', frame_generation: '2x', frame_generator: 'fsr', profile: 'series-x' });
    assert.equal(items.find(i => i.key === 'upscaler').done, true, 'já está assim');
    const a = adv(items);
    assert.equal(a.lighting_quality, 'high');
    assert.equal(a.texture_streaming_quality, 'high');
    assert.equal(a.rt_directional_shadows, 'medium');
    assert.equal(a.global_illumination_quality, 'medium');
    assert.equal(a.rt_local_shadows, 'low', 'larpcity/larp#2806');
    assert.equal(a.rt_dynamic_shadows, 'on');
    assert.ok(!Object.values(a).includes('ultra'));
    assert.equal(a.water_reflection_res_x, undefined, 'com 16 GB fica no padrão');
    // Nenhuma chave sem leitor no jogo.
    for (const k of ['desired_fps', 'graphics_quality_preset', 'texture_quality']) assert.equal(a[k], undefined, k);
    assertValid(items);
  });

  test('medição: 60 de verdade dispensa a geração; abaixo de 30 com tudo aplicado desce um nível; com folga sobe', () => {
    const card = { ...base, gpuName: 'AMD Radeon RX 9070 XT', gpuVendor: 'AMD', vramGB: 16 };
    const fast = byKey(recommend({ ...card, options: { frame_rate: '60' }, perf: { fps: 59.8, busy: 70, samples: 40, at: null } }));
    assert.equal(fast.frame_rate, '60');
    assert.equal(fast.frame_generation, 'off');
    assert.equal(fast.frame_generator, undefined);

    // Os ajustes recomendados já aplicados e mesmo assim 22 FPS com a placa cheia: desce para Médio.
    const applied = Object.fromEntries(recommend(card).filter(i => i.advanced).map(i => [i.key, i.value]));
    const slow = recommendFull({ ...card, settings: applied, options: { frame_rate: '30' }, perf: { fps: 22.5, busy: 99, samples: 40, at: null } });
    assert.equal(slow.tier, 'medium');
    assert.equal(slow.tierShift, 'down');
    assert.equal(byKey(slow.items).lighting_quality, 'medium');

    // Ajustes ainda longe do recomendado: a medição não muda o nível (primeiro aplicar).
    const notYet = recommendFull({ ...card, settings: {}, options: { frame_rate: '30' }, perf: { fps: 22.5, busy: 99, samples: 40, at: null } });
    assert.equal(notYet.tier, 'strong');
    assert.equal(notYet.tierShift, null);

    const mid = { ...base, gpuName: 'NVIDIA GeForce RTX 4070', gpuVendor: 'NVIDIA', vramGB: 12 };
    const midApplied = Object.fromEntries(recommend(mid).filter(i => i.advanced).map(i => [i.key, i.value]));
    const up = recommendFull({ ...mid, settings: midApplied, options: { frame_rate: '30' }, perf: { fps: 30, busy: 50, samples: 40, at: null } });
    assert.equal(up.tierShift, 'up');
    assert.equal(up.tier, 'strong');
  });

  test('play.log: mediana das linhas de FPS, sem as primeiras (carregamento)', () => {
    const line = (fps, busy) => `2026-12-10T12:00:00.000Z INFO larp_gpu::host: ${fps} fps, ${(1000 / fps).toFixed(1)} ms/frame (x) the card about ${busy}% busy`;
    const text = ['outra linha', ...[5, 5, 5, 5, 5, 5].map(f => line(f, 40)), line(22.5, 97), line(23, 99), line(21, 100), line(24, 98)].join('\n');
    const p = parsePerf(text);
    assert.equal(p.fps, 22.8);
    assert.equal(p.busy, 99);
    assert.equal(p.samples, 4);
    assert.equal(parsePerf('nada aqui'), null);
  });

  test('tela fora da lista usa a maior opção da mesma proporção; 64 GB liga os pipelines; 6 GB usa 2000', () => {
    const r = byKey(recommend({ ...base, gpuVendor: 'AMD', vramGB: 6, ramGB: 64, display: { width: 2880, height: 1620 } }));
    assert.equal(r.resolution, '2560x1440');
    assert.equal(r.keep_graphics_pipelines, 'on');
    assert.equal(r.texture_detail, '2 levels down');
    assert.equal(r.stream_budget, '2000');
    assert.equal(r.vehicle_hd_count, '2');
    const off = byKey(recommend({ ...base, gpuVendor: 'AMD', vramGB: 16, settings: { keep_graphics_pipelines: 'on' } }));
    assert.equal(off.keep_graphics_pipelines, 'off', 'com 32 GB o LARP não recomenda');
  });

  test('sem dados da placa: não inventa nada além da resolução', () => {
    assert.deepEqual(byKey(recommend({ ...base, gpuVendor: null, vramGB: null, ramGB: null })), { resolution: '2560x1440' });
  });
});

// ------------------------------------------------------------------ interface


const SYSTEM = {
  os: 'Windows 11', osName: 'Windows 11 Pro', osVersion: '10.0.26300', osBuild: '26300', arch: 'x64',
  cpu: 'CPU', cpuName: 'CPU', physicalCores: 8, logicalCores: 16, ram: '32 GB', ramGB: 32,
  gpu: 'NVIDIA GeForce RTX 4060', detectedAt: '2026-12-09T00:00:00Z',
  gpuDetails: [{ name: 'NVIDIA GeForce RTX 4060', vendor: 'NVIDIA', vramGB: 8, vramSource: 'registry', driver: '1', deviceId: null }],
};

function seed(larpDir, extra = {}) {
  const userData = tempDir('ud-tr');
  const game = tempDir('jogo-tr');
  fs.writeFileSync(path.join(game, 'Game_Scarlett_Master.exe'), 'x');
  fs.writeFileSync(
    path.join(userData, 'settings.json'),
    JSON.stringify({
      schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true,
      gameExePath: path.join(game, 'Game_Scarlett_Master.exe'), larpDir, profile: 'series-x', autoBackupBeforeLaunch: false,
      onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '1.0.0' },
      systemInfo: SYSTEM, ...extra,
    }),
  );
  return userData;
}

describe('interface', () => {
  test('Saves: instalação sem data\\ oferece importar; importa o .zip e lista; exporta', { timeout: 90000 }, async () => {
    const src = larp();
    write(path.join(title(src), 'saves', '0009000000000001', 'perfil', 'blob1'), 'A');
    write(path.join(title(src), 'storage', 'GA411_1', 'x.dat'), 'S');
    const zip = path.join(tempDir('zip-ui'), 'meus-saves.zip');
    await tr.exportSaves(src, zip);

    const dir = larp();
    const { app, page, errors } = await launch(seed(dir), { VICE_STATION_LARP_API: 'http://127.0.0.1:9', VICE_STATION_TEST_OPEN_PATH: zip });
    try {
      await navigate(page, 'saves', 'Saves');
      await page.waitForSelector('[data-testid="saves-no-data"]');
      await page.click('[data-testid="saves-import-zip"]');
      await page.waitForSelector('[data-testid="saves-result"]:has-text("Saves importados")');
      assert.ok(fs.existsSync(path.join(title(dir), 'saves', '0009000000000001', 'perfil', 'blob1')));
      await page.waitForSelector('[data-testid="saves-no-data"]', { state: 'detached' });
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
    // Exportar desta instalação para outro lugar.
    const out = path.join(tempDir('out-ui'), 'exportado.zip');
    const second = await launch(seed(dir), { VICE_STATION_LARP_API: 'http://127.0.0.1:9', VICE_STATION_TEST_SAVE_PATH: out });
    try {
      await navigate(second.page, 'saves', 'Saves');
      await second.page.click('[data-testid="saves-export"]');
      await second.page.waitForSelector('[data-testid="saves-result"]:has-text("exportados")');
      assert.ok(fs.statSync(out).size > 0);
    } finally {
      await safeClose(second.app);
    }
  });

  test('Ajustes do jogo: detectar e aplicar a configuração recomendada; exportar e importar', { timeout: 90000 }, async () => {
    const dir = larp();
    const out = path.join(tempDir('cfg-ui'), 'larp-settings-export.ini');
    const userData = seed(dir);
    const { app, page, errors } = await launch(userData, { VICE_STATION_LARP_API: 'http://127.0.0.1:9', VICE_STATION_TEST_DISPLAY: '1920x1080', VICE_STATION_TEST_SAVE_PATH: out, VICE_STATION_TEST_OPEN_PATH: out });
    try {
      await navigate(page, 'gameSettings', 'Ajustes do jogo');
      await gsTab(page, 'recommended');
      await page.click('[data-testid="rec-detect"]');
      await page.waitForSelector('[data-testid="rec-machine"]:has-text("RTX 4060")');
      await page.waitForSelector('[data-testid="rec-stream_budget"]');
      // RTX 4060 (8 GB): placa de entrada; sem play.log ainda, pede para jogar e medir.
      await page.waitForSelector('[data-testid="rec-tier"][data-tier="weak"]');
      await page.waitForSelector('[data-testid="rec-tier"]:has-text("Ainda sem medição")');
      // Opções avançadas já marcadas, recolhidas num grupo.
      await page.click('[data-testid="rec-adv-details"] summary');
      await page.waitForSelector('[data-testid="rec-advanced"] [data-testid="rec-vehicle_hd_count"]:has-text("3")');
      assert.equal(await page.locator('[data-testid="rec-texture_streaming_quality"] input').isChecked(), true);
      await page.click('[data-testid="rec-adv-none"]');
      assert.equal(await page.locator('[data-testid="rec-texture_streaming_quality"] input').isChecked(), false);
      await page.click('[data-testid="rec-adv-all"]');
      assert.equal(await page.locator('[data-testid="rec-texture_streaming_quality"] input').isChecked(), true);
      await page.click('[data-testid="rec-apply"]');
      await page.waitForSelector('[data-testid="rec-all-done"]');
      const ini = fs.readFileSync(path.join(title(dir), 'settings.ini'), 'utf8');
      assert.match(ini, /^upscaler = dlss$/m);
      assert.match(ini, /^texture_detail = 1 level down$/m);
      assert.match(ini, /^texture_streaming_quality = low$/m);
      assert.match(ini, /^rt_local_shadows = low$/m);
      assert.match(ini, /^frame_generation = 2x$/m);
      assert.match(ini, /^vehicle_hd_count = 3$/m);
      const opts = fs.readFileSync(path.join(dir, 'options.ini'), 'utf8');
      assert.match(opts, /^stream_budget\s*=\s*2500$/m);
      assert.match(opts, /^frame_rate\s*=\s*30$/m);
      assert.equal(JSON.parse(fs.readFileSync(path.join(userData, 'settings.json'), 'utf8')).profile, 'series-s');
      await gsTab(page, 'graphics');
      await page.waitForSelector('[data-testid="gs-upscaler"][data-value="dlss"]'); // página atualizada
      await gsTab(page, 'files');

      await page.click('[data-testid="xfer-export"]');
      await page.waitForSelector('[data-testid="xfer-result"]:has-text("exportadas")');
      assert.match(fs.readFileSync(out, 'utf8'), /^upscaler = dlss$/m);
      // Muda o arquivo e importa de volta.
      fs.writeFileSync(out, fs.readFileSync(out, 'utf8').replace('upscaler = dlss', 'upscaler = fsr'));
      await autoConfirm(page);
      await page.click('[data-testid="xfer-import"]');
      await page.waitForSelector('[data-testid="xfer-result"]:has-text("importados")');
      assert.match(fs.readFileSync(path.join(title(dir), 'settings.ini'), 'utf8'), /^upscaler = fsr$/m);
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });
});
