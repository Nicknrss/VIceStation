import { useEffect, useState, type ReactNode } from 'react';
import { PORT_NAMES } from '../../shared/types';
import { coreVersion } from '../../shared/versions';
import { newsGroups, newsSince } from '../../shared/whats-new';
import { api } from '../api';
import type { StringKey } from '../i18n';
import { useApp } from '../state/AppContext';
import { NEWS_LABEL } from '../dashboard/pages/NewsPage';
import { NoticeDialog } from './NoticeDialog';
import { ReleaseNotes } from './ReleaseNotes';

/** Há novidade para mostrar? A do VIceStation, uma vez por versão e só para quem atualizou; ou a do port recém-atualizado. */
export function useWhatsNew(): 'app' | 'game' | null {
  const { info, settings } = useApp();
  const updated = settings.onboarding.completed && settings.onboarding.appVersion !== info.version && settings.newsSeen !== info.version;
  if (info.quietNews) return null;
  return updated && newsSince(settings.updatedFrom, info.version).length ? 'app' : settings.portNews ? 'game' : null;
}

/** Tudo o que mudou desde a versão de onde a pessoa saiu. A lista inteira fica na aba Novidades. */
function AppNewsDialog({ onClose }: { onClose(): void }) {
  const { t, info, settings } = useApp();
  const from = settings.updatedFrom;
  const groups = newsSince(from, info.version);
  return (
    <Frame title={t('newsTitle')} sub={from && groups.length > 1 ? t('newsSince', { from: `v${from}`, to: `v${info.version}` }) : `VIceStation ${info.version}`} kind="app" onClose={onClose}>
      {groups.map(g => (
        <section key={g.version} className="news-version" data-testid="news-version" data-version={g.version}>
          {groups.length > 1 && <h3>{g.version}</h3>}
          {newsGroups(g.items).map((part, _i, all) => (
            <div key={part.page ?? ''}>
              {all.length > 1 && <h4>{part.page ? t(NEWS_LABEL[part.page]) : 'VIceStation'}</h4>}
              <ul className="news-list">
                {part.items.map(k => (
                  <li key={k}>{t(k as StringKey)}</li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ))}
      <p className="muted-note">{t('newsWhere', { menu: t('myGame'), tab: t('newsTab') })}</p>
    </Frame>
  );
}

function Frame({ title, sub, kind, onClose, children }: { title: string; sub: string; kind: string; onClose(): void; children: ReactNode }) {
  const { t } = useApp();
  return (
    <NoticeDialog
      titleId="news-title"
      title={title}
      sub={sub}
      data-testid="whats-new"
      data-kind={kind}
      actions={
        <button className="button primary" autoFocus onClick={onClose} data-testid="whats-new-ok" data-gamepad-cancel>
          {t('newsOk')}
        </button>
      }
    >
      {children}
    </NoticeDialog>
  );
}

/** Notas da versão de um port, como o autor as publicou. */
export function useGameNotes(port: string | null | undefined, version: string | null | undefined): string | null {
  const [body, setBody] = useState<string | null>(null);
  useEffect(() => {
    if (!port || !version) return;
    let alive = true;
    void api
      .cachedLarpReleases()
      .then(r => alive && setBody(r?.releases.find(x => x.port === port && (x.tag === version || coreVersion(x.tag) === coreVersion(version)))?.body.trim() ?? ''))
      .catch(() => alive && setBody(''));
    return () => {
      alive = false;
    };
  }, [port, version]);
  return body;
}

export function WhatsNew({ kind }: { kind: 'app' | 'game' }) {
  const { t, info, settings, update } = useApp();
  const news = settings.portNews;
  const body = useGameNotes(news?.port, news?.version);
  if (kind === 'app') return <AppNewsDialog onClose={() => void update({ newsSeen: info.version })} />;
  if (!news) return null;
  return (
    <Frame title={t('newsGameTitle', { port: PORT_NAMES[news.port] })} sub={news.version} kind="game" onClose={() => void update({ portNews: null })}>
      {body ? (
        <>
          <p>{t('newsGameText')}</p>
          <div className="release-notes">
            <ReleaseNotes text={body} />
          </div>
        </>
      ) : (
        body !== null && <p>{t('newsNone')}</p>
      )}
    </Frame>
  );
}
