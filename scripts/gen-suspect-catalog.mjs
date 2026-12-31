/**
 * Gera shared/larp/suspect-native-catalog.ts: os ajustes do Suspect Nativo que ficam no settings.ini dele, da tabela do
 * launcher (launcher/src-tauri/src/native_settings.rs, só lido como texto). Entram as opções já traduzidas nos outros
 * ports; as novas e as do menu_style.ini ficam no menu F1 do jogo.
 *
 *   npm run build && node scripts/gen-suspect-catalog.mjs <versão> <caminho do native_settings.rs>
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const { anySetting } = createRequire(import.meta.url)(path.join(ROOT, 'build', 'shared', 'larp', 'port-settings.js'));
const [version, file] = process.argv.slice(2);
const WHEN = { live: 'now', frame_reset: 'reset', restart: 'start' };
const left = [];
const items = [];
for (const m of fs.readFileSync(file, 'utf8').matchAll(/^    d\("(\w+)", "(\w+)", "(\w+)", &\[([^\]]*)\], "(\w+)", (\w+), (\w+)\),/gm)) {
  const [, key, , , values, when, at] = m;
  const base = anySetting(key);
  if (at === 'MENU' || !base) {
    left.push(key);
    continue;
  }
  const section = at === 'UNTESTED' ? 'untested' : 'picture';
  items.push({ key, section, label: base.label, about: base.about, choices: [...values.matchAll(/"([^"]*)"/g)].map(v => v[1]), when: { kind: WHEN[when] }, env: null });
}
if (items.length < 50) throw new Error(`só ${items.length} opções: a tabela mudou de formato`);
fs.writeFileSync(
  path.join(ROOT, 'shared', 'larp', 'suspect-native-catalog.ts'),
  `/**\n * Ajustes do Suspect Nativo (settings.ini). Gerado por scripts/gen-suspect-catalog.mjs do native_settings.rs do launcher\n * dele; não editar à mão. Fonte: GPL-3.0.\n */\nimport type { LarpSettingDef } from './catalog';\n\nexport const SUSPECT_NATIVE_VERSION = '${version}';\n\nexport const SUSPECT_NATIVE_SETTINGS: LarpSettingDef[] = ${JSON.stringify(items, null, 1)};\n`,
);
console.log('opções:', items.length, 'só no F1:', left.join(' '));
