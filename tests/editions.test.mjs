/**
 * Pacotes de edição do Xbox (Ultimate Edition Upgrade / Vintage Vice City Pack) habilitáveis
 * pelo usuário: durables.txt + LARP_OWNED no user.env, desbloqueio Otter conferido por SHA-256.
 *  - regras puras: render do durables.txt (ligado ativo, desligado comentado, IDs extras manuais
 *    preservados), merge do user.env (preserva o resto, remove a linha sem IDs, sem duplicar
 *    o comentário), caminhos por port (bin\ no LARP City, raiz no VODKA);
 *  - integração: applyEditions/inspectEditions numa pasta falsa; ensureEditions não cria nada
 *    com os dois desligados e avisa quando o desbloqueio não completa (zip com hash errado);
 *  - de ponta a ponta: os toggles em Meu jogo gravam os arquivos e as configurações.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { createRequire } from 'node:module';
import { ROOT, cleanup, launch, makeFakeLarp, navigate, readSettings, safeClose, tempDir } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const ed = require(path.join(ROOT, 'build/electron/editions.js'));

after(cleanup);

const ULT = '9PN4LLBR8RCH';
const VIN = '9PLVSSH8849X';
const OFF = { ultimate: false, vintage: false };

function wrongUnlockerZip() {
  const dir = tempDir('otter-src');
  fs.writeFileSync(path.join(dir, 'xinput1_4.dll'), 'dll falsa');
  fs.writeFileSync(path.join(dir, 'xstore-durables.dll'), 'dll falsa 2');
  const zip = path.join(tempDir('otter-zip'), 'unlocker.zip');
  const tar = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe');
  execFileSync(tar, ['-a', '-cf', zip, '-C', dir, 'xinput1_4.dll', 'xstore-durables.dll']);
  return zip;
}

describe('Edições: regras puras', () => {
  test('parseDurables lê ativos, ignora comentários e separa IDs extras', () => {
    const text = ['# comentário', ULT, `# ${VIN}`, '9TESTID00001', '; outro', '', 'lixo'].join('\n');
    const parsed = ed.parseDurables(text);
    assert.deepEqual(parsed.active, [ULT, '9TESTID00001']);
    assert.deepEqual(parsed.extra, ['9TESTID00001']);
  });

  test('renderDurables: ligado entra ativo, desligado fica comentado, extras são mantidos', () => {
    const text = ed.renderDurables({ ultimate: true, vintage: false }, ['9TESTID00001', ULT, '9TESTID00001']);
    const lines = text.split(/\r?\n/);
    assert.ok(lines.includes(ULT), 'Ultimate ativo');
    assert.ok(lines.includes(`# ${VIN}`), 'Vintage comentado');
    assert.ok(lines.includes('9TESTID00001'), 'extra preservado');
    assert.equal(lines.filter(l => l === '9TESTID00001').length, 1, 'extra sem repetir');
  });

  test('mergeUserEnv: adiciona, troca sem duplicar comentário e remove sem IDs', () => {
    const withIds = ed.mergeUserEnv('FOO=bar\n', [ULT, VIN]);
    assert.match(withIds, /^FOO=bar$/m);
    assert.match(withIds, new RegExp(`^LARP_OWNED=${ULT},${VIN}$`, 'm'));
    const swapped = ed.mergeUserEnv(withIds, [VIN]);
    assert.match(swapped, new RegExp(`^LARP_OWNED=${VIN}$`, 'm'));
    assert.equal(swapped.match(/Xbox edition packs treated as owned/g)?.length, 1, 'comentário sem duplicar');
    assert.equal(ed.mergeUserEnv(swapped, []), 'FOO=bar\n');
    assert.equal(ed.mergeUserEnv(null, []), null);
    assert.equal(ed.mergeUserEnv('LARP_OWNED=9XXXXXXXXXXX\n', []), null);
  });

  test('activeEditionIds na ordem Ultimate, Vintage; hashes fixados são SHA-256 hex', () => {
    assert.deepEqual(ed.activeEditionIds({ ultimate: true, vintage: true }), [ULT, VIN]);
    assert.deepEqual(ed.activeEditionIds(OFF), []);
    for (const h of [ed.OTTER_ZIP_SHA256, ed.OTTER_PROXY_SHA256, ed.OTTER_DURABLES_SHA256]) assert.match(h, /^[0-9a-f]{64}$/);
    assert.match(ed.OTTER_ZIP_URL, new RegExp(`/download/${ed.OTTER_RELEASE_TAG}/`));
  });

  test('caminhos por port: LARP City em bin\\, VODKA na raiz', () => {
    const larpDir = tempDir('ed-larp');
    fs.mkdirSync(path.join(larpDir, 'bin'), { recursive: true });
    fs.writeFileSync(path.join(larpDir, 'bin', 'larp.exe'), 'x');
    assert.equal(ed.editionsPaths(larpDir).durablesTxt, path.join(larpDir, 'bin', 'mods', 'durables.txt'));
    const vodkaDir = tempDir('ed-vodka');
    fs.writeFileSync(path.join(vodkaDir, 'vodka.exe'), 'x');
    assert.equal(ed.editionsPaths(vodkaDir).proxyDll, path.join(vodkaDir, 'xinput1_4.dll'));
    assert.equal(ed.editionsPaths(vodkaDir).userEnv, path.join(vodkaDir, 'user.env'));
  });
});

describe('Edições: gravação na pasta do port', () => {
  test('applyEditions grava durables.txt e user.env; IDs manuais sobrevivem à troca', async () => {
    const dir = tempDir('ed-apply');
    fs.mkdirSync(path.join(dir, 'bin'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'bin', 'larp.exe'), 'x');
    fs.writeFileSync(path.join(dir, 'user.env'), 'FOO=bar\n');

    let state = await ed.applyEditions(dir, { ultimate: true, vintage: true });
    assert.deepEqual(state.activeIds, [ULT, VIN]);
    assert.match(fs.readFileSync(path.join(dir, 'user.env'), 'utf8'), new RegExp(`LARP_OWNED=${ULT},${VIN}`));

    // O usuário acrescenta outro Store ID à mão no arquivo: a troca seguinte o preserva.
    const txt = path.join(dir, 'bin', 'mods', 'durables.txt');
    fs.appendFileSync(txt, '9TESTID00001\r\n');
    state = await ed.applyEditions(dir, { ultimate: false, vintage: true });
    assert.deepEqual(state.activeIds, [VIN, '9TESTID00001']);
    assert.deepEqual(state.extraIds, ['9TESTID00001']);
    assert.match(fs.readFileSync(path.join(dir, 'user.env'), 'utf8'), /^FOO=bar$/m);
    assert.doesNotMatch(fs.readFileSync(path.join(dir, 'user.env'), 'utf8'), new RegExp(ULT));
  });

  test('ensureEditions: tudo desligado e nada na pasta não cria arquivo nenhum', async () => {
    const dir = tempDir('ed-ensure-off');
    const ensured = await ed.ensureEditions(dir, OFF);
    assert.equal(ensured.note, null);
    assert.equal(fs.existsSync(path.join(dir, 'bin', 'mods', 'durables.txt')), false);
    assert.equal(fs.existsSync(path.join(dir, 'user.env')), false);
  });

  test('installUnlocker recusa zip com DLL de hash errado e não deixa nada', async () => {
    const dir = tempDir('ed-install-bad');
    fs.mkdirSync(path.join(dir, 'bin'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'bin', 'larp.exe'), 'x');
    const prev = process.env.VICE_STATION_TEST_OTTER_ZIP;
    process.env.VICE_STATION_TEST_OTTER_ZIP = wrongUnlockerZip();
    try {
      await assert.rejects(() => ed.installUnlocker(dir), /SHA-256/);
      const ensured = await ed.ensureEditions(dir, { ultimate: false, vintage: true });
      assert.match(ensured.note ?? '', /desbloqueio/i);
    } finally {
      if (prev === undefined) delete process.env.VICE_STATION_TEST_OTTER_ZIP;
      else process.env.VICE_STATION_TEST_OTTER_ZIP = prev;
    }
    assert.equal(fs.existsSync(path.join(dir, 'bin', 'xinput1_4.dll')), false);
    assert.equal(fs.existsSync(path.join(dir, 'bin', 'mods', 'xstore-durables.dll')), false);
  });
});

function seed() {
  const userData = tempDir('ud-ed');
  const game = tempDir('jogo-ed');
  fs.writeFileSync(path.join(game, 'Game_Scarlett_Master.exe'), 'x');
  const larp = makeFakeLarp(tempDir('larp-ed'));
  fs.writeFileSync(
    path.join(userData, 'settings.json'),
    JSON.stringify({
      schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true,
      gameExePath: path.join(game, 'Game_Scarlett_Master.exe'), larpDir: larp, profile: 'series-x',
      onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '1.0.0' },
    }),
  );
  return { userData, larp };
}

describe('Edições: toggles em Meu jogo', () => {
  test('ligar o Ultimate grava durables.txt/user.env e as configurações; desligar desfaz', { timeout: 120000 }, async () => {
    const { userData, larp } = seed();
    const { app, page, errors } = await launch(userData, { VICE_STATION_LARP_API: 'http://127.0.0.1:9', VICE_STATION_TEST_OTTER_ZIP: wrongUnlockerZip() });
    try {
      await navigate(page, 'game', 'Meu jogo');
      await page.waitForSelector('[data-testid="editions-card"]');
      assert.equal(await page.locator('[data-testid="edition-ultimate"]').isChecked(), false);
      assert.match(await page.locator('[data-testid="edition-unlocker-status"]').innerText(), /não está completo/);

      await page.check('[data-testid="edition-ultimate"]');
      await page.waitForFunction(() => document.querySelector('[data-testid="editions-message"]')?.textContent.includes('Edições atualizadas'));
      const durables = path.join(larp, 'bin', 'mods', 'durables.txt');
      assert.match(fs.readFileSync(durables, 'utf8'), new RegExp(`^${ULT}$`, 'm'));
      assert.match(fs.readFileSync(path.join(larp, 'user.env'), 'utf8'), new RegExp(`LARP_OWNED=${ULT}`));
      assert.equal(readSettings(userData).editionUltimate, true);
      assert.equal(readSettings(userData).editionVintage, false);

      await page.check('[data-testid="edition-vintage"]');
      await page.waitForFunction(() => document.querySelector('[data-testid="editions-message"]')?.textContent.includes('Edições atualizadas'));
      assert.match(fs.readFileSync(path.join(larp, 'user.env'), 'utf8'), new RegExp(`LARP_OWNED=${ULT},${VIN}`));

      // Instalar com o zip de teste (hash errado) falha com mensagem e não instala nada.
      await page.click('[data-testid="edition-install"]');
      await page.waitForSelector('[data-testid="editions-message"].error');
      assert.equal(fs.existsSync(path.join(larp, 'bin', 'xinput1_4.dll')), false);

      await page.uncheck('[data-testid="edition-ultimate"]');
      await page.waitForFunction(() => document.querySelector('[data-testid="editions-message"]')?.textContent.includes('Edições atualizadas'));
      assert.match(fs.readFileSync(durables, 'utf8'), new RegExp(`^# ${ULT}$`, 'm'));
      assert.equal(readSettings(userData).editionUltimate, false);
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(app);
    }
  });
});
