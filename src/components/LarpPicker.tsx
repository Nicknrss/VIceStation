import { useEffect, useState } from 'react';
import type { LarpInfo, Profile } from '../../shared/types';
import { api, errorMessage } from '../api';
import { useApp } from '../state/AppContext';
import { recommendedProfile } from '../state/useGame';

/** Seleção da pasta do LARP com o resultado da validação (usado no onboarding e em Meu jogo). */
export function LarpPicker({ info, onInfo }: { info: LarpInfo | null; onInfo(info: LarpInfo): void }) {
  const { t, settings, setSettings } = useApp();
  const [error, setError] = useState('');

  async function choose() {
    setError('');
    try {
      const r = await api.chooseLarpDir();
      if (!r) return;
      onInfo(r);
      // O main grava larpDir quando a pasta é válida; recarregamos as configurações para refletir.
      if (r.ok) setSettings(await api.getSettings());
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  const shown = info ?? null;
  return (
    <>
      <div className="folder-picker">
        <div className="folder-icon">▤</div>
        <div className="folder-copy">
          <strong>{shown?.build?.title || (settings.larpDir ? t('larpFolder') : t('noLarp'))}</strong>
          <span title={shown?.dir ?? settings.larpDir ?? undefined}>{shown?.dir ?? settings.larpDir ?? t('larpHint')}</span>
        </div>
        <button className="button secondary" onClick={() => void choose()} data-testid="choose-larp">
          {settings.larpDir ? t('changeLarp') : t('chooseLarp')}
        </button>
      </div>
      {error && <div className="inline-result error">{error}</div>}
      {shown && (
        <ul className="check-list" data-testid="larp-checks">
          {shown.problems.map(p => (
            <li key={p} className="error">
              {p}
            </li>
          ))}
          {shown.ok && shown.integrity === 'ok' && <li className="ok">{t('integrityOk')}</li>}
          {shown.warnings.map(w => (
            <li key={w} className="warn">
              {w}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** O console que o port vai usar de verdade ao jogar (no VIctory Bogdy, o modo de imagem pode escolher outro). */
export function useConsole(): Profile {
  const { settings } = useApp();
  const chosen = settings.profile ?? recommendedProfile(settings.systemInfo) ?? 'series-x';
  const [real, setReal] = useState<Profile>(chosen);
  useEffect(() => {
    let alive = true;
    setReal(chosen);
    void api.getConsole(chosen).then(p => alive && setReal(p));
    return () => {
      alive = false;
    };
    // settings inteiro: escolher de novo o mesmo console também pode ter mudado o modo de imagem do port.
  }, [chosen, settings]);
  return real;
}

/** Selo "Series X" / "Series S" do modo em uso. */
export function ConsoleBadge() {
  const { t } = useApp();
  const id = useConsole();
  return (
    <span className={`console-badge ${id}`} data-testid="console-badge" data-console={id}>
      {t(id === 'series-s' ? 'seriesS' : 'seriesX')}
    </span>
  );
}

/** Escolha do perfil Series X / Series S com a recomendação baseada na VRAM. */
export function ProfilePicker() {
  const { t, settings, update } = useApp();
  const rec = recommendedProfile(settings.systemInfo);
  const current = useConsole();
  const options: { id: Profile; title: 'seriesX' | 'seriesS'; text: 'seriesXText' | 'seriesSText' }[] = [
    { id: 'series-x', title: 'seriesX', text: 'seriesXText' },
    { id: 'series-s', title: 'seriesS', text: 'seriesSText' },
  ];
  return (
    <div className="profile-options" role="radiogroup" aria-label={t('profileLabel')}>
      {options.map(o => (
        <button
          key={o.id}
          role="radio"
          aria-checked={current === o.id}
          className={`profile-option${current === o.id ? ' selected' : ''}`}
          onClick={() => void update({ profile: o.id })}
          data-profile={o.id}
        >
          <span className="profile-head">
            <strong>{t(o.title)}</strong>
            {rec === o.id && <span className="badge">{t('recommended')}</span>}
          </span>
          <span className="profile-text">{t(o.text)}</span>
        </button>
      ))}
    </div>
  );
}
