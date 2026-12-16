// Download com novas tentativas, retomada e mensagem que diz qual servidor falhou (electron/net-download.ts).
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { after, before, beforeEach, describe, test } from 'node:test';
import { cleanup, ROOT, tempDir } from './_helpers.mjs';

const { fetchToFile } = createRequire(import.meta.url)(path.join(ROOT, 'build/electron/net-download.js'));
const DATA = randomBytes(600000);
let server;
let base;
let calls;
let handler;

before(async () => {
  server = http.createServer((req, res) => {
    calls.push(req.headers.range ?? null);
    handler(req, res, calls.length);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
beforeEach(() => (calls = []));
after(async () => {
  server.closeAllConnections();
  server.close();
  await cleanup();
});

const run = (url, file, extra = {}) => fetchToFile(url, file, { signal: new AbortController().signal, retryMs: 5, ...extra });
const target = () => path.join(tempDir('net'), 'f.zip');
/** Manda só o começo e derruba a conexão. */
const drop = (res, body, bytes, status = 200, headers = {}) => {
  res.writeHead(status, { 'Content-Length': body.length, ...headers });
  res.write(body.subarray(0, bytes), () => setTimeout(() => res.destroy(), 30));
};

describe('download com rede ruim', { timeout: 60000 }, () => {
  test('conexão recusada e queda no meio: tenta de novo e continua de onde parou, sem tocar na parte anterior', async () => {
    handler = (req, res, n) => {
      if (n === 1) return req.socket.destroy();
      if (n === 2) return drop(res, DATA, 200000);
      const from = Number(/bytes=(\d+)-/.exec(req.headers.range)?.[1] ?? 0);
      const rest = DATA.subarray(from);
      res.writeHead(from ? 206 : 200, { 'Content-Length': rest.length, ...(from ? { 'Content-Range': `bytes ${from}-${DATA.length - 1}/${DATA.length}` } : {}) }).end(rest);
    };
    const file = target();
    fs.writeFileSync(file, 'parte1');
    const progress = [];
    assert.equal(await run(`${base}/f`, file, { append: true, onProgress: (n, t) => progress.push([n, t]) }), DATA.length);
    assert.deepEqual(fs.readFileSync(file), Buffer.concat([Buffer.from('parte1'), DATA]));
    assert.match(calls[2], /^bytes=[1-9]\d*-$/);
    assert.deepEqual(progress.at(-1), [DATA.length, DATA.length]);
  });

  test('servidor sem retomada: recomeça o arquivo, sem duplicar bytes', async () => {
    handler = (req, res, n) => (n === 1 ? drop(res, DATA, 200000) : res.writeHead(200, { 'Content-Length': DATA.length }).end(DATA));
    const file = target();
    await run(`${base}/f`, file);
    assert.deepEqual(fs.readFileSync(file), DATA);
  });

  test('503 passa com nova tentativa; 404 falha na hora', async () => {
    handler = (req, res, n) => (n < 3 ? res.writeHead(503).end() : res.end(DATA));
    const file = target();
    assert.equal(await run(`${base}/f`, file), DATA.length);
    calls = [];
    handler = (req, res) => res.writeHead(404).end();
    await assert.rejects(run(`${base}/f`, file), /404/);
    assert.equal(calls.length, 1);
  });

  test('redirecionado para um servidor que não responde: a mensagem diz qual e por quê, nunca "fetch failed"', async () => {
    const dead = await new Promise(r => {
      const s = http.createServer().listen(0, '127.0.0.1', () => {
        const { port } = s.address();
        s.close(() => r(`127.0.0.1:${port}`));
      });
    });
    handler = (req, res) => res.writeHead(302, { Location: `http://${dead}/f` }).end();
    await assert.rejects(run(`${base}/f`, target()), e => e.message.includes(dead) && /ECONNREFUSED/.test(e.message) && !/fetch failed/.test(e.message));
  });

  test('alterna as redes: se a primeira não conecta, a segunda baixa', async () => {
    handler = (req, res) => res.end(DATA);
    const used = [];
    const fetchers = [async () => { used.push('node'); throw new TypeError('fetch failed', { cause: { code: 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' } }); }, (u, i) => { used.push('chromium'); return fetch(u, i); }];
    assert.equal(await run(`${base}/f`, target(), { fetchers }), DATA.length);
    assert.deepEqual(used, ['node', 'chromium']);
  });

  test('cancelar durante a espera para na hora', async () => {
    handler = req => req.socket.destroy();
    const c = new AbortController();
    setTimeout(() => c.abort(), 100);
    const t = Date.now();
    await assert.rejects(run(`${base}/f`, target(), { signal: c.signal, retryMs: 8000 }), { name: 'AbortError' });
    assert.ok(Date.now() - t < 3000);
  });
});
