import { useEffect, useState } from 'react';
import { ACHIEVEMENTS, ACHIEVEMENTS_TOTAL_G } from '../../shared/achievements';
import { achievementName } from '../../shared/achievement-texts';
import { awardRoute, CODEX_ORIGIN } from '../../shared/codex';
import type { AchievementsState } from '../../shared/types';
import { api } from '../api';
import { AchievementIcon } from '../components/AchievementIcon';
import type { StringKey } from '../i18n';
import { useApp } from '../state/AppContext';
import { useGameArt } from '../state/useGame';

/** O que a tela do Codex conta para a capa (assets/codex/pad.js). Sem um dado, a capa mostra o texto geral. */
export interface CoverData {
  save: boolean;
  place: string | null;
  percent: string | null;
  goals: [number, number] | null;
}

/** As páginas do Codex, pelo nome que a barra do VIceStation mostra. */
const TITLES: Record<string, StringKey> = {
  guia: 'codexGuide', dicas: 'codexTips', mapa: 'codexMap', missoes: 'codexMissions', segredos: 'codexSecrets', codigos: 'codexCodes', armas: 'codexArms', carros: 'codexArms',
  conquistas: 'codexAwards', comunidade: 'codexCommunity', mods: 'codexCommunity', busca: 'codexSearch', save: 'codexSettings', config: 'codexSettings',
};
/** Da mesma história: dentro de uma, dá para ir direto às outras. */
const STORY = ['missoes', 'segredos', 'codigos'];
/** Fotos do jogo na gta.wiki, a mesma fonte do Codex, que as baixa e guarda. Todas têm original de 1.917 px ou mais: ficam nítidas em 1440p. */
const OFFICIAL = 'OfficialScreenshots-GTAVI-PromotionalWebsite-';
const PHOTOS: Record<string, string> = {
  inicio: `${OFFICIAL}JasonDuval-SS5.jpg`, // sem o jogo instalado, a arte dele não existe
  guia: `${OFFICIAL}JasonDuval-SS1.jpg`, missoes: `${OFFICIAL}LuciaCaminos14.jpg`, segredos: 'Aliens-GTAVI-UFO.png', codigos: 'Safe-GTAVI-280.jpg',
  'armas/lendarias': 'WeaponVariant-GTAVI-DazzlerDW9.jpg', 'armas/montar': 'WeaponVariant-GTAVI-KingpinHeathen.jpg', 'armas/comprar': 'WeaponVariant-GTAVI-ViceCityHeathen.jpg',
  carros: 'Zorrusso-GTAVI-FrontQuarter.png', comunidade: '3DUniversePortal-GTAVI.png', save: `${OFFICIAL}RaulBautista-SS1.jpg`,
  'dicas/dinheiro': `${OFFICIAL}BoobieIke-SS2.jpg`, 'dicas/itens': 'BignessBackpack-GTAVI-AnExtendedLook.png', 'dicas/lojas': `${OFFICIAL}UltimateEdition-ViceCityStyle02.jpg`,
  'dicas/tatuagens': 'TwaPonyaTattoo-GTAVI-Interior.jpg', 'dicas/cabelo': 'KurtsBarberShop-GTAVI-Interior.jpg', 'dicas/maquiagem': `${OFFICIAL}RealDimez-SS2.jpg`,
  'dicas/personagens': `${OFFICIAL}RaulBautista-SS2.jpg`, 'dicas/animais': 'UniquePanther-GTAVI.jpg',
};
const photoUrl = (route: string) => (route === 'mapa' ? `${CODEX_ORIGIN}/map/tiles/jogo/base.webp` : PHOTOS[route] && `${CODEX_ORIGIN}/__img/${encodeURIComponent(`https://gta.wiki/images/thumb/${PHOTOS[route]}/1280px-${PHOTOS[route]}`)}`);
const PAGES: StringKey[] = ['codexPageTop', 'codexPageGuides', 'codexPageRest'];
const FIRST_AWARDS = ACHIEVEMENTS.map(a => a.id).slice(1, 7);
const NAMES = new Map(ACHIEVEMENTS.map(a => [a.id, a.name]));
const base = (route: string) => route.split('/')[0];
/** A página da capa em que se estava: abrir um bloco e voltar cai na mesma. */
let lastPage = 0;

/** A capa da aba, em três páginas: os destaques, os guias e o resto. Um mosaico, com o lugar de cada bloco em styles.css (.codex-tiles). */
export function CodexCover({ data, onOpen, onAct }: { data: CoverData | null; onOpen(route: string): void; onAct(act: 'next' | 'overlay'): void }) {
  const { t, locale } = useApp();
  const art = useGameArt();
  const [page, setPage] = useState(lastPage);
  const [ach, setAch] = useState<AchievementsState | null>(null);
  useEffect(() => {
    const load = () => void api.getAchievements().then(setAch, () => undefined);
    load();
    return api.onAchievementsDetected(load);
  }, []);
  useEffect(() => {
    if (lastPage === page) return;
    lastPage = page;
    // Trocou de página pelo controle: o bloco em foco saiu da tela.
    if (document.body.dataset.input === 'pad') document.querySelector<HTMLElement>('.codex-tiles button')?.focus({ preventScroll: true });
  }, [page]);
  const won = ach ? ACHIEVEMENTS.filter(a => ach.unlocked[a.id]) : [];
  const recent = [...won].sort((a, b) => ach!.unlocked[b.id].at.localeCompare(ach!.unlocked[a.id].at)).map(a => a.id);
  const icons = [...recent, ...FIRST_AWARDS.filter(id => !recent.includes(id))].slice(0, 6);
  const tile = (route: string, title: StringKey, sub?: StringKey) => {
    const url = photoUrl(route);
    return (
      <button className={`codex-tile${route === 'mapa' ? ' map' : ''}`} onClick={() => onOpen(route)} data-cover={route}>
        <span className="codex-photo" style={url ? { backgroundImage: `url("${url}")` } : undefined} aria-hidden="true" />
        <strong>{t(title)}</strong>
        {sub && <span>{t(sub)}</span>}
      </button>
    );
  };
  return (
    <div className="codex-cover" data-testid="codex-cover" data-cover-page={page}>
      <nav className="page-tabs" aria-label={t('codex')}>
        {PAGES.map((k, i) => (
          <button key={k} type="button" className={i === page ? 'active' : ''} aria-current={i === page ? 'page' : undefined} onClick={() => setPage(i)} data-testid={`codex-tab-${i}`}>{t(k)}</button>
        ))}
        <span className="codex-quick">
          <button type="button" className="button secondary small" onClick={() => onOpen('busca')} data-cover="busca">{t('codexSearch')}</button>
          <button type="button" className="button secondary small" onClick={() => onAct('overlay')} data-testid="codex-overlay">{t('codexOverlay')}</button>
        </span>
      </nav>
      {page === 0 && (
        <div className="codex-tiles top">
          <div className="codex-tile big">
            <span className="codex-photo" style={{ backgroundImage: [art?.wide ?? `${CODEX_ORIGIN}/__art`, photoUrl('inicio'), `${CODEX_ORIGIN}/map/cover.webp`].map(u => `url("${u}")`).join(', ') }} aria-hidden="true" />
            <h2>{data?.save ? (data.place ? t('codexStopped', { place: data.place }) : t('codexWelcomeBack')) : t('codexIntro')}</h2>
            <span data-testid="codex-progress">
              {data?.save && data.percent && data.goals ? t('codexProgress', { percent: data.percent, done: data.goals[0], total: data.goals[1] }) : t('codexIntroSub')}
            </span>
            <div className="button-row">
              {data && !data.save ? (
                <button className="button primary" onClick={() => onOpen('save')}>{t('codexConnect')}</button>
              ) : (
                <button className="button primary" onClick={() => onAct('next')} data-testid="codex-next">{t('codexMissing')}</button>
              )}
              <button className="button secondary" onClick={() => setPage(1)} data-testid="codex-guides">{t('codexPageGuides')}</button>
            </div>
          </div>
          <section className="codex-tile awards" aria-label={t('codexAwards')} data-testid="codex-awards">
            <div className="codex-awards-head">
              <div>
                <h2>{t('codexAwards')}</h2>
                <span>{t('codexAwardsSub')}</span>
              </div>
              <div className="codex-awards-count">
                <strong data-testid="codex-awards-count">{t('codexCount', { n: won.length, total: ACHIEVEMENTS.length })}</strong>
                <span>{won.reduce((n, a) => n + a.gamerscore, 0)} / {ACHIEVEMENTS_TOTAL_G} G</span>
              </div>
            </div>
            <div className="ach-bar" aria-hidden="true"><span style={{ width: `${(won.length / ACHIEVEMENTS.length) * 100}%` }} /></div>
            <div className="codex-awards-row">
              {icons.map(id => {
                const name = achievementName(id, NAMES.get(id)!, locale);
                return (
                  <button key={id} onClick={() => onOpen(awardRoute(id))} title={name} aria-label={name} data-cover={awardRoute(id)}>
                    <AchievementIcon id={id} size={120} locked={!!ach && !ach.unlocked[id]} />
                  </button>
                );
              })}
            </div>
            <button className="button primary" onClick={() => onOpen('conquistas')} data-cover="conquistas">{t('codexAwardsAll')}</button>
          </section>
          {tile('guia', 'codexGuide', 'codexGuideSub')}
          {tile('mapa', 'codexMap', 'codexMapSub')}
          {tile('missoes', 'codexMissions', 'codexMissionsSub')}
        </div>
      )}
      {page === 1 && (
        <div className="codex-tiles guides">
          {tile('guia', 'codexGuide', 'codexGuideSub')}
          {tile('missoes', 'codexMissions', 'codexMissionsSub')}
          {tile('segredos', 'codexSecrets', 'codexSecretsSub')}
          {tile('codigos', 'codexCodes', 'codexCodesSub')}
          {tile('dicas/personagens', 'tipPeople')}
          {tile('dicas/dinheiro', 'tipMoney')}
          {tile('dicas/lojas', 'tipShops')}
          {tile('dicas/itens', 'tipGear')}
          {tile('dicas/tatuagens', 'tipTattoos')}
          {tile('dicas/animais', 'tipAnimals')}
          {tile('dicas/cabelo', 'tipHair')}
          {tile('dicas/maquiagem', 'tipMakeup')}
        </div>
      )}
      {page === 2 && (
        <div className="codex-tiles rest">
          {tile('armas/lendarias', 'codexLegend', 'codexLegendSub')}
          {tile('armas/montar', 'codexBuild', 'codexBuildSub')}
          {tile('carros', 'codexCars', 'codexArmsSub')}
          {tile('comunidade', 'codexCommunity')}
          {tile('armas/comprar', 'codexAllArms')}
          {tile('save', 'codexSettings')}
        </div>
      )}
    </div>
  );
}

/** Dentro de uma página: voltar à capa, o nome dela e as páginas irmãs. */
export function CodexBar({ route, onHome, onOpen }: { route: string; onHome(): void; onOpen(route: string): void }) {
  const { t } = useApp();
  const page = base(route);
  const story = STORY.includes(page);
  return (
    <div className="codex-bar">
      <button className="button secondary small" onClick={onHome} data-testid="codex-back">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        {t('codex')}
      </button>
      <h1 className={story ? 'visually-hidden' : undefined} data-testid="page-title">{t(TITLES[page] ?? 'codex')}</h1>
      {story && (
        <div className="codex-siblings">
          {STORY.map(r => <button key={r} className={`button secondary small${r === page ? ' selected' : ''}`} aria-current={r === page ? 'page' : undefined} onClick={() => onOpen(r)} data-sibling={r}>{t(TITLES[r])}</button>)}
        </div>
      )}
    </div>
  );
}
