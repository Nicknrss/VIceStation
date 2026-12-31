import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { StringKey } from '../i18n';
import { useApp } from '../state/AppContext';
import type { PageId } from '../dashboard/Dashboard';

interface Step {
  page: PageId;
  /** A função em destaque (data-testid, ou mais de um, por ordem de preferência); sem ela na tela (port sem essa opção), só o cartão aparece. */
  target: string;
  /** Aba interna da página onde a função fica (data-testid do botão). */
  tab?: string;
  title: StringKey;
  text: StringKey;
}

/** As partes do guia, na ordem do menu, e as funções de cada uma. */
const CHAPTERS: { label: StringKey; steps: Step[] }[] = [
  {
    label: 'overview',
    steps: [
      { page: 'overview', target: 'play', title: 'play', text: 'gPlay' },
      { page: 'overview', target: 'port-switch', title: 'gtSwitch', text: 'gSwitch' },
      { page: 'overview', target: 'ov-playtime', title: 'ovPlaytime', text: 'gTime' },
      { page: 'overview', target: 'ov-compat', title: 'fitTitle', text: 'gFit' },
    ],
  },
  {
    label: 'codex',
    steps: [
      { page: 'codex', target: 'codex-awards', tab: 'codex-tab-0', title: 'codexAwards', text: 'achMovedText' },
      { page: 'codex', target: 'codex-cover', tab: 'codex-tab-1', title: 'codexPageGuides', text: 'gCodex' },
      { page: 'codex', target: 'codex-window', title: 'mapOpenWindow', text: 'gCodexWindow' },
    ],
  },
  {
    label: 'myGame',
    steps: [
      { page: 'game', target: 'installed-ports', title: 'portsTitle', text: 'gPorts' },
      { page: 'game', target: 'mode-card', title: 'gtModes', text: 'gModes' },
      { page: 'game', target: 'editions-card', title: 'gtEditions', text: 'gEditions' },
      { page: 'game', target: 'quick-settings', title: 'quickTitle', text: 'gQuick' },
    ],
  },
  {
    label: 'gameSettings',
    steps: [
      { page: 'gameSettings', target: 'autotune', tab: 'gs-tab-recommended', title: 'recTitle', text: 'gRec' },
      { page: 'gameSettings', target: 'gs-toolbar', tab: 'gs-tab-graphics', title: 'gsSearchAll', text: 'gAll' },
      { page: 'gameSettings', target: 'xfer-card', tab: 'gs-tab-files', title: 'gsTabFiles', text: 'gFiles' },
    ],
  },
  {
    label: 'updates',
    steps: [
      { page: 'updates', target: 'update-overview', title: 'gtCheck', text: 'gCheck' },
      { page: 'updates', target: 'larp-update-mode', title: 'gtAuto', text: 'gAuto' },
      { page: 'updates', target: 'release-history', title: 'releaseHistory', text: 'gOlder' },
      { page: 'updates', target: 'larp-backups', title: 'larpBackupsTitle', text: 'gCopies' },
      { page: 'news', target: 'news-page', title: 'newsTab', text: 'gNews' },
    ],
  },
  {
    label: 'controls',
    steps: [
      { page: 'controls', target: 'ctl-tabs', tab: 'ctl-tab-keys', title: 'ctlKeysTitle', text: 'gKeys' },
      { page: 'controls', target: 'pad-tester pad-empty', tab: 'ctl-tab-tester', title: 'ctlTester', text: 'gTester' },
    ],
  },
  { label: 'mods', steps: [{ page: 'mods', target: 'mods-search', title: 'mods', text: 'gMods' }] },
  { label: 'modMenu', steps: [{ page: 'modmenu', target: 'vicemenu', title: 'modMenu', text: 'gMenu' }] },
  { label: 'servers', steps: [{ page: 'servers', target: 'servers-tabs', title: 'servers', text: 'gServers' }] },
  {
    label: 'savesTab',
    steps: [
      { page: 'saves', target: 'backups-page', title: 'backups', text: 'gBackups' },
      { page: 'saves', target: 'saves-transfer', title: 'savesTransferTitle', text: 'gTransfer' },
    ],
  },
  {
    label: 'troubleshoot',
    steps: [
      { page: 'troubleshoot', target: 'ts-first ts-last-exit', title: 'troubleshoot', text: 'gFix' },
      { page: 'troubleshoot', target: 'ts-symptoms', title: 'tsSymptoms', text: 'gSymptoms' },
      { page: 'troubleshoot', target: 'report-button', title: 'rpTitle', text: 'rpText' },
    ],
  },
  {
    label: 'settings',
    steps: [
      { page: 'settings', target: 'settings-tabs', tab: 'settings-tab-look', title: 'setTabLook', text: 'gLook' },
      { page: 'settings', target: 'achievement-overlay', tab: 'settings-tab-play', title: 'setTabPlay', text: 'gPlaying' },
      { page: 'settings', target: 'big-enter', tab: 'settings-tab-pad', title: 'padHintBig', text: 'gBig' },
    ],
  },
];
const STEPS = CHAPTERS.flatMap((c, chapter) => c.steps.map(s => ({ ...s, chapter })));
/** O primeiro que estiver na tela: alguns alvos têm um substituto (sem controle ligado, sem fechamento registrado). */
const byId = (ids: string) => ids.split(' ').map(id => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)).find(Boolean) ?? null;
/** A caixa de marcar é pequena demais para destacar: vale a linha inteira dela. */
const boxOf = (el: HTMLElement) => (el instanceof HTMLInputElement ? (el.closest<HTMLElement>('label') ?? el) : el);
const GAP = 24;

/**
 * Guia da primeira vez: passa pelas páginas de verdade e destaca cada função no lugar dela. Dá para ir direto a uma
 * parte, pular tudo e ver de novo em Configurações.
 */
export function Guide({ go, onClose }: { go(page: PageId): void; onClose(): void }) {
  const { t } = useApp();
  const [step, setStep] = useState(0);
  const [box, setBox] = useState<DOMRect | null>(null);
  const [corner, setCorner] = useState({ top: false, start: false });
  const card = useRef<HTMLElement>(null);
  const s = STEPS[step];
  const last = step === STEPS.length - 1;

  useEffect(() => {
    const cur = STEPS[step];
    go(cur.page);
    setBox(null);
    let opened = false;
    let scrolled: HTMLElement | null = null;
    // As páginas carregam aos poucos: acompanha a função até ela aparecer e enquanto ela muda de lugar.
    const track = () => {
      if (!document.querySelector(`[data-page-body="${cur.page}"]`)) return;
      if (cur.tab && !opened) {
        const tab = byId(cur.tab);
        if (!tab) return;
        tab.click();
        opened = true;
        return;
      }
      const el = byId(cur.target);
      if (!el) return setBox(null);
      const target = boxOf(el);
      if (scrolled !== el) {
        scrolled = el;
        target.scrollIntoView({ block: target.offsetHeight > window.innerHeight * 0.6 ? 'start' : 'center' });
      }
      const r = target.getBoundingClientRect();
      setBox(old => (old && old.x === r.x && old.y === r.y && old.width === r.width && old.height === r.height ? old : r));
      const c = card.current;
      if (!c) return;
      // O canto em que o cartão menos cobre a função; o de baixo, no fim da linha, é o preferido.
      const rtl = document.documentElement.dir === 'rtl';
      const cover = ({ top, start }: { top: boolean; start: boolean }) => {
        const x = start !== rtl ? GAP : window.innerWidth - GAP - c.offsetWidth;
        const y = top ? 84 : window.innerHeight - GAP - c.offsetHeight;
        return Math.max(0, Math.min(x + c.offsetWidth, r.right) - Math.max(x, r.left)) * Math.max(0, Math.min(y + c.offsetHeight, r.bottom) - Math.max(y, r.top));
      };
      const best = [{ top: false, start: false }, { top: false, start: true }, { top: true, start: false }, { top: true, start: true }].reduce((a, b) => (cover(b) < cover(a) - 1 ? b : a));
      setCorner(old => (old.top === best.top && old.start === best.start ? old : best));
    };
    const id = setInterval(track, 120);
    window.addEventListener('scroll', track, { passive: true });
    window.addEventListener('resize', track);
    return () => {
      clearInterval(id);
      window.removeEventListener('scroll', track);
      window.removeEventListener('resize', track);
    };
    // go muda a cada render do painel; só o passo importa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const ring: CSSProperties | undefined = box ? { left: box.left - 8, top: box.top - 8, width: box.width + 16, height: box.height + 16 } : undefined;
  return (
    <>
      {box && <div className="guide-ring" style={ring} aria-hidden="true" data-testid="guide-ring" />}
      <aside ref={card} className={`guide${corner.top ? ' at-top' : ''}${corner.start ? ' at-start' : ''}`} role="dialog" aria-labelledby="guide-title" data-testid="guide" data-step={step} data-target={s.target}>
        <div className="guide-head">
          <select className="select-control" value={s.chapter} aria-label={t('guideGo')} onChange={e => setStep(STEPS.findIndex(x => x.chapter === Number(e.target.value)))} data-testid="guide-chapter">
            {CHAPTERS.map((c, i) => (
              <option key={c.label} value={i}>
                {t(c.label)}
              </option>
            ))}
          </select>
          <span data-testid="guide-count">
            {step + 1} / {STEPS.length}
          </span>
        </div>
        <div aria-live="polite">
          <h2 id="guide-title">{t(s.title)}</h2>
          <p>{t(s.text)}</p>
        </div>
        <div className="guide-foot">
          {!last && (
            <button className="button text" onClick={onClose} data-testid="guide-skip" data-gamepad-cancel>
              {t('guideSkip')}
            </button>
          )}
          {step > 0 && (
            <button className="button secondary" onClick={() => setStep(step - 1)} data-testid="guide-back">
              {t('back')}
            </button>
          )}
          <button className="button primary" autoFocus onClick={() => (last ? onClose() : setStep(step + 1))} data-testid="guide-next">
            {t(last ? 'newsOk' : 'continue')}
          </button>
        </div>
      </aside>
    </>
  );
}
