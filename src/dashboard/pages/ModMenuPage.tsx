/**
 * Aba Mod menu (Z-ROX): situação no jogo, injetar/descarregar, abrir junto com o jogo e editor das teclas,
 * valores e opções do "Z-ROX settings.txt" (o menu relê o arquivo em segundos enquanto o jogo roda).
 */
import { useEffect, useMemo, useState } from 'react';
import type { ModMenuState, ZroxEntry, ZroxGroup, ZroxSettings } from '../../../shared/modmenu';
import type { IpcResult } from '../../../shared/types';
import { api, errorMessage } from '../../api';
import type { StringKey } from '../../i18n';
import { useApp } from '../../state/AppContext';
import { useUnsavedGuard } from '../../state/unsaved';

type Tab = 'keys' | 'values' | 'start' | 'more';
const TABS: { id: Tab; label: StringKey }[] = [
  { id: 'keys', label: 'modKeys' },
  { id: 'values', label: 'modValues' },
  { id: 'start', label: 'modStartSwitches' },
  { id: 'more', label: 'modMore' },
];

function useModMenu(): ModMenuState | null {
  const [state, setState] = useState<ModMenuState | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => void api.getModMenu().then(s => alive && setState(s));
    load();
    // O log do menu muda sozinho enquanto o jogo roda: relê a cada 3 s com a aba aberta.
    const timer = window.setInterval(load, 3000);
    const off = api.onModMenu(setState);
    return () => {
      alive = false;
      window.clearInterval(timer);
      off();
    };
  }, []);
  return state;
}

export function ModMenuPage() {
  const { t, settings, update } = useApp();
  const state = useModMenu();
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [zrox, setZrox] = useState<ZroxSettings | null | undefined>(undefined);
  const settingsFound = !!state?.settingsFound;
  useEffect(() => {
    void api.getModMenuSettings().then(setZrox);
  }, [settingsFound]);

  async function run(fn: () => Promise<IpcResult<null>>, okText: StringKey) {
    setResult(null);
    try {
      const r = await fn();
      setResult(r.ok ? { ok: true, text: t(okText) } : { ok: false, text: r.error ?? '' });
    } catch (error) {
      setResult({ ok: false, text: errorMessage(error) });
    }
  }

  if (!state) return <div aria-busy="true" />;
  const menuKey = zrox?.entries.find(e => e.name === 'key.menu')?.value || 'F4';
  const inGame: Record<ModMenuState['inGame'], { label: StringKey; tone: string }> = {
    off: { label: state.gameRunning ? 'modNotInGame' : 'modGameClosed', tone: '' },
    loading: { label: 'modLoading', tone: 'tone-warn' },
    loaded: { label: 'modLoaded', tone: 'tone-ok' },
    unloaded: { label: 'modUnloaded', tone: '' },
  };
  const status = inGame[state.inGame];

  return (
    <div data-testid="modmenu-page">
      <article className="settings-card">
        <div className="mod-head">
          <div>
            <h2>Z-ROX</h2>
            <p>{t('modIntro', { key: menuKey })}</p>
          </div>
          <span className={`status-pill ${status.tone}`} data-testid="modmenu-status" data-state={state.inGame}>
            {t(status.label)}
          </span>
        </div>
        {state.error && (
          <p className="error-text" data-testid="modmenu-error">
            {state.error}
          </p>
        )}
        <label className="check-row">
          <input type="checkbox" checked={settings.modMenuAutoStart} onChange={e => void update({ modMenuAutoStart: e.target.checked })} data-testid="modmenu-autostart" />
          <span>
            <strong>{t('modAutoStart')}</strong>
            <small>{t('modAutoStartHint')}</small>
          </span>
        </label>
        <div className="button-row">
          <button className="button primary" disabled={!state.installed || state.loaderRunning} onClick={() => void run(() => api.modMenuInject(), 'modInjectStarted')} data-testid="modmenu-inject">
            {state.loaderRunning ? t('modInjecting') : t('modInject')}
          </button>
          <button className="button secondary" disabled={!state.installed || !state.gameRunning} onClick={() => void run(() => api.modMenuUnload(), 'modUnloadAsked')} data-testid="modmenu-unload">
            {t('modUnload')}
          </button>
          <button className="button secondary" disabled={!state.installed} onClick={() => void run(() => api.modMenuSettingsWindow(), 'modWindowOpened')} data-testid="modmenu-window">
            {t('modSettingsWindow')}
          </button>
          <button className="button text" onClick={() => void api.modMenuOpenFolder()} data-testid="modmenu-folder">
            {t('openFolder')}
          </button>
        </div>
        {result && (
          <p className={result.ok ? 'ok-text' : 'error-text'} role="status" data-testid="modmenu-result">
            {result.text}
          </p>
        )}
        <p className="mod-note">{t('modAntivirusNote')}</p>
        {state.logTail.length > 0 && (
          <details className="mod-log">
            <summary>{t('modLog')}</summary>
            <pre data-testid="modmenu-log">{state.logTail.join('\n')}</pre>
          </details>
        )}
      </article>

      <article className="settings-card" data-testid="modmenu-editor">
        <h2>{t('modEditorTitle')}</h2>
        {zrox ? (
          <ZroxEditor initial={zrox} onSaved={setZrox} />
        ) : (
          zrox === null && <p data-testid="modmenu-no-settings">{t('modNoSettings')}</p>
        )}
      </article>
    </div>
  );
}

function ZroxEditor({ initial, onSaved }: { initial: ZroxSettings; onSaved(s: ZroxSettings): void }) {
  const { t } = useApp();
  const [tab, setTab] = useState<Tab>('keys');
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState('');
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const byName = useMemo(() => new Map(initial.entries.map(e => [e.name, e])), [initial]);
  const changed = Object.entries(draft).filter(([k, v]) => byName.get(k)?.value !== v);
  const value = (e: ZroxEntry) => draft[e.name] ?? e.value;
  const set = (name: string, v: string) => setDraft(d => ({ ...d, [name]: v }));

  async function save(): Promise<boolean> {
    setResult(null);
    try {
      const r = await api.setModMenuSettings(Object.fromEntries(changed));
      if (!r.ok || !r.data) {
        setResult({ ok: false, text: r.error ?? '' });
        return false;
      }
      onSaved(r.data);
      setDraft({});
      setResult({ ok: true, text: t('modSaved') });
      return true;
    } catch (error) {
      setResult({ ok: false, text: errorMessage(error) });
      return false;
    }
  }
  useUnsavedGuard('modmenu', { count: changed.length, save, discard: () => setDraft({}) });

  const groups: Record<Tab, ZroxGroup[]> = { keys: ['key'], values: ['num'], start: ['start'], more: ['language', 'opt'] };
  const f = filter.trim().toLowerCase();
  const list = initial.entries.filter(e => groups[tab].includes(e.group) && (!f || `${e.label} ${e.section ?? ''} ${e.name}`.toLowerCase().includes(f)));

  return (
    <>
      <div className="mod-tabs" role="tablist">
        {TABS.map(x => (
          <button key={x.id} role="tab" aria-selected={tab === x.id} className={tab === x.id ? 'active' : ''} onClick={() => setTab(x.id)} data-testid={`modmenu-tab-${x.id}`}>
            {t(x.label)}
          </button>
        ))}
        <input className="mod-filter" type="search" placeholder={t('modFilter')} value={filter} onChange={e => setFilter(e.target.value)} />
      </div>
      <p className="mod-note">{t(tab === 'keys' ? 'modKeysHint' : tab === 'values' ? 'modValuesHint' : tab === 'start' ? 'modStartHint' : 'modMoreHint')}</p>
      <div className="mod-list">
        {list.map(e => {
          const dirty = draft[e.name] !== undefined && draft[e.name] !== e.value;
          if (e.group === 'key') {
            const pad = byName.get(`pad.${e.name.slice(4)}`);
            return (
              <div key={e.name} className={`mod-row${dirty || (pad && draft[pad.name] !== undefined && draft[pad.name] !== pad.value) ? ' dirty' : ''}`}>
                <span className="mod-label">{e.label}</span>
                <input className="mod-input" value={value(e)} onChange={ev => set(e.name, ev.target.value)} aria-label={`${e.label} (${t('modKeyboard')})`} title={t('modKeyboard')} data-testid={`zrox-${e.name}`} />
                {pad && <input className="mod-input" value={value(pad)} onChange={ev => set(pad.name, ev.target.value)} aria-label={`${e.label} (${t('modController')})`} title={t('modController')} data-testid={`zrox-${pad.name}`} />}
              </div>
            );
          }
          if (e.group === 'start')
            return (
              <label key={e.name} className={`mod-row check${dirty ? ' dirty' : ''}`}>
                <input type="checkbox" checked={value(e) === '1'} onChange={ev => set(e.name, ev.target.checked ? '1' : '0')} data-testid={`zrox-${e.name}`} />
                <span className="mod-label">{e.label}</span>
                {e.section && <small>{e.section}</small>}
              </label>
            );
          if (e.group === 'language' || e.choices)
            return (
              <div key={e.name} className={`mod-row${dirty ? ' dirty' : ''}`}>
                <span className="mod-label">
                  {e.group === 'language' ? t('modLanguage') : e.label}
                  {e.section && <small>{e.section}</small>}
                </span>
                <select className="select-control mod-input" value={value(e)} onChange={ev => set(e.name, ev.target.value)} data-testid={`zrox-${e.name}`}>
                  {(e.group === 'language' ? languagesFor(e, initial) : e.choices!).map(c => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            );
          return (
            <div key={e.name} className={`mod-row${dirty ? ' dirty' : ''}`}>
              <span className="mod-label">
                {e.label}
                {e.section && <small>{e.section}</small>}
              </span>
              <input
                className="mod-input"
                inputMode="decimal"
                value={value(e)}
                placeholder={e.default ?? ''}
                onChange={ev => set(e.name, ev.target.value)}
                title={e.min !== undefined ? t('modRange', { min: e.min, max: e.max ?? '' }) : undefined}
                data-testid={`zrox-${e.name}`}
              />
              {e.min !== undefined && <small className="mod-range">{t('modRange', { min: e.min, max: e.max ?? '' })}</small>}
            </div>
          );
        })}
      </div>
      <div className="mod-save">
        <button className="button primary" disabled={changed.length === 0} onClick={() => void save()} data-testid="modmenu-save">
          {changed.length ? t('modSaveN', { n: changed.length }) : t('modSaveNone')}
        </button>
        {changed.length > 0 && (
          <button className="button text" onClick={() => setDraft({})}>
            {t('unsavedDiscard')}
          </button>
        )}
        {result && (
          <span className={result.ok ? 'ok-text' : 'error-text'} role="status" data-testid="modmenu-save-result">
            {result.text}
          </span>
        )}
      </div>
    </>
  );
}

/** Idiomas do menu (a lista vem da nota do próprio arquivo); garante que o valor atual esteja na lista. */
function languagesFor(e: ZroxEntry, s: ZroxSettings): string[] {
  return s.languages.includes(e.value) || !e.value ? s.languages : [e.value, ...s.languages];
}
