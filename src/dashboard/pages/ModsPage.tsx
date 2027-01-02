import { useCallback, useEffect, useMemo, useState } from 'react';
import { MOD_CATEGORIES, RADIO, modAdvice, modVerdict, type ModAdvice, type ModCategory, type ModEntry, type ModsInfo } from '../../../shared/mods';
import { PORT_NAMES } from '../../../shared/types';
import type { StringKey } from '../../i18n';
import { api, errorMessage } from '../../api';
import { askConfirm } from '../../components/ConfirmDialog';
import { useApp } from '../../state/AppContext';
import { useGameStatus } from '../../state/useGame';

const PAGE = 48;
const VISE_REPO = 'letilav0/VISE';
const CATEGORY: Record<ModCategory, StringKey> = { fun: 'modsCatFun', menus: 'modsCatMenus', fixes: 'modsCatFixes', graphics: 'modsCatGraphics', hooks: 'modsCatHooks', multiplayer: 'modsCatMultiplayer', other: 'modsCatOther' };
const ADVICE: Record<ModAdvice, StringKey> = { menu: 'modsAdviceMenu', achievements: 'modsAdviceAchievements', discord: 'modsAdviceDiscord', saves: 'modsAdviceSaves', map: 'modsAdviceMap', intro: 'modsAdviceIntro' };
type View = 'all' | 'installed' | 'import' | ModCategory;
type Sort = 'popular' | 'new' | 'name';

/** A imagem do projeto; sem ela (ou se não abrir), a foto do autor sobre a cor da paleta. */
function Picture({ mod }: { mod: ModEntry }) {
  const [failed, setFailed] = useState(false);
  if (mod.image && !failed) return <img className="mod-pic" src={`vsmod://image/${encodeURIComponent(mod.id)}`} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} data-testid="mod-image" />;
  return (
    <div className="mod-pic none" aria-hidden="true">
      {mod.avatar && <img src={`vsmod://avatar/${encodeURIComponent(mod.id)}`} alt="" loading="lazy" onError={e => e.currentTarget.remove()} />}
    </div>
  );
}

/** Mods: o catálogo do PortWatch, com a imagem de cada projeto, e a instalação na pasta de mods do port em uso. */
export function ModsPage() {
  const { t, locale, settings } = useApp();
  const running = !!useGameStatus()?.running;
  const [info, setInfo] = useState<ModsInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<View>('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('popular');
  const [onlyTested, setOnlyTested] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async (force: boolean) => {
    try {
      const r = await api.getMods(force);
      if (r.ok && r.data) {
        setInfo(r.data);
        setError(null);
      } else setError(r.error ?? '');
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);
  useEffect(() => void load(false), [load, settings.larpDir]);
  useEffect(() => setShown(PAGE), [view, query, sort, onlyTested]);

  const port = info?.port ?? null;
  // O ponto na aba acompanha o que se faz aqui.
  const pending = info ? info.installed.filter(m => m.update) : [];
  const updates = pending.length + (info?.vise?.update ? 1 : 0);
  useEffect(() => {
    if (info) window.dispatchEvent(new CustomEvent('vs-mod-updates', { detail: updates }));
  }, [info, updates]);
  const installed = useMemo(() => new Map((info?.installed ?? []).map(m => [m.id, m])), [info]);
  const counts = useMemo(() => {
    const n = new Map<View, number>();
    for (const m of info?.mods ?? []) if (!m.local) n.set(m.category, (n.get(m.category) ?? 0) + 1);
    return n;
  }, [info]);
  const list = useMemo(() => {
    const q = query.trim().toLocaleLowerCase(locale);
    const score = (m: ModEntry) => (m.id === RADIO.id ? 1e9 : 0) + m.stars + m.likes * 3 + (modVerdict(m, port) === 'yes' ? 25 : 0);
    return (info?.mods ?? [])
      .filter(m => (view === 'installed' ? installed.has(m.id) : view === 'import' ? m.id.startsWith('own:') : !m.local && (view === 'all' || m.category === view)) && (view === 'import' || !onlyTested || modVerdict(m, port) === 'yes') && (!q || view === 'import' || `${m.name} ${m.author} ${m.text}`.toLocaleLowerCase(locale).includes(q)))
      .sort((a, b) => (view === 'installed' ? Number(!!installed.get(b.id)?.update) - Number(!!installed.get(a.id)?.update) : 0) || (sort === 'name' ? a.name.localeCompare(b.name, locale) : sort === 'new' ? b.listedAt.localeCompare(a.listedAt) : score(b) - score(a)));
  }, [info, view, query, sort, onlyTested, installed, port, locale]);
  const open = info?.mods.find(m => m.id === openId) ?? null;

  async function act(mod: ModEntry, kind: 'install' | 'remove') {
    if (kind === 'install' && !installed.has(mod.id) && !(await askConfirm(t('modsConfirm', { name: mod.name, author: mod.author })))) return;
    setBusy(mod.id);
    setMessage(null);
    try {
      const r = kind === 'install' ? await api.installMod(mod.id) : await api.removeMod(mod.id);
      if (r.ok && r.data) {
        setInfo(r.data);
        const from = installed.get(mod.id);
        const now = r.data.installed.find(m => m.id === mod.id);
        const notes = [kind === 'install' && from && now ? t('modsUpdated', { name: mod.name, version: now.tag }) : t(kind === 'install' ? 'modsInstalled' : 'modsRemoved', { name: mod.name }), r.data.viseAdded && t('modsViseAdded'), r.data.skipped ? t('modsSkipped') : ''];
        if (kind === 'install' && !from && mod.id === RADIO.id) notes.push(t('radioFirst'));
        setMessage({ ok: true, text: notes.filter(Boolean).join(' ') });
      } else setMessage({ ok: false, text: r.error ?? '' });
    } catch (e) {
      setMessage({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy(null);
    }
  }

  async function check() {
    setBusy('check');
    setMessage(null);
    try {
      const r = await api.getMods(true);
      if (!r.ok || !r.data) return setMessage({ ok: false, text: r.error ?? '' });
      setInfo(r.data);
      const n = r.data.installed.filter(m => m.update).length + (r.data.vise?.update ? 1 : 0);
      // Com versões novas, a faixa acima já diz quantas.
      if (!r.data.offline && !n) setMessage({ ok: true, text: t(r.data.installed.length ? 'modsUpToDate' : 'modsListFresh') });
    } catch (e) {
      setMessage({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy(null);
    }
  }

  /** Um por um: se um falhar, os outros seguem, e o aviso diz qual e por quê. */
  async function updateAll() {
    setMessage(null);
    const failed: string[] = [];
    const done: string[] = [];
    const jobs = [...(info?.vise?.update ? [{ id: 'vise', name: 'VISE', run: () => api.setVise(true) }] : []), ...pending.map(m => ({ id: m.id, name: m.name, run: () => api.installMod(m.id) }))];
    for (const job of jobs) {
      setBusy(job.id);
      try {
        const r = await job.run();
        if (r.ok && r.data) {
          setInfo(r.data);
          done.push(job.name);
        } else failed.push(`${job.name}: ${r.error ?? ''}`);
      } catch (e) {
        failed.push(`${job.name}: ${errorMessage(e)}`);
      }
    }
    setBusy(null);
    setMessage({ ok: !failed.length, text: [done.length && t('modsUpdatedAll', { list: done.join(', ') }), failed.length && t('modsUpdateFailed', { list: failed.join(' · ') })].filter(Boolean).join(' ') });
  }

  async function importMods(files: File[] | null, replace?: string) {
    setBusy(replace ?? 'import');
    setMessage(null);
    try {
      const r = await api.importMods(files, replace);
      if (r.ok && r.data) {
        setInfo(r.data);
        setMessage({ ok: true, text: [t('modsInstalled', { name: (r.data.imported ?? []).join(', ') }), r.data.viseAdded && t('modsViseAdded'), r.data.skipped ? t('modsSkipped') : ''].filter(Boolean).join(' ') });
      } else if (!r.ok) {
        setMessage({ ok: false, text: r.error ?? '' });
        void load(false);
      }
    } catch (e) {
      setMessage({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy(null);
    }
  }

  async function openRadio() {
    const r = await api.openRadio();
    if (!r.ok) setMessage({ ok: false, text: r.error ?? '' });
  }

  async function setVise(on: boolean) {
    setBusy('vise');
    setMessage(null);
    try {
      const r = await api.setVise(on);
      if (r.ok && r.data) setInfo(r.data);
      else setMessage({ ok: false, text: r.error ?? '' });
    } catch (e) {
      setMessage({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy(null);
    }
  }

  const text = (m: ModEntry) => (m.id === RADIO.id ? t('radioText') : m.id.startsWith('own:') ? t('modsImported') : m.text);
  const verdict = (m: ModEntry) => {
    if (m.local) return null;
    if (m.id === RADIO.id && !m.tag && !installed.has(m.id)) return <span className="mod-verdict" data-testid="radio-soon">{t('radioSoon')}</span>;
    const v = modVerdict(m, port);
    return port ? <span className={`mod-verdict ${v}`}>{t(v === 'yes' ? 'modsWorks' : v === 'no' ? 'modsFails' : 'modsUntested')}</span> : null;
  };
  /** A versão instalada e, se houver, a nova; sem instalar, a que viria. */
  const version = (m: ModEntry) => {
    const have = installed.get(m.id) ?? (m.tag ? { tag: m.tag, update: null } : null);
    if (!have?.tag) return null;
    return (
      <span className={`mod-version${have.update ? ' new' : ''}`} data-testid={`mod-version-${m.id}`}>
        {have.update ? `${have.tag} → ${have.update}` : have.tag}
      </span>
    );
  };
  const advice = (m: ModEntry) => {
    const a = m.local ? null : modAdvice(m);
    return a ? (
      <p className="mod-advice" data-testid="mod-advice" data-kind={a}>
        {t(ADVICE[a])}
      </p>
    ) : null;
  };
  /** Veio de outro port na troca, e ninguém o testou neste. */
  const carried = (m: ModEntry) => {
    const from = installed.get(m.id)?.from;
    return port && from && modVerdict(m, port) !== 'yes' ? (
      <p className="mod-advice mod-carried" data-testid={`mod-carried-${m.id}`}>
        {t('modsCarried', { name: m.name, port: PORT_NAMES[port], from })}
      </p>
    ) : null;
  };
  const actions = (m: ModEntry) => {
    // O próprio VISE do catálogo: a instalação dele é a do VIceStation (versão conferida, sem o menu).
    if (m.repo === VISE_REPO) {
      const v = info?.vise;
      return v && v.state !== 'other' && !v.blocked ? (
        <button className="button secondary small" disabled={running || !!busy} onClick={() => void setVise(v.state === 'none')} data-testid="mod-vise">
          {t(busy === 'vise' ? 'modsInstalling' : v.state === 'none' ? 'modsInstall' : 'modsRemove')}
        </button>
      ) : (
        <button className="button secondary small" onClick={() => void api.openModPage(m.id)}>
          {t('modsPage')}
        </button>
      );
    }
    const have = installed.get(m.id);
    const blocked = !port || running || !!busy;
    return (
      <>
        {have && (
          <button className="button secondary small" disabled={blocked} onClick={() => void act(m, 'remove')} data-testid={`mod-remove-${m.id}`}>
            {t('modsRemove')}
          </button>
        )}
        {have && m.id === RADIO.id && (
          <button className="button secondary small" onClick={() => void openRadio()} data-testid="radio-open">
            {t('radioOpen')}
          </button>
        )}
        {have && m.id.startsWith('own:') && (
          <button className="button secondary small" disabled={blocked} onClick={() => void importMods(null, m.id)} data-testid={`mod-replace-${m.id}`}>
            {t(busy === m.id ? 'modsInstalling' : 'modsUpdateFile')}
          </button>
        )}
        {m.local || (m.id === RADIO.id && !m.tag) ? null : m.repo && m.tag ? (
          (!have || have.update) && (
            <button className="button primary small" disabled={blocked} onClick={() => void act(m, 'install')} data-testid={`mod-install-${m.id}`}>
              {busy === m.id ? t('modsInstalling') : t(have ? 'modsUpdate' : 'modsInstall')}
            </button>
          )
        ) : (
          <button className="button secondary small" onClick={() => void api.openModPage(m.id)}>
            {t('modsPage')}
          </button>
        )}
      </>
    );
  };
  const views: { id: View; label: string; n: number }[] = [
    { id: 'all', label: t('modsAll'), n: info?.mods.filter(m => !m.local).length ?? 0 },
    { id: 'installed', label: t('modsMine'), n: installed.size },
    { id: 'import', label: t('modsImport'), n: info?.mods.filter(m => m.id.startsWith('own:')).length ?? 0 },
    ...MOD_CATEGORIES.map(c => ({ id: c as View, label: t(CATEGORY[c]), n: counts.get(c) ?? 0 })),
  ];

  return (
    <div data-testid="mods-page" className="mods-page">
      <div className="tabs-side">
        <nav className="gs-tabs" role="tablist" aria-label={t('mods')}>
          {views.map(v => (
            <button key={v.id} type="button" role="tab" aria-selected={view === v.id} className={`gs-tab${view === v.id ? ' active' : ''}`} onClick={() => (setView(v.id), setMessage(null))} data-testid={`mods-view-${v.id}`}>
              <span>{v.label}</span>
              {v.id === 'installed' && updates > 0 && <span className="nav-dot" aria-hidden="true" />}
              <span className="mods-n">{v.n}</span>
            </button>
          ))}
        </nav>
        <div className="tabs-main">
          {view === 'import' && (
            <div
              className={`mod-drop${over ? ' over' : ''}`}
              data-testid="mod-drop"
              onDragOver={e => {
                e.preventDefault();
                setOver(true);
              }}
              onDragLeave={e => !e.currentTarget.contains(e.relatedTarget as Node | null) && setOver(false)}
              onDrop={e => {
                e.preventDefault();
                setOver(false);
                const files = [...e.dataTransfer.files];
                if (files.length && port && !running && !busy) void importMods(files);
              }}
            >
              <strong>{t('modsImportDrop')}</strong>
              <button className="button primary" disabled={!port || running || !!busy} onClick={() => void importMods(null)} data-testid="mod-pick">
                {t(busy === 'import' ? 'modsInstalling' : 'modsImportPick')}
              </button>
              <p className="muted-note">{t('modsImportHint')}</p>
            </div>
          )}
          <div className="gs-toolbar" hidden={view === 'import'}>
            <input className="text-input" type="search" placeholder={t('modsSearch')} value={query} onChange={e => setQuery(e.target.value)} data-testid="mods-search" />
            <select className="select-control mods-sort" value={sort} aria-label={t('modsSort')} onChange={e => setSort(e.target.value as Sort)}>
              <option value="popular">{t('modsSortPopular')}</option>
              <option value="new">{t('modsSortNew')}</option>
              <option value="name">{t('modsSortName')}</option>
            </select>
            {port && (
              <label className="check-row mods-tested">
                <input type="checkbox" checked={onlyTested} onChange={e => setOnlyTested(e.target.checked)} data-testid="mods-tested" />
                {t('modsOnlyTested', { port: PORT_NAMES[port] })}
              </label>
            )}
          </div>
          {!port && info && <div className="inline-result">{t('modsNoPort')}</div>}
          {running && <div className="inline-result error">{t('gameRunningBlock')}</div>}
          {info?.offline && <div className="inline-result">{t('modsOffline')}</div>}
          {info?.vise && (view === 'installed' || view === 'hooks') && (
            <div className="mod-advice vise-row" data-testid="vise" data-state={info.vise.state}>
              <span>
                <strong>VISE{info.vise.state !== 'none' && info.vise.version ? ` ${info.vise.version}` : ''}</strong> {info.vise.blocked ?? t(info.vise.state === 'other' ? 'modsViseOther' : 'modsViseText')}
              </span>
              {info.vise.state !== 'other' && !info.vise.blocked && (
                <button className="button secondary small" disabled={running || !!busy} onClick={() => void setVise(info.vise!.state === 'none')} data-testid="vise-toggle">
                  {t(busy === 'vise' ? 'modsInstalling' : info.vise.state === 'none' ? 'modsInstall' : 'modsRemove')}
                </button>
              )}
            </div>
          )}
          {info && port && view !== 'import' && (
            <div className="mods-updates" data-testid="mods-updates" data-n={updates}>
              <strong>{updates ? t('modsUpdatesFound', { n: updates }) : installed.size ? t('modsUpToDate') : t('modsMineNone')}</strong>
              <button className="button secondary small" disabled={!!busy} onClick={() => void check()} data-testid="mods-check">
                {t(busy === 'check' ? 'checkingReleases' : 'checkForUpdates')}
              </button>
              {updates > 0 && (
                <button className="button primary small" disabled={running || !!busy} onClick={() => void updateAll()} data-testid="mods-update-all">
                  {t('modsUpdateAll')}
                </button>
              )}
            </div>
          )}
          {message && (
            <div className={`inline-result ${message.ok ? 'ok' : 'error'}`} role="status" data-testid="mods-result">
              {message.text}
            </div>
          )}
          {error && (
            <div className="settings-card" data-testid="mods-error">
              <p>{error}</p>
              <button className="button secondary" onClick={() => void load(true)}>
                {t('modsRetry')}
              </button>
            </div>
          )}
          {!info && !error && <p className="muted-note">{t('loading')}</p>}
          {info && !list.length && view !== 'import' && <p className="muted-note gs-empty">{t(view === 'installed' ? 'modsMineNone' : 'modsNone')}</p>}
          <ul className="mods-grid" data-testid="mods-grid">
            {list.slice(0, shown).map(m => (
              <li key={m.id} className={`mod-card${installed.has(m.id) ? ' on' : ''}`} data-testid={`mod-${m.id}`}>
                <button type="button" className="mod-open" onClick={() => setOpenId(m.id)} aria-label={m.name}>
                  <Picture mod={m} />
                </button>
                <div className="mod-info">
                  <strong>{m.name}</strong>
                  <small>{m.author}</small>
                  <p>{text(m)}</p>
                  {advice(m)}
                  {carried(m)}
                </div>
                <div className="mod-foot">
                  {version(m)}
                  {verdict(m)}
                  {actions(m)}
                </div>
              </li>
            ))}
          </ul>
          {list.length > shown && (
            <button className="button secondary mods-more" onClick={() => setShown(n => n + PAGE)} data-testid="mods-more">
              {t('modsMore', { n: list.length - shown })}
            </button>
          )}
          {info && view !== 'import' && <p className="muted-note">{t('modsSource')}</p>}
        </div>
      </div>
      {open && (
        <div className="modal-backdrop" role="presentation" onClick={e => e.target === e.currentTarget && setOpenId(null)}>
          <div className="modal notice mod-dialog" role="dialog" aria-modal="true" aria-labelledby="mod-title" data-testid="mod-dialog" onKeyDown={e => e.key === 'Escape' && setOpenId(null)}>
            <Picture mod={open} />
            <div className="notice-body">
              <h2 id="mod-title">{open.name}</h2>
              <p className="muted-note">
                {[open.author, open.tag, open.licence, open.stars > 0 && `★ ${open.stars}`].filter(Boolean).join(' · ')}
              </p>
              <p>{text(open)}</p>
              {advice(open)}
              {carried(open)}
              {!open.local && <h3>{t('modsWhere')}</h3>}
              {open.local ? null : open.works.length ? (
                <ul className="mod-works">
                  {open.works.map(w => (
                    <li key={w.port}>
                      <span>{PORT_NAMES[w.port]}</span>
                      <span className={`mod-verdict ${w.yes * 2 >= w.n ? 'yes' : 'no'}`}>{t('modsVotes', { yes: w.yes, n: w.n })}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted-note">{t('modsNoTests')}</p>
              )}
            </div>
            <div className="notice-foot">
              <button className="button text" autoFocus onClick={() => setOpenId(null)} data-gamepad-cancel>
                {t('modsClose')}
              </button>
              {open.repo && open.tag && (
                <button className="button secondary small" onClick={() => void api.openModPage(open.id)}>
                  {t('modsPage')}
                </button>
              )}
              {actions(open)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
