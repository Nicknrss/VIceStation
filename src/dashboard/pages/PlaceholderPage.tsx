import type { StringKey } from '../../i18n';
import { useApp } from '../../state/AppContext';

type Page = 'updates' | 'achievements' | 'backups' | 'saves';

const CONTENT: Record<Page, [StringKey, StringKey, StringKey]> = {
  updates: ['updatesTitle', 'updatesText', 'updatesNext'],
  achievements: ['achievementsTitle', 'achievementsText', 'achievementsNext'],
  backups: ['backupsTitle', 'backupsText', 'backupsNext'],
  saves: ['savesTitle', 'savesText', 'savesNext'],
};

/**
 * Páginas cuja função real ainda não existe. Elas dizem claramente o que falta e o que está planejado,
 * em vez de exibir dados fictícios ou botões que não fazem nada.
 */
export function PlaceholderPage({ page }: { page: Page }) {
  const { t, info } = useApp();
  const [title, text, next] = CONTENT[page];
  return (
    <article className="settings-card" data-testid={`placeholder-${page}`}>
      <div className="eyebrow">
        {t(page)} · VICE STATION {info.version}
      </div>
      <h2>{t(title)}</h2>
      <p>{t(text)}</p>
      <div className="muted-note">{t(next)}</div>
      <span className="muted-tag">{t('notImplementedTag')}</span>
    </article>
  );
}
