// Pasta do jogo com colchetes no nome (ex.: "Jogo [GRUPO]"): o configure.ps1 e o launch.ps1 do LARP usam
// Test-Path sem -LiteralPath, e o PowerShell lê os colchetes como curinga ("no game_scarlett_master.exe in …"
// com o arquivo lá). O VIceStation grava o game-dir.txt ele mesmo e abre por uma cópia do launch.ps1.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { cleanup, launch, makeFakeLarp, safeClose, tempDir, autoConfirm } from './_helpers.mjs';

after(cleanup);

describe('pasta do jogo com [ ]', () => {
  test('o configure.ps1 recusa a pasta; o VIceStation registra e abre o jogo mesmo assim', { timeout: 90000 }, async () => {
    const gameDir = path.join(tempDir('jogo'), 'GTA Teste [GRUPO]', 'Jogo.v1.0-GRUPO');
    fs.mkdirSync(gameDir, { recursive: true });
    const exe = path.join(gameDir, 'game_scarlett_master.exe');
    fs.writeFileSync(exe, Buffer.alloc(4096, 1));
    const larp = makeFakeLarp(path.join(tempDir('larp'), 'Larp AMD'), { vendor: 'AMD', version: '9.9.9-amd' });
    const launchOriginal = fs.readFileSync(path.join(larp, 'bin', 'launch.ps1'), 'utf8');

    // O problema existe: o script do pacote (igual ao real nessa linha) recusa a pasta.
    assert.throws(
      () => execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(larp, 'bin', 'configure.ps1'), '-GameDir', gameDir], { stdio: 'pipe' }),
      e => /no game_scarlett_master\.exe in/.test(String(e.stderr)),
    );

    const ud = tempDir('ud');
    fs.writeFileSync(
      path.join(ud, 'settings.json'),
      JSON.stringify({
        schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true,
        larpDir: larp, gameExePath: exe, profile: 'series-x', minimizeOnLaunch: false, autoBackupBeforeLaunch: false,
        onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '1.0.0' },
      }),
    );
    const { app, page, errors } = await launch(ud, { VICE_STATION_LARP_API: 'http://127.0.0.1:9' });
    await autoConfirm(page);
    try {
      await page.waitForSelector('[data-testid="dash-larp-version"]:has-text("v9.9.9-amd")', { timeout: 15000 });
      await page.click('[data-testid="play"]');
      await page.waitForSelector('[data-testid="launch-result"]', { timeout: 20000 });
      assert.match(await page.locator('[data-testid="launch-result"]').innerText(), /Jogo iniciado/);
      // game-dir.txt no formato do configure.ps1: UTF-8 com BOM, uma linha.
      const txt = fs.readFileSync(path.join(larp, 'game-dir.txt'));
      assert.deepEqual([...txt.subarray(0, 3)], [0xef, 0xbb, 0xbf]);
      assert.equal(txt.toString('utf8').replace(/^﻿/, ''), `${gameDir}\r\n`);
      // Abriu pela cópia, com -LiteralPath; o launch.ps1 do pacote não foi alterado.
      assert.match(fs.readFileSync(path.join(larp, 'bin', 'launch-vicestation.ps1'), 'latin1'), /Test-Path -LiteralPath \$title/);
      assert.equal(fs.readFileSync(path.join(larp, 'bin', 'launch.ps1'), 'utf8'), launchOriginal);
      await page.waitForFunction(() => !document.querySelector('[data-testid="game-indicator"]')?.classList.contains('running'), null, { timeout: 30000 });
      assert.match(fs.readFileSync(path.join(larp, 'logs', 'play.log'), 'utf8'), /fake run .*\[GRUPO\]/);
      assert.deepEqual(errors, [], `erros no console: ${errors.join('\n')}`);
    } finally {
      await safeClose(app);
    }
  });
});
