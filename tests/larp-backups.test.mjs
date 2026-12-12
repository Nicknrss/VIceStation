/**
 * Cópias das versões anteriores do LARP (1.5.0): só bin\ e arquivos, no máximo 2, 30 dias, saves nunca perdidos.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { after, describe, test } from 'node:test';
import { ROOT, cleanup, makeFakeLarp, makeFakeVodka, tempDir } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const lb = require(path.join(ROOT, 'build/electron/larp-backups.js'));
after(cleanup);

const DAY = 24 * 60 * 60 * 1000;
const write = (f, text) => (fs.mkdirSync(path.dirname(f), { recursive: true }), fs.writeFileSync(f, text));

/** Instalação "anterior" já renomeada + a nova no lugar, como o installLarp deixa antes de chamar slimPrevious. */
function pair(home, { oldSaves = { 'data/7952987A/saves/a': 'save A' }, newSaves = oldSaves } = {}) {
  const fresh = makeFakeLarp(path.join(home, 'Larp AMD'), { version: '9.9.9-amd' });
  const old = makeFakeLarp(path.join(home, 'Larp AMD (v9.9.0 anterior)'), { version: '9.9.0-amd' });
  for (const [f, t] of Object.entries(oldSaves)) write(path.join(old, f), t);
  for (const [f, t] of Object.entries(newSaves)) write(path.join(fresh, f), t);
  write(path.join(old, 'cache', 'shaders', 'x.bin'), 'shader');
  write(path.join(old, 'logs', 'play.log'), 'log');
  return { fresh, old };
}

describe('cópias do LARP', () => {
  test('atualização: cópia com bin e arquivos; cache, logs e a pasta antiga somem quando os saves já estão na nova', async () => {
    const home = tempDir('lb-slim');
    const { fresh, old } = pair(home);
    const r = await lb.slimPrevious(old, fresh, 'Larp AMD', new Date('2026-12-10T12:00:00Z'));
    assert.equal(r.keptData, null);
    assert.equal(path.basename(r.backup), 'Larp AMD v9.9.0 (2026-12-10)');
    assert.deepEqual(fs.readdirSync(r.backup).sort(), ['BUILD.txt', 'bin', 'configure.cmd', 'options.ini', 'series-s.cmd', 'series-x.cmd', 'vicestation-backup.json']);
    assert.ok(!fs.existsSync(old));
    assert.deepEqual(fs.readdirSync(home).sort(), ['Larp AMD', 'Larp backups']);
    const [b] = await lb.listBackups(fresh, Date.parse('2026-12-11T00:00:00Z'));
    assert.equal(b.version, '9.9.0');
    assert.equal(b.vendor, 'AMD');
    assert.equal(b.expiresAt, '2027-01-09T12:00:00.000Z');
    assert.equal(b.hasSaves, false);
    assert.ok(b.sizeBytes > 0);
  });

  test('saves que não estão na versão nova nunca são apagados: a pasta antiga fica só com data\\', async () => {
    const home = tempDir('lb-keep');
    const { fresh, old } = pair(home, { oldSaves: { 'data/7952987A/saves/a': 'save A', 'data/7952987A/saves/b': 'só na antiga' }, newSaves: { 'data/7952987A/saves/a': 'save A' } });
    const r = await lb.slimPrevious(old, fresh, 'Larp AMD');
    assert.equal(r.keptData, old);
    assert.deepEqual(fs.readdirSync(old), ['data']);
    assert.equal(fs.readFileSync(path.join(old, 'data', '7952987A', 'saves', 'b'), 'utf8'), 'só na antiga');
    // Mesmo nome com tamanho diferente também conta como "não está".
    const home2 = tempDir('lb-size');
    const p2 = pair(home2, { oldSaves: { 'data/s': '12345' }, newSaves: { 'data/s': '1' } });
    assert.equal((await lb.slimPrevious(p2.old, p2.fresh, 'Larp AMD')).keptData, p2.old);
  });

  test('no máximo 2 cópias e 30 dias; pastas sem o marcador e cópias com saves nunca são apagadas', async () => {
    const home = tempDir('lb-prune');
    const larp = makeFakeLarp(path.join(home, 'Larp AMD'));
    const root = path.join(home, 'Larp backups');
    const mk = async (version, iso) => {
      const src = makeFakeLarp(path.join(tempDir('src'), 'x'), { version: `${version}-amd` });
      return lb.moveIntoBackup(src, root, 'Larp AMD', new Date(iso));
    };
    const a = await mk('9.0.0', '2026-11-01T00:00:00Z'); // vencida
    const b = await mk('9.1.0', '2026-12-01T00:00:00Z');
    const c = await mk('9.2.0', '2026-12-05T00:00:00Z');
    const d = await mk('9.3.0', '2026-12-09T00:00:00Z');
    const other = await mk('8.0.0', '2026-10-01T00:00:00Z');
    write(path.join(other, 'data', 'save'), 'x'); // cópia com saves: fica
    const foreign = path.join(root, 'Pasta do usuário');
    write(path.join(foreign, 'arquivo.txt'), 'não mexer');
    const notMine = await mk('7.0.0', '2026-10-01T00:00:00Z');
    const m = JSON.parse(fs.readFileSync(path.join(notMine, 'vicestation-backup.json'), 'utf8'));
    fs.writeFileSync(path.join(notMine, 'vicestation-backup.json'), JSON.stringify({ ...m, folder: 'Larp NVIDIA' })); // de outra instalação

    const removed = await lb.pruneBackups(larp, Date.parse('2026-12-10T00:00:00Z'));
    assert.deepEqual(removed.sort(), [path.basename(a), path.basename(b)].sort());
    for (const keep of [c, d, other, foreign, notMine]) assert.ok(fs.existsSync(keep), keep);
    const list = await lb.listBackups(larp, Date.parse('2026-12-10T00:00:00Z'));
    assert.deepEqual(list.map(x => x.version), ['9.3.0', '9.2.0', '8.0.0']);
    // Depois de 30 dias da mais nova, só sobra a que tem saves.
    await lb.pruneBackups(larp, Date.parse('2027-02-01T00:00:00Z'));
    assert.deepEqual((await lb.listBackups(larp)).map(x => x.version), ['8.0.0']);
    await assert.rejects(lb.deleteBackup(larp, path.basename(other)), /contém saves/);
    await assert.rejects(lb.deleteBackup(larp, 'Pasta do usuário'), /não encontrada/);
    await assert.rejects(lb.deleteBackup(larp, '..\\..\\Windows'), /não encontrada/);
  });

  test('restaurar: troca bin e arquivos, mantém saves, cache e as escolhas do usuário; a versão atual vira cópia', async () => {
    const home = tempDir('lb-restore');
    const { fresh, old } = pair(home);
    await lb.slimPrevious(old, fresh, 'Larp AMD');
    write(path.join(fresh, 'cache', 'shaders', 'novo.bin'), 'cache');
    fs.writeFileSync(path.join(fresh, 'controls.ini'), 'meus controles');
    fs.writeFileSync(path.join(fresh, 'options.ini'), fs.readFileSync(path.join(fresh, 'options.ini'), 'utf8').replace('frame_rate = 60', 'frame_rate = 40'));
    const [b] = await lb.listBackups(fresh);
    const r = await lb.restoreBackup(fresh, b.id);
    assert.equal(r.version, '9.9.0');
    assert.match(fs.readFileSync(path.join(fresh, 'BUILD.txt'), 'utf8'), /v9\.9\.0-amd/);
    assert.match(fs.readFileSync(path.join(fresh, 'bin', 'larp.exe'), 'utf8'), /9\.9\.0-amd/);
    assert.equal(fs.readFileSync(path.join(fresh, 'data', '7952987A', 'saves', 'a'), 'utf8'), 'save A');
    assert.equal(fs.readFileSync(path.join(fresh, 'cache', 'shaders', 'novo.bin'), 'utf8'), 'cache');
    assert.equal(fs.readFileSync(path.join(fresh, 'controls.ini'), 'utf8'), 'meus controles');
    assert.match(fs.readFileSync(path.join(fresh, 'options.ini'), 'utf8'), /^frame_rate = 40$/m);
    assert.deepEqual((await lb.listBackups(fresh)).map(x => x.version), ['9.9.9']);
    // E dá para voltar.
    const [again] = await lb.listBackups(fresh);
    await lb.restoreBackup(fresh, again.id);
    assert.match(fs.readFileSync(path.join(fresh, 'BUILD.txt'), 'utf8'), /v9\.9\.9-amd/);
  });

  test('a versão anterior do VODKA é guardada como VODKA (pasta e lista próprias), não como LARP', async () => {
    const home = tempDir('lb-vodka');
    const { fresh: larpFresh, old: larpOld } = pair(home);
    await lb.slimPrevious(larpOld, larpFresh, 'Larp AMD', new Date('2026-12-10T12:00:00Z'));
    const vodkaBuild = v => `VODKA v${v} - Windows NVIDIA (FULL)\r\nPort: vodka\r\nvodka.exe SHA-256: ${'A'.repeat(64)}\r\n`;
    const vodkaFresh = makeFakeVodka(path.join(home, 'VODKA'), { version: '0.6.0' });
    const vodkaOld = makeFakeVodka(path.join(home, 'VODKA (v0.5.9 anterior)'), { version: '0.5.9' });
    write(path.join(vodkaFresh, 'BUILD.txt'), vodkaBuild('0.6.0'));
    write(path.join(vodkaOld, 'BUILD.txt'), vodkaBuild('0.5.9'));
    const r = await lb.slimPrevious(vodkaOld, vodkaFresh, 'VODKA', new Date('2026-12-11T12:00:00Z'));
    assert.equal(path.basename(path.dirname(r.backup)), 'VODKA backups', 'a cópia do VODKA fica na pasta do VODKA');
    assert.deepEqual((await lb.listBackups(vodkaFresh)).map(b => [b.version, b.port]), [['0.5.9', 'vodka']]);
    assert.deepEqual((await lb.listBackups(larpFresh)).map(b => [b.version, b.port]), [['9.9.0', 'larpcity']], 'a lista do LARP City não mostra a cópia do VODKA');
    // Cópia antiga (2.6.0): marcador sem port, guardada em "Larp backups" — o port vem do BUILD.txt da cópia.
    const legacySrc = makeFakeVodka(path.join(tempDir('lb-vodka-legacy'), 'VODKA'), { version: '0.5.8' });
    write(path.join(legacySrc, 'BUILD.txt'), vodkaBuild('0.5.8'));
    const legacy = await lb.moveIntoBackup(legacySrc, path.join(home, 'Larp backups'), 'VODKA', new Date('2026-12-01T12:00:00Z'));
    const markerFile = path.join(legacy, 'vicestation-backup.json');
    const marker = JSON.parse(fs.readFileSync(markerFile, 'utf8'));
    delete marker.port;
    fs.writeFileSync(markerFile, JSON.stringify(marker));
    assert.deepEqual((await lb.listBackups(vodkaFresh)).map(b => [b.version, b.port]), [['0.5.9', 'vodka'], ['0.5.8', 'vodka']]);
    assert.deepEqual((await lb.listBackups(larpFresh)).map(b => b.version), ['9.9.0']);
  });
});
