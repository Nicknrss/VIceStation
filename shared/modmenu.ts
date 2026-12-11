/**
 * Mod menu (Z-ROX): tipos e leitura/escrita do "Z-ROX settings.txt". Puro (sem Node nem DOM), para o
 * processo principal, a interface e os testes.
 *
 * O arquivo é escrito pelo próprio menu: cada configuração é uma linha "nome = valor", com notas (#) antes.
 * O menu relê o arquivo em segundos enquanto o jogo roda (senão, no próximo início). Aqui só trocamos o
 * valor das linhas que já existem; o resto do arquivo (notas, lugares salvos, "check") fica como está.
 */

export type ZroxGroup = 'language' | 'key' | 'pad' | 'num' | 'start' | 'opt';

export interface ZroxEntry {
  /** Nome da linha, ex.: key.menu, num.fast_run, start.player.1. */
  name: string;
  group: ZroxGroup;
  value: string;
  /** Texto da nota do menu (em inglês, como o menu escreve), sem o padrão/faixa. */
  label: string;
  /** Seção do menu, quando a nota diz (ex.: "Player", "Vehicles > My music"). */
  section?: string;
  /** Valor padrão (vazio no arquivo = padrão). */
  default?: string;
  /** Faixa testada pelo autor do menu. */
  min?: number;
  max?: number;
  /** Para opt.*: valores aceitos, quando a nota lista ("off or every"). */
  choices?: string[];
}

export interface ZroxSettings {
  entries: ZroxEntry[];
  /** Idiomas aceitos pelo menu (lidos da nota de "language"). */
  languages: string[];
}

export type ModMenuInGame = 'off' | 'loading' | 'loaded' | 'unloaded';

export interface ModMenuState {
  /** O Z-ROX.exe está na pasta do VIceStation (o antivírus pode removê-lo). */
  installed: boolean;
  dir: string | null;
  /** O menu já criou o "Z-ROX settings.txt" (depois da primeira vez no jogo). */
  settingsFound: boolean;
  /** O Z-ROX.exe (injetor) aberto pelo VIceStation ainda está rodando. */
  loaderRunning: boolean;
  gameRunning: boolean;
  /** Visual do VIceMenu no jogo: aplicado, desligado ou não aceito por esta versão do Z-ROX. */
  theme: 'on' | 'off' | 'unsupported';
  /** Situação do menu no jogo, lida do zrox.log da sessão atual do jogo. */
  inGame: ModMenuInGame;
  /** Últimas linhas do zrox.log (desta sessão do jogo). */
  logTail: string[];
  error?: string;
}

const KEY_VALUE_RE = /^[A-Za-z0-9+ -]{1,40}$/;
const NUM_RE = /^-?\d+(\.\d+)?$/;
const OPT_RE = /^[A-Za-z0-9 ._-]{0,40}$/;
const LINE_RE = /^([A-Za-z][A-Za-z0-9_.]*)\s*=\s?(.*)$/;

export function groupOf(name: string): ZroxGroup | null {
  if (name === 'language') return 'language';
  const g = name.split('.')[0];
  return g === 'key' || g === 'pad' || g === 'num' || g === 'start' || g === 'opt' ? g : null;
}

/** Lê as configurações editáveis do arquivo do menu. */
export function parseZroxSettings(text: string): ZroxSettings {
  const entries: ZroxEntry[] = [];
  let languages: string[] = [];
  let note = '';
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) {
      note = '';
      continue;
    }
    if (line.startsWith('#')) {
      note = line.replace(/^#\s?/, '');
      continue;
    }
    const m = LINE_RE.exec(line);
    if (!m) continue;
    const [, name, value] = m;
    const group = groupOf(name);
    if (!group) {
      note = '';
      continue;
    }
    const entry: ZroxEntry = { name, group, value: value.trim(), label: note };
    if (group === 'language') {
      const list = /:\s*([^:]+?)\.?$/.exec(note)?.[1];
      languages = list ? list.split(',').map(s => s.trim()).filter(s => /^[A-Za-z-]{2,10}$/.test(s)) : [];
      entry.label = 'Language';
    } else if (group === 'key' || group === 'pad') {
      entry.label = name.slice(group.length + 1).replace(/_/g, ' ');
    } else if (group === 'num') {
      // "Fast run speed (x), default 1.5, tried 1 to 2"
      const n = /^(.*?), default (-?[\d.]+), tried (-?[\d.]+) to (-?[\d.]+)$/.exec(note);
      if (n) Object.assign(entry, { label: n[1], default: n[2], min: Number(n[3]), max: Number(n[4]) });
    } else if (group === 'start') {
      // "Invincible (Player)"
      const n = /^(.*) \(([^()]+)\)$/.exec(note);
      if (n) Object.assign(entry, { label: n[1], section: n[2] });
    } else if (group === 'opt') {
      // "Volume (Vehicles > My music): 0 to 100, default 100" / "Mode (...): off (Radio off) or every (Over stations), default off"
      const n = /^(.*?) \(([^()]+)\): (.*), default (\S*)$/.exec(note);
      if (n) {
        Object.assign(entry, { label: n[1], section: n[2], default: n[4] });
        const range = /^(-?[\d.]+) to (-?[\d.]+)$/.exec(n[3]);
        if (range) Object.assign(entry, { min: Number(range[1]), max: Number(range[2]) });
        else {
          const choices = n[3].split(/ or /).map(s => s.replace(/\s*\(.*\)$/, '').trim()).filter(Boolean);
          if (choices.length > 1 && choices.every(c => /^[A-Za-z0-9_-]+$/.test(c))) entry.choices = choices;
        }
      }
    }
    entries.push(entry);
    note = '';
  }
  return { entries, languages };
}

/** Confere um valor novo para uma linha; devolve o erro (em inglês, técnico) ou null. */
export function checkZroxValue(entry: ZroxEntry, value: string, languages: string[]): string | null {
  if (/[\r\n#]/.test(value)) return `${entry.name}: invalid characters.`;
  switch (entry.group) {
    case 'language':
      return languages.includes(value) ? null : `${entry.name}: unknown language.`;
    case 'key':
    case 'pad':
      return KEY_VALUE_RE.test(value) ? null : `${entry.name}: invalid key.`;
    case 'num':
      return value === '' || NUM_RE.test(value) ? null : `${entry.name}: must be a number or empty.`;
    case 'start':
      return value === '0' || value === '1' ? null : `${entry.name}: must be 0 or 1.`;
    case 'opt':
      if (entry.choices && value !== '' && !entry.choices.includes(value)) return `${entry.name}: must be one of ${entry.choices.join(', ')}.`;
      if (entry.min !== undefined && value !== '' && !NUM_RE.test(value)) return `${entry.name}: must be a number or empty.`;
      return OPT_RE.test(value) ? null : `${entry.name}: invalid value.`;
  }
}

/**
 * Troca valores no texto do arquivo, mantendo todo o resto (notas, ordem, quebras de linha).
 * Nomes que não existem no arquivo ou valores inválidos geram erro (nada é trocado).
 */
export function applyZroxPatch(text: string, patch: Record<string, string>, fail: (m: string) => Error = m => new Error(m)): string {
  const { entries, languages } = parseZroxSettings(text);
  const byName = new Map(entries.map(e => [e.name, e]));
  for (const [name, value] of Object.entries(patch)) {
    const entry = byName.get(name);
    if (!entry) throw fail(`${name}: not in the settings file.`);
    if (typeof value !== 'string') throw fail(`${name}: invalid value.`);
    const problem = checkZroxValue(entry, value.trim(), languages);
    if (problem) throw fail(problem);
  }
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  return text
    .split(/\r?\n/)
    .map(line => {
      const m = LINE_RE.exec(line.trim());
      if (!m || !(m[1] in patch) || !byName.has(m[1])) return line;
      const v = patch[m[1]].trim();
      return v === '' ? `${m[1]} =` : `${m[1]} = ${v}`;
    })
    .join(eol);
}

/**
 * Situação do menu no jogo pelo zrox.log: a sessão atual começa na última linha "[ 0.000] Z-ROX ...".
 * Só conta se o log foi escrito depois que o jogo abriu (logNewer).
 */
export function zroxLogStatus(log: string, gameRunning: boolean, logNewer: boolean): { inGame: ModMenuInGame; tail: string[] } {
  const lines = log.split(/\r?\n/).filter(l => l.trim());
  let start = -1;
  for (let i = lines.length - 1; i >= 0; i--)
    if (/^\[\s*0\.0+\]\s+Z-ROX\b/.test(lines[i])) {
      start = i;
      break;
    }
  const session = start >= 0 ? lines.slice(start) : [];
  const tail = session.filter(l => !/selfcheck:|^\[[\s\d.]+\] action `/.test(l)).slice(-40);
  if (!gameRunning || !logNewer || start < 0) return { inGame: 'off', tail: logNewer ? tail : [] };
  let inGame: ModMenuInGame = 'loading';
  for (const l of session) {
    if (/Saved Z-ROX settings restored|menu: movie loaded|menu: on screen|mod: zrox-trainer/.test(l)) inGame = 'loaded';
    if (/menu has left the game|menu is out of the game|unloaded/i.test(l)) inGame = 'unloaded';
  }
  return { inGame, tail };
}
