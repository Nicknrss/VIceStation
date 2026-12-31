/**
 * Gera shared/larp/port-catalogs.ts: as opções do menu F10 de cada port (data\7952987A\settings.ini), lidas do
 * settings.rs de cada um na tag publicada. Só entra o que difere do catálogo base (LARP City, catalog.ts).
 *
 *   node scripts/gen-port-catalogs.mjs <port>=<versão>=<caminho do settings.rs> ...
 *   ex.: vodka=0.7.5=../vodka/crates/larp-game/src/settings.rs
 *
 * Tequila, Mandy e Darner: só entram as opções que outro port já tem (e traduzidas); as novas ficam no menu do jogo.
 *
 * O settings.rs é só lido como texto (nada dele é executado).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Os ports de que só entram as opções que outro já tem. */
const PARTIAL = ['tequila', 'mandy', 'darner'];
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Pula um texto, comentário ou caractere a partir de i; devolve o índice seguinte (ou i, se não há nada a pular). */
function skip(s, i) {
  if (s[i] === '"') {
    for (i++; s[i] !== '"'; i++) if (s[i] === '\\') i++;
    return i + 1;
  }
  if (s.startsWith('//', i)) {
    const n = s.indexOf('\n', i);
    return n < 0 ? s.length : n;
  }
  return i;
}
/** Índice do fecho do bloco aberto em i. */
function close(s, i) {
  let depth = 0;
  while (i < s.length) {
    const j = skip(s, i);
    if (j !== i) {
      i = j;
      continue;
    }
    if ('([{'.includes(s[i])) depth++;
    else if (')]}'.includes(s[i]) && --depth === 0) return i;
    i++;
  }
  throw new Error('bloco sem fecho');
}
/** Divide nas vírgulas do primeiro nível, sem comentários. */
function split(s) {
  const out = [];
  let cur = '';
  for (let i = 0; i < s.length; ) {
    const j = skip(s, i);
    if (j !== i) {
      if (s[i] === '"') cur += s.slice(i, j);
      i = j;
    } else if ('([{'.includes(s[i])) {
      const k = close(s, i);
      cur += s.slice(i, k + 1);
      i = k + 1;
    } else if (s[i] === ',') {
      out.push(cur.trim());
      cur = '';
      i++;
    } else cur += s[i++];
  }
  if (cur.trim()) out.push(cur.trim());
  return out.filter(Boolean);
}
const str = v => {
  const m = /^"([\s\S]*)"$/.exec(v.trim());
  if (!m) throw new Error(`texto esperado: ${v.slice(0, 80)}`);
  return JSON.parse(`"${m[1].replace(/\\\r?\n\s*/g, '').replace(/\r?\n/g, '\\n').replace(/\\'/g, "'")}"`);
};

function parse(file, lenient = false) {
  // include!("x.rs"): listas que o port guarda num arquivo ao lado.
  const read = f => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
  const s = read(file).replace(/^include!\("([\w.]+)"\);/gm, (all, name) => (fs.existsSync(path.join(path.dirname(file), name)) ? read(path.join(path.dirname(file), name)) : all));
  const constBody = name => {
    const m = new RegExp(`const ${name}: [^=]*=\\s*&?\\[`).exec(s);
    if (!m) throw new Error(`const ${name} não encontrada`);
    const open = m.index + m[0].length - 1;
    return s.slice(open + 1, close(s, open));
  };
  /** O lado direito de `const NAME: … = …;` (lista &[…] ou macro numbers![…]/degrees![…]). */
  const constExpr = name => {
    const m = new RegExp(`const ${name}: [^=]*=\\s*(&?\\[|(?:numbers|degrees)!\\s*\\[)`).exec(s);
    if (!m) throw new Error(`const ${name} não encontrada`);
    const open = m.index + m[0].length - 1;
    return `${m[1].startsWith('&') || m[1] === '[' ? '&' : m[1].replace(/\s*\[$/, '')}[${s.slice(open + 1, close(s, open))}]`;
  };
  /** Um texto entre aspas ou o nome de uma constante com ele. */
  const textOf = v => str(/^[A-Z_]+$/.test(v.trim()) ? (new RegExp(`const ${v.trim()}: &(?:'static )?str = ("[^"]*")`).exec(s)?.[1] ?? v) : v);
  const choices = v => {
    v = v.trim();
    // Tequila: TitleChoices::Fixed(…) em volta da lista; Taa é a dele, fixa.
    const fixed = /^TitleChoices::Fixed\(([\s\S]*)\)$/.exec(v);
    if (fixed) return choices(fixed[1]);
    if (v === 'TitleChoices::Taa') return ['0', '1', '2'];
    if (/^[A-Z_]+$/.test(v)) return choices(constExpr(v));
    // degrees![…] e numbers![…]: números soltos, o texto de cada opção é o próprio número.
    const d = /^&?(?:degrees|numbers)!\s*[([{]([\s\S]*)[)\]}]$/.exec(v);
    if (d) return split(d[1]);
    const m = /^&\[([\s\S]*)\]$/.exec(v);
    if (!m) throw new Error(`escolhas: ${v.slice(0, 80)}`);
    return split(m[1]).map(c => {
      // NOME[i]: uma opção de outra lista (ex.: PANEL_KEYS[0]).
      const ref = /^([A-Z_]+)\[(\d+)\]$/.exec(c);
      if (ref) return choices(ref[1])[Number(ref[2])];
      const cm = /^c\(([\s\S]*)\)$/.exec(c);
      if (!cm) throw new Error(`escolha: ${c.slice(0, 120)}`);
      return textOf(split(cm[1])[0]);
    });
  };
  const when = v => {
    const k = /When::(Now|Reset|Start)/.exec(v)[1].toLowerCase();
    const why = /Start\(([\s\S]*)\)$/.exec(v.trim())?.[1];
    return why ? { kind: k, why: str(split(why)[0]) } : { kind: k };
  };
  const env = v => {
    const m = /^Some\(([\s\S]*)\)$/.exec(v.trim());
    if (!m) return null;
    // Some(NOME): o texto está numa constante.
    return textOf(m[1]);
  };
  const section = v => (/Untested/.test(v) ? 'untested' : 'picture');
  const iniSection = v => ({ Picture: 'picture', Untested: 'untested', Textures: 'textures', RayTracing: 'ray_tracing', Controller: 'controller' })[/Page::(\w+)/.exec(v)?.[1]] ?? 'picture';
  const defs = [];
  const parseItem = item => {
    const call = /^(\w+)\s*([({])([\s\S]*)[)}]$/.exec(item);
    if (!call) throw new Error(`item: ${item.slice(0, 80)}`);
    const [, name, , body] = call;
    const a = split(body);
    let def;
    if (name === 'Setting') {
      const f = Object.fromEntries(a.map(x => [x.slice(0, x.indexOf(':')).trim(), x.slice(x.indexOf(':') + 1).trim()]));
      if (/Readout/.test(f.target)) return;
      def = { key: str(f.key), label: str(f.label), about: str(f.about), choices: choices(f.choices), when: when(f.when), env: env(f.env), section: section(f.page), ini: iniSection(f.page) };
    } else if (name === 'untested') def = { key: str(a[0]), label: str(a[1]), about: str(a[2]), choices: choices(a[5]), when: when(a[6]), env: null, section: 'untested', ini: 'untested' };
    else if (name === 'on_page') def = { key: str(a[1]), label: str(a[2]), about: str(a[3]), choices: choices(a[6]), when: when(a[7]), env: null, section: 'picture', ini: iniSection(a[0]) };
    else if (name === 'fov') {
      const fn = /const fn fov\([\s\S]*?\n}/.exec(s)[0];
      def = { key: str(a[0]), label: str(a[1]), about: str(a[2]), choices: choices('FOV'), when: when(/when: (When::\w+)/.exec(fn)[1]), env: null, section: 'picture', ini: 'picture' };
    } else if (name === 'pad') {
      const pads = split(constBody('PAD_SWITCHES')).map(str);
      def = { key: str(a[0]), label: str(a[1]), about: 'What this gamepad button gives the game. Default: itself. Live.', choices: choices('PAD_CHOICES'), when: { kind: 'now' }, env: pads[Number(a[2])], section: 'picture', ini: 'controller' };
    } else if (name === 'readout') return;
    else throw new Error(`construtor desconhecido: ${name}`);
    defs.push(def);
  };
  for (const item of split(constBody('SETTINGS'))) {
    try {
      parseItem(item);
    } catch (error) {
      // Tequila, Mandy e Darner: listas calculadas em Rust e construtores próprios. Ficam no menu do jogo.
      if (!lenient) throw error;
      console.log('   fora do catálogo:', /key: "(\w+)"/.exec(item)?.[1] ?? item.slice(0, 60), '-', error.message);
    }
  }
  let renamed = [];
  if (/const RENAMED_KEYS/.test(s)) renamed = split(constBody('RENAMED_KEYS')).map(p => split(p.slice(1, -1)).map(str));
  return { defs, renamed };
}

const { LARP_SETTINGS, LARP_SETTINGS_BY_KEY } = await import('../shared/larp/catalog.ts');
// Os ports que não foram passados continuam como estão no arquivo.
const out = { ...(await import('../shared/larp/port-catalogs.ts')).PORT_CATALOGS };
for (const arg of process.argv.slice(2)) {
  const [port, version, file] = arg.split('=');
  const { defs: all, renamed } = parse(file, PARTIAL.includes(port));
  const known = new Set([...LARP_SETTINGS.map(d => d.key), ...Object.entries(out).filter(([p]) => !PARTIAL.includes(p)).flatMap(([, c]) => c.items.map(i => (typeof i === 'string' ? i : i.key)))]);
  const defs = PARTIAL.includes(port) ? all.filter(d => known.has(d.key)) : all;
  if (defs.length < all.length) console.log('   só no F10:', all.filter(d => !known.has(d.key)).map(d => d.key).join(' '));
  const same = d => {
    const b = LARP_SETTINGS_BY_KEY[d.key];
    return b && b.section === d.section && d.ini === b.section && b.choices.join('|') === d.choices.join('|') && b.when.kind === d.when.kind && b.env === d.env;
  };
  // A chave do catálogo base segue como está (e traduzida); as outras entram inteiras, na ordem do port.
  const items = defs.map(d => {
    if (same(d)) return d.key;
    const { ini, ...rest } = d;
    return ini === d.section ? rest : { ...rest, ini };
  });
  out[port] = { version, currentNames: renamed.length > 0, items };
  console.log(port, version, 'opções:', defs.length, 'iguais:', items.filter(i => typeof i === 'string').length, 'chaves novas:', defs.filter(d => !LARP_SETTINGS_BY_KEY[d.key]).map(d => d.key).join(' '));
  console.log('   sem:', LARP_SETTINGS.filter(b => !defs.some(d => d.key === b.key)).map(b => b.key).join(' '));
}
const text = `/**
 * Opções do menu F10 dos ports que não são o LARP City, lidas do settings.rs de cada um na tag indicada.
 * Texto: a opção é igual à do catálogo base (catalog.ts). Objeto: só esse port a tem, ou a tem com outros valores.
 * Gerado por scripts/gen-port-catalogs.mjs; não editar à mão. Fontes: GPL-3.0.
 */
import type { LarpSettingDef } from './catalog';

export interface PortCatalog {
  version: string;
  /** O port usa os nomes atuais do LARP (texture_distance_all…); senão, os antigos (tex_lod_scale_global…). */
  currentNames: boolean;
  items: (string | LarpSettingDef)[];
}

export const PORT_CATALOGS: Record<'vodka' | 'vodka-rdna' | 'clancy' | 'bogdy' | 'tequila' | 'mandy' | 'darner', PortCatalog> = ${JSON.stringify(out, null, 1)};
`;
fs.writeFileSync(path.join(ROOT, 'shared', 'larp', 'port-catalogs.ts'), text);
