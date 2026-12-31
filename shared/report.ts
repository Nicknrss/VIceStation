/** Relatar um problema: a página "novo problema" do GitHub já preenchida. Quem envia é o jogador, depois de ler. */
import { APP_REPO } from './types';

export interface ReportInfo {
  /** Versão do VIceStation. */
  version: string;
  /** Port, versão e motor em uso. */
  larp: string;
  /** Windows, placa, processador e memória. */
  system: string;
  /** Final do log, já sem dados pessoais. */
  log: string;
}

/** O GitHub recusa endereços a partir de uns 8 mil caracteres. */
export const REPORT_URL_MAX = 7000;

/** Tira do texto o que identifica a pessoa: a conta do Windows, o nome do PC, e-mails, IPs e chaves. */
export function scrub(text: string, names: string[] = []): string {
  let out = text
    .replace(/([A-Za-z]:(?:\\\\|[\\/])Users(?:\\\\|[\\/]))[^\\/\r\n"']+/gi, '$1…')
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[e-mail]')
    // Com porta, ou começando em 10 ou mais: 1.0.2.1 é a versão do jogo, não um IP.
    .replace(/(?<![\w.])(?!127\.0\.0\.1\b)(?:\d{1,3}(?:\.\d{1,3}){3}(?=:\d)|[1-9]\d{1,2}(?:\.\d{1,3}){3}(?![\w.]))/g, '[ip]')
    .replace(/\b(gh[a-z]_|github_pat_)\w+/g, '[token]')
    .replace(/((?:token|password|senha|secret|api[_-]?key)["']?\s*[:=]\s*["']?)[^\s"',;]+/gi, '$1…');
  for (const n of names) if (n.length >= 3) out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'giu'), '…');
  return out;
}

/** O endereço com os campos de .github/ISSUE_TEMPLATE/bug.yml. Se passar do limite, sai o começo do log e, por último, o fim do texto. */
export function reportUrl(info: ReportInfo, title: string, what: string): string {
  const make = (log: string, text: string) => {
    const q = new URLSearchParams({ template: 'bug.yml', title: title.trim().slice(0, 120), version: info.version, larp: info.larp, system: info.system, what: text, ...(log ? { log } : {}) });
    return `https://github.com/${APP_REPO.owner}/${APP_REPO.repo}/issues/new?${q.toString()}`;
  };
  let text = what.trim();
  const lines = info.log ? info.log.split('\n').map(l => l.slice(0, 400)) : [];
  while (lines.length && make(lines.join('\n'), text).length > REPORT_URL_MAX) lines.shift();
  while (!lines.length && text.length > 1 && make('', text).length > REPORT_URL_MAX) text = [...text].slice(0, Math.floor([...text].length * 0.9)).join('');
  return make(lines.join('\n'), text);
}
