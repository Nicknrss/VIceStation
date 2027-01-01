import { useEffect, useState } from 'react';
import type { InstallDirChoice, InstallProgress, InstallTarget, LarpPort, LarpRelease, LarpReleaseAsset, LarpVariant } from '../../shared/types';
import { PORT_NAMES } from '../../shared/types';
import { api, errorMessage } from '../api';
import { useApp } from '../state/AppContext';
import { formatBytes } from '../state/useReleases';
import { firstStartGB, packageGB } from '../../shared/fps-estimate';
import { releaseMode } from '../../shared/versions';

/**
 * Fluxo de instalação de uma build FULL: escolher a pasta (com espaço livre), opcionalmente trazer saves
 * da instalação atual, baixar com progresso e cancelar. Toda a validação acontece no main process.
 */
/** Nome da build como aparece nas pastas e nas releases. */
export function variantLabel(v: LarpVariant): string {
  return v === 'Intel' ? 'Intel Arc' : v;
}

export function InstallLarp({
  release,
  asset,
  onInstalled,
  moveTo,
  switching = false,
  installedPort = null,
  modeSwitch = false,
  onBusy,
  before,
  updateDir,
}: {
  release: LarpRelease;
  asset: LarpReleaseAsset;
  onInstalled?(dir: string, message: string): void;
  /** Pasta já escolhida em "Mudar local": instala lá em vez de na pasta atual. */
  moveTo?: InstallDirChoice | null;
  /** Troca de fabricante ou de port: a build vai para uma pasta própria ao lado da atual, com os saves. */
  switching?: boolean;
  /** Port da instalação atual (para dizer "troca para o VODKA"). */
  installedPort?: LarpPort | null;
  /** Mesmo port, outro motor (Nativo ⇄ Legacy). */
  modeSwitch?: boolean;
  /** Começou ou terminou de baixar. */
  onBusy?(busy: boolean): void;
  /** Roda antes de baixar (gravar o motor escolhido). */
  before?(): Promise<void>;
  /** Atualizar ou reinstalar este port, que já está instalado e não é o em uso. */
  updateDir?: string;
}) {
  const { t, settings, setSettings } = useApp();
  const [dir, setDir] = useState<InstallDirChoice | null>(moveTo ?? null);
  // Atualização na própria pasta da instalação atual (o padrão quando já há um LARP instalado).
  const inPlace = !updateDir && !!settings.larpDir && dir?.dir === settings.larpDir;
  // A pasta em que o port vai ficar de verdade (a dele, nunca a de outro port).
  const [target, setTarget] = useState<InstallTarget | null>(null);
  const [migrate, setMigrate] = useState(true);
  const [replace, setReplace] = useState(false);
  const portSwitch = !updateDir && switching && !!installedPort && installedPort !== asset.port;
  const [progress, setProgress] = useState<InstallProgress | null>(null);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const running = !!progress && !['done', 'error', 'cancelled'].includes(progress.phase);
  const need = asset.size * 4 + 512 * 1024 ** 2;
  const free = target?.freeBytes ?? dir?.freeBytes ?? null;
  const enough = free === null || free >= need;
  // Cabe o pacote, mas não o que a primeira abertura cria (cache de shaders, arquivos do motor nativo): avisa, sem impedir.
  const first = firstStartGB(asset.port, releaseMode(release) ?? null);
  const total = Math.ceil(packageGB(asset.size) + first.gb);
  const updating = !!target?.exists || (inPlace && !switching && !modeSwitch);
  const tight = !updating && enough && free !== null && free < total * 1024 ** 3;

  useEffect(() => api.onInstallProgress(setProgress), []);
  // A pasta já escolhida (ou a da instalação atual): atualizar não pergunta de novo.
  useEffect(() => {
    let alive = true;
    void api.getInstallDir().then(d => {
      if (alive && d) setDir(cur => cur ?? d);
    });
    return () => {
      alive = false;
    };
  }, []);

  const mode = releaseMode(release) ?? null;
  const parent = dir?.dir ?? null;
  useEffect(() => {
    if (!parent) return setTarget(null);
    let alive = true;
    void api.getInstallTarget({ port: asset.port, variant: asset.variant, universal: !!asset.universal, mode, parentDir: parent, replaceCurrent: inPlace, updateDir }).then(x => alive && setTarget(x));
    return () => {
      alive = false;
    };
  }, [parent, asset.port, asset.variant, asset.universal, mode, inPlace, updateDir]);

  async function chooseDir() {
    const r = await api.chooseInstallDir();
    if (r) setDir(r);
  }

  async function install() {
    if (!dir) return;
    setResult(null);
    setProgress({ phase: 'preparing' });
    onBusy?.(true);
    try {
      await before?.();
      const r = await api.installLarp({ tag: release.tag, assetName: asset.name, port: release.port ?? 'larpcity', parentDir: dir.dir, updateDir, migrateFrom: inPlace || migrate ? settings.larpDir : null, replaceCurrent: inPlace, removeOld: portSwitch && replace });
      setResult({ ok: r.ok, text: r.message });
      if (r.ok && r.larpDir) {
        setSettings(await api.getSettings());
        onInstalled?.(r.larpDir, r.message);
      }
    } catch (e) {
      setResult({ ok: false, text: errorMessage(e) });
      setProgress(null);
    } finally {
      onBusy?.(false);
    }
  }

  const pct = progress?.phase === 'downloading' && progress.total ? Math.min(100, Math.round(((progress.received ?? 0) / progress.total) * 100)) : null;
  const phaseText = (p: InstallProgress) => {
    switch (p.phase) {
      case 'preparing':
        return t('phasePreparing');
      case 'downloading':
        return t('phaseDownloading', { done: formatBytes(p.received), total: formatBytes(p.total) });
      case 'verifying':
        return t('phaseVerifying');
      case 'extracting':
        return t('phaseExtracting');
      case 'copying':
        return t('phaseCopying', { done: formatBytes(p.received), total: formatBytes(p.total) });
      case 'validating':
        return t('phaseValidating');
      case 'migrating':
        return t('phaseMigrating');
      case 'runtimes':
        return t('phaseRuntimes');
      case 'finishing':
        return t('phaseFinishing');
      default:
        return '';
    }
  };

  return (
    <div className="install-flow" data-testid="install-flow">
      <div className="folder-picker">
        <div className="folder-icon">⇩</div>
        <div className="folder-copy">
          <strong data-testid="install-target">{target?.dir ?? dir?.dir ?? t('installFolder')}</strong>
          <span>
            {dir
              ? `${free !== null ? t('freeSpace', { free: formatBytes(free) }) : ''} · ${t('needSpace', { need: formatBytes(need) })}`
              : `${asset.name} · ${formatBytes(asset.size)}`}
          </span>
        </div>
        {!updateDir && (
          <button className="button secondary" onClick={() => void chooseDir()} disabled={running} data-testid="choose-install-dir">
            {dir ? t('changeInstallFolder') : t('chooseInstallFolder')}
          </button>
        )}
      </div>
      <div className="muted-note" data-testid="install-dir-hint">
        {target?.exists && !inPlace
          ? t('installInPlaceHint', { folder: target.dir })
          : target && !inPlace
          ? t('installTargetNew', { port: PORT_NAMES[asset.port], folder: target.dir })
          : inPlace && modeSwitch
          ? t('modeSwitchHint', { port: PORT_NAMES[asset.port] })
          : inPlace && switching && installedPort && installedPort !== asset.port
          ? t('portSwitchHint', { port: PORT_NAMES[asset.port] })
          : inPlace && switching
            ? t('buildSwitchHint', { vendor: variantLabel(asset.variant) })
            : inPlace
              ? t('installInPlaceHint', { folder: dir.dir })
              : t('installFolderHint')}
      </div>
      {asset.port === 'clancy' ? (
        <div className="muted-note" data-testid="clancy-install-note">
          {t('clancyInstallNote')}
        </div>
      ) : asset.port === 'bogdy' ? (
        <div className="muted-note" data-testid="bogdy-install-note">
          {t('bogdyInstallNote')}
        </div>
      ) : asset.port === 'suspect' ? (
        <div className="muted-note" data-testid="suspect-install-note">
          {t(release.mode === 'native' ? 'suspectNativeInstallNote' : 'suspectInstallNote')}
        </div>
      ) : asset.port === 'tequila' ? (
        <div className="muted-note" data-testid="tequila-install-note">
          {t('tequilaInstallNote')}
        </div>
      ) : asset.port === 'mandy' || asset.port === 'darner' ? (
        <div className="muted-note" data-testid={`${asset.port}-install-note`}>
          {t(asset.port === 'mandy' ? 'mandyInstallNote' : 'darnerInstallNote')}
        </div>
      ) : asset.port === 'lmb' ? (
        <div className="muted-note" data-testid="lmb-install-note">
          {t(release.mode === 'native' ? 'lmbNativeInstallNote' : 'lmbInstallNote')}
        </div>
      ) : asset.port !== 'larpcity' ? (
        <div className="muted-note" data-testid="vodka-install-note">
          {t('vodkaInstallNote')}
        </div>
      ) : null}
      {updating ? (
        <div className="muted-note" data-testid="disk-note" data-tight="0">
          {t('diskUpdate', { need: formatBytes(need) })}
        </div>
      ) : (
        <div className={tight ? 'inline-result error' : 'muted-note'} data-testid="disk-note" data-tight={tight ? '1' : '0'}>
          {tight ? t('diskTight', { need: total, free: Math.floor((free ?? 0) / 1024 ** 3) }) : t('diskPlan', { need: total })}
        </div>
      )}
      {dir && !enough && <div className="inline-result error">{t('notEnoughSpace')}</div>}
      {portSwitch && (
        <fieldset className="check-group" disabled={running} data-testid="port-keep">
          {([false, true] as const).map(v => (
            <label key={String(v)} className="check-row">
              <input type="radio" name="port-keep" checked={replace === v} onChange={() => setReplace(v)} data-testid={v ? 'port-replace' : 'port-keep-both'} />
              <span>
                <strong>{t(v ? 'portsReplace' : 'portsKeep', { name: PORT_NAMES[installedPort!] })}</strong>
                <small>{t(v ? 'portsReplaceHint' : 'portsKeepHint', { name: PORT_NAMES[installedPort!] })}</small>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {settings.larpDir && !inPlace && !updateDir && (
        <label className="check-row">
          <input type="checkbox" checked={migrate} onChange={e => setMigrate(e.target.checked)} disabled={running} />
          <span>
            <strong>{t('migrateLabel')}</strong>
            <small>{t('migrateHint', { dir: settings.larpDir })}</small>
          </span>
        </label>
      )}

      {progress && running && (
        <div className="progress-block" data-testid="install-progress">
          <div className="progress-head">
            <span>{phaseText(progress)}</span>
            {pct !== null && <b>{pct}%</b>}
          </div>
          <div className={`progress-track big${pct === null ? ' indeterminate' : ''}`}>
            <i style={{ width: pct === null ? '35%' : `${pct}%` }} />
          </div>
        </div>
      )}
      {result && (
        <div className={`inline-result ${result.ok ? 'ok' : 'error'}`} data-testid="install-result">
          {result.text}
        </div>
      )}

      <div className="button-row">
        {!running ? (
          <button className="button primary" disabled={!dir || !enough} onClick={() => void install()} data-testid="start-install">
            {t('downloadInstall')} · {formatBytes(asset.size)}
          </button>
        ) : (
          <button className="button secondary" onClick={() => void api.cancelInstall()} disabled={progress?.phase === 'finishing'} data-testid="cancel-install">
            {t('cancel')}
          </button>
        )}
      </div>
    </div>
  );
}
