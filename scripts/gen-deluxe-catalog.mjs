/**
 * Gera os ajustes do motor nativo do VIctory Bogdy, do scripts\settings.schema.json de cada pacote:
 *   shared/larp/deluxe-catalog.ts          edição AMD (V3.2 DELUXE, V3.3 em diante)
 *   shared/larp/bogdy-nvidia-catalog.ts    edição NVIDIA (V1.1 em diante)
 * Só entram as opções já traduzidas nos outros ports; as novas ficam no F10 do jogo (o VIceStation as mantém no arquivo).
 *
 *   npm run build && node scripts/gen-deluxe-catalog.mjs <amd|nvidia> <caminho do settings.schema.json>
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const { anySetting } = createRequire(import.meta.url)(path.join(ROOT, 'build', 'shared', 'larp', 'port-settings.js'));
const schema = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const left = [];
const items = schema.settings.flatMap(s => {
  if (s.type !== 'choice' || s.read_only || !anySetting(s.key)) return left.push(s.key), [];
  return [{ key: s.key, section: s.section, label: s.label.en, about: s.about.en, choices: s.values.filter(v => v !== 'default'), when: s.apply === 'restart' ? { kind: 'start', ...(s.restart_reason ? { why: s.restart_reason } : {}) } : { kind: 'now' }, env: s.force_env ?? null }];
});
const nvidia = process.argv[2] === 'nvidia';
const [file, name] = nvidia ? ['bogdy-nvidia-catalog.ts', 'BOGDY_NVIDIA'] : ['deluxe-catalog.ts', 'DELUXE'];
fs.writeFileSync(
  path.join(ROOT, 'shared', 'larp', file),
  `/**\n * Ajustes do motor nativo do VIctory Bogdy, edição ${nvidia ? 'NVIDIA' : 'AMD'}. Gerado por scripts/gen-deluxe-catalog.mjs do\n * settings.schema.json do pacote; não editar à mão. Fonte: GPL-3.0.\n */\nimport type { LarpSettingDef } from './catalog';\n\nexport const ${name}_SETTINGS_VERSION = '${schema.engine}';\n\nexport const ${name}_SETTINGS: LarpSettingDef[] = ${JSON.stringify(items, null, 1)};\n`,
);
console.log('opções:', items.length, 'só no F10:', left.join(' '));
