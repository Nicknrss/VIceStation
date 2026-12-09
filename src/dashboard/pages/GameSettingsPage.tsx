import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GameSettingsInfo } from '../../../shared/types';
import { LARP_SETTINGS, LARP_SETTINGS_BY_KEY, type LarpSettingDef } from '../../../shared/larp/catalog';
import { coreVersion } from '../../../shared/versions';
import { api, errorMessage } from '../../api';
import { choiceLabel, settingAbout, settingGroupTitle, settingLabel, SETTING_GROUPS } from '../../i18n/larpSettings';
import { useApp } from '../../state/AppContext';
import { useGameStatus } from '../../state/useGame';
import { RecommendedSetup } from '../../components/RecommendedSetup';
import { SettingsTransfer } from '../../components/SettingsTransfer';
import { SettingControl } from '../../components/SettingControl';
import { useUnsavedGuard } from '../../state/unsaved';

/**
 * Os ajustes do menu F10 do LARP City, gravados em data\7952987A\settings.ini.
 * Só grava com o jogo fechado (o F10 escreve no mesmo arquivo enquanto o jogo roda).
 */
export function GameSettingsPage() {
  const { t, settings, locale } = useApp();
  const status = useGameStatus();
  const running = !!status?.running;
  const [info, setInfo] = useState<GameSettingsInfo | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [query, setQuery] = useState('');
  const [onlyChanged, setOnlyChanged] = useState(false);
  const [live, setLive] = useState(false);
  const advancedRef = useRef<HTMLDetailsElement>(null);

  const refresh = useCallback(async () => {
    try {
      setInfo(await api.getGameSettings());
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh, settings.larpDir, running]);

  // O F10 grava o settings.ini na hora: a página acompanha, mesmo com o jogo aberto.
  useEffect(
    () =>
      api.onLarpFilesChanged(files => {
        if (!files.includes('settings.ini')) return;
        void refresh();
        setLive(true);
      }),
    [refresh],
  );

  const current = (key: string) => info?.values[key] ?? 'default';
  const value = (key: string) => draft[key] ?? current(key);
  const changed = useMemo(() => Object.entries(draft).filter(([k, v]) => v !== (info?.values[k] ?? 'default')), [draft, info]);

  async function save(): Promise<boolean> {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api.setGameSettings(Object.fromEntries(changed));
      if (r.ok && r.data) {
        setInfo(r.data);
        setDraft({});
        setMsg({ ok: true, text: t('gsSaved') });
        return true;
      }
      setMsg({ ok: false, text: r.error ?? '' });
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
    return false;
  }

  useUnsavedGuard('gameSettings', { count: changed.length, save, discard: () => setDraft({}) });

  async function resetAll() {
    if (!window.confirm(t('gsResetConfirm'))) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await api.resetGameSettings();
      if (r.ok && r.data) {
        setInfo(r.data);
        setDraft({});
        setMsg({ ok: true, text: t('gsSaved') });
      } else setMsg({ ok: false, text: r.error ?? '' });
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }

  if (!settings.larpDir) {
    return (
      <div data-testid="game-settings-page">
        <article className="settings-card">
          <p>{t('gsNoLarp')}</p>
        </article>
      </div>
    );
  }

  const grouped = new Set(SETTING_GROUPS.flatMap(g => g.keys));
  const otherPicture = LARP_SETTINGS.filter(s => s.section !== 'untested' && !grouped.has(s.key) && s.key !== 'pipeline_cache_dir');
  const groups = [...SETTING_GROUPS.map(g => ({ id: g.id as string, title: settingGroupTitle(g.id, locale), defs: g.keys.map(k => LARP_SETTINGS_BY_KEY[k]).filter(Boolean) }))];
  if (otherPicture.length) groups.push({ id: 'other', title: settingGroupTitle('other', locale), defs: otherPicture });
  const advancedAll = LARP_SETTINGS.filter(s => s.section === 'untested');
  groups.push({ id: 'untested', title: t('gsUntested'), defs: advancedAll });

  // Busca no nome traduzido, no nome original e na chave; "Alterados" mostra o que difere do arquivo.
  const q = query.trim().toLowerCase();
  const matches = (def: LarpSettingDef) =>
    (!q || def.key.includes(q) || def.label.toLowerCase().includes(q) || settingLabel(def.key, locale).toLowerCase().includes(q)) &&
    (!onlyChanged || value(def.key) !== current(def.key));
  const visible = groups.map(g => ({ ...g, defs: g.defs.filter(matches), changedCount: g.defs.filter(d => value(d.key) !== current(d.key)).length }));
  const filtering = !!q || onlyChanged;
  const nothing = visible.every(g => g.defs.length === 0);
  const larpVersion = info?.larpVersion ? coreVersion(info.larpVersion) : null;
  const disabled = busy || running;

  function jump(id: string) {
    if (id === 'untested' && advancedRef.current) advancedRef.current.open = true;
    document.getElementById(`gs-group-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const row = (def: LarpSettingDef) => {
    const overridden = info?.overriddenBy[def.key];
    const v = value(def.key);
    const dirty = v !== current(def.key);
    const when = def.when.kind === 'now' ? t('gsWhenNow') : def.when.kind === 'reset' ? t('gsWhenReset') : t('gsWhenStart');
    const label = settingLabel(def.key, locale);
    return (
      <div key={def.key} className={`gs-row${dirty ? ' dirty' : ''}`} data-testid={`gs-${def.key}`} data-value={v}>
        <div className="gs-text">
          <strong>
            {label}
            {dirty && <span className="gs-dirty-dot" aria-hidden="true" />}
          </strong>
          <small>{settingAbout(def.key, locale)}</small>
          <span className="gs-meta">
            <code>{def.key}</code> · {when}
            {overridden && <b className="warn-text"> · {t('gsOverridden', { by: overridden })}</b>}
          </span>
        </div>
        <div className="gs-control">
          <SettingControl
            def={def}
            value={v}
            disabled={disabled || !!overridden}
            label={label}
            defaultLabel={t('gsDefault')}
            choiceLabel={c => choiceLabel(def.key, c, locale)}
            onChange={next => setDraft(d => ({ ...d, [def.key]: next }))}
          />
          <button
            type="button"
            className="gs-reset-one"
            title={t('gsResetOne')}
            aria-label={`${t('gsResetOne')}: ${label}`}
            disabled={disabled || !!overridden || v === 'default'}
            onClick={() => setDraft(d => ({ ...d, [def.key]: 'default' }))}
            data-testid={`gs-reset-${def.key}`}
          >
            ↺
          </button>
        </div>
      </div>
    );
  };

  return (
    <div data-testid="game-settings-page" className="gs-page">
      <article className="settings-card gs-head">
        <div>
          <p className="path-line">{info ? t('gsFile', { file: info.file }) : '…'}</p>
          {info && !info.exists && <div className="muted-note">{t('gsFileMissing')}</div>}
          {info && (
            <div className="muted-note">
              {t('gsCatalog', { catalog: info.catalogVersion, larp: larpVersion ?? '?' })}
              {larpVersion && larpVersion !== info.catalogVersion ? ` ${t('gsCatalogMismatch')}` : ''}
            </div>
          )}
          {info && info.unknownKeys.length > 0 && <div className="muted-note">{t('gsUnknown', { keys: info.unknownKeys.join(', ') })}</div>}
          {running && <div className="inline-result error">{t('gsRunningLive')}</div>}
          {live && <div className="muted-note" data-testid="gs-live">{t('gsLiveUpdated')}</div>}
          {msg && (
            <div className={`inline-result ${msg.ok ? 'ok' : 'error'}`} data-testid="gs-result">
              {msg.text}
            </div>
          )}
        </div>
        <div className="button-row">
          <button className="button text" disabled={disabled || !info?.exists} onClick={() => void resetAll()} data-testid="gs-reset">
            {t('gsResetAll')}
          </button>
        </div>
      </article>

      <RecommendedSetup onApplied={() => void refresh()} />
      <SettingsTransfer onImported={() => void refresh()} />

      <div className="gs-toolbar" data-testid="gs-toolbar">
        <input className="text-input" type="search" placeholder={t('gsSearchAll')} value={query} onChange={e => setQuery(e.target.value)} data-testid="gs-search" />
        <div className="segmented" role="radiogroup">
          <button type="button" role="radio" aria-checked={!onlyChanged} className={!onlyChanged ? 'active' : ''} onClick={() => setOnlyChanged(false)}>
            {t('gsFilterAll')}
          </button>
          <button type="button" role="radio" aria-checked={onlyChanged} className={onlyChanged ? 'active' : ''} onClick={() => setOnlyChanged(true)} data-testid="gs-filter-changed">
            {t('gsFilterChanged')} {changed.length > 0 && <b className="gs-count">{changed.length}</b>}
          </button>
        </div>
        {!filtering && (
          <nav className="gs-jump" aria-label={t('gsJump')}>
            {visible.map(g => (
              <button key={g.id} type="button" className="gs-chip" onClick={() => jump(g.id)}>
                {g.title}
                {g.changedCount > 0 && <b className="gs-count">{g.changedCount}</b>}
              </button>
            ))}
          </nav>
        )}
      </div>

      {nothing && <div className="muted-note gs-empty" data-testid="gs-no-match">{t('gsNoMatch')}</div>}

      {visible
        .filter(g => g.id !== 'untested' && g.defs.length > 0)
        .map(g => (
          <article key={g.id} id={`gs-group-${g.id}`} className="settings-card">
            <h2>{g.title}</h2>
            <div className="gs-list">{g.defs.map(row)}</div>
          </article>
        ))}

      {visible
        .filter(g => g.id === 'untested' && g.defs.length > 0)
        .map(g => (
          <article key={g.id} id="gs-group-untested" className="settings-card">
            <details data-testid="gs-advanced" ref={advancedRef} open={filtering || undefined}>
              <summary>
                <h2>
                  {t('gsUntested')} ({filtering ? `${g.defs.length}/${advancedAll.length}` : advancedAll.length})
                </h2>
              </summary>
              <div className="inline-result error">{t('gsUntestedWarn')}</div>
              <div className="gs-list">{g.defs.map(row)}</div>
            </details>
          </article>
        ))}

      {changed.length > 0 && (
        <div className="gs-savebar" role="region" aria-label={t('gsUnsaved', { n: changed.length })} data-testid="gs-savebar">
          <span>{t('gsUnsaved', { n: changed.length })}</span>
          <div className="button-row">
            <button className="button secondary" disabled={busy} onClick={() => setDraft({})} data-testid="gs-discard">
              {t('gsDiscard')}
            </button>
            <button className="button primary" disabled={disabled} onClick={() => void save()} data-testid="gs-save">
              {t('gsSave')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
