import { useApp } from '../state/AppContext';

/** "Nunca mais mostrar este aviso", nos avisos que abrem sozinhos. Dá para religar em Configurações. */
export function NeverAgain({ checked, onChange, testid }: { checked: boolean; onChange(v: boolean): void; testid: string }) {
  const { t } = useApp();
  return (
    <label className="check-row never-again">
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} data-testid={testid} />
      <span>
        <strong>{t('neverAgain')}</strong>
        <small>{t('neverAgainHint')}</small>
      </span>
    </label>
  );
}
