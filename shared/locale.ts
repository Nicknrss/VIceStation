import { LOCALES, type Locale } from './types';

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
