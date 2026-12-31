import { useCallback, useEffect, useMemo, useState } from 'react';
import { DEFAULT_HOST, SERVER_PLATFORMS, type GameServer, type HostConfig, type HostState, type JoinResult, type ServerMode, type ServerPlatform, type ServersInfo } from '../../../shared/servers';
import type { StringKey } from '../../i18n';
import { api, errorMessage } from '../../api';
import { useApp } from '../../state/AppContext';

const PAGE = 40;
const MODE: Record<ServerMode, StringKey> = { roleplay: 'srvRoleplay', freeroam: 'srvFreeroam', racing: 'srvRacing', pvp: 'srvPvp', coop: 'srvCoop' };
const JOINED: Record<JoinResult, StringKey> = { opened: 'srvOpened', missing: 'srvMissing', name: 'srvCopiedName', address: 'srvCopiedAddr' };
type View = 'now' | 'all' | 'create';

/** Servidores de multijogador: quem está jogando agora, e o servidor próprio. */
export function ServersPage() {
  const { t, locale } = useApp();
  const [view, setView] = useState<View>('now');
  const [info, setInfo] = useState<ServersInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [platform, setPlatform] = useState<'' | ServerPlatform>('');
  const [shown, setShown] = useState(PAGE);
  const [message, setMessage] = useState<{ id: string; ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    const r = await api.getServers().catch(e => ({ ok: false as const, error: errorMessage(e), data: undefined }));
    if (r.ok && r.data) {
      setInfo(r.data);
      setError(null);
    } else setError(r.error ?? '');
  }, []);
  useEffect(() => {
    void load();
    const id = setInterval(() => !document.hidden && void load(), 30_000);
    return () => clearInterval(id);
  }, [load]);
  useEffect(() => setShown(PAGE), [view, query, platform]);

  const servers = useMemo(() => info?.servers ?? [], [info]);
  const busy = useMemo(() => servers.filter(s => s.players > 0), [servers]);
  const list = useMemo(() => {
    const q = query.trim().toLocaleLowerCase(locale);
    return (view === 'now' ? busy : servers).filter(s => (!platform || s.platform === platform) && (!q || `${s.name} ${s.text} ${s.address ?? ''}`.toLocaleLowerCase(locale).includes(q)));
  }, [view, busy, servers, platform, query, locale]);
  const num = (n: number) => n.toLocaleString(locale);
  const language = useMemo(() => new Intl.DisplayNames([locale], { type: 'language' }), [locale]);

  async function join(s: GameServer) {
    const r = await api.joinServer(s.id).catch(e => ({ ok: false as const, error: errorMessage(e), data: undefined }));
    setMessage(r.ok && r.data ? { id: s.id, ok: r.data !== 'missing', text: t(JOINED[r.data], { p: SERVER_PLATFORMS[s.platform], name: s.name }) } : { id: s.id, ok: false, text: r.error ?? '' });
  }

  const views: { id: View; label: string; n?: number }[] = [
    { id: 'now', label: t('srvNow'), n: busy.length },
    { id: 'all', label: t('srvAll'), n: servers.length },
    { id: 'create', label: t('srvCreate') },
  ];
  return (
    <div data-testid="servers-page" className="servers-page">
      <div className="tabs-side">
        <nav className="gs-tabs" role="tablist" aria-label={t('servers')} data-testid="servers-tabs">
          {views.map(v => (
            <button key={v.id} type="button" role="tab" aria-selected={view === v.id} className={`gs-tab${view === v.id ? ' active' : ''}`} onClick={() => setView(v.id)} data-testid={`servers-view-${v.id}`}>
              <span>{v.label}</span>
              {v.n !== undefined && info && <span className="mods-n">{num(v.n)}</span>}
            </button>
          ))}
        </nav>
        {view === 'create' ? (
          <div className="tabs-main">
            <HostCard />
          </div>
        ) : (
          <div className="tabs-main">
            <div className="gs-toolbar">
              <input className="text-input" type="search" placeholder={t('srvSearch')} value={query} onChange={e => setQuery(e.target.value)} data-testid="servers-search" />
              <select className="select-control srv-platform" value={platform} aria-label={t('srvAnyPlatform')} onChange={e => setPlatform(e.target.value as '' | ServerPlatform)} data-testid="servers-platform">
                <option value="">{t('srvAnyPlatform')}</option>
                {Object.entries(SERVER_PLATFORMS).map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            {info && (
              <p className="srv-total" data-testid="servers-total">
                {t('srvTotal', { n: num(busy.reduce((n, s) => n + s.players, 0)), s: num(busy.length) })}
              </p>
            )}
            {error && (
              <div className="inline-result error" data-testid="servers-error">
                {error}{' '}
                <button className="button text small" onClick={() => void load()}>
                  {t('modsRetry')}
                </button>
              </div>
            )}
            {!info && !error && <p className="muted-note">{t('loading')}</p>}
            {info && !list.length && <p className="muted-note gs-empty">{t('srvNone')}</p>}
            <ul className="srv-list" data-testid="servers-list">
              {list.slice(0, shown).map(s => (
                <li key={s.id} className="srv" data-testid={`server-${s.id}`}>
                  <div className="srv-icon" aria-hidden="true">
                    {s.icon ? <img src={`vsmod://server/${encodeURIComponent(s.id)}`} alt="" loading="lazy" onError={e => e.currentTarget.remove()} /> : [...s.name.replace(/[^\p{L}\p{N}]/gu, '')][0]?.toUpperCase()}
                  </div>
                  <div className="srv-info">
                    <strong>{s.name}</strong>
                    {s.text && <p>{s.text}</p>}
                    <small>
                      {[SERVER_PLATFORMS[s.platform], s.mode && t(MODE[s.mode]), ...s.langs.map(l => language.of(l)), s.access && t(s.access === 'password' ? 'srvPassword' : 'srvWhitelist')].filter(Boolean).join(' · ')}
                    </small>
                  </div>
                  <div className={`srv-count${s.players ? ' on' : ''}`}>
                    <b>{num(s.players)}</b>
                    <span>/{num(s.max)}</span>
                    {s.peak > 0 && <small>{t('srvPeak', { n: num(s.peak) })}</small>}
                  </div>
                  <div className="srv-act">
                    <button className="button primary small" disabled={s.max > 0 && s.players >= s.max} onClick={() => void join(s)} data-testid={`server-join-${s.id}`}>
                      {t(s.max > 0 && s.players >= s.max ? 'srvFull' : 'srvJoin')}
                    </button>
                    <button className="button text small" onClick={() => void api.openServerPage(s.id)}>
                      {t('srvPage')}
                    </button>
                  </div>
                  {message?.id === s.id && (
                    <div className={`inline-result ${message.ok ? 'ok' : 'error'}`} role="status" data-testid="server-result">
                      {message.text}
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {list.length > shown && (
              <button className="button secondary mods-more" onClick={() => setShown(n => n + PAGE)}>
                {t('modsMore', { n: list.length - shown })}
              </button>
            )}
            {info && <p className="muted-note">{t('srvSource')}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

function HostCard() {
  const { t } = useApp();
  const [state, setState] = useState<HostState | null>(null);
  const [form, setForm] = useState<HostConfig>(DEFAULT_HOST);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const running = !!state?.running;
  useEffect(() => {
    let alive = true;
    void api.getHost().then(s => {
      if (!alive) return;
      setState(s);
      setForm(s.config);
    });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => void api.getHost().then(setState), 3000);
    return () => clearInterval(id);
  }, [running]);
  const put = <K extends keyof HostConfig>(k: K, v: HostConfig[K]) => setForm(f => ({ ...f, [k]: v }));

  async function toggle() {
    setBusy(true);
    setError(null);
    try {
      const r = running ? await api.stopHost() : await api.startHost(form);
      if (r.ok && r.data) {
        setState(r.data);
        setForm(r.data.config);
      } else setError(r.error ?? '');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  const lock = running || busy;
  return (
    <>
      <section className="settings-card" data-testid="host-card" data-running={running}>
        <h2>{t('srvHostTitle')}</h2>
        <p className="muted-note">{t('srvHostText')}</p>
        <div className="srv-form">
          <label>
            {t('srvName')}
            <input className="text-input" value={form.name} maxLength={64} disabled={lock} onChange={e => put('name', e.target.value)} data-testid="host-name" />
          </label>
          <label>
            {t('srvMax')}
            <input className="text-input" type="number" min={1} max={255} value={form.max} disabled={lock} onChange={e => put('max', Number(e.target.value))} data-testid="host-max" />
          </label>
          <label>
            {t('srvPass')}
            <input className="text-input" type="password" autoComplete="off" value={form.password} maxLength={64} disabled={lock} onChange={e => put('password', e.target.value)} data-testid="host-password" />
          </label>
          <label>
            {t('srvPvpMode')}
            <select className="select-control" value={form.pvp} disabled={lock} onChange={e => put('pvp', e.target.value as HostConfig['pvp'])}>
              <option value="on">{t('srvPvpOn')}</option>
              <option value="opt-in">{t('srvPvpOpt')}</option>
              <option value="off">{t('srvPvpOff')}</option>
            </select>
          </label>
          <label className="wide">
            {t('srvWho')}
            <select className="select-control" value={form.who} disabled={lock} onChange={e => put('who', e.target.value as HostConfig['who'])} data-testid="host-who">
              <option value="pc">{t('srvWhoPc')}</option>
              <option value="friends">{t('srvWhoFriends')}</option>
              <option value="public">{t('srvWhoPublic')}</option>
            </select>
          </label>
        </div>
        {form.who === 'public' && <p className="mod-advice">{t('srvWhoPublicHint')}</p>}
        <label className="check-row">
          <input type="checkbox" checked={form.world} disabled={lock} onChange={e => put('world', e.target.checked)} />
          <span>{t('srvWorld')}</span>
        </label>
        <div className="button-row">
          <button className={`button ${running ? 'secondary' : 'primary'}`} disabled={busy} onClick={() => void toggle()} data-testid="host-toggle">
            {t(busy && !running ? 'srvStarting' : running ? 'srvStop' : 'srvStart')}
          </button>
          {(running || state?.crashed) && (
            <button className="button text" onClick={() => void api.openHostFolder()}>
              {t('srvFolder')}
            </button>
          )}
        </div>
        {error && <div className="inline-result error">{error}</div>}
        {state?.crashed && (
          <div className="inline-result error" data-testid="host-crashed">
            {t('srvExited')}
          </div>
        )}
        {running && state && (
          <div className="srv-live" data-testid="host-live">
            <div>
              <span>{t('srvAddress')}</span>
              <code data-testid="host-address">{state.address}</code>
              <button
                className="button secondary small"
                onClick={() => {
                  void navigator.clipboard.writeText(state.address).then(() => setCopied(true));
                  setTimeout(() => setCopied(false), 1800);
                }}
              >
                {t(copied ? 'srvCopied' : 'srvCopy')}
              </button>
            </div>
            <div data-testid="host-players">
              <span>{t('srvPlayers')}</span> {state.players.length ? state.players.join(', ') : t('srvNobody')}
            </div>
          </div>
        )}
        {!!state?.log.length && (
          <details className="srv-log" open={state.crashed}>
            <summary>{t('srvLog')}</summary>
            <pre data-testid="host-log">{state.log.join('\n')}</pre>
          </details>
        )}
      </section>
      <section className="settings-card">
        <h2>{t('srvGuide')}</h2>
        <ol className="srv-steps">
          {(['srvG1', 'srvG2', 'srvG3', 'srvG4'] as const).map(k => (
            <li key={k}>{t(k)}</li>
          ))}
        </ol>
        <button className="button text" onClick={() => void api.openExternal('https://vimp.app/host')}>
          {t('srvGuideOpen')} ↗
        </button>
      </section>
    </>
  );
}
