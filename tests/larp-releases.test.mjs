// Consulta das releases do LARP sem a API do GitHub (que limita a 60 consultas por hora):
// releases/latest, releases.atom e releases/expanded_assets/<tag> do github.com, com cache por tag.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { createRequire } from 'node:module';
import { ROOT, cleanup, serveGithubWeb, tempDir } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const { fetchReleases, versionTags, htmlToNotes, parseExpandedAssets } = require(path.join(ROOT, 'build/electron/larp-releases.js'));

const rel = (tag, prerelease, published, body = '') => ({
  tag_name: tag, name: `LarpCity ${tag}${prerelease ? ' [Test]' : ''}`, draft: false, prerelease, published_at: published, body,
  assets: [
    { name: `larp-${tag}-amd-windows-amd-FULL.zip`, size: 133169152, browser_download_url: `https://github.com/larpcity/larp/releases/download/${tag}/larp-${tag}-amd-windows-amd-FULL.zip`, digest: `sha256:${'a'.repeat(64)}` },
  ],
});
let ALL = [];
let opts = {};
const hits = [];
let server;

before(async () => {
  server = http.createServer((req, res) => {
    hits.push(req.url);
    if (!serveGithubWeb(req, res, ALL, opts)) res.writeHead(404).end();
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  process.env.VICE_STATION_LARP_API = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  server.close();
  await cleanup();
});

describe('releases do LARP', () => {
  test('só tags de versão, da mais nova para a mais antiga (rc depois da final da mesma versão)', () => {
    assert.deepEqual(versionTags(['v2026.12.05-enhanced', 'v1.3.0', 'v1.3.1-rc.3', 'v1.3.1-rc.10', 'v1.3.0-rc.1', 'v1.3.1-rc.3-test1', 'v1.10.0', 'latest']), [
      'v1.10.0', 'v1.3.1-rc.10', 'v1.3.1-rc.3', 'v1.3.0', 'v1.3.0-rc.1',
    ]);
  });

  test('sem a API: estável pela /latest (mesmo fora do feed), testes pelo feed; Linux de fora; depois só 2 pedidos', async () => {
    ALL = [
      rel('v1.3.0', false, '2026-12-01T00:00:00Z', '## Novidades\n- Correções'),
      rel('v1.3.1-rc.3', true, '2026-12-08T00:00:00Z'),
      rel('v1.3.1-linux-rc.3', true, '2026-12-08T01:00:00Z'),
      rel('v1.3.1-rc.2', true, '2026-12-07T00:00:00Z'),
    ];
    opts = { feedLimit: 3 }; // a v1.3.0 não cabe no feed
    hits.length = 0;
    const cache = path.join(tempDir('rel'), 'c.json');
    const r = await fetchReleases(cache);
    assert.equal(r.error, undefined);
    assert.deepEqual(r.releases.map(x => [x.tag, x.prerelease]), [['v1.3.1-rc.3', true], ['v1.3.1-rc.2', true], ['v1.3.0', false]]);
    const stable = r.releases.find(x => x.tag === 'v1.3.0');
    assert.equal(stable.assets[0].sha256, 'a'.repeat(64));
    assert.equal(stable.assets[0].size, 133169152);
    assert.equal(stable.assets[0].url, 'https://github.com/larpcity/larp/releases/download/v1.3.0/larp-v1.3.0-amd-windows-amd-FULL.zip');
    assert.equal(stable.publishedAt, '2026-12-01T00:00:00Z');
    assert.match(stable.body, /## Novidades\n- Correções/);
    assert.ok(!hits.some(h => /api|\/repos\//.test(h)), 'nada da API');
    assert.ok(!hits.some(h => /linux/.test(h)), 'Linux não é consultado');

    hits.length = 0;
    const again = await fetchReleases(cache);
    assert.deepEqual(again.releases.map(x => x.tag), r.releases.map(x => x.tag));
    assert.deepEqual(hits.sort(), ['/releases.atom', '/releases/latest']);

    // Release nova no feed: só ela é lida.
    ALL.push(rel('v1.3.1-rc.4', true, '2026-12-09T00:00:00Z'));
    hits.length = 0;
    const third = await fetchReleases(cache);
    assert.equal(third.releases[0].tag, 'v1.3.1-rc.4');
    assert.deepEqual(hits.filter(h => h.includes('expanded_assets')), ['/releases/expanded_assets/v1.3.1-rc.4']);
    assert.ok(third.releases.some(x => x.tag === 'v1.3.1-rc.2'), 'a que saiu do feed continua pelo cache');
    fs.rmSync(path.dirname(cache), { recursive: true, force: true });
  });

  test('sem estável publicada (/latest 404): só as de teste; GitHub fora do ar: último resultado salvo', async () => {
    ALL = [rel('v1.3.1-rc.3', true, '2026-12-08T00:00:00Z')];
    opts = { noLatest: true };
    const cache = path.join(tempDir('rel'), 'c.json');
    const r = await fetchReleases(cache);
    assert.deepEqual(r.releases.map(x => [x.tag, x.prerelease]), [['v1.3.1-rc.3', true]]);
    const port = process.env.VICE_STATION_LARP_API;
    process.env.VICE_STATION_LARP_API = 'http://127.0.0.1:9';
    try {
      const off = await fetchReleases(cache);
      assert.equal(off.fromCache, true);
      assert.ok(off.error);
      assert.deepEqual(off.releases.map(x => x.tag), ['v1.3.1-rc.3']);
    } finally {
      process.env.VICE_STATION_LARP_API = port;
    }
  });

  test('notas e arquivos lidos do HTML do GitHub', () => {
    const notes = htmlToNotes('<h2>LarpCity <code>v1.3.0</code></h2><blockquote><ul><li><strong>Um</strong> &amp; dois</li></ul></blockquote><p>Veja <a href="https://x">aqui</a>.</p><script>alert(1)</script>');
    assert.equal(notes, '## LarpCity `v1.3.0`\n\n> - **Um** & dois\n\nVeja [aqui](https://x).');
    const html = '<li class="Box-row"><a href="/larpcity/larp/releases/download/v1.3.0/larp-v1.3.0-windows-FULL.zip"><span>x</span></a><span class="Truncate-text">sha256:' + 'b'.repeat(64) + '</span><span>127 MB</span></li><li>sem arquivo</li>';
    const [a, ...rest] = parseExpandedAssets(html, 'https://github.com/larpcity/larp');
    assert.equal(rest.length, 0);
    assert.equal(a.name, 'larp-v1.3.0-windows-FULL.zip');
    assert.equal(a.browser_download_url, 'https://github.com/larpcity/larp/releases/download/v1.3.0/larp-v1.3.0-windows-FULL.zip');
    assert.equal(a.digest, 'sha256:' + 'b'.repeat(64));
    assert.equal(a.size, 127 * 1024 * 1024);
  });
});
