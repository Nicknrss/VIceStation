import { useApp } from '../state/AppContext';

/** Onde as conquistas ficam agora: elas tinham aba própria até a 3.7.1. Some depois de aberta ou dispensada. */
export function AchMoved({ onOpen }: { onOpen(): void }) {
  const { t, settings, update } = useApp();
  if (settings.achMovedSeen) return null;
  const done = () => void update({ achMovedSeen: true });
  return (
    <aside className="ach-moved" data-testid="ach-moved">
      <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 4h8v5a4 4 0 0 1-8 0V4ZM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 20h6" /></svg>
      <div>
        <strong>{t('achMovedTitle')}</strong>
        <p>{t('achMovedText')}</p>
      </div>
      <div className="button-row">
        <button className="button primary" onClick={() => { done(); onOpen(); }} data-testid="ach-moved-open">{t('codexAwardsAll')}</button>
        <button className="button text" onClick={done} data-testid="ach-moved-close">{t('newsOk')}</button>
      </div>
    </aside>
  );
}
