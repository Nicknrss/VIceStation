/**
 * Tradução das mensagens do processo principal (erros, diagnósticos, resultados). A frase em
 * português é a chave (como no gettext): T('Backup não encontrado.'). Cada idioma tem uma tabela em
 * electron/i18n-main/<idioma>.ts; o que faltar aparece em português. Marcadores {v0}, {v1}… são
 * trocados pelos valores.
 */
import type { Locale } from '../shared/types';
import { MAIN_STRINGS } from './i18n-main';

let current: Locale = 'pt-BR';

export function setMainLocale(locale: Locale): void {
  current = locale;
}

export function mainLocale(): Locale {
  return current;
}

export function T(pt: string, vars?: Record<string, string | number | null | undefined>): string {
  const text = current === 'pt-BR' ? pt : (MAIN_STRINGS[current]?.[pt] ?? pt);
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k] ?? '') : m));
}
