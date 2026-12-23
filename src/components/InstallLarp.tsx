import { useEffect, useState } from 'react';
import type { InstallDirChoice, InstallProgress, LarpPort, LarpRelease, LarpReleaseAsset, LarpVariant } from '../../shared/types';
import { PORT_NAMES } from '../../shared/types';
import { api, errorMessage } from '../api';
import { useApp } from '../state/AppContext';
import { formatBytes } from '../state/useReleases';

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
}) {
  const { t, settings, setSettings } = useApp();
  const [dir, setDir] = useState<InstallDirChoice | null>(moveTo ?? null);
  // Atualização na própria pasta da instalação atual (o padrão quando já há um LARP instalado).
  const inPlace = !!settings.larpDir && dir?.dir === settings.larpDir;
  const [migrate, setMigrate] = useState(true);
  const [progress, setProgress] = useState<InstallProgress | null>(null);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const running = !!progress && !['done', 'error', 'cancelled'].includes(progress.phase);
  const need = asset.size * 4 + 512 * 1024 ** 2;
  const enough = dir?.freeBytes == null || dir.freeBytes >= need;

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

  async function chooseDir() {
    const r = await api.chooseInstallDir();
    if (r) setDir(r);
  }

  async function install() {
    if (!dir) return;
    setResult(null);
    setProgress({ phase: 'preparing' });
    try {
      const r = await api.installLarp({ tag: release.tag, assetName: asset.name, port: release.port ?? 'larpcity', parentDir: dir.dir, migrateFrom: inPlace || migrate ? settings.larpDir : null, replaceCurrent: inPlace });
      setResult({ ok: r.ok, text: r.message });
      if (r.ok && r.larpDir) {
        setSettings(await api.getSettings());
        onInstalled?.(r.larpDir, r.message);
      }
    } catch (e) {
      setResult({ ok: false, text: errorMessage(e) });
      setProgress(null);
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
          <strong>{dir ? dir.dir : t('installFolder')}</strong>
          <span>
            {dir
              ? `${dir.freeBytes != null ? t('freeSpace', { free: formatBytes(dir.freeBytes) }) : ''} · ${t('needSpace', { need: formatBytes(need) })}`
              : `${asset.name} · ${formatBytes(asset.size)}`}
          </span>
        </div>
        <button className="button secondary" onClick={() => void chooseDir()} disabled={running} data-testid="choose-install-dir">
          {dir ? t('changeInstallFolder') : t('chooseInstallFolder')}
        </button>
      </div>
      <div className="muted-note" data-testid="install-dir-hint">
        {inPlace && switching && installedPort && installedPort !== asset.port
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
      ) : asset.port === 'lmb' ? (
        <div className="muted-note" data-testid="lmb-install-note">
          {t('lmbInstallNote')}
        </div>
      ) : asset.port !== 'larpcity' ? (
        <div className="muted-note" data-testid="vodka-install-note">
          {t('vodkaInstallNote')}
        </div>
      ) : null}
      {dir && !enough && <div className="inline-result error">{t('notEnoughSpace')}</div>}
      {settings.larpDir && !inPlace && (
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
