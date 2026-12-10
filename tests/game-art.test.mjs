// Capa do jogo: lida das imagens que o jogo instalado declara no MicrosoftGame.Config.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { after, describe, test } from 'node:test';
import { ROOT, cleanup, launch, makeFakeLarp, safeClose, tempDir } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const { readGameArt } = require(path.join(ROOT, 'build/electron/game-art.js'));
after(cleanup);

/** PNG válido de uma cor, w x h. */
function png(w, h) {
  const crc = buf => {
    let c = ~0;
    for (const b of buf) {
      c ^= b;
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
    return ~c >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(w * 3, 0x80)]);
  const raw = Buffer.concat(Array.from({ length: h }, () => row));
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

function fakeGame({ config = true, splash = 'xbs_splash.png' } = {}) {
  const dir = tempDir('jogo-art');
  fs.writeFileSync(path.join(dir, 'Game_Scarlett_Master.exe'), 'x');
  fs.writeFileSync(path.join(dir, 'xbs_splash.png'), png(64, 36));
  fs.writeFileSync(path.join(dir, 'xbs_logo_44.png'), png(4, 4));
  fs.writeFileSync(path.join(dir, 'xbs_logo_480.png'), png(48, 48));
  fs.writeFileSync(path.join(dir, 'xbs_logo_150.png'), png(15, 15));
  if (config) {
    fs.writeFileSync(
      path.join(dir, 'MicrosoftGame.Config'),
      // Mesmos nomes de atributo do MicrosoftGame.Config real.
      `\ufeff<?xml version="1.0" encoding="utf-8"?>\r\n<Game><ShellVisuals Square150x150Logo="xbs_logo_150.png" Square480x480Logo="xbs_logo_480.png" Square44x44Logo="xbs_logo_44.png" SplashScreenImage="${splash}" StoreLogo="nao-existe.png"/></Game>`,
    );
  }
  return path.join(dir, 'Game_Scarlett_Master.exe');
}
const dims = url => {
  const b = Buffer.from(url.split(',')[1], 'base64');
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

describe('capa do jogo', () => {
  test('arte larga do SplashScreenImage e a maior capa quadrada dos Logo', () => {
    const art = readGameArt(fakeGame());
    assert.match(art.wide, /^data:image\/png;base64,/);
    assert.deepEqual(dims(art.wide), [64, 36]);
    assert.deepEqual(dims(art.square), [48, 48]);
  });
  test('sem config, sem jogo ou com caminho para fora da pasta do jogo: nada', () => {
    assert.deepEqual(readGameArt(fakeGame({ config: false })), { wide: null, square: null });
    assert.deepEqual(readGameArt(null), { wide: null, square: null });
    const outside = tempDir('fora');
    fs.writeFileSync(path.join(outside, 'segredo.png'), png(8, 8));
    const art = readGameArt(fakeGame({ splash: `..\\${path.basename(outside)}\\segredo.png` }));
    assert.equal(art.wide, null);
    assert.deepEqual(dims(art.square), [48, 48]);
  });

  test('Visão geral mostra o banner e a capa; Big Picture usa a arte no fundo; sem capa, o layout antigo', { timeout: 90000 }, async () => {
    const seed = (exe, extra = {}) => {
      const userData = tempDir('ud-art');
      fs.writeFileSync(
        path.join(userData, 'settings.json'),
        JSON.stringify({
          schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true,
          gameExePath: exe, larpDir: makeFakeLarp(tempDir('larp-art')), profile: 'series-x',
          onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '1.0.0' }, ...extra,
        }),
      );
      return userData;
    };
    const env = { VICE_STATION_LARP_API: 'http://127.0.0.1:9' };
    const withArt = await launch(seed(fakeGame()), env);
    try {
      const { page, errors } = withArt;
      await page.waitForSelector('[data-testid="ov-cover"]');
      assert.match(await page.getAttribute('[data-testid="ov-cover"]', 'src'), /^data:image\/png;base64,/);
      assert.equal(await page.getAttribute('[data-testid="ov-cover"]', 'alt'), 'Capa do jogo');
      assert.match(await page.locator('[data-testid="ov-banner"]').evaluate(e => getComputedStyle(e).backgroundImage), /data:image\/png/);
      assert.equal(await page.locator('[data-testid="ov-cover"]').evaluate(e => e.naturalWidth), 48, 'a imagem carregou');
      assert.equal(await page.textContent('[data-testid="brand-credit"]'), 'por Nicknrss');
      assert.deepEqual(errors, []);
    } finally {
      await safeClose(withArt.app);
    }
    const bigUd = seed(fakeGame(), { bigPicture: true, profile: 'series-s' });
    const unlock = (id, at) => [id, { at, source: 'manual' }];
    fs.writeFileSync(path.join(bigUd, 'achievements.json'), JSON.stringify({ unlocked: Object.fromEntries([unlock('paradise-lost', '2026-12-01T10:00:00Z'), unlock('just-like-paradise', '2026-12-05T10:00:00Z')]), xboxIds: {}, pending: {}, seen: [] }));
    const big = await launch(bigUd, env);
    try {
      await big.page.waitForSelector('[data-testid="bp-home"]');
      await big.page.waitForSelector('[data-testid="bp-art"]');
      await big.page.waitForSelector('[data-testid="bp-cover"]');
      assert.equal(await big.page.textContent('[data-testid="bp-profile"]'), 'Series S');
      assert.equal(await big.page.textContent('.bp-credit'), 'por Nicknrss');
      await big.page.waitForSelector('[data-testid="bp-recent"]');
      assert.deepEqual(await big.page.locator('.bp-recent-item').evaluateAll(els => els.map(e => e.dataset.id)), ['just-like-paradise', 'paradise-lost'], 'mais recente primeiro');
      await big.page.click('.bp-recent-item[data-id="paradise-lost"]');
      await big.page.waitForSelector('[data-testid="bp-page"]');
      await big.page.click('.bp-top button');
      await big.page.waitForSelector('[data-testid="bp-home"]');
      assert.equal(await big.page.locator('[data-testid="bp-art"]').evaluate(e => getComputedStyle(e).position), 'absolute');
      assert.equal(await big.page.locator('.bp-backdrop').evaluate(e => getComputedStyle(e).position), 'absolute');
    } finally {
      await safeClose(big.app);
    }
    const noArt = await launch(seed(fakeGame({ config: false })), env);
    try {
      await noArt.page.waitForSelector('[data-testid="overview"] .welcome-art');
      assert.equal(await noArt.page.locator('[data-testid="ov-cover"], [data-testid="ov-banner"]').count(), 0);
    } finally {
      await safeClose(noArt.app);
    }
  });
});
