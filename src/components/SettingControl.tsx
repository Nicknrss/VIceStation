import type { LarpSettingDef } from '../../shared/larp/catalog';

/**
 * Controle de um ajuste do F10, escolhido pelo formato das opções:
 * - até 4 opções curtas: botões segmentados ("Padrão" + as opções), se couberem numa linha;
 * - escala numérica com 5 ou mais valores: controle deslizante, com "Padrão" ao lado;
 * - o resto (resoluções, idiomas, listas longas): lista suspensa.
 * "default" é sempre o valor do jogo (a linha fica fora do settings.ini).
 */
export type ControlKind = 'segmented' | 'slider' | 'select';

const NUMERIC = /^(off|[+-]?\d+(\.\d+)?%?|\d+\/\d+)$/;

export function controlKind(def: LarpSettingDef, value: string): ControlKind {
  // Um valor fora da lista (escrito à mão no settings.ini) só cabe na lista suspensa.
  if (value !== 'default' && !def.choices.includes(value)) return 'select';
  if (def.choices.length <= 4) return 'segmented';
  if (def.choices.length >= 5 && def.choices.every(c => NUMERIC.test(c))) return 'slider';
  return 'select';
}

export function SettingControl({
  def,
  value,
  disabled,
  label,
  defaultLabel,
  choiceLabel,
  onChange,
}: {
  def: LarpSettingDef;
  value: string;
  disabled: boolean;
  label: string;
  defaultLabel: string;
  choiceLabel(choice: string): string;
  onChange(value: string): void;
}) {
  let kind = controlKind(def, value);
  // Nomes longos (ex.: "DLSS (NVIDIA)", ou em alemão) não cabem numa linha de botões: lista suspensa.
  if (kind === 'segmented' && [defaultLabel, ...def.choices.map(choiceLabel)].reduce((n, l) => n + l.length + 3, 0) > 58) kind = 'select';

  if (kind === 'segmented') {
    const options = ['default', ...def.choices];
    return (
      <div className="segmented gs-seg" role="radiogroup" aria-label={label}>
        {options.map(c => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={value === c}
            className={value === c ? 'active' : ''}
            disabled={disabled}
            data-choice={c}
            onClick={() => onChange(c)}
          >
            {c === 'default' ? defaultLabel : choiceLabel(c)}
          </button>
        ))}
      </div>
    );
  }

  if (kind === 'slider') {
    const index = def.choices.indexOf(value);
    const isDefault = value === 'default';
    return (
      <div className={`gs-slider${isDefault ? ' is-default' : ''}`}>
        <button type="button" className={`gs-chip${isDefault ? ' active' : ''}`} disabled={disabled} data-choice="default" onClick={() => onChange('default')}>
          {defaultLabel}
        </button>
        <input
          type="range"
          min={0}
          max={def.choices.length - 1}
          step={1}
          value={isDefault ? 0 : index}
          disabled={disabled}
          aria-label={label}
          aria-valuetext={isDefault ? defaultLabel : choiceLabel(value)}
          onChange={e => onChange(def.choices[Number(e.target.value)])}
        />
        <output className="gs-slider-value">{isDefault ? '—' : choiceLabel(value)}</output>
      </div>
    );
  }

  return (
    <select className="select-control" value={value} disabled={disabled} onChange={e => onChange(e.target.value)} aria-label={label}>
      <option value="default">{defaultLabel}</option>
      {def.choices.map(c => (
        <option key={c} value={c}>
          {choiceLabel(c)}
        </option>
      ))}
      {value !== 'default' && !def.choices.includes(value) && <option value={value}>{value}</option>}
    </select>
  );
}
