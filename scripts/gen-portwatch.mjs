/**
 * Gera shared/portwatch-data.ts: o FPS que os jogadores relataram ao PortWatch (https://portwatch-vi.xyz), por port e placa.
 * Usa só os relatos em que o jogo chegou ao mundo aberto; a parte que chegou lá ("reached") pesa na ordem dos ports.
 *
 *   npm run build && node scripts/gen-portwatch.mjs [arquivo de /api/lab/samples já baixado]
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const { cardPower } = createRequire(import.meta.url)(path.join(ROOT, 'build', 'shared', 'fps-estimate.js'));
const URL_ = 'https://portwatch-vi.xyz/api/lab/samples';
const raw = process.argv[2] ? fs.readFileSync(process.argv[2], 'utf8') : await (await fetch(URL_)).text();
const data = JSON.parse(raw);

const BUILDS = { 'vodka-continued': 'vodka', 'clancy-larp': 'clancy', 'victory-bogdy': 'bogdy', 'larp-more-better': 'lmb', suspect: 'suspect', tequila: 'tequila', mandy: 'mandy', darner: 'darner' };
const OPEN_WORLD = 4;
const MIN_BRAND = 8;
const MIN_CARD = 3;
const brandOf = n => (/^(RTX|GTX)/i.test(n) ? 'nvidia' : /^RX/i.test(n) ? 'amd' : null);
const pct = (list, p) => {
  const s = [...list].sort((a, b) => a - b);
  const i = (s.length - 1) * p;
  return s[Math.floor(i)] + (s[Math.ceil(i)] - s[Math.floor(i)]) * (i % 1);
};
const r1 = n => Math.round(n * 10) / 10;
const r2 = n => Math.round(n * 100) / 100;

const rows = [];
for (const b of data.builds) {
  for (const [gpu, , , , reached, fps] of b.modes.on) {
    const name = data.gpus[gpu];
    const brand = name && brandOf(name);
    if (!brand) continue;
    const ok = reached >= OPEN_WORLD && fps > 0;
    // Menos de 5 ou mais de 200 FPS no mundo aberto: erro de digitação ou jogo travado.
    if (ok && (fps < 5 || fps > 200)) continue;
    rows.push({ port: BUILDS[b.id] ?? null, name: name.toUpperCase(), brand, power: cardPower(name), fps, ok });
  }
}
// Quanto o FPS cresce com a força da placa: inclinação comum aos ports, sem os relatos muito fora da curva.
const good = rows.filter(r => r.ok && r.power);
const groups = Object.values(Object.groupBy(good, r => `${r.port}|${r.brand}`)).filter(g => g.length >= MIN_BRAND);
let exponent = 0.6;
for (let i = 0; i < 20; i++) {
  let xy = 0;
  let xx = 0;
  for (const g of groups) {
    const level = pct(g.map(r => Math.log(r.fps) - exponent * Math.log(r.power)), 0.5);
    const used = g.filter(r => Math.abs(Math.log(r.fps) - level - exponent * Math.log(r.power)) < 0.6);
    const mx = used.reduce((n, r) => n + Math.log(r.power), 0) / used.length;
    const my = used.reduce((n, r) => n + Math.log(r.fps), 0) / used.length;
    for (const r of used) {
      xy += (Math.log(r.power) - mx) * (Math.log(r.fps) - my);
      xx += (Math.log(r.power) - mx) ** 2;
    }
  }
  exponent = xy / xx;
}
exponent = r2(exponent);

const ports = {};
const cards = {};
const community = {};
for (const port of Object.values(BUILDS)) {
  for (const brand of ['nvidia', 'amd']) {
    const all = rows.filter(r => r.port === port && r.brand === brand);
    const ok = all.filter(r => r.ok && r.power);
    if (ok.length < MIN_BRAND) continue;
    const base = ok.map(r => r.fps / r.power ** exponent);
    const mid = pct(base, 0.5);
    (ports[port] ??= {})[brand] = { fps: r1(mid), tests: ok.length, reached: r2(all.filter(r => r.ok).length / all.length), low: r2(pct(base, 0.15) / mid), high: r2(pct(base, 0.85) / mid) };
  }
  for (const [name, list] of Object.entries(Object.groupBy(rows.filter(r => r.port === port && r.ok), r => r.name))) {
    if (list.length >= MIN_CARD) (cards[name] ??= {})[port] = [r1(pct(list.map(r => r.fps), 0.5)), list.length];
  }
}
for (const [name, list] of Object.entries(Object.groupBy(rows.filter(r => r.ok), r => r.name))) {
  if (list.length >= 5) community[name] = [Math.round(pct(list.map(r => r.fps), 0.5)), list.length];
}
const sorted = o => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true })));
const lines = o => Object.entries(sorted(o)).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`).join('\n');
const at = new Date(data.at).toISOString().slice(0, 10);
fs.writeFileSync(
  path.join(ROOT, 'shared', 'portwatch-data.ts'),
  `/**
 * FPS relatado pelos jogadores ao PortWatch (${URL_}): ${data.days} dias até ${at}, no mundo aberto, em 1440p com
 * upscaler, ray tracing ligado e sem geração de quadros. Gerado por scripts/gen-portwatch.mjs; não editar à mão.
 * O LARP City não tem relatos suficientes lá.
 */
export type WatchedPort = ${Object.values(BUILDS).map(p => `'${p}'`).join(' | ')};
export type WatchedBrand = 'nvidia' | 'amd';
export interface BrandResult {
  /** Mediana numa placa com a força da RTX 3070. */
  fps: number;
  tests: number;
  /** Parte dos relatos em que o jogo chegou ao mundo aberto. */
  reached: number;
  /** Do pior ao melhor caso comum (70% dos relatos), frente à mediana. */
  low: number;
  high: number;
}

export const PORTWATCH_AT = '${at}';
/** O FPS cresce com a força da placa elevada a isto. */
export const PORTWATCH_EXPONENT = ${exponent};
export const PORTWATCH_PORTS: Partial<Record<WatchedPort, Partial<Record<WatchedBrand, BrandResult>>>> = {
${lines(ports)}
};
/** Placa → port → [mediana, relatos]. */
export const PORTWATCH_CARDS: Record<string, Partial<Record<WatchedPort, [fps: number, tests: number]>>> = {
${lines(cards)}
};
/** Todos os ports do PortWatch juntos. */
export const PORTWATCH_ALL: Record<string, [fps: number, tests: number]> = {
${lines(community)}
};
`,
);
console.log({ at, exponent, ports }, Object.keys(cards).length, 'placas');
