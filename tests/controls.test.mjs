/**
 * Controles (controls.ini e menu_style.ini do LARP), abertura pelo launch-vicestation.ps1, botão Parar
 * e página Atualizações com "Procurar atualizações".
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { cleanup, gsTab, launch, makeFakeLarp, navigate, safeClose, tempDir, autoConfirm } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const c = require(path.join(ROOT, 'build/electron/controls.js'));
const vb = require(path.join(ROOT, 'build/electron/vodka-bindings.js'));

after(cleanup);

// Começo do controls.ini real gerado pelo F10 (perfil Classic PC, sem a linha profile).
const REAL = '# Mouse & Keyboard controls for larp (editable live via F10 -> Controls)\nmove_up = W\nmove_down = S\nmove_left = A\nmove_right = D\nwalk = G\nsprint = SPACE\njump = B\ncrouch = SHIFT\nreload = CTRL\nenter_vehicle = F, E\ninteract = none\n';

function larpWith(controls, menu) {
  const dir = makeFakeLarp(tempDir('larp-ctl'));
  if (controls !== undefined) fs.writeFileSync(path.join(dir, 'controls.ini'), controls);
  const title = path.join(dir, 'data', '7952987A');
  fs.mkdirSync(title, { recursive: true });
  if (menu !== undefined) fs.writeFileSync(path.join(title, 'menu_style.ini'), menu);
  return dir;
}

describe('controls.ini e menu_style.ini', () => {
  test('lê o arquivo real como Classic PC e mostra as teclas efetivas', () => {
    const info = c.readControls(larpWith(REAL, 'console = series-x\nds_lightbar = off\nstyle = new\n'));
    assert.equal(info.profile, 'classic');
    assert.equal(info.bindings.sprint, 'SPACE');
    assert.equal(info.bindings.enter_vehicle, 'F, E');
    assert.equal(info.bindings.cover, 'Q, MOUSE3', 'do preset, ausente no arquivo');
    assert.equal(info.menu.ds_lightbar, 'off');
    assert.equal(info.menu.prompts, 'auto');
    assert.equal(info.launchOverride, false);
  });

  test('sem controls.ini: Classic PC; UTF-16 com BOM também é lido', () => {
    assert.equal(c.readControls(larpWith(undefined)).profile, 'classic');
    const utf16 = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('profile = custom\njump = Q\n', 'utf16le')]);
    const dir = larpWith(undefined);
    fs.writeFileSync(path.join(dir, 'controls.ini'), utf16);
    const info = c.readControls(dir);
    assert.equal(info.profile, 'custom');
    assert.equal(info.bindings.jump, 'Q');
  });

  test('mudar uma tecla: perfil vira custom, preset completado, comentário e apelidos tratados', async () => {
    const dir = larpWith(REAL + 'a = SPACE\n');
    await c.writeControls(dir, c.validateControlsPatch({ bindings: { sprint: 'MOUSE4, SPACE' } }));
    const text = fs.readFileSync(path.join(dir, 'controls.ini'), 'utf8');
    assert.match(text, /^# Mouse & Keyboard controls/m);
    assert.match(text, /^sprint = MOUSE4, SPACE$/m);
    assert.doesNotMatch(text, /^a = /m, 'apelido de sprint removido');
    assert.match(text, /^profile = custom$/m);
    assert.match(text, /^cover = Q, MOUSE3$/m, 'teclas do preset gravadas para nada mais mudar');
    const info = c.readControls(dir);
    assert.equal(info.profile, 'custom');
    assert.equal(info.bindings.sprint, 'MOUSE4, SPACE');
    assert.ok(fs.existsSync(path.join(dir, 'controls.ini.bak')));
  });

  test('perfis: Modern tira as teclas e mantém a sensibilidade; Classic grava o preset', async () => {
    const dir = larpWith('sensitivity = 1.5\nprofile = custom\njump = Q\n');
    await c.writeControls(dir, { profile: 'modern' });
    let text = fs.readFileSync(path.join(dir, 'controls.ini'), 'utf8');
    assert.doesNotMatch(text, /^jump =/m);
    assert.match(text, /^sensitivity = 1\.5$/m);
    assert.equal(c.readControls(dir).profile, 'modern');
    await c.writeControls(dir, { profile: 'classic' });
    text = fs.readFileSync(path.join(dir, 'controls.ini'), 'utf8');
    assert.match(text, /^sprint = SPACE$/m);
    assert.equal(c.readControls(dir).profile, 'classic');
  });

  test('menu_style.ini: ordem alfabética, padrão remove a chave, o resto fica', async () => {
    const dir = larpWith(undefined, 'console = series-x\nstyle = new\n');
    await c.writeControls(dir, c.validateControlsPatch({ menu: { prompts: 'playstation', controls: 'mnk' } }));
    const file = path.join(dir, 'data', '7952987A', 'menu_style.ini');
    assert.equal(fs.readFileSync(file, 'utf8'), 'console = series-x\ncontrols = mnk\nprompts = playstation\nstyle = new\n');
    await c.writeControls(dir, { menu: { controls: 'auto' } });
    assert.equal(fs.readFileSync(file, 'utf8'), 'console = series-x\nprompts = playstation\nstyle = new\n');
  });

  test('validação: teclas do parse_vk do LARP, valores das listas', () => {
    for (const ok of ['W', 'none', 'F, E', 'MOUSE3', 'NUMADD', 'CapsLock', '0x41']) assert.equal(c.validBinding(ok), true, ok);
    for (const bad of ['', 'Ç', 'MOUSE9', 'W, A, S, D', 'ctrl+w']) assert.equal(c.validBinding(bad), false, bad);
    assert.throws(() => c.validateControlsPatch({ bindings: { voar: 'W' } }), /desconhecida/);
    assert.throws(() => c.validateControlsPatch({ menu: { prompts: 'nintendo' } }), /inválido/);
    assert.throws(() => c.validateControlsPatch({ profile: 'custom' }), /inválido/);
  });

  test('ícones: abre por launch-vicestation.ps1 sem só a linha LARP_PROMPTS; volta ao original no automático', async () => {
    const dir = larpWith(undefined, 'prompts = playstation\n');
    const original = path.join(dir, 'bin', 'launch.ps1');
    const body = "Get-ChildItem env:LARP_* | Remove-Item\n$env:LARP_DS_TRIGGERS = '1'\n$env:LARP_PROMPTS = 'auto'\n$env:LARP_TRAINER = '1'\nWrite-Host 'ação'\n";
    fs.writeFileSync(original, Buffer.from('\uFEFF' + body, 'utf8'));
    const r = await c.launchScriptFor(dir);
    assert.equal(r.script, path.join(dir, 'bin', 'launch-vicestation.ps1'));
    const derived = fs.readFileSync(r.script);
    assert.deepEqual([...derived.subarray(0, 3)], [0xef, 0xbb, 0xbf], 'BOM preservado');
    const text = derived.toString('utf8');
    assert.doesNotMatch(text, /^\$env:LARP_PROMPTS/m);
    assert.match(text, /^\$env:LARP_DS_TRIGGERS = '1'$/m, 'só a linha necessária sai');
    assert.match(text, /Write-Host 'ação'/, 'acentos preservados');
    assert.equal(fs.readFileSync(original, 'utf8').includes("LARP_PROMPTS = 'auto'"), true, 'original intacto');

    fs.writeFileSync(path.join(dir, 'data', '7952987A', 'menu_style.ini'), 'style = new\n');
    const back = await c.launchScriptFor(dir);
    assert.equal(back.script, original);
    assert.equal(fs.existsSync(path.join(dir, 'bin', 'launch-vicestation.ps1')), false, 'cópia removida');
  });
});

function seedUserData(larp, extra = {}) {
  const userData = tempDir('ud-ctl');
  const game = tempDir('jogo-ctl');
  fs.writeFileSync(path.join(game, 'Game_Scarlett_Master.exe'), 'x');
  fs.writeFileSync(
    path.join(userData, 'settings.json'),
    JSON.stringify({
      schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true,
      gameExePath: path.join(game, 'Game_Scarlett_Master.exe'), larpDir: larp, profile: 'series-x', autoBackupBeforeLaunch: false,
      onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '0.7.0' },
      systemInfo: null, ...extra,
    }),
  );
  return userData;
}

describe('páginas Controles e Visão geral', () => {
  test('Controles: captura de tecla grava no controls.ini e o F10 (arquivo) atualiza a página', { timeout: 90000 }, async () => {
    const larp = larpWith(REAL, 'style = new\n');
    const { app, page, errors } = await launch(seedUserData(larp), { VICE_STATION_LARP_API: 'http://127.0.0.1:9' });
    try {
      await navigate(page, 'controls', 'Controles');
      // Abas: Geral abre primeiro; as teclas ficam na aba própria, um grupo por vez.
      await page.waitForSelector('[data-testid="ctl-tab-general"][aria-selected="true"]');
      await page.click('[data-testid="ctl-tab-keys"]');
      await page.click('[data-testid="ctl-group-actions"]');
      await page.waitForSelector('[data-testid="bind-value-sprint"]:has-text("Espaço")');
      await page.click('[data-testid="bind-change-sprint"]');
      await page.waitForSelector('[data-testid="ctl-capturing"]');
      await page.waitForTimeout(500); // a página começa a ouvir o teclado logo depois de mostrar o aviso
      await page.keyboard.press('KeyK');
      await page.waitForSelector('[data-testid="bind-value-sprint"]:has-text("K")');
      assert.match(fs.readFileSync(path.join(larp, 'controls.ini'), 'utf8'), /^sprint = K$/m);

      await page.click('[data-testid="ctl-tab-general"]');
      await page.selectOption('[data-testid="ctl-prompts"]', 'playstation');
      await page.waitForSelector('[data-testid="ctl-launch-note"]');
      assert.match(fs.readFileSync(path.join(larp, 'data', '7952987A', 'menu_style.ini'), 'utf8'), /^prompts = playstation$/m);

      // Mudança feita "pelo F10" (outro programa grava o arquivo): a página acompanha.
      // A aba e o grupo escolhidos continuam ao voltar para eles.
      await page.click('[data-testid="ctl-tab-keys"]');
      await page.waitForSelector('[data-testid="ctl-group-actions"][aria-checked="true"]');
      fs.writeFileSync(path.join(larp, 'controls.ini'), fs.readFileSync(path.join(larp, 'controls.ini'), 'utf8').replace('sprint = K', 'sprint = J'));
      await page.waitForSelector('[data-testid="bind-value-sprint"]:has-text("J")', { timeout: 10000 });
      await page.click('[data-testid="ctl-tab-tester"]');
      await page.waitForSelector('[data-testid="pad-empty"], [data-testid="pad-tester"]');
      assert.deepEqual(errors, [], `erros no console: ${errors.join('\n')}`);
    } finally {
      await safeClose(app);
    }
  });

  test('Ajustes do jogo acompanham o settings.ini gravado pelo F10', { timeout: 60000 }, async () => {
    const larp = larpWith(undefined);
    const ini = path.join(larp, 'data', '7952987A', 'settings.ini');
    fs.writeFileSync(ini, '[picture]\nupscaler = fsr\n');
    const { app, page } = await launch(seedUserData(larp), { VICE_STATION_LARP_API: 'http://127.0.0.1:9' });
    try {
      await navigate(page, 'gameSettings', 'Ajustes do jogo');
      await gsTab(page, 'graphics');
      await page.waitForSelector('[data-testid="gs-upscaler"][data-value="fsr"]');
      fs.writeFileSync(ini, '[picture]\nupscaler = dlss\n');
      await page.waitForSelector('[data-testid="gs-live"]', { timeout: 10000 });
      await page.waitForSelector('[data-testid="gs-upscaler"][data-value="dlss"]');
    } finally {
      await safeClose(app);
    }
  });

  // O Parar fecha processos pelo nome (larp.exe): não roda se houver um LARP de verdade aberto nesta máquina.
  const realLarpOpen = (() => {
    try {
      return /^"larp\.exe"/im.test(execFileSync('tasklist.exe', ['/FO', 'CSV', '/NH'], { encoding: 'utf8' }));
    } catch {
      return false;
    }
  })();

  test('Parar: fecha o jogo, sem tratar como erro nem abrir o Diagnóstico', { timeout: 90000, skip: realLarpOpen && 'há um larp.exe aberto nesta máquina' }, async () => {
    const larp = larpWith(undefined);
    // "Jogo" falso: uma cópia do PING.EXE chamada larp.exe, que fica rodando até ser fechada.
    const fakeExe = path.join(larp, 'bin', 'larp.exe');
    fs.copyFileSync(path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'PING.EXE'), fakeExe);
    fs.writeFileSync(
      path.join(larp, 'bin', 'launch.ps1'),
      `param([switch]$Intro, [switch]$SeriesS)\n$p = Start-Process -FilePath (Join-Path $PSScriptRoot 'larp.exe') -ArgumentList @('-n','600','127.0.0.1') -WindowStyle Hidden -PassThru\n$p.WaitForExit()\nexit $p.ExitCode\n`,
    );
    // O BUILD.txt precisa do SHA-256 do larp.exe novo.
    const { createHash } = await import('node:crypto');
    const sha = createHash('sha256').update(fs.readFileSync(fakeExe)).digest('hex').toUpperCase();
    fs.writeFileSync(path.join(larp, 'BUILD.txt'), fs.readFileSync(path.join(larp, 'BUILD.txt'), 'utf8').replace(/larp\.exe SHA-256: \w+/, `larp.exe SHA-256: ${sha}`));
    const userData = seedUserData(larp, { minimizeOnLaunch: false });
    const { app, page } = await launch(userData, { VICE_STATION_LARP_API: 'http://127.0.0.1:9' });
    try {
      await page.waitForSelector('[data-testid="dashboard"]');
      const r = await page.evaluate(() => window.viceStation.launchGame({ ignoreVendorMismatch: true }));
      assert.equal(r.ok, true, r.message);
      await page.waitForSelector('[data-testid="stop"]', { timeout: 15000 });
      await autoConfirm(page);
      await page.click('[data-testid="stop"]');
      await page.waitForSelector('[data-testid="launch-result"]', { timeout: 40000 });
      assert.match(await page.locator('[data-testid="launch-result"]').innerText(), /Jogo fechado|à força/);
      await page.waitForSelector('[data-testid="stop"]', { state: 'detached', timeout: 15000 });
      await page.waitForTimeout(1500);
      assert.equal(await page.locator('[data-testid="troubleshoot-page"]').count(), 0, 'Diagnóstico não abriu');
      assert.equal(fs.existsSync(path.join(userData, 'last-session.json')), false, 'fechamento pelo Parar não vira diagnóstico');
      const st = await page.evaluate(() => window.viceStation.getGameStatus());
      assert.equal(st.running, false);
      assert.equal(st.lastExit.stoppedByUser, true);
    } finally {
      await safeClose(app);
    }
  });
});

describe('Controles do VODKA (bindings.ini, mesmo editor)', () => {
  const VODKA_INI = '# editado no jogo\r\nEnabled = 1\r\nSensitivity = 0.25\r\nPrompts = xbox\r\nInvertY = 1\r\nMoveUp = W\r\nHorn = H\r\nCustomThing = keep-me\r\n';

  function vodkaWith(bindingsText) {
    const dir = tempDir('vodka-ctl');
    fs.writeFileSync(path.join(dir, 'vodka.exe'), 'x');
    const game = tempDir('jogo-vodka-ctl');
    fs.writeFileSync(path.join(dir, 'game-dir.txt'), `${game}\r\n`, 'utf8');
    if (bindingsText !== undefined) fs.writeFileSync(path.join(game, 'bindings.ini'), bindingsText, 'utf8');
    const title = path.join(dir, 'data', '7952987A');
    fs.mkdirSync(title, { recursive: true });
    fs.writeFileSync(path.join(title, 'menu_style.ini'), 'ds_lightbar = off\n', 'utf8');
    return { dir, game, bindingsFile: path.join(game, 'bindings.ini') };
  }

  test('bindings.ini: parse dos campos e ações, padrões com backfill, extras preservados ao gravar', () => {
    const s = vb.parseVodkaBindings(VODKA_INI);
    assert.equal(s.sensitivity, 0.25);
    assert.equal(s.prompts, 'xbox');
    assert.equal(s.invertY, true);
    assert.equal(s.keys.MoveUp.join(','), 'W');
    assert.equal(s.keys.Horn.join(','), 'H');
    assert.equal(s.keys.RT.join(','), 'Mouse1', 'ação ausente ganha o padrão');
    assert.deepEqual(s.extras, ['CustomThing = keep-me']);
    const out = vb.formatVodkaBindings(s);
    assert.match(out, /CustomThing = keep-me/);
    assert.match(out, /MoveUp = W/);
    assert.equal(vb.parseVodkaBindings(out).keys.MoveUp.join(','), 'W', 'ida e volta estável');
  });

  test('readControls/writeControls de pasta do VODKA gravam no bindings.ini da pasta do jogo', async () => {
    const { dir, bindingsFile } = vodkaWith(VODKA_INI);
    const info = c.readControls(dir);
    assert.equal(info.port, 'vodka');
    assert.equal(info.controlsFile, bindingsFile);
    assert.equal(info.bindings.MoveUp, 'W');
    assert.equal(info.bindings.RT, 'Mouse1');
    assert.equal(info.options.sensitivity, '0.25');
    assert.equal(info.options.invert_y, '1');
    assert.equal(info.menu.prompts, 'xbox', 'prompts vem do bindings.ini');

    await c.writeControls(dir, c.validateControlsPatch({ bindings: { MoveUp: 'T', Horn: 'H, N' }, options: { sensitivity: '0.5', invert_y: '0' }, menu: { prompts: 'playstation', ds_lightbar: 'red' } }, 'vodka'));
    const text = fs.readFileSync(bindingsFile, 'utf8');
    assert.match(text, /MoveUp = T/);
    assert.match(text, /Horn = N/, 'ação de uma tecla só fica com a última');
    assert.match(text, /Sensitivity = 0\.5/);
    assert.match(text, /Prompts = playstation/);
    assert.match(text, /CustomThing = keep-me/, 'linha desconhecida preservada');
    const menu = fs.readFileSync(path.join(dir, 'data', '7952987A', 'menu_style.ini'), 'utf8');
    assert.match(menu, /ds_lightbar = red/);
    assert.doesNotMatch(menu, /prompts/, 'prompts do VODKA mora no bindings.ini');

    assert.throws(() => c.validateControlsPatch({ bindings: { MoveUp: 'tecla errada!' } }, 'vodka'), /Tecla inválida/);
    assert.throws(() => c.validateControlsPatch({ options: { sensitivity: '99' } }, 'vodka'), /Valor inválido/);
    assert.throws(() => c.validateControlsPatch({ bindings: { move_up: 'T' } }, 'vodka'), /Ação desconhecida/);
  });

  test('página Controles no VODKA: mesmo editor, com as ações do bindings.ini', { timeout: 90000 }, async () => {
    const { dir } = vodkaWith(VODKA_INI);
    const { app, page, errors } = await launch(seedUserData(dir), { VICE_STATION_LARP_API: 'http://127.0.0.1:9' });
    try {
      await navigate(page, 'controls', 'Controles');
      await page.waitForSelector('[data-testid="ctl-tabs"]');
      assert.equal(await page.locator('[data-testid="vodka-controls"]').count(), 0);
      await page.click('[data-testid="ctl-tab-keys"]');
      await page.waitForSelector('[data-testid="bind-value-MoveUp"]');
      assert.equal(await page.locator('[data-testid="bind-value-MoveUp"]').innerText(), 'W');
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });
});
