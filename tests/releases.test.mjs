/**
 * Testes de unidade da leitura das releases do LARP City, usando uma cópia real da resposta da API
 * do GitHub (tests/fixtures/larp-releases.json, dez/2026). Rodam sobre o código compilado em build/.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { parseReleases, parseAsset } = require(path.join(ROOT, 'build/electron/larp-releases.js'));
const { pickFull, compareVersions, coreVersion } = require(path.join(ROOT, 'build/shared/versions.js'));
const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/fixtures/larp-releases.json'), 'utf8'));

describe('releases do LARP City', () => {
  const releases = parseReleases(raw);

  test('identifica a variante pelo nome do pacote e ignora Linux', () => {
    assert.equal(parseAsset({ name: 'larp-v1.3.0-windows-FULL.zip', size: 1, browser_download_url: 'u' }).variant, 'NVIDIA');
    assert.equal(parseAsset({ name: 'larp-v1.3.0-amd-windows-amd-FULL.zip', size: 1, browser_download_url: 'u' }).variant, 'AMD');
    assert.equal(parseAsset({ name: 'larp-v1.3.1-arc-rc.1-windows-arc-FULL.zip', size: 1, browser_download_url: 'u' }).variant, 'Intel');
    assert.equal(parseAsset({ name: 'larp-v1.3.0-amd-windows-amd-UPDATE.zip', size: 1, browser_download_url: 'u' }).kind, 'UPDATE');
    assert.equal(parseAsset({ name: 'larp-v1.3.0-linux-linux-FULL.zip', size: 1, browser_download_url: 'u' }), null);
    assert.equal(parseAsset({ name: 'SHA256SUMS.txt', size: 1, browser_download_url: 'u' }), null);
    // Vodka Continued AMD: o mesmo zip da NVIDIA. O pacote do VODKA antigo e o de teste nativo ficam de fora.
    const rdna = parseAsset({ name: 'vodka-continued-win64.zip', size: 1, browser_download_url: 'u' }, 'vodka-rdna');
    assert.deepEqual([rdna.variant, rdna.kind, rdna.port], ['AMD', 'FULL', 'vodka-rdna']);
    for (const name of ['VODKA-Setup.exe', 'vodka-win64.zip', 'vodka-continued-native-test-3.zip']) assert.equal(parseAsset({ name, size: 1, browser_download_url: 'u' }, 'vodka-rdna'), null, name);
  });

  test('lê o SHA-256 do campo digest', () => {
    const a = parseAsset({ name: 'x-windows-FULL.zip', size: 1, browser_download_url: 'u', digest: 'sha256:' + 'AB'.repeat(32) });
    assert.equal(a.sha256, 'ab'.repeat(32));
  });

  test('estável mais recente com FULL por fabricante (dados reais)', () => {
    const amd = pickFull(releases, 'AMD', false);
    const nv = pickFull(releases, 'NVIDIA', false);
    assert.ok(amd && nv, 'há builds estáveis AMD e NVIDIA');
    assert.equal(amd.release.prerelease, false);
    assert.equal(amd.asset.kind, 'FULL');
    assert.match(amd.asset.name, /windows-amd-FULL\.zip$/);
    assert.match(nv.asset.name, /-windows-FULL\.zip$/);
    assert.ok(amd.asset.sha256, 'GitHub publica o digest');
  });

  test('Intel Arc só aparece com builds de teste liberadas', () => {
    assert.equal(pickFull(releases, 'Intel', false), null);
    const arc = pickFull(releases, 'Intel', true);
    assert.ok(arc && arc.release.prerelease);
  });

  test('comparação de versões ignora o sufixo de fabricante e trata rc como anterior', () => {
    assert.equal(coreVersion('v1.3.1-amd-rc.1'), '1.3.1-rc.1');
    assert.equal(coreVersion('1.3.0-amd'), '1.3.0');
    assert.equal(compareVersions('v1.3.0', '1.3.0-amd'), 0);
    assert.ok(compareVersions('v1.3.1', '1.3.0-amd') > 0);
    assert.ok(compareVersions('v1.3.1-amd-rc.1', 'v1.3.1') < 0);
    assert.ok(compareVersions('v1.3.1-rc.2', 'v1.3.1-rc.1') > 0);
    assert.ok(compareVersions('v1.2.6', 'v1.3.0') < 0);
  });
});
