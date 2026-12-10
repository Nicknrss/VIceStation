// Renomear a pasta do LARP com uma vigia (fs.watch) aberta em data\7952987A: no Windows isso dava EPERM
// na atualização ("rename 'N:\larp AMD' -> 'N:\larp AMD (v1.3.1-rc.3 anterior)'").
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { after, describe, test } from 'node:test';
import { ROOT, cleanup, tempDir } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const { renameLarpDir, onReleaseLarpDir, FolderInUseError } = require(path.join(ROOT, 'build/electron/larp-locks.js'));
after(cleanup);

function larpDir() {
  const parent = tempDir('locks');
  const dir = path.join(parent, 'Larp AMD');
  fs.mkdirSync(path.join(dir, 'data', '7952987A'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'data', '7952987A', 'settings.ini'), '[picture]\n');
  return dir;
}

describe('renomear a pasta do LARP', () => {
  test('a vigia numa subpasta impede o rename comum (o bug), e renameLarpDir solta a vigia antes', async () => {
    const dir = larpDir();
    let w = fs.watch(path.join(dir, 'data', '7952987A'), () => {});
    assert.throws(() => fs.renameSync(dir, `${dir} (v1 anterior)`), { code: 'EPERM' });
    const off = onReleaseLarpDir(() => {
      w?.close();
      w = null;
    });
    try {
      await renameLarpDir(dir, `${dir} (v1 anterior)`);
      assert.ok(fs.existsSync(path.join(`${dir} (v1 anterior)`, 'data', '7952987A', 'settings.ini')));
      assert.equal(fs.existsSync(dir), false);
    } finally {
      off();
      w?.close();
    }
  });

  test('bloqueio passageiro (antivírus, Explorer): tenta de novo até a pasta ser liberada', async () => {
    const dir = larpDir();
    const w = fs.watch(path.join(dir, 'data', '7952987A'), () => {});
    setTimeout(() => w.close(), 300);
    await renameLarpDir(dir, `${dir} (v2 anterior)`, { tries: 8, delayMs: 100 });
    assert.ok(fs.existsSync(`${dir} (v2 anterior)`));
  });

  test('pasta presa o tempo todo: mensagem clara e nada muda', async () => {
    const dir = larpDir();
    const w = fs.watch(path.join(dir, 'data', '7952987A'), () => {});
    try {
      await assert.rejects(renameLarpDir(dir, `${dir} (v3 anterior)`, { tries: 2, delayMs: 20 }), err => {
        assert.ok(err instanceof FolderInUseError);
        assert.match(err.message, /em uso por outro programa/);
        assert.equal(err.cause.code, 'EPERM');
        return true;
      });
      assert.ok(fs.existsSync(dir));
      assert.equal(fs.existsSync(`${dir} (v3 anterior)`), false);
    } finally {
      w.close();
    }
  });

  test('outros erros não esperam: pasta que não existe falha na hora', async () => {
    const dir = path.join(tempDir('locks-none'), 'nao-existe');
    const t0 = Date.now();
    await assert.rejects(renameLarpDir(dir, `${dir}-x`), { code: 'ENOENT' });
    assert.ok(Date.now() - t0 < 500);
  });
});
