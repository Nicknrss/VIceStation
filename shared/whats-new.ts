/** As novidades de cada versão do VIceStation, da mais nova para a mais antiga. As chaves são textos da interface. */
import { compareVersions } from './versions';

export const WHATS_NEW: Record<string, readonly string[]> = {
  '4.1.1': ['news411_2', 'news411_1', 'news411_3', 'news411_5', 'news411_4'],
  '4.1.0': ['news410_1', 'news410_2'],
  '4.0.1': ['news401_1'],
  '4.0.0': [
    'news383_4', 'news380_1', 'news400_1', 'news380_4', 'news390_1', 'news390_2', 'news390_3', 'news380_5',
    'news400_2', 'news380_6', 'news383_2', 'news380_9', 'news383_1', 'news381_2', 'news400_4', 'news387_1', 'news391_1',
    'news393_1', 'news393_4', 'news393_3', 'news391_2', 'news382_5', 'news391_5', 'news392_4', 'news391_3',
    'news391_4', 'news392_2', 'news380_7', 'news382_1', 'news382_2', 'news382_6', 'news384_1', 'news384_2',
    'news382_7', 'news382_3', 'news387_2', 'news387_3', 'news382_9', 'news380_2', 'news380_3', 'news385_1',
    'news386_2', 'news380_8', 'news392_3', 'news382_8', 'news382_4', 'news380_10', 'news388_2', 'news381_1',
    'news383_3', 'news390_5', 'news400_3',
  ],
  '3.7.0': ['news370_1'],
  '3.6.0': ['news360_1', 'news360_2'],
  '3.5.0': ['news350_1'],
  '3.4.0': ['news340_1'],
  '3.3.0': ['news330_1', 'news330_2'],
  '3.2.0': ['news320_1'],
  '3.1.0': ['news310_1'],
  '3.0.0': ['news300_1'],
};

/** Quando cada versão ficou pronta. */
export const NEWS_DATE: Record<string, string> = {
  '4.1.1': '2027-01-02', '4.1.0': '2027-01-01', '4.0.1': '2027-01-01', '4.0.0': '2026-12-31', '3.7.0': '2026-12-27', '3.6.0': '2026-12-22',
  '3.5.0': '2026-12-19', '3.4.0': '2026-12-18', '3.3.0': '2026-12-16', '3.2.0': '2026-12-15', '3.1.0': '2026-12-14', '3.0.0': '2026-12-14',
};

export type NewsPageId = 'overview' | 'codex' | 'mods' | 'servers' | 'modmenu' | 'game' | 'gameSettings' | 'updates' | 'news' | 'controls' | 'saves' | 'troubleshoot' | 'settings';
/** A tela onde cada mudança está. Sem entrada: vale para o aplicativo inteiro. */
export const NEWS_PAGE: Record<string, NewsPageId> = {
  news411_1: 'modmenu', news411_2: 'saves', news411_3: 'mods', news411_4: 'updates', news411_5: 'controls',
  news410_1: 'updates', news410_2: 'updates',
  news401_1: 'modmenu',
  news400_1: 'updates', news400_2: 'updates', news400_4: 'updates',
  news393_1: 'codex', news393_3: 'codex', news393_4: 'codex',
  news392_2: 'overview', news392_3: 'controls', news392_4: 'codex',
  news391_1: 'codex', news391_2: 'overview', news391_3: 'codex', news391_4: 'codex', news391_5: 'codex',
  news390_1: 'updates', news390_2: 'updates', news390_3: 'updates', news390_5: 'overview',
  news388_2: 'modmenu',
  news387_1: 'overview', news387_2: 'troubleshoot', news387_3: 'troubleshoot',
  news386_2: 'updates',
  news385_1: 'news',
  news384_1: 'mods', news384_2: 'mods',
  news383_1: 'overview', news383_2: 'overview',
  news382_1: 'mods', news382_2: 'mods', news382_3: 'servers', news382_5: 'codex', news382_6: 'mods', news382_7: 'mods', news382_8: 'settings',
  news381_1: 'settings', news381_2: 'updates',
  news380_2: 'game', news380_3: 'saves', news380_4: 'updates', news380_5: 'updates', news380_6: 'game', news380_7: 'mods', news380_8: 'controls', news380_9: 'overview', news380_10: 'modmenu',
  news370_1: 'updates', news360_1: 'updates', news360_2: 'troubleshoot', news340_1: 'codex', news330_1: 'modmenu', news330_2: 'codex', news320_1: 'updates', news310_1: 'updates', news300_1: 'codex',
};

export interface VersionNews {
  version: string;
  items: readonly string[];
}

/** O que mudou depois de `from` até `to`. Sem saber de onde a pessoa veio, só a versão atual. */
export function newsSince(from: string | null, to: string): VersionNews[] {
  return Object.entries(WHATS_NEW)
    .filter(([v]) => compareVersions(v, to) <= 0 && (from ? compareVersions(v, from) > 0 : v === to))
    .map(([version, items]) => ({ version, items }));
}

/** Uma versão grande, por tela, na ordem da lista. Poucas mudanças não precisam de título: um grupo só. */
export function newsGroups(items: readonly string[]): { page: NewsPageId | null; items: string[] }[] {
  if (items.length <= 12) return [{ page: null, items: [...items] }];
  const groups = new Map<NewsPageId | null, string[]>();
  for (const k of items) {
    const page = NEWS_PAGE[k] ?? null;
    groups.set(page, [...(groups.get(page) ?? []), k]);
  }
  return [...groups].map(([page, list]) => ({ page, items: list }));
}
