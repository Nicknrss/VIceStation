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

/**
 * Valores que valem em toda mensagem sem precisar passar: {port} é o nome da build instalada (ex.: "Vodka AMD",
 * "LARP City NVIDIA") e {backups} a pasta das cópias desse port. O main.ts registra quem calcula.
 */
let defaults: () => Record<string, string> = () => ({ port: 'LARP City', backups: 'Larp backups' });

export function setMainDefaults(fn: () => Record<string, string>): void {
  defaults = fn;
}

export function T(pt: string, vars?: Record<string, string | number | null | undefined>): string {
  const text = current === 'pt-BR' ? pt : (MAIN_STRINGS[current]?.[pt] ?? pt);
  if (!vars && !text.includes('{port}') && !text.includes('{backups}')) return text;
  const all: Record<string, string | number | null | undefined> = text.includes('{port}') || text.includes('{backups}') ? { ...defaults(), ...vars } : vars!;
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in all ? String(all[k] ?? '') : m));
}
