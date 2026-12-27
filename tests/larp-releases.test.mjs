// Consulta das releases do LARP sem a API do GitHub (que limita a 60 consultas por hora):
// releases/latest, releases?page=1..3 e releases/expanded_assets/<tag> do github.com, com cache por tag.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { createRequire } from 'node:module';
import { ROOT, cleanup, serveForge, serveGithubWeb, tempDir } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const { fetchReleases, mergeReleases, versionTags, htmlToNotes, parseExpandedAssets } = require(path.join(ROOT, 'build/electron/larp-releases.js'));
const { pickFull } = require(path.join(ROOT, 'build/shared/versions.js'));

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

  test('sem a API: estável pela /latest, testes pelas 3 primeiras páginas; Linux de fora; depois só /latest e as páginas', async () => {
    ALL = [
      rel('v1.3.0', false, '2026-12-01T00:00:00Z', '## Novidades\n- Correções'),
      rel('v1.3.1-rc.3', true, '2026-12-08T00:00:00Z'),
      rel('v1.3.1-linux-rc.3', true, '2026-12-08T01:00:00Z'),
      rel('v1.3.1-rc.2', true, '2026-12-07T00:00:00Z'),
    ];
    opts = {};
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
    assert.deepEqual(hits.sort(), ['/releases/latest', '/releases?page=1', '/releases?page=2', '/releases?page=3']);

    // Release nova: só os arquivos dela são lidos.
    ALL.push(rel('v1.3.1-rc.4', true, '2026-12-09T00:00:00Z'));
    hits.length = 0;
    const third = await fetchReleases(cache);
    assert.equal(third.releases[0].tag, 'v1.3.1-rc.4');
    assert.deepEqual(hits.filter(h => h.includes('expanded_assets')), ['/releases/expanded_assets/v1.3.1-rc.4']);
    assert.ok(third.releases.some(x => x.tag === 'v1.3.1-rc.2'));
    fs.rmSync(path.dirname(cache), { recursive: true, force: true });
  });

  test('expanded_assets vazio uma vez não apaga a build FULL da tag nas próximas consultas', async () => {
    ALL = [rel('v1.3.0', false, '2026-12-01T00:00:00Z')];
    const cache = path.join(tempDir('rel'), 'c.json');
    opts = { emptyAssetsFor: ['v1.3.0'] };
    const bad = await fetchReleases(cache);
    assert.ok(!bad.releases.some(x => x.tag === 'v1.3.0'), 'sem arquivos, a release não aparece');
    // A leitura seguinte (servidor são de novo) busca os arquivos de novo em vez de reusar o vazio.
    opts = {};
    hits.length = 0;
    const good = await fetchReleases(cache);
    const stable = good.releases.find(x => x.tag === 'v1.3.0');
    assert.ok(stable, 'a release volta com arquivos');
    assert.ok(pickFull(good.releases, 'AMD', false), 'build FULL escolhível de novo');
    assert.ok(hits.some(h => h.includes('/expanded_assets/v1.3.0')), 'arquivos relidos, não o vazio do cache');
    fs.rmSync(path.dirname(cache), { recursive: true, force: true });
  });

  test('a build de teste mais recente de um fabricante na página 2 ou 3 (fora das 10 últimas) é encontrada', async () => {
    // Como no GitHub real em 12/2026: as 10 últimas são rc da 1.3.1 de NVIDIA, Arc e Linux; a da AMD está na página 2.
    const amdRc = rel('v1.3.1-amd-rc.3', true, '2026-12-08T00:00:00Z');
    const others = [];
    for (let i = 0; i < 10; i++) {
      const tag = `v1.3.1-${['', 'arc-', 'linux-'][i % 3]}rc.${10 + i}`;
      others.push({ ...rel(tag, true, `2026-12-09T${String(10 + i).padStart(2, '0')}:00:00Z`), assets: [{ name: `larp-${tag}-windows-FULL.zip`, size: 1, browser_download_url: `https://github.com/larpcity/larp/releases/download/${tag}/larp-${tag}-windows-FULL.zip`, digest: `sha256:${'b'.repeat(64)}` }] });
    }
    const old = [];
    for (let i = 0; i < 20; i++) old.push(rel(`v1.2.${i}`, false, `2026-10-${String(1 + i).padStart(2, '0')}T00:00:00Z`));
    // Ordem: 10 rc (página 1), rc AMD, v1.3.0 e v1.2.19…v1.2.12 (página 2), v1.2.11…v1.2.2 (página 3); v1.2.1, v1.2.0 e v1.1.0 na 4.
    ALL = [...others, amdRc, rel('v1.3.0', false, '2026-12-01T00:00:00Z'), ...old, rel('v1.1.0', false, '2026-09-01T00:00:00Z')];
    opts = {};
    const cache = path.join(tempDir('rel'), 'c.json');
    const r = await fetchReleases(cache);
    assert.equal(r.error, undefined);
    const amd = r.releases.find(x => x.tag === 'v1.3.1-amd-rc.3');
    assert.ok(amd, 'achou a rc da AMD na página 2');
    assert.equal(amd.prerelease, true, 'selo Pre-release da página');
    assert.ok(r.releases.some(x => x.tag === 'v1.2.2'), 'página 3');
    assert.ok(!r.releases.some(x => x.tag === 'v1.2.1' || x.tag === 'v1.1.0'), 'página 4 não é lida');
    assert.ok(!r.releases.some(x => /linux/.test(x.tag)));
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

  test('mergeReleases: une por tag, completa sha256/tamanho e trata estável numa fonte como estável', () => {
    const asset = (name, sha256, size, url) => ({ name, size, url, sha256, variant: 'NVIDIA', kind: 'FULL', port: 'larpcity' });
    const merged = mergeReleases(
      [{ tag: 'v1', name: '', prerelease: true, publishedAt: '2026-12-01T00:00:00Z', body: '', htmlUrl: '', assets: [asset('a.zip', null, 0, 'forge/a.zip')], port: 'larpcity' }],
      [{ tag: 'v1', name: 'um', prerelease: false, publishedAt: '2026-12-01T00:00:00Z', body: '', htmlUrl: 'gh/v1', assets: [asset('a.zip', 'f'.repeat(64), 5, 'gh/a.zip'), asset('b.zip', null, 7, 'gh/b.zip')], port: 'larpcity' }],
    );
    assert.equal(merged.length, 1);
    assert.equal(merged[0].prerelease, false);
    assert.equal(merged[0].assets[0].url, 'forge/a.zip', 'a primeira fonte vence na URL');
    assert.equal(merged[0].assets[0].sha256, 'f'.repeat(64), 'sha256 completado pela segunda fonte');
    assert.equal(merged[0].assets[0].size, 5);
    assert.deepEqual(merged[0].assets.map(a => a.name), ['a.zip', 'b.zip']);
  });

  test('a 1.3.1 oficial só no github.com (Forgejo parado na rc.4) é identificada mesmo com o Forgejo no ar', async () => {
    const ghAsset = (name, digest) => ({ name, size: 10, browser_download_url: `https://github.com/larpcity/larp/releases/download/v1.3.1/${name}`, digest });
    const githubReleases = [
      {
        ...rel('v1.3.1', false, '2026-12-11T20:04:54Z'),
        assets: [
          ghAsset('larp-v1.3.1-windows-FULL.zip', `sha256:${'b'.repeat(64)}`),
          ghAsset('larp-v1.3.1-amd-windows-amd-FULL.zip', `sha256:${'c'.repeat(64)}`),
          ghAsset('larp-v1.3.1-arc-windows-arc-FULL.zip', `sha256:${'d'.repeat(64)}`),
          ghAsset('larp-v1.3.1-linux-linux-FULL.zip', `sha256:${'0'.repeat(64)}`),
        ],
      },
      rel('v1.3.1-rc.4', true, '2026-12-10T16:56:29Z'),
    ];
    githubReleases[1].assets = [{ name: 'larp-v1.3.1-rc.4-windows-FULL.zip', size: 10, browser_download_url: 'https://github.com/larpcity/larp/releases/download/v1.3.1-rc.4/larp-v1.3.1-rc.4-windows-FULL.zip', digest: `sha256:${'e'.repeat(64)}` }];
    const forgeReleases = [
      {
        tag_name: 'v1.3.1-rc.4', name: 'LarpCity v1.3.1-rc.4', draft: false, prerelease: true, published_at: '2026-12-10T16:56:29Z',
        html_url: 'https://git.larpcity.xyz/larpcity/larp/releases/tag/v1.3.1-rc.4', body: '',
        assets: [{ name: 'larp-v1.3.1-rc.4-windows-FULL.zip', size: 10, browser_download_url: 'https://git.larpcity.xyz/larpcity/larp/releases/download/v1.3.1-rc.4/larp-v1.3.1-rc.4-windows-FULL.zip' }],
      },
      rel('v1.3.0', false, '2026-12-09T00:39:33Z'),
    ];
    const forgeServer = http.createServer((req, res) => { if (!serveForge(req, res, forgeReleases)) res.writeHead(404).end(); });
    const ghServer = http.createServer((req, res) => { if (!serveGithubWeb(req, res, githubReleases)) res.writeHead(404).end(); });
    await Promise.all([
      new Promise(r => forgeServer.listen(0, '127.0.0.1', r)),
      new Promise(r => ghServer.listen(0, '127.0.0.1', r)),
    ]);
    const saved = { api: process.env.VICE_STATION_LARP_API, forge: process.env.VICE_STATION_LARP_FORGE, vodka: process.env.VICE_STATION_VODKA_FORGE };
    process.env.VICE_STATION_LARP_API = `http://127.0.0.1:${ghServer.address().port}`;
    process.env.VICE_STATION_LARP_FORGE = `http://127.0.0.1:${forgeServer.address().port}`;
    delete process.env.VICE_STATION_VODKA_FORGE;
    try {
      const cache = path.join(tempDir('rel131'), 'c.json');
      const r = await fetchReleases(cache);
      assert.equal(r.error, undefined, JSON.stringify(r).slice(0, 400));
      assert.deepEqual(r.releases.map(x => x.tag), ['v1.3.1', 'v1.3.1-rc.4', 'v1.3.0']);
      for (const vendor of ['NVIDIA', 'AMD', 'Intel']) {
        const pick = pickFull(r.releases, vendor, false);
        assert.equal(pick?.release.tag, 'v1.3.1', `${vendor}: estável mais recente é a 1.3.1 do github.com`);
        assert.ok(pick.asset.url.includes('github.com/larpcity/larp/'), `${vendor}: download pela fonte que tem a release`);
      }
      const rc4 = r.releases.filter(x => x.tag === 'v1.3.1-rc.4');
      assert.equal(rc4.length, 1, 'tag igual nas duas fontes conta uma vez');
      assert.ok(rc4[0].assets[0].url.includes('github.com/larpcity/larp/'), 'o github.com vence na URL da tag repetida');
      assert.equal(rc4[0].assets[0].sha256, 'e'.repeat(64), 'sha256 publicado pelo github.com');
      fs.rmSync(path.dirname(cache), { recursive: true, force: true });
    } finally {
      forgeServer.close();
      ghServer.close();
      for (const [key, val] of [['VICE_STATION_LARP_API', saved.api], ['VICE_STATION_LARP_FORGE', saved.forge], ['VICE_STATION_VODKA_FORGE', saved.vodka]]) {
        if (val === undefined) delete process.env[key];
        else process.env[key] = val;
      }
    }
  });

  test('Vodka Continued: site principal e reserva unidos, para NVIDIA e AMD; a lista salva do VODKA antigo some', async () => {
    const forgeVodka = [
      {
        tag_name: 'vodka-continued-1.1.2', name: 'Vodka Continued 1.1.2', draft: false, prerelease: false, published_at: '2026-12-23T03:38:38Z',
        html_url: 'https://git.gtahub.st/ClemEsBot1/vodka-continued/releases/tag/vodka-continued-1.1.2', body: '',
        assets: [
          { name: 'VODKA-Setup.exe', size: 10, browser_download_url: 'https://git.gtahub.st/ClemEsBot1/vodka-continued/releases/download/vodka-continued-1.1.2/VODKA-Setup.exe' },
          { name: 'vodka-linux-x86_64.tar.gz', size: 10, browser_download_url: 'https://git.gtahub.st/ClemEsBot1/vodka-continued/releases/download/vodka-continued-1.1.2/vodka-linux-x86_64.tar.gz' },
          { name: 'vodka-continued-win64.zip', size: 10, browser_download_url: 'https://git.gtahub.st/ClemEsBot1/vodka-continued/releases/download/vodka-continued-1.1.2/vodka-continued-win64.zip' },
          { name: 'SHA256SUMS.txt', size: 99, browser_download_url: 'x' },
        ],
      },
    ];
    // Na reserva: a mesma release e uma mais antiga; um teste nativo e uma release sem o zip não aparecem.
    const mirrorList = [
      { ...forgeVodka[0], html_url: 'https://codefloe.com/ClemEsBot1/vodka-continued/releases/tag/vodka-continued-1.1.2', assets: [] },
      { ...forgeVodka[0], tag_name: 'vodka-continued-1.1.1', name: '1.1.1', published_at: '2026-12-20T00:00:00Z', html_url: 'https://codefloe.com/ClemEsBot1/vodka-continued/releases/tag/vodka-continued-1.1.1', assets: [{ name: 'vodka-continued-win64.zip', size: 10, browser_download_url: 'https://codefloe.com/z' }] },
      { ...forgeVodka[0], tag_name: 'native-renderer-test-3', html_url: 'https://codefloe.com/ClemEsBot1/vodka-continued/releases/tag/native-renderer-test-3', assets: [{ name: 'vodka-continued-native-test-3.zip', size: 10, browser_download_url: 'https://codefloe.com/n' }] },
    ];
    let down = false;
    let mainDown = false;
    const server = http.createServer((req, res) => {
      if (down) return res.writeHead(502).end();
      const mirror = req.url.startsWith('/mirror/');
      if (!mirror && mainDown) return res.writeHead(502).end();
      const url = req.url.split('?')[0].replace(/^\/mirror/, '');
      if (url === '/api/v1/repos/ClemEsBot1/vodka-continued/releases') return res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(mirror ? mirrorList : forgeVodka));
      if (url.endsWith('/SHA256SUMS.txt')) return res.writeHead(200, { 'Content-Type': 'text/plain' }).end(`${'b'.repeat(64)} *vodka-continued-win64.zip\n${'c'.repeat(64)} *VODKA-Setup.exe\n`);
      return res.writeHead(404).end();
    });
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    forgeVodka[0].assets[3].browser_download_url = `http://127.0.0.1:${server.address().port}/ClemEsBot1/vodka-continued/releases/download/vodka-continued-1.1.2/SHA256SUMS.txt`;
    const saved = { ...process.env };
    Object.assign(process.env, {
      VICE_STATION_LARP_API: 'http://127.0.0.1:9',
      VICE_STATION_LARP_FORGE: 'http://127.0.0.1:9',
      VICE_STATION_VODKA_FORGE: `http://127.0.0.1:${server.address().port}`,
      VICE_STATION_VODKA_MIRROR: `http://127.0.0.1:${server.address().port}/mirror`,
    });
    try {
      const cache = path.join(tempDir('relvodka'), 'c.json');
      // Lista salva pela 3.6.1: releases do VODKA antigo e do fork VGLALALA/vodka-rdna.
      fs.writeFileSync(cache, JSON.stringify({
        releases: [
          { tag: 'v0.8.1', name: 'old', prerelease: false, publishedAt: '2026-12-19T00:00:00Z', body: '', htmlUrl: 'https://git.vodka.build/skuza/vodka/releases/tag/v0.8.1', port: 'vodka', assets: [] },
          { tag: 'v1.4.1', name: 'old rdna', prerelease: false, publishedAt: '2026-12-18T00:00:00Z', body: '', htmlUrl: 'https://github.com/VGLALALA/vodka-rdna/releases/tag/v1.4.1', port: 'vodka-rdna', assets: [] },
        ],
        fetchedAt: null,
      }));
      const r = await fetchReleases(cache);
      assert.equal(r.vodkaError, undefined, JSON.stringify(r).slice(0, 400));
      assert.equal(r.vodkaRdnaError, undefined);
      const nv = pickFull(r.releases, 'NVIDIA', false, 'vodka');
      const amd = pickFull(r.releases, 'AMD', false, 'vodka-rdna');
      assert.equal(nv?.release.tag, 'v1.1.2');
      assert.equal(amd?.release.tag, 'v1.1.2', 'o Vodka AMD usa a mesma release');
      for (const pick of [nv, amd]) {
        assert.equal(pick.asset.name, 'vodka-continued-win64.zip', 'só o zip do Windows (nem Setup.exe, nem Linux)');
        assert.ok(pick.asset.url.startsWith('https://git.gtahub.st/ClemEsBot1/vodka-continued/'));
        assert.equal(pick.asset.sha256, 'b'.repeat(64), 'sha256 do SHA256SUMS.txt');
      }
      assert.equal(amd.asset.variant, 'AMD');
      assert.ok(!r.releases.some(x => /github\.com|vodka\.build/.test(x.htmlUrl) && x.port.startsWith('vodka')), 'nada das fontes antigas');

      const tags = x => x.releases.filter(y => y.port === 'vodka').map(y => [y.tag, y.htmlUrl.split('/')[2]]);
      assert.deepEqual(tags(r), [['v1.1.2', 'git.gtahub.st'], ['v1.1.1', 'codefloe.com']], 'a mesma tag vem do site principal; a que só a reserva tem entra');
      mainDown = true;
      const viaMirror = await fetchReleases(cache);
      assert.equal(viaMirror.vodkaError, undefined, 'a reserva responde sozinha');
      assert.ok(tags(viaMirror).some(([tag]) => tag === 'v1.1.1'));
      mainDown = false;
      await fetchReleases(cache);

      // Fora do ar: vale a lista salva do Vodka Continued, mas nunca a do VODKA antigo.
      down = true;
      const off = await fetchReleases(cache);
      assert.ok(off.vodkaError);
      assert.deepEqual(off.releases.filter(x => x.port === 'vodka' || x.port === 'vodka-rdna').map(x => `${x.port}@${x.tag}`).sort(), ['vodka-rdna@v1.1.1', 'vodka-rdna@v1.1.2', 'vodka@v1.1.1', 'vodka@v1.1.2']);
      fs.rmSync(path.dirname(cache), { recursive: true, force: true });
    } finally {
      server.close();
      for (const k of ['VICE_STATION_LARP_API', 'VICE_STATION_LARP_FORGE', 'VICE_STATION_VODKA_FORGE', 'VICE_STATION_VODKA_MIRROR']) {
        if (saved[k] === undefined) delete process.env[k];
        else process.env[k] = saved[k];
      }
    }
  });
});
