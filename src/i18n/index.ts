import type { Locale } from '../../shared/types';
import { dictionaries, fallback, TOTAL_KEYS, type StringKey } from './strings';

export { LANGUAGE_NAMES } from './strings';
export type { StringKey };

export type TFunction = (key: StringKey, vars?: Record<string, string | number>) => string;

/**
 * defaults: valores que valem em toda frase sem precisar passar em cada t(), como {port} (o nome da build
 * instalada, ex.: "Vodka AMD") e {backups} (a pasta das cópias desse port). O que for passado em vars vence.
 */
export function createT(locale: Locale, defaults?: Record<string, string | number>): TFunction {
  const dict = dictionaries[locale];
  return (key, vars) => {
    let text = dict[key] ?? fallback[key] ?? key;
    const all = defaults ? { ...defaults, ...vars } : vars;
    if (all) for (const [k, v] of Object.entries(all)) text = text.replaceAll(`{${k}}`, String(v));
    return text;
  };
}

/** Porcentagem de chaves traduzidas no próprio idioma (sem contar o fallback em inglês). */
export function completeness(locale: Locale): number {
  return Math.floor((Object.keys(dictionaries[locale]).length / TOTAL_KEYS) * 100);
}

export { matchLocale } from '../../shared/locale';
