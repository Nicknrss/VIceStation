// Toda conquista tem ícone próprio e descrição traduzida nos 13 idiomas além do inglês original.
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { ROOT } from './_helpers.mjs';

const { ACHIEVEMENTS } = await import('../shared/achievements.ts');
const { ACHIEVEMENT_DESCRIPTIONS, achievementDescription } = await import('../shared/achievement-texts.ts');
const { LOCALES } = await import('../shared/types.ts');

test('cada conquista tem um ícone próprio', async () => {
  const { ICONS, GLYPHS } = createRequire(import.meta.url)(path.join(ROOT, 'build/shared/achievement-glyphs.js'));
  assert.deepEqual(ACHIEVEMENTS.map(a => a.id).filter(id => !ICONS[id] || !GLYPHS[ICONS[id]]), []);
});

test('descrições traduzidas em todos os idiomas, com o inglês original como reserva', () => {
  for (const locale of LOCALES.filter(l => l !== 'en')) {
    const table = ACHIEVEMENT_DESCRIPTIONS[locale];
    assert.ok(table, locale);
    for (const a of ACHIEVEMENTS) assert.ok(table[a.id]?.trim(), `${locale}: ${a.id}`);
  }
  assert.equal(achievementDescription('trust', 'Complete Breakfast Run.', 'en'), 'Complete Breakfast Run.');
  assert.equal(achievementDescription('trust', 'Complete Breakfast Run.', 'pt-BR'), 'Conclua Breakfast Run.');
});
