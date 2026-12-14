/**
 * Inferência de conquistas a partir do progresso no save.
 *
 * Nem todo port grava achievements.txt (o VODKA não grava) e o play.log gira a cada sessão:
 * o que sobra de confiável é o próprio save. Esta leitura procura, nos trechos de texto dos
 * blobs do save (saves\ + storage\), sinais que o jogo certamente carrega:
 *  - capítulo/“capítulo” referenciado: quem está no capítulo 3 já concluiu 1 e 2 (e o 3, se o texto
 *    diz concluído);
 *  - nomes de missões de história (Gone Fishing, Cartel Heist...) presentes no progresso;
 *  - dinheiro gasto (`$100000`, “spent …”) e oficina de tuning com gasto alto — a conquista
 *    “Treat Yo Self” (gastar $100.000) e “Dime on the Dollar” (lavar $250.000);
 *  - missão final concluída / história completa.
 * É uma heurística declarada: o desbloqueio fica marcado com origem `inferred` na lista de
 * conquistas e pode ser desfeito com um clique se algum dia vier errado.
 */
import { ACHIEVEMENTS_BY_ID } from '../shared/achievements';

/** Trechos de texto legível (ASCII imprimível) de um blob binário, um por linha. */
export function extractRuns(buf: Buffer): string {
  return buf.toString('latin1').match(/[\x20-\x7e]{4,}/g)?.join('\n') ?? '';
}

const CHAPTER_ACHIEVEMENTS: Record<number, string> = {
  1: 'paradise-lost',
  2: 't-s-ass-drug-money',
  3: 'vice-city-baby',
  4: 'top-of-the-world-ma',
};

/** Missão de história (nome normalizado, sem espaços) → conquista dela. */
const MISSION_ACHIEVEMENTS: [string, string][] = [
  ['gonefishing', 'just-like-paradise'],
  ['breakfastrun', 'trust'],
  ['cartelheist', 'break-the-bank'],
  ['childsplay', 'family-matters'],
  ['headliners', 'dwnfall'],
  ['vciatakedown', 'hi-jacked'],
  ['operationsavageglory', 'snow-storm'],
];

const COMPLETE_CTX = /complete|completed|finish|finished|done|conclu|cleared|passed/i;
const TUNED_RE = /(tuned|tuning|performance upgrade|engine upgrade|turbo kit|los santos customs|rideout customs|mod shop|paynspray|pay 'n spray)/i;

function moneyAmounts(text: string): number[] {
  const out: number[] = [];
  const push = (raw: string | undefined, mult = 1) => {
    if (!raw) return;
    const n = Number(raw.replace(/[$,]/g, ''));
    if (Number.isFinite(n) && n > 0) out.push(n * mult);
  };
  for (const m of text.matchAll(/\$\s*(\d[\d,]*)/g)) push(m[1]);
  for (const m of text.matchAll(/spent[^\d]{0,24}(\d[\d,]*)/gi)) push(m[1]);
  for (const m of text.matchAll(/(\d[\d,]*)\s*(?:dollars|usd)\b/gi)) push(m[1]);
  for (const m of text.matchAll(/(\d+(?:\.\d+)?)\s*(?:k|m)\b/gi)) push(m[1], /m$/i.test(m[0]) ? 1_000_000 : 1_000);
  return out;
}

/**
 * Conquistas que o progresso no texto do save já garante. `already` são as já desbloqueadas
 * (não voltam para a lista). Números de capítulo referenciados implicam os anteriores concluídos.
 */
export function inferAchievements(saveText: string, already: ReadonlySet<string>): string[] {
  if (!saveText) return [];
  const found = new Set<string>();
  const add = (id: string) => {
    if (ACHIEVEMENTS_BY_ID.has(id) && !already.has(id)) found.add(id);
  };

  let maxRef = 0;
  let maxDone = 0;
  const chapterRe = /\b(?:chapter|cap[ií]tulo)\s*[-#:]?\s*([1-4])\b|\bcap\s*[-#:]\s*([1-4])\b/gi;
  for (const m of saveText.matchAll(chapterRe)) {
    const n = Number(m[1] ?? m[2]);
    if (!n) continue;
    maxRef = Math.max(maxRef, n);
    const around = saveText.slice(Math.max(0, m.index - 8), m.index + m[0].length + 48);
    if (COMPLETE_CTX.test(around)) maxDone = Math.max(maxDone, n);
  }
  for (let c = 1; c < maxRef; c++) add(CHAPTER_ACHIEVEMENTS[c]);
  for (let c = 1; c <= maxDone; c++) add(CHAPTER_ACHIEVEMENTS[c]);

  const flat = saveText.toLowerCase().replace(/[^a-z0-9]/g, '');
  for (const [token, id] of MISSION_ACHIEVEMENTS) {
    if (flat.includes(token)) add(id);
  }

  const amounts = moneyAmounts(saveText);
  const maxMoney = amounts.length ? Math.max(...amounts) : 0;
  const tuned = TUNED_RE.test(saveText);
  if (maxMoney >= 100_000 || (tuned && maxMoney >= 50_000)) add('treat-yo-self');
  const laundered = /launder|marked bills/i.test(saveText) ? maxMoney : 0;
  if (laundered >= 250_000) add('dime-on-the-dollar');

  if (/(final mission|finalmission)[^\n]{0,64}(complete|completed|finish|done|conclu)/i.test(saveText) || /story complete|game complete|endgame complete/i.test(saveText)) {
    add('you-gotta-know-when-to-get-off');
  }
  return [...found];
}
