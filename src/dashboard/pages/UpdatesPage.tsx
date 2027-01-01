import { useEffect, useState, type ReactNode } from 'react';
import type { AppUpdateState, InstallDirChoice, InstallProgress, LarpAutoUpdateState, LarpBackup, LarpPort, LarpRelease } from '../../../shared/types';
import { compareVersions, coreVersion, pickFull, releaseMode, versionLabel } from '../../../shared/versions';
import { isImportOnly, PORT_NAMES, PORT_RELEASES } from '../../../shared/types';
import { CodexUpdateButton, useCodexInfo } from '../../codex/CodexFrame';
import { InstalledPorts } from '../../components/InstalledPorts';
import { PortChoice } from '../../components/PortChoice';
import { AppUpdateCard, useAppUpdate } from '../../components/AppUpdateCard';
import { api } from '../../api';
import { InstallLarp, variantLabel } from '../../components/InstallLarp';
import { buildChoices } from '../../../shared/gpu';
import { ReleaseNotes } from '../../components/ReleaseNotes';
import { useApp } from '../../state/AppContext';
import { useGameStatus, useLarpAutoUpdate, useLarpInfo, useRenderMode } from '../../state/useGame';
import { formatBytes, useReleases } from '../../state/useReleases';
import { usePerformance } from '../../state/usePerformance';
import { ModeChoice } from '../../components/ModeChoice';
import type { RenderMode } from '../../../shared/render-mode';
import { askConfirm } from '../../components/ConfirmDialog';

export function UpdatesPage({ onNews, onMods, modUpdates, menuUpdate, onMenu }: { onNews(): void; onMods(): void; modUpdates: number; menuUpdate: string | null; onMenu(): void }) {
  const { t, settings, setSettings, update, locale } = useApp();
  const larp = useLarpInfo();
  const gameRunning = !!useGameStatus()?.running;
  const installedPort = larp.info?.build?.port ?? null;
  const { data, loading, refresh, vendor, recommended, port, picks, rtx, rdna, multi, newest, offered, mode, engine, modeVersions } = useReleases(installedPort, larp.info?.build?.mode);
  const [modeState, refreshMode] = useRenderMode(larp.info);
  const perf = usePerformance(loading);
  const [showInstall, setShowInstall] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [moveTo, setMoveTo] = useState<InstallDirChoice | null>(null);
  // Versão do histórico escolhida em "Baixar esta versão" (inclusive anteriores).
  const [picked, setPicked] = useState<string | null>(null);
  const auto = useLarpAutoUpdate();
  const autoRunning = auto?.status === 'installing';
  const [appState, setAppState] = useAppUpdate();
  const [checkingAll, setCheckingAll] = useState(false);
  const [modsChecked, setModsChecked] = useState(false);
  const [allHistory, setAllHistory] = useState(false);

  async function checkNow() {
    setChecked(false);
    await refresh(true);
    setChecked(true);
  }
  /** Os mods instalados; o ponto na aba Mods acompanha. */
  async function checkMods() {
    void api.checkViceMenu(true).then(r => r.data && window.dispatchEvent(new CustomEvent('vs-menu-update', { detail: r.data.update })), () => undefined);
    try {
      const r = await api.getMods(true);
      if (!r.ok || !r.data) return;
      window.dispatchEvent(new CustomEvent('vs-mod-updates', { detail: r.data.installed.filter(m => m.update).length + (r.data.vise?.update ? 1 : 0) }));
      setModsChecked(r.data.installed.length > 0 && !r.data.offline);
    } catch {
      /* sem a lista de mods, o jogo e o VIceStation seguem */
    }
  }
  /** "Procurar atualizações" do topo: o jogo, o VIceStation, o VIce Codex e os mods de uma vez. */
  async function checkAll() {
    setCheckingAll(true);
    setChecked(false);
    const appCanCheck = !appState || appState.status === 'not-available' || appState.status === 'available' || appState.status === 'error';
    await Promise.all([refresh(true), appCanCheck ? api.checkAppUpdate().then(setAppState) : null, checkMods(), api.checkCodex(true).catch(() => undefined)]);
    setChecked(true);
    setCheckingAll(false);
  }

  const codex = useCodexInfo();
  const installed = larp.info?.build?.version ?? null;
  const latest = recommended?.release.tag ?? null;
  // Placa RTX com o outro port escolhido (LARP City ⇄ VODKA): instala ao lado, levando os saves.
  const portSwitch = !!installed && !!installedPort && installedPort !== port;
  // Mesmo port, outro motor, num pacote próprio (Suspect, LARP More Better).
  const installedMode = larp.info?.build?.mode ?? null;
  const modeSwitch = !!installed && !portSwitch && !!mode && !!installedMode && installedMode !== mode;
  // O motor da instalação atual: a escolha vale na hora. Sem ela (port novo ou outro motor), diz o que baixar.
  const liveMode = !!installed && !portSwitch && !modeSwitch && modeState?.port === port ? modeState : null;
  const newer = installed && latest && !portSwitch && !modeSwitch ? compareVersions(latest, installed) > 0 : false;
  // PC com vídeo integrado e dedicada: a build escolhida pode ser de outro fabricante que a instalada.
  const installedVendor = larp.info?.build?.vendor ?? null;
  const switchBuild = portSwitch || modeSwitch || (!!installed && !!installedVendor && !!vendor && installedVendor !== vendor);
  const flowVisible = !autoRunning && (!installed || newer || showInstall || switchBuild);
  const newPortError = port === 'suspect' ? data?.suspectError : port === 'tequila' ? data?.tequilaError : port === 'mandy' ? data?.mandyError : port === 'darner' ? data?.darnerError : undefined;
  /** Sem página de versões (CNF): nada a procurar; a versão nova entra por Importar build. */
  const importOnly = isImportOnly(port);
  const date = (iso: string | null) => (iso ? new Date(iso).toLocaleString(locale) : '?');
  const history = (data?.releases ?? []).filter(r => (r.port ?? 'larpcity') === port && (!mode || !releaseMode(r) || releaseMode(r) === mode) && (settings.includePrereleases || !r.prerelease) && r.assets.some(a => a.kind === 'FULL' && (!vendor || a.universal || a.variant === vendor)));

  // Resumo do topo: um cartão para o jogo e outro para o VIceStation, cada um com o estado e o próximo passo.
  const gamePill: Pill = autoRunning
    ? ['busy', t('pillInstalling')]
    : loading && !data
      ? ['busy', t('pillChecking')]
      : !installed
        ? ['warn', t('notInstalled')]
        : importOnly
          ? ['ok', t('pillImported')]
        : switchBuild
          ? ['accent', t('pillSwitch')]
          : newer
            ? ['accent', t('pillAvailable')]
            : data?.error && !recommended
              ? ['error', t('pillError')]
              : ['ok', t('pillUpToDate')];
  const gameAction = !installed ? t('pillInstall') : newer ? t('pillUpdateTo', { version: latest ?? '' }) : t('pillDetails');
  const goTo = (id: string, focus?: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (focus) window.setTimeout(() => document.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true }), 350);
  };
  const appReady = appState?.status === 'available' || (appState?.status === 'downloaded' && !appState.waitingGame);

  return (
    <div data-testid="updates-page">
      <section className="update-overview" data-testid="update-overview">
        <div className="update-overview-head">
          <p>{data?.fetchedAt ? t('lastChecked', { date: date(data.fetchedAt) }) : ''}</p>
          <button className="button primary" onClick={() => void checkAll()} disabled={checkingAll || loading} data-testid="check-all-updates">
            {checkingAll ? t('checkingReleases') : t('checkForUpdates')}
          </button>
        </div>
        <div className="update-tiles">
          <UpdateTile
            testid="update-tile-game"
            eyebrow={t('tileGame')}
            title={`${PORT_NAMES[installedPort ?? port]}${modeState && modeState.port === installedPort ? ` · ${t(modeState.current === 'native' ? 'modeNative' : 'modeLegacy')}` : ''}`}
            pill={gamePill}
            version={<span data-testid="installed-version">{installed ? versionLabel(installed) : t('notInstalled')}</span>}
            sub={
              <>
                <span data-testid="latest-version">{loading && !data ? t('checkingReleases') : latest ? t('tileLatest', { version: latest }) : '—'}</span>
                {settings.includePrereleases && <span className="channel-note" data-testid="channel-note">{t('channelTestOn')}</span>}
                {recommended && (
                  <span>
                    {recommended.asset.universal ? t('universalBuild') : recommended.asset.variant} · {formatBytes(recommended.asset.size)}
                    {recommended.release.prerelease ? ` · ${t('testBuild')}` : ''}
                  </span>
                )}
                {recommended && newer && <span data-testid="update-tile-disk">{t('diskUpdate', { need: formatBytes(recommended.asset.size * 4 + 512 * 1024 ** 2) })}</span>}
              </>
            }
            action={
              <button className={`button ${!installed || newer ? 'primary' : 'secondary'}`} onClick={() => goTo('updates-game', '[data-testid="start-install"]')} data-testid="update-tile-game-go">
                {gameAction}
              </button>
            }
          />
          <UpdateTile
            testid="update-tile-app"
            eyebrow={t('tileApp')}
            title="VIceStation"
            pill={appPill(t, appState)}
            version={<span>{appState ? `v${appState.currentVersion}` : '—'}</span>}
            sub={appState?.version && (appState.status === 'available' || appState.status === 'downloaded') ? <span>{t('tileLatest', { version: `v${appState.version}` })}</span> : null}
            action={
              appReady ? (
                <button className="button primary" onClick={() => void api.updateAndRestart().then(setAppState)} data-testid="update-tile-app-go">
                  {t('appRestart')}
                </button>
              ) : (
                <button className="button secondary" onClick={() => goTo('updates-app')} data-testid="update-tile-app-go">
                  {t('pillDetails')}
                </button>
              )
            }
          />
          <UpdateTile
            testid="update-tile-codex"
            eyebrow={t('codexGuide')}
            title="VIce Codex"
            pill={codex?.update ? ['accent', t('pillAvailable')] : ['ok', t('pillUpToDate')]}
            version={<span>{codex ? `v${codex.version}` : '—'}</span>}
            sub={codex?.update ? <span>{t('tileLatest', { version: `v${codex.update}` })}</span> : null}
            action={<CodexUpdateButton />}
          />
        </div>
        {menuUpdate && (
          <div className="mods-updates" data-testid="update-menu">
            <strong>{t('vmNew', { version: menuUpdate })}</strong>
            <button className="button primary small" onClick={onMenu} data-testid="update-menu-go">
              {t('newsGo', { page: 'VIceMenu' })}
            </button>
          </div>
        )}
        {(modUpdates > 0 || modsChecked) && (
          <div className="mods-updates" data-testid="update-mods" data-n={modUpdates}>
            <strong>{modUpdates ? t('modsUpdatesFound', { n: modUpdates }) : t('modsUpToDate')}</strong>
            <button className={`button ${modUpdates ? 'primary' : 'secondary'} small`} onClick={onMods} data-testid="update-mods-go">
              {t('newsGo', { page: t('mods') })}
            </button>
          </div>
        )}
      </section>

      <InstalledPorts running={gameRunning} onSwitched={() => { void larp.refresh(); refreshMode(); }} onOpenUpdates={() => goTo('updates-game', '[data-testid="start-install"]')} />

      <article className="settings-card" id="updates-game" data-testid="updates-game">
        <div className="eyebrow" data-testid="port-eyebrow">
          {t('tileGame')} · {PORT_NAMES[port].toUpperCase()}
        </div>

        {data?.error && (
          <div className="inline-result error">
            {data.fromCache ? t('releasesOffline', { error: data.error, date: date(data.fetchedAt) }) : t('releasesError', { error: data.error })}
          </div>
        )}
        {rtx && port === 'vodka' && data?.vodkaError && <div className="inline-result error">{t('vodkaReleasesError', { error: data.vodkaError })}</div>}
        {rdna && port === 'vodka-rdna' && data?.vodkaRdnaError && <div className="inline-result error">{t('vodkaReleasesError', { error: data.vodkaRdnaError })}</div>}
        {port === 'clancy' && data?.clancyError && <div className="inline-result error">{t('clancyReleasesError', { error: data.clancyError })}</div>}
        {port === 'bogdy' && data?.bogdyError && <div className="inline-result error">{t('bogdyReleasesError', { error: data.bogdyError })}</div>}
        {port === 'lmb' && data?.lmbError && <div className="inline-result error">{t('lmbReleasesError', { error: data.lmbError })}</div>}
        {newPortError && <div className="inline-result error">{t('portReleasesError', { port: PORT_NAMES[port], error: newPortError })}</div>}
        {!vendor && <div className="inline-result error">{t('vendorNoGpu')}</div>}
        {importOnly && (
          <div className="inline-result ok" data-testid="import-only">
            {t('importOnlyNote', { port: PORT_NAMES[port] })}
          </div>
        )}
        {vendor && data && !importOnly && !recommended && !data.error && !(port === 'vodka' && data.vodkaError) && !(port === 'vodka-rdna' && data.vodkaRdnaError) && !(port === 'clancy' && data.clancyError) && !(port === 'bogdy' && data.bogdyError) && !(port === 'lmb' && data.lmbError) && !newPortError && (
          <div className="inline-result error">{port === 'clancy' ? t('noClancyRelease') : port === 'bogdy' ? t('noBogdyRelease') : port === 'lmb' ? t('noLmbRelease') : ['suspect', 'tequila', 'mandy', 'darner'].includes(port) ? t('noPortRelease', { port: PORT_NAMES[port] }) : port !== 'larpcity' ? t('noVodkaRelease') : t('noBuildForGpu', { vendor })}</div>
        )}
        {multi && (
          <PortChoice
            picks={picks}
            newest={newest}
            current={port}
            installed={installedPort}
            loading={loading}
            offered={offered}
            onChange={p => void update({ larpPort: p })}
          />
        )}
        {engine && (
          <ModeChoice
            port={port}
            current={liveMode?.current ?? engine}
            state={liveMode}
            perf={perf}
            versions={modeVersions ?? undefined}
            disabled={autoRunning}
            note={!multi}
            onChanged={() => {
              void larp.refresh();
              refreshMode();
            }}
          />
        )}
        {!importOnly && <ReleaseChannel releases={data?.releases ?? []} vendor={vendor} port={port} mode={mode} />}
        {settings.larpHoldVersion && installed && coreVersion(settings.larpHoldVersion) === coreVersion(installed) && (
          <div className="inline-result ok" data-testid="larp-hold">
            {t('larpHoldNote', { version: settings.larpHoldVersion })}{' '}
            <button
              className="button text"
              data-testid="larp-hold-release"
              onClick={() => void api.releaseLarpHold().then(setSettings)}
            >
              {t('larpHoldRelease')}
            </button>
          </div>
        )}
        <BuildChoice />
        {recommended && (
          <>
            <h2 data-testid="update-status">
              {!installed
                ? t('notInstalled')
                : portSwitch
                  ? t('portSwitchStatus', { installed: PORT_NAMES[installedPort!], chosen: PORT_NAMES[port] })
                  : modeSwitch
                    ? t('modeSwitchStatus', { installed: t(installedMode === 'native' ? 'modeNative' : 'modeLegacy'), chosen: t(mode === 'native' ? 'modeNative' : 'modeLegacy') })
                  : switchBuild
                    ? t('buildSwitchStatus', { installed: variantLabel(installedVendor!), chosen: variantLabel(vendor!) })
                    : newer
                      ? t('updateAvailable', { version: latest ?? '' })
                      : t('upToDate')}
            </h2>
            {auto && <AutoUpdateStatus state={auto} />}
            {done && !flowVisible && (
              <div className="inline-result ok" data-testid="install-result">
                {done}
              </div>
            )}
            {flowVisible && (
              <InstallLarp
                key={`${port}:${mode ?? ''}:${moveTo?.dir ?? 'current'}`}
                modeSwitch={modeSwitch}
                release={recommended.release}
                asset={recommended.asset}
                moveTo={moveTo}
                switching={switchBuild}
                installedPort={installedPort}
                onInstalled={(_dir, message) => {
                  setDone(message);
                  setShowInstall(false);
                  setMoveTo(null);
                  void larp.refresh();
                }}
              />
            )}
            {installed && !newer && !showInstall && !switchBuild && (
              <>
                {data?.fetchedAt && (
                  <div className="muted-note" data-testid="last-check">
                    {t('lastChecked', { date: date(data.fetchedAt) })}.
                  </div>
                )}
                {checked && !loading && !data?.error && (
                  <div className="inline-result ok" data-testid="check-result">
                    {t('noNewVersion')}
                  </div>
                )}
                <InstallDirLine
                  onMove={choice => {
                    setMoveTo(choice);
                    setShowInstall(true);
                  }}
                />
                <div className="button-row">
                  <button className="button primary" onClick={() => void checkNow()} disabled={loading} data-testid="check-larp-update">
                    {loading ? t('checkingReleases') : t('checkForUpdates')}
                  </button>
                  <button className="button text" onClick={() => setShowInstall(true)} data-testid="reinstall">
                    {t('reinstallVersion', { version: recommended.release.tag })}
                  </button>
                </div>
              </>
            )}

          </>
        )}
        {installed && !importOnly && (
          <fieldset className="update-mode" data-testid="larp-update-mode">
            <legend>{t('larpUpdateMode')}</legend>
            {(
              [
                ['ask', { askBeforeUpdate: true, autoUpdateLarp: true }, 'larpUpdateAsk', 'larpUpdateAskHint'],
                ['auto', { askBeforeUpdate: false, autoUpdateLarp: true }, 'larpUpdateAuto', 'larpUpdateAutoHint'],
                ['notify', { askBeforeUpdate: false, autoUpdateLarp: false }, 'larpUpdateNotify', 'larpUpdateNotifyHint'],
              ] as const
            ).map(([id, patch, label, hint]) => {
              const mode = settings.askBeforeUpdate ? 'ask' : settings.autoUpdateLarp ? 'auto' : 'notify';
              return (
                <label key={id} className="check-row">
                  <input type="radio" name="larp-update-mode" checked={mode === id} onChange={() => void update(patch)} data-testid={`larp-update-${id}`} />
                  <span>
                    <strong>{t(label)}</strong>
                    <small>{t(hint)}</small>
                  </span>
                </label>
              );
            })}
          </fieldset>
        )}
      </article>

      <AppUpdateCard state={appState} setState={setAppState} onNews={onNews} />

      {installed && <LarpBackupsCard version={installed} onRestored={() => void larp.refresh()} />}

      {recommended?.release.body && (
        <article className="settings-card">
          <h2>{t('changelog', { version: recommended.release.tag })}</h2>
          <div className="release-notes">
            <ReleaseNotes text={recommended.release.body.trim()} />
          </div>
        </article>
      )}

      {!isImportOnly(port) && <article className="settings-card" data-testid="release-history">
        <h2>{t('releaseHistory')}</h2>
        <ul className="release-list">
          {(allHistory ? history : history.filter((r, i) => i < HISTORY_SHORT || r.tag === picked)).map(r => {
            const asset = r.assets.find(a => a.kind === 'FULL' && (!vendor || a.universal || a.variant === vendor));
            const isInstalled = !portSwitch && !modeSwitch && !!installed && coreVersion(r.tag) === coreVersion(installed) && (!installedVendor || asset?.variant === installedVendor);
            const older = !!latest && compareVersions(latest, r.tag) > 0;
            return (
              <li key={r.tag} data-testid="release-item" data-tag={r.tag}>
                <div>
                  <strong>{r.tag}</strong>
                  {r.prerelease && <span className="badge">{t('testBuild')}</span>}
                  {isInstalled && <span className="badge">{t('installedVersion')}</span>}
                </div>
                <span>
                  {date(r.publishedAt)} · {asset ? `${asset.universal ? t('universalBuild') : asset.variant} · ${formatBytes(asset.size)}` : ''}
                </span>
                <div className="button-row">
                  {asset && !isInstalled && !autoRunning && (
                    <button className="button secondary" onClick={() => setPicked(picked === r.tag ? null : r.tag)} data-testid="release-install">
                      {t('installThisVersion')}
                    </button>
                  )}
                  <button className="button text" onClick={() => void api.openExternal(r.htmlUrl)}>
                    {/github\.com/.test(r.htmlUrl) ? t('viewOnGitHub') : t('viewReleasePage')} ↗
                  </button>
                </div>
                {picked === r.tag && asset && (
                  <div className="release-install" data-testid="release-install-flow">
                    {older && <div className="muted-note" data-testid="older-version-hint">{t('olderVersionHint', { version: r.tag })}</div>}
                    <InstallLarp
                      key={r.tag}
                      release={r}
                      asset={asset}
                      onInstalled={(_dir, message) => {
                        setDone(message);
                        setPicked(null);
                        void larp.refresh();
                      }}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {history.length > HISTORY_SHORT && (
          <button className="button text" onClick={() => setAllHistory(!allHistory)} data-testid="history-toggle">
            {allHistory ? t('historyShowFewer') : t('historyShowAll', { count: history.length })}
          </button>
        )}
        <div className="button-row">
          <button className="button secondary" onClick={() => void refresh(true)} disabled={loading}>
            {loading ? t('checkingReleases') : t('refreshList')}
          </button>
          <button className="button text" onClick={() => void api.openExternal(PORT_RELEASES[port])}>
            {PORT_RELEASES[port].replace(/^https:\/\//, '').replace(/\/releases$/, '')} ↗
          </button>
        </div>
      </article>}
    </div>
  );
}

/**
 * Canal de versões, bem à vista no cartão do jogo: Estável (padrão) ou Builds de teste, cada um com a versão
 * mais recente que ele traria para esta placa. Trocar só muda o que é oferecido; nada é instalado sozinho.
 */
function ReleaseChannel({ releases, vendor, port, mode }: { releases: LarpRelease[]; vendor: ReturnType<typeof useReleases>['vendor']; port: LarpPort; mode: RenderMode | null }) {
  const { t, settings, update } = useApp();
  const stable = vendor ? pickFull(releases, vendor, false, port, mode) : null;
  const test = vendor ? pickFull(releases, vendor, true, port, mode) : null;
  const hasTest = !!test?.release.prerelease;
  const options = [
    { id: 'stable', on: !settings.includePrereleases, title: t('channelStable'), text: t('channelStableText'), pick: stable, testid: 'channel-stable' },
    { id: 'test', on: settings.includePrereleases, title: t('channelTest'), text: t('includePrereleasesHint'), pick: hasTest ? test : null, testid: 'include-prereleases' },
  ] as const;
  return (
    <fieldset className="port-choice release-channel" data-testid="release-channel" data-channel={settings.includePrereleases ? 'test' : 'stable'}>
      <legend>{t('channelTitle')}</legend>
      <div className="larp-answers" role="radiogroup">
        {options.map(o => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={o.on}
            className={`larp-answer port-option${o.on ? ' active' : ''}${o.id === 'test' ? ' channel-test' : ''}`}
            onClick={() => void update({ includePrereleases: o.id === 'test' })}
            data-testid={o.testid}
          >
            <strong>
              {o.title}
              {o.id === 'test' && <span className="badge channel-badge">{t('testBuild')}</span>}
            </strong>
            <span className="port-version">{o.pick ? t('tileLatest', { version: o.pick.release.tag }) : t('channelNone')}</span>
            <span>{o.text}</span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Quantas releases o histórico mostra antes de "Mostrar todas". */
const HISTORY_SHORT = 5;

type Tone = 'ok' | 'accent' | 'warn' | 'error' | 'busy';
type Pill = [Tone, string];

function appPill(t: ReturnType<typeof useApp>['t'], s: AppUpdateState | null): Pill {
  switch (s?.status) {
    case undefined:
    case 'checking':
      return ['busy', t('pillChecking')];
    case 'unsupported':
      return ['warn', t('pillManual')];
    case 'not-available':
      return ['ok', t('pillUpToDate')];
    case 'available':
      return ['accent', t('pillAvailable')];
    case 'downloading':
      return ['busy', t('pillDownloading', { percent: s.percent ?? 0 })];
    case 'downloaded':
      return ['accent', s.waitingGame ? t('pillAfterGame') : t('pillReady')];
    case 'restarting':
      return ['busy', t('pillRestarting')];
    default:
      return ['error', t('pillError')];
  }
}

/** Cartão do resumo: o que é, em que versão está, o estado em um selo e o próximo passo. */
function UpdateTile({ testid, eyebrow, title, pill, version, sub, action }: { testid: string; eyebrow: string; title: string; pill: Pill; version: ReactNode; sub: ReactNode; action: ReactNode }) {
  return (
    <div className={`update-tile tone-${pill[0]}`} data-testid={testid}>
      <div className="update-tile-top">
        <div>
          <div className="eyebrow">{eyebrow}</div>
          <strong className="update-tile-title">{title}</strong>
        </div>
        <span className={`status-pill tone-${pill[0]}`} data-testid={`${testid}-status`} data-tone={pill[0]}>
          {pill[1]}
        </span>
      </div>
      <div className="update-tile-version">{version}</div>
      <div className="update-tile-sub">{sub}</div>
      <div className="update-tile-action">{action}</div>
    </div>
  );
}

/**
 * PC com vídeo integrado e placa dedicada de fabricantes diferentes (ex.: Intel UHD + NVIDIA, Ryzen com gráfico + NVIDIA):
 * o usuário escolhe qual build baixar. A indicada é sempre a da placa dedicada, nunca a do processador.
 */
function BuildChoice() {
  const { t, settings, update } = useApp();
  const choices = buildChoices(settings.systemInfo?.gpuDetails);
  if (choices.length < 2) return null;
  const current = choices.find(c => c.variant === settings.larpBuildVendor) ?? choices[0];
  return (
    <fieldset className="update-mode" data-testid="build-choice">
      <legend>{t('buildChoiceTitle')}</legend>
      <p className="muted-note">{t('buildChoiceHint')}</p>
      {choices.map(c => (
        <label key={c.variant} className="check-row">
          <input
            type="radio"
            name="larp-build-vendor"
            checked={current.variant === c.variant}
            onChange={() => void update({ larpBuildVendor: c.recommended ? null : c.variant })}
            data-testid={`build-choice-${c.variant}`}
          />
          <span>
            <strong>
              {t('buildChoiceOption', { vendor: variantLabel(c.variant) })}
              {c.recommended && <span className="badge" data-testid="build-choice-recommended">{t('buildChoiceRecommended')}</span>}
            </strong>
            <small>{t(c.integrated ? 'buildChoiceIntegrated' : 'buildChoiceDedicated', { gpu: c.gpu.name })}</small>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

/** Andamento da atualização automática feita em segundo plano pelo main process. */
function AutoUpdateStatus({ state }: { state: LarpAutoUpdateState }) {
  const { t } = useApp();
  const [progress, setProgress] = useState<InstallProgress | null>(null);
  useEffect(() => api.onInstallProgress(setProgress), []);
  const version = state.version ?? '';
  if (state.status === 'installing') {
    const pct = progress?.phase === 'downloading' && progress.total ? Math.min(100, Math.round(((progress.received ?? 0) / progress.total) * 100)) : null;
    return (
      <div className="progress-block" data-testid="auto-update-progress">
        <div className="progress-head">
          <span>{t(state.kind === 'reinstall' ? 'larpReinstallInstalling' : 'autoUpdateInstalling', { version })}</span>
          {pct !== null && <b>{pct}%</b>}
        </div>
        <div className={`progress-track big${pct === null ? ' indeterminate' : ''}`}>
          <i style={{ width: pct === null ? '35%' : `${pct}%` }} />
        </div>
        <div className="button-row">
          <button className="button secondary" onClick={() => void api.cancelInstall()} disabled={progress?.phase === 'finishing'} data-testid="auto-update-cancel">
            {t('cancel')}
          </button>
        </div>
      </div>
    );
  }
  if (state.status === 'waiting-game') return <div className="muted-note" data-testid="auto-update-waiting">{t('autoUpdateWaiting', { version })}</div>;
  if (state.status === 'done') return <div className="inline-result ok" data-testid="auto-update-done">{t(state.kind === 'reinstall' ? 'larpReinstallDone' : 'autoUpdateDone', { version })}</div>;
  if (state.status === 'error' && state.message) return <div className="inline-result error" data-testid="auto-update-error">{t('autoUpdateError', { error: state.message })}</div>;
  return null;
}

/** Pasta da instalação atual, onde as atualizações entram; "Mudar local" instala em outra pasta. */
function InstallDirLine({ onMove }: { onMove(choice: InstallDirChoice): void }) {
  const { t } = useApp();
  const [dir, setDir] = useState<InstallDirChoice | null>(null);
  useEffect(() => {
    void api.getInstallDir().then(setDir);
  }, []);
  async function change() {
    const r = await api.chooseInstallDir();
    if (r) onMove(r);
  }
  return (
    <div className="folder-picker" data-testid="install-dir-line">
      <div className="folder-icon">⇩</div>
      <div className="folder-copy">
        <strong>{dir ? dir.dir : t('installFolder')}</strong>
        <span>{t('installDirUpdates')}</span>
      </div>
      <button className="button secondary" onClick={() => void change()} data-testid="change-install-dir">
        {t('changeInstallFolder')}
      </button>
    </div>
  );
}

/** Cópias das versões anteriores do LARP (bin\ e arquivos, sem shaders nem saves): restaurar ou apagar. */
function LarpBackupsCard({ version, onRestored }: { version: string; onRestored(): void }) {
  const { t, locale } = useApp();
  const [list, setList] = useState<LarpBackup[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const auto = useLarpAutoUpdate();
  const load = () => void api.listLarpBackups().then(setList);
  useEffect(load, [auto?.status, version]);
  const day = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });

  async function restore(b: LarpBackup) {
    if (!(await askConfirm(t('larpBackupRestoreConfirm', { version: b.version ?? '?', name: PORT_NAMES[b.port] })))) return;
    setBusy(b.id);
    setMsg(null);
    const r = await api.restoreLarpBackup(b.id);
    setBusy(null);
    setMsg(r.ok ? { ok: true, text: t('larpBackupRestored', { version: r.data ?? '?', name: PORT_NAMES[b.port] }) } : { ok: false, text: r.error ?? '' });
    if (r.ok) onRestored();
    load();
  }
  async function remove(b: LarpBackup) {
    if (!(await askConfirm(t('larpBackupDeleteConfirm', { version: b.version ?? '?' })))) return;
    setBusy(b.id);
    const r = await api.deleteLarpBackup(b.id);
    setBusy(null);
    setMsg(r.ok ? null : { ok: false, text: r.error ?? '' });
    load();
  }

  return (
    <article className="settings-card" data-testid="larp-backups">
      <h2>{t('larpBackupsTitle')}</h2>
      <p className="muted-note">{t('larpBackupsHint')}</p>
      {list && list.length === 0 && <p className="muted-note" data-testid="larp-backups-empty">{t('larpBackupsEmpty')}</p>}
      {list && list.length > 0 && (
        <ul className="release-list">
          {list.map(b => (
            <li key={b.id} data-testid="larp-backup" data-id={b.id}>
              <div>
                <strong>{b.version ? versionLabel(b.version) : '?'}</strong>
                <span className="badge">{PORT_NAMES[b.port]}</span>
                {b.vendor && <span className="badge">{b.vendor}</span>}
              </div>
              <span>
                {t('larpBackupMeta', { date: day(b.createdAt), size: formatBytes(b.sizeBytes), expires: day(b.expiresAt) })}
              </span>
              <span className="button-row">
                <button className="button secondary" disabled={!!busy} onClick={() => void restore(b)} data-testid="larp-backup-restore">
                  {busy === b.id ? t('larpBackupWorking') : t('larpBackupRestore')}
                </button>
                {!b.hasSaves && (
                  <button className="button text" disabled={!!busy} onClick={() => void remove(b)} data-testid="larp-backup-delete">
                    {t('larpBackupDelete')}
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      {msg && (
        <div className={`inline-result ${msg.ok ? 'ok' : 'error'}`} data-testid="larp-backup-result">
          {msg.text}
        </div>
      )}
    </article>
  );
}
