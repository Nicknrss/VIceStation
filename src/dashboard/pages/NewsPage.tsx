import { NEWS_DATE, NEWS_PAGE, newsGroups, newsSince, type NewsPageId } from '../../../shared/whats-new';
import type { StringKey } from '../../i18n';
import { useApp } from '../../state/AppContext';

export const NEWS_LABEL: Record<NewsPageId, StringKey> = { overview: 'overview', codex: 'codex', mods: 'mods', servers: 'servers', modmenu: 'modMenu', game: 'myGame', gameSettings: 'gameSettings', updates: 'updates', news: 'newsTab', controls: 'controls', saves: 'savesTab', troubleshoot: 'troubleshoot', settings: 'settings' };

/** Novidades: o que mudou em cada versão do VIceStation, para rever quando quiser, com um atalho para onde a mudança está. */
export function NewsPage({ onOpen }: { onOpen(page: NewsPageId): void }) {
  const { t, info, locale } = useApp();
  const versions = newsSince('0', info.version);
  return (
    <div className="news-page" data-testid="news-page">
      {versions.map(({ version, items }) => (
        <section key={version} className="settings-card news-card" data-testid="news-card" data-version={version}>
          <header>
            <h2>{version}</h2>
            {NEWS_DATE[version] && <time dateTime={NEWS_DATE[version]}>{new Date(`${NEWS_DATE[version]}T12:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })}</time>}
            {version === info.version && <span className="badge ts-ok">{t('newsHere')}</span>}
          </header>
          {newsGroups(items).map((g, _i, all) => {
            const go = (k: string, page: NewsPageId | null | undefined) =>
              page && page !== 'news' && (
                <button className="button secondary small" onClick={() => onOpen(page)} data-testid={`news-go-${k}`}>
                  {t('newsGo', { page: t(NEWS_LABEL[page]) })}
                </button>
              );
            const grouped = all.length > 1;
            return (
              <div key={g.page ?? ''} className={grouped ? 'news-group' : undefined}>
                {grouped && (
                  <div className="news-group-head">
                    <h3>{g.page ? t(NEWS_LABEL[g.page]) : 'VIceStation'}</h3>
                    {go(g.items[0], g.page)}
                  </div>
                )}
                <ul>
                  {g.items.map(k => (
                    <li key={k}>
                      <p>{t(k as StringKey)}</p>
                      {!grouped && go(k, NEWS_PAGE[k])}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
}
