import type { ReactNode } from 'react';

/**
 * Exibe notas de release (markdown do GitHub) com um subconjunto simples: títulos, listas, citações,
 * **negrito**, `código` e links (mostrados como texto). Tudo vira elementos React: nenhum HTML do texto
 * é interpretado, então conteúdo vindo da internet não injeta nada na página.
 */
function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith('**')) out.push(<strong key={i++}>{tok.slice(2, -2)}</strong>);
    else if (tok.startsWith('`')) out.push(<code key={i++}>{tok.slice(1, -1)}</code>);
    else out.push(tok.slice(1, tok.indexOf(']')));
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function ReleaseNotes({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  let quote: string[] = [];
  let key = 0;
  const flushList = () => {
    if (list.length) blocks.push(<ul key={key++}>{list.map((l, i) => <li key={i}>{inline(l)}</li>)}</ul>);
    list = [];
  };
  const flushQuote = () => {
    if (quote.length) blocks.push(<blockquote key={key++}><ReleaseNotes text={quote.join('\n')} /></blockquote>);
    quote = [];
  };
  for (const raw of text.replace(/\r/g, '').split('\n')) {
    const line = raw.trimEnd();
    if (/^\s*>/.test(line)) {
      flushList();
      quote.push(line.replace(/^\s*>\s?/, ''));
      continue;
    }
    flushQuote();
    const item = /^\s*[-*]\s+(.*)$/.exec(line);
    if (item) {
      list.push(item[1]);
      continue;
    }
    flushList();
    const head = /^(#{1,6})\s+(.*)$/.exec(line);
    if (head) blocks.push(head[1].length <= 2 ? <h3 key={key++}>{inline(head[2])}</h3> : <h4 key={key++}>{inline(head[2])}</h4>);
    else if (line.trim() && !/^[-*_]{3,}$/.test(line.trim())) blocks.push(<p key={key++}>{inline(line)}</p>);
  }
  flushList();
  flushQuote();
  return <>{blocks}</>;
}
