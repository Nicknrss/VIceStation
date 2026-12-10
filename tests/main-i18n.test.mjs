// Mensagens do processo principal (erros, diagnósticos, resultados) traduzidas nos 14 idiomas.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';
import { createRequire } from 'node:module';
import { ROOT } from './_helpers.mjs';

const require = createRequire(import.meta.url);
const { T, setMainLocale } = require(path.join(ROOT, 'build/electron/i18n.js'));
const { MAIN_STRINGS } = require(path.join(ROOT, 'build/electron/i18n-main/index.js'));
const { LOCALES } = await import('../shared/types.ts');

const unescape = s => s.replace(/\\(.)/g, (_, c) => ({ n: '\n', t: '\t' })[c] ?? c);
function sourceKeys() {
  const keys = new Set();
  const dir = path.join(ROOT, 'electron');
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.ts'))) {
    const src = fs.readFileSync(path.join(dir, f), 'utf8');
    for (const m of src.matchAll(/\bT\('((?:[^'\\]|\\.)*)'/g)) keys.add(unescape(m[1]));
    for (const m of src.matchAll(/hint: '((?:[^'\\]|\\.)*)'/g)) keys.add(unescape(m[1]));
  }
  return [...keys];
}
const marks = s => (s.match(/\{v\d\}/g) ?? []).sort().join(',');

describe('mensagens do processo principal', () => {
  test('toda mensagem do código existe nos 13 idiomas, com os mesmos marcadores e quebras de linha', () => {
    const keys = sourceKeys();
    assert.ok(keys.length > 190, `só ${keys.length} mensagens encontradas`);
    for (const locale of LOCALES.filter(l => l !== 'pt-BR')) {
      const table = MAIN_STRINGS[locale];
      assert.ok(table, `sem tabela para ${locale}`);
      const missing = keys.filter(k => !(k in table));
      assert.deepEqual(missing, [], `${locale}: faltam traduções`);
      for (const k of keys) {
        assert.equal(marks(table[k]), marks(k), `${locale}: marcadores em "${k}"`);
        assert.equal(table[k].split('\n').length, k.split('\n').length, `${locale}: quebras de linha em "${k}"`);
        assert.ok(table[k].trim(), `${locale}: vazio em "${k}"`);
      }
    }
  });

  test('T traduz pelo idioma atual, troca os marcadores e cai no português sem tradução', () => {
    setMainLocale('en');
    assert.equal(T('Backup não encontrado.'), 'Backup not found.');
    assert.equal(T('Backup incompleto: {v0} de {v1} arquivos.', { v0: 3, v1: 10 }), 'Incomplete backup: 3 of 10 files.');
    setMainLocale('de');
    assert.equal(T('Jogo fechado.'), 'Spiel geschlossen.');
    assert.equal(T('frase que não existe'), 'frase que não existe');
    setMainLocale('pt-BR');
    assert.equal(T('Backup incompleto: {v0} de {v1} arquivos.', { v0: 3, v1: 10 }), 'Backup incompleto: 3 de 10 arquivos.');
  });
});
