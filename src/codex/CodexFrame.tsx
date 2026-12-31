import { useEffect, useRef, useState } from 'react';
import { CODEX_ORIGIN, CODEX_RELEASES, codexLang, type CodexInfo } from '../../shared/codex';
import { api, errorMessage } from '../api';
import { playNavSound, type NavSound } from '../gamepad/sounds';
import { useApp } from '../state/AppContext';
import type { CoverData } from './CodexCover';
import { displayName, useDisplays } from './displays';

export function useCodexInfo(): CodexInfo | null {
  const [info, setInfo] = useState<CodexInfo | null>(null);
  useEffect(() => {
    void api.getCodex().then(setInfo);
    return api.onCodexChanged(setInfo);
  }, []);
  return info;
}

const SOUNDS: NavSound[] = ['move', 'select', 'back', 'page', 'edge'];

/** Página a abrir no Codex. `n` muda a cada pedido, para o mesmo destino valer de novo. */
export interface CodexTarget { route: string; n: number; /** Em vez de uma página: o que está mais perto de fechar, ou a janelinha por cima do jogo. */ act?: 'next' | 'overlay' }

/**
 * O VIce Codex, num quadro isolado (vicecodex://app). Fica montado depois de aberto: sair da aba e voltar mantém o lugar.
 * O quadro só recebe a página a abrir, a cor do tema e os botões do controle; ele não alcança o VIceStation.
 * O começo do Codex é a capa do VIceStation (CodexCover): nela, o quadro fica escondido, e só conta os números.
 */
export function CodexFrame({ target, at, active, onRoute, onCover, onLeave }: { target: CodexTarget; at: string; active: boolean; onRoute(route: string): void; onCover(data: CoverData): void; onLeave(): void }) {
  const { theme, settings, locale } = useApp();
  const sounds = useRef(false);
  sounds.current = settings.bigPicture && settings.navSounds;
  const ref = useRef<HTMLIFrameElement>(null);
  const info = useCodexInfo();
  // Só o começo: mudar o tema depois não recarrega o Codex, que tem a aparência dele.
  const [first] = useState({ ...target, theme, lang: locale });
  const sent = useRef(first.n);
  const on = useRef({ onLeave, onRoute, onCover, at });
  on.current = { onLeave, onRoute, onCover, at };
  const look = useRef(() => {});
  look.current = () => {
    const css = getComputedStyle(document.body);
    ref.current?.contentWindow?.postMessage({ look: { theme, accent: css.getPropertyValue('--accent').trim(), ink: css.getPropertyValue('--primary-fg').trim() } }, CODEX_ORIGIN);
  };
  // As cores do tema já trocaram na página quando o quadro seguinte é desenhado.
  useEffect(() => {
    const id = requestAnimationFrame(() => look.current());
    return () => cancelAnimationFrame(id);
  }, [theme, settings.palette]);
  const activeRef = useRef(active);
  activeRef.current = active;
  useEffect(() => {
    if (sent.current === target.n) return;
    sent.current = target.n;
    ref.current?.contentWindow?.postMessage(target.act ? { act: target.act } : { go: target.route || 'inicio' }, CODEX_ORIGIN);
  }, [target]);
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== ref.current?.contentWindow || e.origin !== CODEX_ORIGIN) return;
      const m = (e.data as { codex?: { ready?: boolean; route?: string; mouse?: boolean; leave?: string; sound?: string; cover?: CoverData } }).codex;
      if (!m) return;
      if (m.ready) {
        look.current();
        // Clicaram antes de o Codex carregar, ou ele acabou de atualizar: vai para a página certa.
        if (on.current.at !== (first.route || 'inicio')) ref.current?.contentWindow?.postMessage({ go: on.current.at }, CODEX_ORIGIN);
      }
      if (typeof m.route === 'string') on.current.onRoute(m.route);
      if (m.cover) on.current.onCover(m.cover);
      if (m.mouse) window.dispatchEvent(new Event('mousedown'));
      if (m.sound && SOUNDS.includes(m.sound as NavSound) && sounds.current) playNavSound(m.sound as NavSound);
      if (!m.leave || !activeRef.current) return;
      if (m.leave === 'back') on.current.onLeave();
      // LB no começo do Codex e RB no fim dele: a página anterior ou a próxima do VIceStation.
      else if (m.leave === 'next' || m.leave === 'prev') window.dispatchEvent(new CustomEvent('vice:gamepad-page', { detail: m.leave === 'next' ? 1 : -1 }));
      // Para a esquerda, o menu (se ele fica desse lado); para cima, os botões da aba.
      else document.querySelector<HTMLElement>(m.leave === 'left' ? '.bp-rail [aria-current="page"], .nav-side .nav-item.active' : '[data-testid="codex-back"], [data-testid="bp-back"], .nav-item.active')?.focus();
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!info) return <div className="codex-frame" hidden={!active} aria-busy="true" />;
  // Versão nova: outro quadro, com a tela nova.
  return <iframe key={info.version} ref={ref} className="codex-frame" title="VIce Codex" tabIndex={0} hidden={!active} src={`${CODEX_ORIGIN}/index.html?look=${first.theme}&${codexLang(first.lang)}#/${first.route}`} data-testid="codex-frame" data-version={info.version} />;
}

/** Procurar e instalar versão nova do Codex. Ele também procura sozinho; aqui é na hora em que a pessoa quer. */
/** Procurar e instalar a versão nova do VIce Codex: na aba dele e em Atualizações. */
export function CodexUpdateButton() {
  const { t } = useApp();
  const info = useCodexInfo();
  const [busy, setBusy] = useState<'check' | 'install' | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function run(kind: 'check' | 'install') {
    setBusy(kind);
    setMsg(null);
    try {
      if (kind === 'check') {
        const now = await api.checkCodex(true);
        if (!now.update) setMsg({ ok: true, text: t('codexUpToDate', { version: now.version }) });
      } else {
        const r = await api.installCodex();
        if (!r.ok) throw new Error(r.error);
        setMsg({ ok: true, text: t('codexUpdated', { version: r.data ?? '' }) });
      }
    } catch (e) {
      setMsg({ ok: false, text: kind === 'check' ? t('codexCheckFailed') : errorMessage(e) });
    } finally {
      setBusy(null);
    }
  }
  const next = info?.update;
  return (
    <>
      <button className="button secondary small" disabled={!!busy} onClick={() => void run('check')} data-testid="codex-check">
        {busy === 'check' ? t('codexChecking') : t('checkForUpdates')}
      </button>
      {(msg || next) && (
        <div className={`inline-result codex-status ${msg ? (msg.ok ? 'ok' : 'error') : ''}`} role="status" data-testid="codex-status">
          <span>{msg?.text ?? t(info!.auto ? 'codexNew' : 'codexNewManual', { version: next! })}</span>
          {next && info!.auto && (
            <button className="button primary small" disabled={!!busy} onClick={() => void run('install')} data-testid="codex-install">
              {busy === 'install' ? t('componentsInstalling') : t('vmUpdate')}
            </button>
          )}
          {next && !info!.auto && (
            <button className="button secondary small" onClick={() => void api.openExternal(CODEX_RELEASES)} data-testid="codex-releases">
              {t('openReleases')}
            </button>
          )}
        </div>
      )}
    </>
  );
}

/** Ao lado do título da aba: procurar versão nova e abrir o Codex em outra janela ou monitor. */
export function CodexTools({ route }: { route: string }) {
  const { t } = useApp();
  const displays = useDisplays();
  const [target, setTarget] = useState('');
  return (
    <div className="codex-tools">
      {route === 'inicio' && <CodexUpdateButton />}
      {displays.length > 1 && (
        <select className="select-control" value={target} onChange={e => setTarget(e.target.value)} aria-label={t('mapWindowMonitor')} data-testid="codex-window-monitor">
          <option value="">{t('monitorSameAsApp')}</option>
          {displays.map((d, i) => (
            <option key={d.id} value={d.id}>
              {displayName(d, i, t)}
            </option>
          ))}
        </select>
      )}
      <button className="button secondary small" onClick={() => void api.openCodexWindow(target ? Number(target) : null, route)} data-testid="codex-window">
        {t('mapOpenWindow')}
      </button>
    </div>
  );
}
