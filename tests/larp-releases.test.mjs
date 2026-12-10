// Consulta das releases do LARP: a lista /releases do larpcity/larp passou a vir vazia (dez/2026),
// embora as releases continuem publicadas. O VIceStation recorre a /releases/latest e às tags.
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { createRequire } from 'node:module';
import { ROOT, cleanup, tempDir } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const { fetchReleases, versionTags } = require(path.join(ROOT, 'build/electron/larp-releases.js'));

const rel = (tag, prerelease, published) => ({
  tag_name: tag, name: `LarpCity ${tag}`, draft: false, prerelease, published_at: published, html_url: `https://github.com/larpcity/larp/releases/tag/${tag}`, body: '',
  assets: [{ name: `larp-${tag}-amd-windows-amd-FULL.zip`, size: 10, browser_download_url: `http://x/${tag}.zip`, digest: `sha256:${'a'.repeat(64)}` }],
});
const ALL = { 'v1.3.0': rel('v1.3.0', false, '2026-12-01T00:00:00Z'), 'v1.3.1-rc.3': rel('v1.3.1-rc.3', true, '2026-12-08T00:00:00Z'), 'v1.2.6': rel('v1.2.6', false, '2026-11-01T00:00:00Z') };
let listEmpty = false;
let latestMissing = false;
const hits = [];
let server;

before(async () => {
  server = http.createServer((req, res) => {
    hits.push(req.url);
    const json = v => res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(v));
    if (req.url.startsWith('/releases?')) return json(listEmpty ? [] : Object.values(ALL));
    if (req.url === '/releases/latest') return latestMissing ? res.writeHead(404).end() : json(ALL['v1.3.0']);
    if (req.url.startsWith('/tags')) return json(['v2026.12.05-enhanced', 'v1.3.1-rc.3', 'v1.3.0', 'v1.3.1-rc.3-test1', 'v1.2.6', 'v9.9.9'].map(name => ({ name })));
    const m = /^\/releases\/tags\/(.+)$/.exec(req.url);
    const r = m && ALL[decodeURIComponent(m[1])];
    return r ? json(r) : res.writeHead(404).end();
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

  test('lista normal: usa a lista, sem procurar tag por tag', async () => {
    listEmpty = false;
    hits.length = 0;
    const r = await fetchReleases(path.join(tempDir('rel'), 'c.json'));
    assert.equal(r.error, undefined);
    assert.deepEqual(r.releases.map(x => x.tag), ['v1.3.1-rc.3', 'v1.3.0', 'v1.2.6']);
    assert.equal(hits.filter(h => h.startsWith('/releases/tags/')).length, 0);
  });

  test('lista vazia (como no GitHub hoje): acha a última pela /latest e as outras pelas tags', async () => {
    listEmpty = true;
    hits.length = 0;
    const r = await fetchReleases(path.join(tempDir('rel'), 'c.json'));
    assert.equal(r.error, undefined);
    assert.deepEqual(r.releases.map(x => x.tag), ['v1.3.1-rc.3', 'v1.3.0', 'v1.2.6']);
    assert.equal(r.releases.find(x => x.tag === 'v1.3.0').assets[0].sha256, 'a'.repeat(64));
    // A v1.3.0 veio da /latest; tags que não são versão não são consultadas; v9.9.9 sem release é ignorada.
    assert.ok(!hits.includes('/releases/tags/v1.3.0'));
    assert.ok(!hits.some(h => /enhanced|test1/.test(h)));
  });

  test('lista vazia e sem /latest: ainda acha pelas tags', async () => {
    listEmpty = true;
    latestMissing = true;
    const r = await fetchReleases(path.join(tempDir('rel'), 'c.json'));
    assert.deepEqual(r.releases.map(x => x.tag), ['v1.3.1-rc.3', 'v1.3.0', 'v1.2.6']);
    latestMissing = false;
  });
});
