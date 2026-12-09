/**
 * Download e instalação do LARP City de ponta a ponta, com um servidor local no lugar da API do GitHub
 * (VICE_STATION_LARP_API). Cobre: build certa pela GPU, pasta escolhida, migração de saves,
 * builds de teste, download corrompido e funcionamento offline.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { cleanup, launch, makeFakeLarp, makeFakeLarpZip, navigate, readSettings, safeClose, sha256, tempDir } from './_helpers.mjs';

let server;
let base;
let corrupt = false;
let offline = false;
const files = new Map();

function asset(name, buf, digestOverride) {
  files.set(name, buf);
  return { name, size: buf.length, browser_download_url: `${base}/dl/${encodeURIComponent(name)}`, digest: `sha256:${digestOverride ?? sha256(buf)}` };
}

before(async () => {
  server = http.createServer((req, res) => {
    if (offline) {
      res.writeHead(503).end();
      return;
    }
    if (req.url.startsWith('/releases')) {
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(releases()));
      return;
    }
    const m = /^\/dl\/(.+)$/.exec(req.url);
    const buf = m && files.get(decodeURIComponent(m[1]));
    if (!buf) {
      res.writeHead(404).end();
      return;
    }
    const body = corrupt ? Buffer.concat([buf, Buffer.from('x')]) : buf;
    res.writeHead(200, { 'Content-Length': body.length, 'Content-Type': 'application/zip' }).end(body);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
  const z = tempDir('zips');
  const amd999 = makeFakeLarpZip(path.join(z, 'a.zip'), { vendor: 'AMD', version: '9.9.9-amd' });
  const nv999 = makeFakeLarpZip(path.join(z, 'n.zip'), { vendor: 'NVIDIA', version: '9.9.9' });
  const amdRc = makeFakeLarpZip(path.join(z, 'r.zip'), { vendor: 'AMD', version: '10.0.0-amd-rc.1' });
  const amdUpd = makeFakeLarpZip(path.join(z, 'u.zip'), { vendor: 'AMD', version: '9.9.9-amd', kind: 'UPDATE' });
  releasesData = [
    {
      tag_name: 'v10.0.0-amd-rc.1', name: 'LarpCity v10.0.0-amd-rc.1 - Windows AMD [Test]', draft: false, prerelease: true,
      published_at: '2026-12-08T10:00:00Z', html_url: 'https://github.com/larpcity/larp/releases/tag/v10.0.0-amd-rc.1', body: 'Build de teste',
      assets: [asset('larp-v10.0.0-amd-rc.1-windows-amd-FULL.zip', amdRc)],
    },
    {
      tag_name: 'v9.9.9', name: 'LarpCity v9.9.9 - NVIDIA, AMD', draft: false, prerelease: false,
      published_at: '2026-12-01T10:00:00Z', html_url: 'https://github.com/larpcity/larp/releases/tag/v9.9.9', body: '## Novidades\n- Correções de teste',
      assets: [asset('larp-v9.9.9-windows-FULL.zip', nv999), asset('larp-v9.9.9-amd-windows-amd-FULL.zip', amd999), asset('larp-v9.9.9-amd-windows-amd-UPDATE.zip', amdUpd)],
    },
  ];
});
let releasesData = [];
const releases = () => releasesData;

after(async () => {
  await cleanup();
  server?.close();
});

/** Configuração pronta (onboarding concluído) com GPU AMD fixa, para o teste não depender da máquina. */
function prepared(name) {
  const dir = tempDir(name);
  const game = tempDir('game');
  fs.writeFileSync(path.join(game, 'Game_Scarlett_Master.exe'), Buffer.alloc(4096, 1));
  fs.writeFileSync(
    path.join(dir, 'settings.json'),
    JSON.stringify({
      schemaVersion: 1, language: 'pt-BR', languageChosen: true, themeMode: 'dark', legacyImported: true,
      gameExePath: path.join(game, 'Game_Scarlett_Master.exe'), larpDir: null, profile: 'series-x',
      onboarding: { completed: true, completedAt: '2026-12-09T00:00:00Z', appVersion: '0.2.9' },
      systemInfo: {
        os: 'Windows 11', osName: 'Windows 11', osVersion: '24H2', osBuild: '26100', arch: '64 bits', cpu: 'CPU', cpuName: 'CPU',
        physicalCores: 8, logicalCores: 16, ram: '32 GB', ramGB: 32, gpu: 'AMD Radeon Teste',
        gpuDetails: [{ name: 'AMD Radeon Teste', vendor: 'AMD', vramGB: 16, vramSource: 'registry', driver: '1', deviceId: 'PCI\\VEN_1002' }],
        detectedAt: '2026-12-09T00:00:00Z',
      },
    }),
  );
  return dir;
}

describe('Instalação do LARP City', { timeout: 240000 }, () => {
  const userData = prepared('install');
  const parent = tempDir('destino');
  const env = () => ({ VICE_STATION_LARP_API: base, VICE_STATION_TEST_PICK_INSTALL_DIR: parent });

  test('baixa a build FULL estável certa para a GPU (AMD) na pasta escolhida', { timeout: 90000 }, async () => {
    const { app, page, errors } = await launch(userData, env());
    try {
      await navigate(page, 'updates', 'Atualizações');
      await page.waitForSelector('[data-testid="latest-version"]:has-text("v9.9.9")');
      assert.match(await page.locator('[data-testid="update-status"]').innerText(), /Não instalado/);
      await page.click('[data-testid="choose-install-dir"]');
      await page.waitForSelector('[data-testid="start-install"]:not([disabled])');
      await page.click('[data-testid="start-install"]');
      await page.waitForSelector('[data-testid="install-result"]', { timeout: 60000 });
      assert.match(await page.locator('[data-testid="install-result"]').innerText(), /instalado em/);
      await page.waitForSelector('[data-testid="installed-version"]:has-text("v9.9.9-amd")');
      assert.match(await page.locator('[data-testid="update-status"]').innerText(), /versão mais recente/);
      // Em dia: o botão principal procura atualizações; reinstalar fica como opção secundária.
      assert.equal(await page.locator('[data-testid="start-install"]').count(), 0);
      await page.click('[data-testid="check-larp-update"]');
      await page.waitForSelector('[data-testid="check-result"]:has-text("Nenhuma versão nova")');
      await page.waitForSelector('[data-testid="last-check"]');
      await page.waitForSelector('[data-testid="reinstall"]');
      // A pasta das próximas atualizações aparece e é a própria instalação atual.
      assert.equal(await page.locator('[data-testid="install-dir-line"] strong').innerText(), path.join(parent, 'Larp AMD'));
      await page.waitForSelector('[data-testid="auto-update-larp"]:checked');
      await page.click('[data-testid="reinstall"]');
      await page.waitForSelector('[data-testid="install-dir-hint"]:has-text("entra na pasta atual")');
      assert.equal(await page.locator('[data-testid="start-install"]').isDisabled(), false, 'instalar sem escolher pasta');
      assert.match(await page.locator('[data-testid="choose-install-dir"]').innerText(), /Mudar local/);

      const installed = path.join(parent, 'Larp AMD');
      assert.equal(readSettings(userData).larpDir, installed);
      assert.match(fs.readFileSync(path.join(installed, 'BUILD.txt'), 'utf8'), /Windows AMD \(FULL\)/);
      assert.deepEqual(fs.readdirSync(parent), ['Larp AMD'], 'pasta fixa por fabricante, sem temporários');
      assert.deepEqual(errors, [], `erros no console: ${errors.join('\n')}`);
    } finally {
      await safeClose(app);
    }
  });

  test('builds de teste: atualiza para a rc em "Larp AMD" sem perguntar a pasta, trazendo os saves e guardando a anterior', { timeout: 90000 }, async () => {
    const old = path.join(parent, 'Larp AMD');
    fs.mkdirSync(path.join(old, 'data'), { recursive: true });
    fs.writeFileSync(path.join(old, 'data', 'save.sav'), 'meu save');
    fs.writeFileSync(path.join(old, 'options.ini'), fs.readFileSync(path.join(old, 'options.ini'), 'utf8').replace('frame_rate = 60', 'frame_rate = 40'));
    const { app, page } = await launch(userData, env());
    try {
      await navigate(page, 'updates', 'Atualizações');
      await page.waitForSelector('[data-testid="latest-version"]:has-text("v9.9.9")');
      // O estado da caixa vem das configurações salvas: espera o efeito do clique, não a caixa em si.
      await page.click('[data-testid="include-prereleases"]');
      await page.waitForSelector('[data-testid="latest-version"]:has-text("v10.0.0-amd-rc.1")');
      assert.match(await page.locator('[data-testid="update-status"]').innerText(), /Nova versão disponível/);
      // Atualizar não pergunta a pasta: já vem a da instalação atual.
      await page.waitForSelector('[data-testid="start-install"]:not([disabled])');
      assert.match(await page.locator('[data-testid="install-dir-hint"]').innerText(), new RegExp(parent.replace(/\\/g, '\\\\')));
      await page.click('[data-testid="start-install"]');
      await page.waitForSelector('[data-testid="install-result"]', { timeout: 60000 });

      assert.match(await page.locator('[data-testid="install-result"]').innerText(), /anterior foi mantida em "Larp AMD \(v9\.9\.9 anterior\)"/);
      const fresh = path.join(parent, 'Larp AMD');
      const kept = path.join(parent, 'Larp AMD (v9.9.9 anterior)');
      assert.equal(readSettings(userData).larpDir, fresh);
      assert.match(fs.readFileSync(path.join(fresh, 'BUILD.txt'), 'utf8'), /v10\.0\.0-amd-rc\.1/);
      assert.equal(fs.readFileSync(path.join(fresh, 'data', 'save.sav'), 'utf8'), 'meu save', 'save copiado');
      assert.match(fs.readFileSync(path.join(fresh, 'options.ini'), 'utf8'), /^frame_rate = 40$/m, 'opção preservada');
      assert.equal(fs.readFileSync(path.join(kept, 'data', 'save.sav'), 'utf8'), 'meu save', 'instalação anterior intacta, só renomeada');
      assert.deepEqual(fs.readdirSync(parent).sort(), ['Larp AMD', 'Larp AMD (v9.9.9 anterior)']);
    } finally {
      await safeClose(app);
    }
  });

  test('atualização automática: instala a versão nova na própria pasta atual, com os saves, sem clicar em nada', { timeout: 90000 }, async () => {
    const ud = prepared('auto');
    const home = tempDir('auto-home');
    const current = makeFakeLarp(path.join(home, 'Meu LARP'), { vendor: 'AMD', version: '9.9.0-amd' });
    fs.mkdirSync(path.join(current, 'data', '7952987A', 'saves'), { recursive: true });
    fs.writeFileSync(path.join(current, 'data', '7952987A', 'saves', 'blob'), 'meu save');
    const s = JSON.parse(fs.readFileSync(path.join(ud, 'settings.json'), 'utf8'));
    fs.writeFileSync(path.join(ud, 'settings.json'), JSON.stringify({ ...s, larpDir: current }));
    const { app, page, errors } = await launch(ud, { VICE_STATION_LARP_API: base, VICE_STATION_LARP_AUTO_UPDATE_DELAY_MS: '300' });
    try {
      // Na Visão geral, o aviso aparece sozinho.
      await page.waitForSelector('[data-testid="auto-update-banner"]:has-text("atualizado automaticamente para v9.9.9")', { timeout: 60000 });
      assert.match(fs.readFileSync(path.join(current, 'BUILD.txt'), 'utf8'), /v9\.9\.9-amd/, 'versão nova na mesma pasta');
      assert.equal(fs.readFileSync(path.join(current, 'data', '7952987A', 'saves', 'blob'), 'utf8'), 'meu save', 'saves vieram junto');
      const kept = path.join(home, 'Meu LARP (v9.9.0 anterior)');
      assert.match(fs.readFileSync(path.join(kept, 'BUILD.txt'), 'utf8'), /v9\.9\.0-amd/, 'anterior mantida, só renomeada');
      assert.deepEqual(fs.readdirSync(home).sort(), ['Meu LARP', 'Meu LARP (v9.9.0 anterior)'], 'sem temporários');
      assert.equal(readSettings(ud).larpDir, current);
      await page.click('[data-testid="auto-update-banner"]');
      await page.waitForSelector('[data-testid="installed-version"]:has-text("v9.9.9-amd")');
      await page.waitForSelector('[data-testid="auto-update-done"]');
      assert.deepEqual(errors, [], `erros no console: ${errors.join('\n')}`);
    } finally {
      await safeClose(app);
    }
  });

  test('atualização automática desligada: avisa, mas nada é baixado; a versão nova fica para o botão', { timeout: 90000 }, async () => {
    const ud = prepared('auto-off');
    const current = makeFakeLarp(path.join(tempDir('auto-off-home'), 'Larp AMD'), { vendor: 'AMD', version: '9.9.0-amd' });
    const s = JSON.parse(fs.readFileSync(path.join(ud, 'settings.json'), 'utf8'));
    fs.writeFileSync(path.join(ud, 'settings.json'), JSON.stringify({ ...s, larpDir: current, autoUpdateLarp: false }));
    const { app, page } = await launch(ud, { VICE_STATION_LARP_API: base, VICE_STATION_LARP_AUTO_UPDATE_DELAY_MS: '300' });
    try {
      // Desligada, ainda avisa que há versão nova (na Visão geral e no menu).
      await page.waitForSelector('[data-testid="auto-update-banner"]:has-text("Nova versão do LARP City disponível: v9.9.9")', { timeout: 30000 });
      await page.waitForSelector('[data-testid="nav-dot-updates"]');
      await navigate(page, 'updates', 'Atualizações');
      await page.waitForSelector('[data-testid="update-status"]:has-text("Nova versão disponível")');
      await page.waitForSelector('[data-testid="auto-update-larp"]:not(:checked)');
      await page.waitForTimeout(3000);
      assert.match(fs.readFileSync(path.join(current, 'BUILD.txt'), 'utf8'), /v9\.9\.0-amd/);
      assert.equal(await page.locator('[data-testid="auto-update-progress"]').count(), 0);
      assert.equal(await page.locator('[data-testid="install-dir-hint"]').innerText().then(t => /entra na pasta atual/.test(t)), true);
    } finally {
      await safeClose(app);
    }
  });

  test('download corrompido: SHA-256 recusado e nada é instalado', { timeout: 90000 }, async () => {
    const dir = prepared('corrupt');
    const target = tempDir('destino-corrupt');
    corrupt = true;
    const { app, page } = await launch(dir, { VICE_STATION_LARP_API: base, VICE_STATION_TEST_PICK_INSTALL_DIR: target });
    try {
      await navigate(page, 'updates', 'Atualizações');
      await page.click('[data-testid="choose-install-dir"]');
      await page.click('[data-testid="start-install"]');
      await page.waitForSelector('[data-testid="install-result"]', { timeout: 60000 });
      assert.match(await page.locator('[data-testid="install-result"]').innerText(), /SHA-256 não confere/);
      assert.deepEqual(fs.readdirSync(target), [], 'nenhum arquivo deixado na pasta');
      assert.equal(readSettings(dir).larpDir, null);
    } finally {
      corrupt = false;
      await safeClose(app);
    }
  });

  test('sem conexão: mostra os dados salvos da última consulta', { timeout: 90000 }, async () => {
    offline = true;
    const { app, page } = await launch(userData, env());
    try {
      await navigate(page, 'updates', 'Atualizações');
      await page.waitForSelector('text=/Sem conexão com o GitHub/');
      await page.waitForSelector('[data-testid="installed-version"]:has-text("v10.0.0-amd-rc.1")');
    } finally {
      offline = false;
      await safeClose(app);
    }
  });

  test('atualização do VIceStation: desativada fora do app instalado, com aviso claro', { timeout: 60000 }, async () => {
    const { app, page } = await launch(userData, env());
    try {
      await navigate(page, 'settings', 'Configurações');
      await page.waitForSelector('[data-testid="app-update-status"]');
      assert.match(await page.locator('[data-testid="app-update-status"]').innerText(), /VIceStation-Setup\.exe/);
      assert.equal(await page.locator('[data-testid="check-app-update"]').isDisabled(), true);
    } finally {
      await safeClose(app);
    }
  });
});
