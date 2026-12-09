// Confere que todos os idiomas estão completos e que os placeholders batem com o pt-BR.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { dictionaries, TOTAL_KEYS } = await import('../src/i18n/strings.ts');

const ref = dictionaries['pt-BR'];
const vars = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

for (const [locale, dict] of Object.entries(dictionaries)) {
  test(`idioma ${locale}: 100% e placeholders iguais`, () => {
    const keys = Object.keys(dict);
    assert.equal(keys.length, TOTAL_KEYS, `${locale} tem ${keys.length}/${TOTAL_KEYS} chaves`);
    for (const k of Object.keys(ref)) {
      assert.equal(typeof dict[k], 'string', `${locale}.${k} ausente`);
      assert.ok(dict[k].trim().length > 0, `${locale}.${k} vazio`);
      assert.equal(vars(dict[k]), vars(ref[k]), `${locale}.${k}: placeholders diferentes`);
    }
  });
}

const { LARP_DICTS } = await import('../src/i18n/larpDicts.ts');
const larpRef = LARP_DICTS['pt-BR'];
for (const [locale, dict] of Object.entries(LARP_DICTS)) {
  if (locale === 'en') continue; // inglês usa o texto original do LARP
  test(`catálogo do LARP ${locale}: completo`, () => {
    assert.ok(dict, `${locale} sem dicionário do catálogo`);
    for (const [sec, items] of Object.entries(larpRef)) {
      for (const k of Object.keys(items)) {
        const v = dict[sec][k];
        if (sec === 'settings' || sec === 'advanced') assert.ok(v?.[0]?.trim() && v?.[1]?.trim(), `${locale}.${sec}.${k}`);
        else assert.ok(typeof v === 'string' && v.trim(), `${locale}.${sec}.${k}`);
      }
    }
  });
}

test('catálogo do LARP: as Opções avançadas cobrem todos os ajustes "untested" do LARP', async () => {
  const { LARP_SETTINGS } = await import('../shared/larp/catalog.ts');
  const untested = LARP_SETTINGS.filter(s => s.section === 'untested').map(s => s.key).sort();
  assert.equal(untested.length, 81);
  assert.deepEqual(Object.keys(larpRef.advanced).sort(), untested);
});
