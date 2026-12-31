/** VIce Codex dentro do VIceStation: o que a interface e o processo principal combinam. */

export const CODEX_ORIGIN = 'vicecodex://app';
/** O formato do pacote e dos comandos que este VIceStation entende. */
export const CODEX_API = 1;
export const CODEX_RELEASES = 'https://github.com/Nicknrss/vice-codex/releases';

export interface CodexInfo {
  version: string;
  /** Versão mais nova publicada no GitHub, se houver. */
  update: string | null;
  /** Falso: a versão nova saiu sem o pacote para o VIceStation, só dá para ver no GitHub. */
  auto: boolean;
}

/** "conquistas/lucky-strike": só uma página do Codex e, no máximo, um item dela. */
export const codexRoute = (route: string | null | undefined): string => (route && /^[a-z]+(\/[\w%.~-]{1,120})?$/.test(route) ? route : '');
/** O Codex existe em português e em inglês; a barra do controle (`ui`), em todos os idiomas do VIceStation. */
export const codexLang = (locale: string): string => `lang=${/^pt/i.test(locale) ? 'pt' : 'en'}&ui=${locale}`;
export const awardRoute = (id: string) => `conquistas/${encodeURIComponent(id)}`;

/** `1.2.3` ou `1.2.3-beta.4`, a mesma numeração do Codex: a beta vem antes da versão final. */
function numbers(v: string): number[] | null {
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-beta\.(\d+))?$/i.exec(v);
  return m ? [+m[1], +m[2], +m[3], m[4] === undefined ? Infinity : +m[4]] : null;
}
export function codexNewer(next: string, have: string): boolean {
  const [a, b] = [numbers(next), numbers(have)];
  if (!a) return false;
  if (!b) return true;
  const i = a.findIndex((n, k) => n !== b[k]);
  return i >= 0 && a[i] > b[i];
}
