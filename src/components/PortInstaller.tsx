import { useState } from 'react';
import { bestPort, primaryGpu } from '../../shared/gpu';
import { defaultMode, hasRenderModes, portEngines, modeBlock, modeHasOwnFolder, RENDER_MODES, type RenderMode } from '../../shared/render-mode';
import { PORT_NAMES, type InstalledPort, type LarpPort } from '../../shared/types';
import { api } from '../api';
import { useApp } from '../state/AppContext';
import { useGameStatus, useLarpInfo } from '../state/useGame';
import { useInstalledPorts } from '../state/useInstalledPorts';
import { usePerformance } from '../state/usePerformance';
import { useReleases } from '../state/useReleases';
import { askConfirm } from './ConfirmDialog';
import { InstallLarp } from './InstallLarp';
import { EngineTag } from './EngineTag';
import { ModeChoice } from './ModeChoice';
import { NoticeDialog } from './NoticeDialog';
import { PerfLines } from './PerfLines';

/**
 * Instalar outro port, numa janela só: à esquerda os ports que rodam nesta placa, à direita o motor (Nativo ou Legacy), o
 * espaço e a instalação. Um de cada vez: enquanto um baixa, a lista fica parada.
 */
export function PortInstaller({ onClose, start }: { onClose(): void; start?: { port: LarpPort; mode: RenderMode | null } }) {
  const { t, settings, locale } = useApp();
  const { info } = useLarpInfo();
  const here = info?.build?.port ?? null;
  const releases = useReleases(here, info?.build?.mode);
  const { ports: installed, run, label, message, load } = useInstalledPorts();
  const perf = usePerformance(releases.loading);
  const running = !!useGameStatus()?.running;
  const gpus = settings.systemInfo?.gpuDetails;
  const gpu = primaryGpu(gpus);
  const card = { vendor: gpu?.vendor, name: gpu?.name };
  const windowsBuild = Number(settings.systemInfo?.osBuild) || null;
  const best = bestPort(gpus, settings.larpBuildVendor)?.port ?? null;
  const [picked, setPicked] = useState<LarpPort | null>(start?.port ?? null);
  const [modes, setModes] = useState<Partial<Record<LarpPort, RenderMode>>>(start?.mode ? { [start.port]: start.mode } : {});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [again, setAgain] = useState(!!start);

  const word = t('installedVersion');
  const installedWord = word.charAt(0) + word.slice(1).toLocaleLowerCase(locale);
  const list = releases.offered;
  const find = (p: LarpPort, m: RenderMode | null) => installed.find(i => i.port === p && (!modeHasOwnFolder(p) || i.mode === m));
  const engine = (p: LarpPort): RenderMode | null => {
    if (!hasRenderModes(p)) return null;
    if (modes[p]) return modes[p]!;
    const usual = defaultMode(p, card, windowsBuild);
    // Já tem o recomendado: propõe o outro, se ele roda aqui.
    const other: RenderMode = usual === 'native' ? 'legacy' : 'native';
    return modeHasOwnFolder(p) && find(p, usual) && !find(p, other) && !modeBlock(p, other, card, windowsBuild) ? other : usual;
  };
  const port = picked ?? list.find(p => !find(p, engine(p))) ?? list[0] ?? null;
  const mode = port ? engine(port) : null;
  const pick = port ? releases.pickMode(port, mode) : null;
  const have = port ? find(port, mode) : undefined;

  async function uninstall(p: InstalledPort) {
    if (!(await askConfirm(t(p.current ? 'portsRemoveCurrent' : 'portsRemoveConfirm', { name: label(p), dir: p.dir })))) return;
    setDone(null);
    setAgain(false);
    await run(p, 'remove');
  }

  return (
    <NoticeDialog
      wide
      titleId="port-installer-title"
      title={t('portsAdd')}
      sub={t('installerText')}
      data-testid="port-installer"
      actions={
        <button className="button secondary" disabled={busy} onClick={onClose} data-testid="port-installer-close" data-gamepad-cancel>
          {t('modsClose')}
        </button>
      }
    >
      <div className="installer">
        <div className="installer-list" role="radiogroup" aria-label={t('portChoiceTitle')}>
          {list.map(p => {
            const has = installed.filter(i => i.port === p);
            return (
              <button key={p} type="button" role="radio" aria-checked={p === port} className={p === port ? 'active' : ''} disabled={busy} onClick={() => { setPicked(p); setDone(null); setAgain(false); }} data-testid={`installer-${p}`}>
                <strong>{PORT_NAMES[p]}</strong>
                <small>
                  {[p === best && t('portBest'), has.length > 0 && `${installedWord}${has[0].mode && modeHasOwnFolder(p) ? `: ${has.map(i => t(i.mode === 'native' ? 'modeNative' : 'modeLegacy')).join(' + ')}` : ''}`].filter(Boolean).join(' · ') || (hasRenderModes(p) ? t('installerBoth') : t(portEngines(p) === 'native' ? 'enginesNative' : 'enginesLegacy'))}
                </small>
              </button>
            );
          })}
        </div>
        <div className="installer-main">
          {port && mode && !(have && !modeHasOwnFolder(port)) && (
            <ModeChoice
              key={port}
              port={port}
              current={mode}
              state={null}
              perf={perf}
              note={false}
              disabled={busy}
              versions={Object.fromEntries(RENDER_MODES.map(m => [m, releases.pickMode(port, m)?.release.tag ?? null]))}
              onPick={m => {
                setModes({ ...modes, [port]: m });
                setDone(null);
                setAgain(false);
              }}
            />
          )}
          {port && !mode && <EngineTag port={port} text />}
          {port && !mode && perf?.items.filter(i => i.port === port).map(i => <PerfLines key={port} item={i} showMode={false} />)}
          {done && <div className="inline-result ok" role="status" data-testid="installer-done">{done}</div>}
          {message && <div className={`inline-result ${message.ok ? 'ok' : 'error'}`} role="status">{message.text}</div>}
          {running ? (
            <div className="inline-result error">{t('switchRunning')}</div>
          ) : have ? (
            <div className="installer-have" data-testid="installer-have">
              <p>{have.current ? t('installerInUse', { name: label(have) }) : t('installerHave', { name: label(have) })}</p>
              <p className="muted-note path">{have.dir}</p>
              <div className="button-row">
                {!have.current && (
                  <button className="button primary" disabled={busy} onClick={() => void run(have, 'use')} data-testid="installer-use">
                    {t('portsUse')}
                  </button>
                )}
                {pick && !again && (
                  <button className="button secondary" disabled={busy} onClick={() => { setDone(null); setAgain(true); }} data-testid="installer-again">
                    {have.update ? t('pillUpdateTo', { version: have.update }) : t('portsReinstall')}
                  </button>
                )}
                <button className="button text" disabled={busy} onClick={() => void uninstall(have)} data-testid="installer-remove">
                  {t('portsRemove')}
                </button>
              </div>
              {again && pick && (
                <InstallLarp
                  key={have.dir}
                  release={pick.release}
                  asset={pick.asset}
                  updateDir={have.current ? undefined : have.dir}
                  onBusy={setBusy}
                  onInstalled={(_dir, text) => {
                    setDone(text);
                    setAgain(false);
                    load();
                  }}
                />
              )}
            </div>
          ) : pick && port ? (
            <InstallLarp
              key={`${port}:${mode ?? ''}`}
              release={pick.release}
              asset={pick.asset}
              switching={!!here && here !== port}
              modeSwitch={!!here && here === port}
              installedPort={here}
              onBusy={setBusy}
              before={async () => {
                if (mode && !modeHasOwnFolder(port)) await api.chooseRenderMode(port, mode);
              }}
              onInstalled={(_dir, text) => {
                setDone(text);
                load();
              }}
            />
          ) : (
            <p className="muted-note">{releases.loading ? t('checkingReleases') : t('noPortRelease', { port: port ? PORT_NAMES[port] : '' })}</p>
          )}
        </div>
      </div>
    </NoticeDialog>
  );
}
