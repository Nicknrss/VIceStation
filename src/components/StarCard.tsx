import { APP_REPO, type PlayStats } from '../../shared/types';
import { api } from '../api';
import { useApp } from '../state/AppContext';

const SNOOZE_DAYS = 14;
const REPO_URL = `https://github.com/${APP_REPO.owner}/${APP_REPO.repo}`;
export const openRepo = () => void api.openExternal(REPO_URL);

/**
 * Convite para dar uma estrela no GitHub, na Visão geral: só depois de jogar uma vez pelo VIceStation, sem bloquear nada.
 * "Agora não" volta em 14 dias; abrir o GitHub ou "Já dei" encerra de vez.
 */
export function StarCard({ stats }: { stats: PlayStats | null }) {
  const { t, settings, update } = useApp();
  const until = settings.starPrompt;
  if (!stats?.sessions || until === 'done' || (until && Date.parse(until) > Date.now())) return null;
  const answer = (value: string) => void update({ starPrompt: value });
  return (
    <article className="settings-card star-card" data-testid="star-card">
      <h2>★ {t('starTitle')}</h2>
      <p>{t('starText')}</p>
      <div className="button-row">
        <button
          className="button primary"
          data-testid="star-go"
          onClick={() => {
            openRepo();
            answer('done');
          }}
        >
          {t('starGo')}
        </button>
        <button className="button text" data-testid="star-done" onClick={() => answer('done')}>
          {t('starDone')}
        </button>
        <button className="button text" data-testid="star-later" onClick={() => answer(new Date(Date.now() + SNOOZE_DAYS * 86400000).toISOString())}>
          {t('starLater')}
        </button>
      </div>
    </article>
  );
}
