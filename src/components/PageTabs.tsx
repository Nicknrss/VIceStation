import type { StringKey } from '../i18n';
import { useApp } from '../state/AppContext';
import type { PageId } from '../dashboard/Dashboard';

/** As partes de uma aba do menu (Meu jogo: instalação, ajustes e atualizações). */
export function PageTabs({ tabs, page, go }: { tabs: { id: PageId; tab: StringKey; dot?: boolean }[]; page: PageId; go(id: PageId): void }) {
  const { t } = useApp();
  return (
    <nav className="page-tabs" aria-label={t(tabs[0].tab)} data-testid="page-tabs">
      {tabs.map(x => (
        <button key={x.id} type="button" className={x.id === page ? 'active' : ''} aria-current={x.id === page ? 'page' : undefined} data-tab={x.id} onClick={() => go(x.id)}>
          {t(x.tab)}
          {x.dot && <span className="nav-dot" data-testid={`tab-dot-${x.id}`} aria-hidden="true" />}
        </button>
      ))}
    </nav>
  );
}
