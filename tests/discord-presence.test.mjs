// Status do Discord: um pipe local faz o papel do Discord e confere o handshake, o SET_ACTIVITY e a limpeza.
import assert from 'node:assert/strict';
import net from 'node:net';
import path from 'node:path';
import { createRequire } from 'node:module';
import { describe, test } from 'node:test';
import { ROOT } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const { encodeFrame, decodeFrames, buildActivity, startDiscordPresence } = require(path.join(ROOT, 'build/electron/discord-presence.js'));

const wait = (cond, ms = 5000) =>
  new Promise((resolve, reject) => {
    const t0 = Date.now();
    const tick = () => (cond() ? resolve() : Date.now() - t0 > ms ? reject(new Error('tempo esgotado')) : setTimeout(tick, 20));
    tick();
  });

function fakeDiscord(pipe) {
  const got = [];
  const server = net.createServer(sock => {
    let buf = Buffer.alloc(0);
    sock.on('data', chunk => {
      const { frames, rest } = decodeFrames(Buffer.concat([buf, chunk]));
      buf = rest;
      for (const f of frames) {
        got.push(f);
        if (f.op === 0) sock.write(encodeFrame(1, { cmd: 'DISPATCH', evt: 'READY', data: { v: 1 } }));
      }
    });
    sock.on('error', () => undefined);
  });
  return new Promise(resolve => server.listen(pipe, () => resolve({ server, got })));
}

describe('status do Discord', () => {
  test('quadros: codifica e decodifica, inclusive em pedaços', () => {
    const a = encodeFrame(1, { x: 'ç' });
    const b = encodeFrame(3, { y: 2 });
    const all = Buffer.concat([a, b]);
    const first = decodeFrames(all.subarray(0, a.length + 3));
    assert.deepEqual(first.frames, [{ op: 1, data: { x: 'ç' } }]);
    const second = decodeFrames(Buffer.concat([first.rest, all.subarray(a.length + 3)]));
    assert.deepEqual(second.frames, [{ op: 3, data: { y: 2 } }]);
    assert.equal(second.rest.length, 0);
  });

  test('atividade: "Jogando", com contador e textos', () => {
    const act = buildActivity({ startedAt: '2026-12-10T12:00:00.000Z', details: '3 de 55 conquistas', largeText: 'Jogando pelo VIceStation' });
    assert.equal(act.type, 0);
    assert.equal(act.details, '3 de 55 conquistas');
    assert.deepEqual(act.timestamps, { start: Date.parse('2026-12-10T12:00:00.000Z') });
    assert.equal(act.assets.large_text, 'Jogando pelo VIceStation');
    assert.equal(buildActivity({ startedAt: null, details: 'x', largeText: 'y' }).timestamps, undefined);
  });

  test('conecta ao Discord, mostra o status e limpa ao fechar o jogo', async () => {
    const pipe = `\\\\?\\pipe\\vicestation-test-discord-${process.pid}`;
    process.env.VICE_STATION_DISCORD_PIPE = pipe;
    const { server, got } = await fakeDiscord(pipe);
    const p = startDiscordPresence({ appId: '123456789012345678', retryMs: 100 });
    try {
      p.set({ startedAt: new Date().toISOString(), details: '0 de 55 conquistas', largeText: 'Jogando pelo VIceStation' });
      await wait(() => got.some(f => f.data?.cmd === 'SET_ACTIVITY'));
      assert.deepEqual(got[0], { op: 0, data: { v: 1, client_id: '123456789012345678' } });
      const set = got.find(f => f.data?.cmd === 'SET_ACTIVITY');
      assert.equal(set.data.args.pid, process.pid);
      assert.equal(set.data.args.activity.details, '0 de 55 conquistas');
      p.set(null);
      await wait(() => got.filter(f => f.data?.cmd === 'SET_ACTIVITY').length === 2);
      assert.equal(got.at(-1).data.args.activity, undefined);
    } finally {
      p.stop();
      delete process.env.VICE_STATION_DISCORD_PIPE;
      await new Promise(r => setTimeout(r, 300));
      server.close();
    }
  });

  test('sem Discord aberto e sem ID: não quebra', async () => {
    process.env.VICE_STATION_DISCORD_PIPE = `\\\\?\\pipe\\vicestation-test-nada-${process.pid}`;
    const a = startDiscordPresence({ appId: '1', retryMs: 50 });
    a.set({ startedAt: null, details: 'x', largeText: 'y' });
    const b = startDiscordPresence({ appId: '' });
    b.set({ startedAt: null, details: 'x', largeText: 'y' });
    await new Promise(r => setTimeout(r, 300));
    assert.equal(a.ready, false);
    assert.equal(b.ready, false);
    a.stop();
    b.stop();
    delete process.env.VICE_STATION_DISCORD_PIPE;
  });
});
