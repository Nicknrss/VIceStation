import { LOCALES, type Locale } from '../../shared/types';
import { dictionaries, fallback, TOTAL_KEYS, type StringKey } from './strings';

export { LANGUAGE_NAMES } from './strings';
export type { StringKey };

export type TFunction = (key: StringKey, vars?: Record<string, string | number>) => string;

export function createT(locale: Locale): TFunction {
  const dict = dictionaries[locale];
  return (key, vars) => {
    let text = dict[key] ?? fallback[key] ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{${k}}`, String(v));
    return text;
  };
}

/** Porcentagem de chaves traduzidas no próprio idioma (sem contar o fallback em inglês). */
export function completeness(locale: Locale): number {
  return Math.floor((Object.keys(dictionaries[locale]).length / TOTAL_KEYS) * 100);
}

/** Converte o locale do Windows (ex.: "pt-BR", "es-419", "zh-CN") para um idioma suportado. */
export function matchLocale(systemLocale: string): Locale {
  const low = systemLocale.toLowerCase();
  const exact = LOCALES.find(l => l.toLowerCase() === low);
  if (exact) return exact;
  if (low.startsWith('pt')) return 'pt-BR';
  if (low.startsWith('zh')) return 'zh-CN';
  const lang = low.split('-')[0];
  return LOCALES.find(l => l.toLowerCase() === lang) ?? 'en';
}
