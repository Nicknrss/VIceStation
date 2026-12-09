import { useCallback, useEffect, useMemo, useState } from 'react';
import type { GameSettingsInfo } from '../../../shared/types';
import { LARP_SETTINGS, LARP_SETTINGS_BY_KEY, type LarpSettingDef } from '../../../shared/larp/catalog';
import { coreVersion } from '../../../shared/versions';
import { api, errorMessage } from '../../api';
import { choiceLabel, settingAbout, settingGroupTitle, settingLabel, SETTING_GROUPS } from '../../i18n/larpSettings';
import { useApp } from '../../state/AppContext';
import { useGameStatus } from '../../state/useGame';
import { RecommendedSetup } from '../../components/RecommendedSetup';
import { SettingsTransfer } from '../../components/SettingsTransfer';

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
  const [live, setLive] = useState(false);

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

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api.setGameSettings(Object.fromEntries(changed));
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
  const groups = [...SETTING_GROUPS.map(g => ({ id: g.id, title: settingGroupTitle(g.id, locale), defs: g.keys.map(k => LARP_SETTINGS_BY_KEY[k]).filter(Boolean) }))];
  if (otherPicture.length) groups.push({ id: 'other', title: settingGroupTitle('other', locale), defs: otherPicture });
  const q = query.trim().toLowerCase();
  const untested = LARP_SETTINGS.filter(s => s.section === 'untested' && (!q || s.key.includes(q) || s.label.toLowerCase().includes(q)));
  const larpVersion = info?.larpVersion ? coreVersion(info.larpVersion) : null;
  const disabled = busy || running;

  const row = (def: LarpSettingDef) => {
    const overridden = info?.overriddenBy[def.key];
    const v = value(def.key);
    const dirty = v !== current(def.key);
    const when = def.when.kind === 'now' ? t('gsWhenNow') : def.when.kind === 'reset' ? t('gsWhenReset') : t('gsWhenStart');
    return (
      <div key={def.key} className={`gs-row${dirty ? ' dirty' : ''}`} data-testid={`gs-${def.key}`}>
        <div className="gs-text">
          <strong>{settingLabel(def.key, locale)}</strong>
          <small>{settingAbout(def.key, locale)}</small>
          <span className="gs-meta">
            <code>{def.key}</code> · {when}
            {overridden && <b className="warn-text"> · {t('gsOverridden', { by: overridden })}</b>}
          </span>
        </div>
        <select value={v} disabled={disabled || !!overridden} onChange={e => setDraft(d => ({ ...d, [def.key]: e.target.value }))} aria-label={settingLabel(def.key, locale)}>
          <option value="default">{t('gsDefault')}</option>
          {def.choices.map(c => (
            <option key={c} value={c}>
              {choiceLabel(def.key, c, locale)}
            </option>
          ))}
          {v !== 'default' && !def.choices.includes(v) && <option value={v}>{v}</option>}
        </select>
      </div>
    );
  };

  return (
    <div data-testid="game-settings-page">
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
          {changed.length > 0 && <span className="muted-note">{t('gsUnsaved', { n: changed.length })}</span>}
          <button className="button primary" disabled={disabled || changed.length === 0} onClick={() => void save()} data-testid="gs-save">
            {t('gsSave')}
          </button>
          <button className="button secondary" disabled={busy || changed.length === 0} onClick={() => setDraft({})}>
            {t('gsDiscard')}
          </button>
          <button className="button text" disabled={disabled || !info?.exists} onClick={() => void resetAll()} data-testid="gs-reset">
            {t('gsResetAll')}
          </button>
        </div>
      </article>

      <RecommendedSetup onApplied={() => void refresh()} />
      <SettingsTransfer onImported={() => void refresh()} />

      {groups.map(g => (
        <article key={g.id} className="settings-card">
          <h2>{g.title}</h2>
          <div className="gs-list">{g.defs.map(row)}</div>
        </article>
      ))}

      <article className="settings-card">
        <details data-testid="gs-untested">
          <summary>
            <h2>
              {t('gsUntested')} ({LARP_SETTINGS.filter(s => s.section === 'untested').length})
            </h2>
          </summary>
          <div className="inline-result error">{t('gsUntestedWarn')}</div>
          <input className="text-input" placeholder={t('gsSearch')} value={query} onChange={e => setQuery(e.target.value)} />
          <div className="gs-list">{untested.map(row)}</div>
        </details>
      </article>
    </div>
  );
}
