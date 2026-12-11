// Mapa interativo: validação do pacote, progresso, armazenamento e o servidor da segunda tela (celular).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, test } from 'node:test';
import { createRequire } from 'node:module';
import { cleanup, makeMapPack, makeMapPackZip, ROOT, tempDir } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const { validatePack, applyAction, progressCounts, emptyProgress, cleanProgress, localText, indexRegions, regionAt, iconInk } = require(path.join(ROOT, 'build/shared/map.js'));
const { MapStore } = require(path.join(ROOT, 'build/electron/map-store.js'));
const { SecondScreen, lanAddresses } = require(path.join(ROOT, 'build/electron/second-screen.js'));

after(cleanup);

const basePack = () => JSON.parse(fs.readFileSync(path.join(makeMapPackDir(), 'map.json'), 'utf8'));
function makeMapPackDir() {
  const dir = tempDir('mappack');
  makeMapPack(dir);
  return dir;
}

test('validatePack aceita um pacote certo e recusa os quebrados', () => {
  const pack = basePack();
  assert.equal(validatePack(pack).markers.length, 3);
  const bad = [
    { ...pack, format: 2 },
    { ...pack, id: 'Tem Espaço' },
    { ...pack, image: { ...pack.image, file: '../x.png' } },
    { ...pack, categories: [{ id: 'a', name: 'A', color: 'red' }] },
    { ...pack, markers: [{ ...pack.markers[0], category: 'nope' }] },
    { ...pack, markers: [pack.markers[0], pack.markers[0]] },
    { ...pack, markers: [{ ...pack.markers[0], x: 5000 }] },
  ];
  for (const b of bad) assert.throws(() => validatePack(b));
  assert.equal(localText({ en: 'Map', 'pt-BR': 'Mapa' }, 'pt-BR'), 'Mapa');
  assert.equal(localText({ en: 'Map', 'pt-BR': 'Mapa' }, 'ja'), 'Map');
});

test('ícones e regiões: validação, região do ponto (com buraco) e cor do ícone', () => {
  const base = {
    format: 1,
    id: 'p',
    name: 'P',
    image: { file: 'map.png', width: 1000, height: 800 },
    categories: [{ id: 'a', name: 'A', color: '#ffd166', icon: ['M20 6 9 17l-5-5', 'M4 4h2'] }],
    markers: [],
    regions: [{ id: 'west', name: 'West', rings: [[[0, 0], [500, 0], [500, 800], [0, 800]], [[300, 600], [400, 600], [400, 700], [300, 700]]] }],
  };
  const pack = validatePack(base);
  assert.deepEqual(pack.categories[0].icon, ['M20 6 9 17l-5-5', 'M4 4h2']);
  const idx = indexRegions(pack.regions);
  assert.equal(regionAt(idx, 100, 100)?.id, 'west');
  assert.equal(regionAt(idx, 350, 650), null, 'buraco');
  assert.equal(regionAt(idx, 800, 100), null, 'fora');
  // Ícone só com comandos de caminho: nada de marcação, script ou link.
  for (const bad of [['<script>'], ['M0 0" onload="x'], ['url(#x)'], [], 'M0 0'])
    assert.throws(() => validatePack({ ...base, categories: [{ ...base.categories[0], icon: bad }] }), /icon/);
  assert.throws(() => validatePack({ ...base, regions: [{ id: 'r', name: 'R', rings: [[[0, 0], [2000, 0], [0, 10]]] }] }), /outside/);
  assert.throws(() => validatePack({ ...base, regions: [{ id: 'r', name: 'R', rings: [[[0, 0], [1, 1]]] }] }), /3 points/);
  assert.throws(() => validatePack({ ...base, regions: [base.regions[0], base.regions[0]] }), /repeated/);
  // Contraste do ícone: preto em cor clara, branco em escura.
  assert.equal(iconInk('#ffd166'), '#111111');
  assert.equal(iconInk('#283593'), '#ffffff');
  // Sem regiões nem ícones continua válido.
  const plain = validatePack({ ...base, regions: undefined, categories: [{ id: 'a', name: 'A', color: '#000000' }] });
  assert.equal(plain.regions, undefined);
  assert.equal(plain.categories[0].icon, undefined);
});

test('ações: feito, nota, marcador próprio; contagem por categoria', () => {
  const pack = validatePack(basePack());
  let p = emptyProgress();
  p = applyAction(pack, p, { type: 'done', id: 'm1', done: true });
  p = applyAction(pack, p, { type: 'note', id: 'm2', text: '  perto da ponte  ' });
  p = applyAction(pack, p, { type: 'add-custom', name: 'Meu lugar', x: 10, y: 20 });
  const c = progressCounts(pack, p);
  assert.deepEqual(c.all, { done: 1, total: 3 });
  assert.deepEqual(c.stunt, { done: 1, total: 2 });
  assert.equal(c.custom.total, 1);
  assert.equal(p.notes.m2, 'perto da ponte');
  const custom = p.custom[0].id;
  p = applyAction(pack, p, { type: 'done', id: custom, done: true });
  p = applyAction(pack, p, { type: 'remove-custom', id: custom });
  assert.equal(p.custom.length, 0);
  assert.equal(p.done[custom], undefined, 'apagar o marcador apaga o "feito" dele');
  assert.throws(() => applyAction(pack, p, { type: 'done', id: 'nao-existe', done: true }));
  assert.throws(() => applyAction(pack, p, { type: 'add-custom', name: ' ', x: 1, y: 1 }));
  assert.throws(() => applyAction(pack, p, { type: 'remove-custom', id: 'm1' }));
  // Progresso lido do disco é limpo: lixo some.
  assert.deepEqual(cleanProgress({ done: { m1: 'x', 5: 1 }, notes: 'a', custom: [{}] }).custom, []);
});

test('MapStore: importa .zip, grava o progresso e troca o pacote', async () => {
  const userData = tempDir('mapstore');
  const zip = path.join(tempDir('mapzip'), 'pack.zip');
  makeMapPackZip(zip);
  const store = new MapStore({ userData, bundledDir: path.join(userData, 'nada'), invalidMessage: d => `inválido: ${d}` });
  assert.equal(store.state().pack, null);
  let events = 0;
  store.onChange(() => events++);
  const s = await store.importPack(zip);
  assert.equal(s.source, 'user');
  assert.equal(s.pack.markers.length, 3);
  assert.ok(fs.existsSync(store.imagePath()));
  store.apply({ type: 'done', id: 'm3', done: true });
  const saved = JSON.parse(fs.readFileSync(path.join(userData, 'map-progress.json'), 'utf8'));
  assert.ok(saved.packs['test-map'].done.m3);
  assert.equal(events, 2);
  // Pacote ruim não substitui o bom.
  const broken = tempDir('mapbroken');
  fs.writeFileSync(path.join(broken, 'map.json'), '{"format":1}');
  await assert.rejects(store.importPack(broken), /^Error: inválido: /);
  assert.equal(store.state().pack.id, 'test-map');
  // Sem a imagem: recusa.
  const noImage = tempDir('mapnoimg');
  makeMapPack(noImage);
  fs.rmSync(path.join(noImage, 'map.png'));
  await assert.rejects(store.importPack(noImage), /map\.png/);
  // Remover volta a "sem mapa", mas o progresso fica guardado para quando o pacote voltar.
  assert.equal(store.removeUserPack().pack, null);
  await store.importPack(zip);
  assert.ok(store.state().progress.done.m3);
});

function request(port, method, p, { body, type } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: p, headers: type ? { 'Content-Type': type } : {} }, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

test('mapa do app x importado: cópia velha do mesmo mapa cede para o do app; outro mapa importado vale', () => {
  const userData = tempDir('prio');
  const bundledDir = tempDir('prio-bundled');
  makeMapPack(bundledDir, { id: 'leonida', markers: 5 });
  // Importado antes da 2.5: o mesmo mapa (mesmo id), versão velha.
  makeMapPack(path.join(userData, 'map', 'pack'), { id: 'leonida', markers: 2 });
  let store = new MapStore({ userData, bundledDir });
  assert.equal(store.state().source, 'bundled');
  assert.equal(store.state().pack.markers.length, 5);
  assert.equal(store.imagePath(), path.join(bundledDir, 'map.png'));
  // Outro mapa importado continua tendo prioridade.
  fs.rmSync(path.join(userData, 'map', 'pack'), { recursive: true });
  makeMapPack(path.join(userData, 'map', 'pack'), { id: 'outro', markers: 2 });
  store = new MapStore({ userData, bundledDir });
  assert.equal(store.state().source, 'user');
  assert.equal(store.state().pack.id, 'outro');
  // Sem mapa no app: o importado, mesmo com o id do mapa do app.
  store = new MapStore({ userData, bundledDir: path.join(userData, 'nada') });
  assert.equal(store.state().source, 'user');
});

test('segunda tela: página, estado, imagem, ações por JSON e eventos ao vivo', async () => {
  const userData = tempDir('second');
  const packDir = tempDir('secondpack');
  makeMapPack(packDir);
  const store = new MapStore({ userData, bundledDir: packDir });
  const staticDir = tempDir('secondstatic');
  fs.mkdirSync(path.join(staticDir, 'assets'));
  fs.writeFileSync(path.join(staticDir, 'second.html'), '<!doctype html><p>second</p>');
  fs.writeFileSync(path.join(staticDir, 'index.html'), '<!doctype html><p>app</p>');
  fs.writeFileSync(path.join(staticDir, 'assets', 'a.js'), 'console.log(1)');
  fs.writeFileSync(path.join(path.dirname(staticDir), 'segredo.txt'), 'x');
  const server = new SecondScreen({ store, staticDir, locale: () => 'pt-BR', ports: [0], host: '127.0.0.1' });
  const st = await server.start();
  assert.equal(st.running, true);
  const port = st.port;
  try {
    const home = await request(port, 'GET', '/');
    assert.equal(home.status, 200);
    assert.match(home.body, /second/);
    assert.match(home.headers['content-security-policy'], /connect-src 'self'/);
    assert.equal((await request(port, 'GET', '/assets/a.js')).status, 200);
    // Só a página da segunda tela e seus arquivos: nada do app nem fora da pasta.
    for (const p of ['/index.html', '/../segredo.txt', '/%2e%2e/segredo.txt', '/assets/../index.html', '/map.json']) assert.equal((await request(port, 'GET', p)).status, 404, p);
    const state = JSON.parse((await request(port, 'GET', '/api/state')).body);
    assert.equal(state.locale, 'pt-BR');
    assert.equal(state.state.pack.id, 'test-map');
    const img = await request(port, 'GET', '/api/image');
    assert.equal(img.status, 200);
    assert.equal(img.headers['content-type'], 'image/png');

    // Eventos: o primeiro chega na conexão; o segundo quando algo muda.
    const events = [];
    const sse = await new Promise(resolve => {
      const req = http.get({ host: '127.0.0.1', port, path: '/api/events' }, res => {
        res.setEncoding('utf8');
        res.on('data', d => events.push(d));
        resolve(req);
      });
    });
    await new Promise(r => setTimeout(r, 100));
    assert.equal(server.state().clients, 1);

    // Formulário de outro site (não JSON) é recusado; ação sem suporte também.
    assert.equal((await request(port, 'POST', '/api/action', { body: 'type=done&id=m1&done=true', type: 'application/x-www-form-urlencoded' })).status, 415);
    assert.equal((await request(port, 'POST', '/api/action', { body: JSON.stringify({ type: 'remove-custom', id: 'x' }), type: 'application/json' })).status, 400);
    assert.equal((await request(port, 'POST', '/api/action', { body: 'x'.repeat(20000), type: 'application/json' })).status, 413);
    const ok = await request(port, 'POST', '/api/action', { body: JSON.stringify({ type: 'done', id: 'm1', done: true }), type: 'application/json' });
    assert.equal(ok.status, 200);
    assert.ok(JSON.parse(ok.body).progress.done.m1);
    assert.ok(store.progress().done.m1, 'gravado no PC');
    await new Promise(r => setTimeout(r, 100));
    const all = events.join('');
    assert.equal((all.match(/event: state/g) ?? []).length, 2);
    assert.match(all, /"m1":"/);
    sse.destroy();
  } finally {
    const stopped = await server.stop();
    assert.equal(stopped.running, false);
  }
});

test('lanAddresses: só IPv4 da rede local, rede doméstica primeiro, sem adaptadores virtuais', () => {
  const nets = {
    'vEthernet (WSL)': [{ family: 'IPv4', internal: false, address: '172.20.0.1' }],
    Ethernet: [{ family: 'IPv4', internal: false, address: '10.0.0.5' }],
    'Wi-Fi': [
      { family: 'IPv6', internal: false, address: 'fe80::1' },
      { family: 'IPv4', internal: false, address: '192.168.1.20' },
    ],
    Loopback: [{ family: 'IPv4', internal: true, address: '127.0.0.1' }],
    Outro: [{ family: 'IPv4', internal: false, address: '169.254.3.3' }],
  };
  assert.deepEqual(lanAddresses(nets), ['192.168.1.20', '10.0.0.5']);
});
