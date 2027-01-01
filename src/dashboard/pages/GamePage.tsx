import { useCallback, useEffect, useState } from "react";
import { versionLabel } from "../../../shared/versions";
import { SelfManaged } from "../../components/SelfManaged";
import { isSelfManaged, isUniversalPort, PORT_NAMES, type EditionsState, type ExeResult, type LarpInfo } from "../../../shared/types";
import { primaryGpu } from "../../../shared/gpu";
import { api, errorMessage } from "../../api";
import { LarpPicker, ConsoleBadge, ProfilePicker } from "../../components/LarpPicker";
import { useApp } from "../../state/AppContext";
import { useGameStatus, useLarpInfo, useRenderMode } from "../../state/useGame";
import { QuickSettings } from "../../components/QuickSettings";
import { usePerformance } from "../../state/usePerformance";
import { EngineTag } from "../../components/EngineTag";
import { ModeChoice } from "../../components/ModeChoice";
import { PerfLines, PerfNote } from "../../components/PerfLines";
import { InstalledPorts } from "../../components/InstalledPorts";
import { askConfirm } from "../../components/ConfirmDialog";

export function GamePage({ onOpenSettings, onOpenUpdates }: { onOpenSettings(): void; onOpenUpdates(): void }) {
  const { t, settings, update } = useApp();
  const larp = useLarpInfo();
  const status = useGameStatus();
  const [check, setCheck] = useState<ExeResult | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  const [playLog, setPlayLog] = useState<string | null>(null);
  const exe = settings.gameExePath;
  const info = larp.info;
  // Cada port mostra o que é dele: commit só no LARP City, componentes no VODKA e no Clancy, "universal" no Clancy.
  const port = info?.build?.port ?? settings.larpPort ?? "larpcity";
  const nvidiaGpu = primaryGpu(settings.systemInfo?.gpuDetails)?.vendor === "NVIDIA";

  const [modeState, refreshMode] = useRenderMode(info);
  const perf = usePerformance(status?.running);
  const single = perf?.items.find((i) => i.port === port && !i.mode);

  useEffect(() => {
    let alive = true;
    setCheck(null);
    if (exe) void api.inspectGameExe(exe).then((r) => alive && setCheck(r));
    return () => {
      alive = false;
    };
  }, [exe]);

  const refreshPlayLog = useCallback(() => {
    void api
      .readPlayLog(40)
      .then(setPlayLog)
      .catch((e) => setPlayLog(errorMessage(e)));
  }, []);
  // Recarrega o play.log ao abrir a página, ao trocar de pasta e quando o jogo encerra.
  useEffect(refreshPlayLog, [
    refreshPlayLog,
    settings.larpDir,
    status?.lastExit?.at,
  ]);

  async function changeExe() {
    try {
      const r = await api.chooseGameExe();
      if (!r) return;
      if (r.ok && r.path) {
        await update({ gameExePath: r.path });
        setMessage(null);
      } else setMessage({ ok: false, text: r.message });
    } catch (e) {
      setMessage({ ok: false, text: errorMessage(e) });
    }
  }

  async function configure() {
    const r = await api.configureGameDir();
    setMessage({ ok: r.ok, text: r.message });
    await larp.refresh();
  }

  const gameDir = exe ? exe.replace(/[\\/][^\\/]+$/, "") : null;
  const gameDirState = !info
    ? null
    : !info.gameDir
      ? "missing"
      : gameDir && info.gameDir.toLowerCase() !== gameDir.toLowerCase()
        ? "mismatch"
        : "ok";

  return (
    <div data-testid="game-page">
      {!isSelfManaged(port) && <EditionsCard />}

      <div className="page-cols">
        <div>
      <InstalledPorts running={!!status?.running} onSwitched={() => { void larp.refresh(); refreshMode(); }} onOpenUpdates={onOpenUpdates} />

      {info?.ok && (modeState || single) && (
        <article className="settings-card" data-testid="mode-card">
          {modeState ? (
            <ModeChoice
              port={modeState.port}
              current={modeState.current}
              state={modeState}
              perf={perf}
              disabled={!!status?.running}
              onChanged={(r) => {
                if (r.needsInstall) return onOpenUpdates();
                void larp.refresh();
                refreshMode();
              }}
            />
          ) : (
            <>
              <h2>{t("perfTitle")}</h2>
              {info.build?.port && <EngineTag port={info.build.port} text />}
              <PerfLines item={single!} showMode={false} />
              <PerfNote perf={perf} />
            </>
          )}
        </article>
      )}

      {isSelfManaged(port) ? <SelfManaged port={port} what="selfSettings" /> : (
      <article className="settings-card" data-testid="console-card">
        <div className="console-head">
          <h2>{t("profileLabel")}</h2>
          <ConsoleBadge />
        </div>
        <p className="muted-note">{t("consoleHint")}</p>
        <ProfilePicker />
      </article>
      )}

        </div>
        <div>
      {info?.ok && !isSelfManaged(port) && <QuickSettings key={port} port={port} onOpenAll={onOpenSettings} />}

        </div>
      </div>

      <article className="settings-card exe-card">
        <div>
        <h2>{t("selectedExe")}</h2>
        <p className="path">{exe ?? t("noExe")}</p>
        {exe && check && (
          <div className={`inline-result ${check.ok ? "ok" : "error"}`}>
            {check.ok ? t("exeOk") : t("exeMissing")}
          </div>
        )}
        </div>
        <div className="button-row">
          <button className="button secondary" onClick={() => void changeExe()}>
            {exe ? t("changeExe") : t("browseExe")}
          </button>
          {exe && check?.ok && (
            <button
              className="button secondary"
              onClick={() => void api.openPath("game")}
            >
              {t("openFolder")}
            </button>
          )}
        </div>
      </article>

      <article className="settings-card port-card" data-testid="larp-card">
        <h2>
          {t("portInstallTitle")}: <span data-testid="larp-card-port">{PORT_NAMES[port]}</span>
        </h2>
        <LarpPicker info={info} onInfo={larp.setInfo} />
        {info?.build && (
          <div className="hardware-grid">
            <div className="hardware-item">
              <small>{t("larpVersion")}</small>
              <strong data-testid="larp-version">
                {info.build.version ? versionLabel(info.build.version) : "?"}
              </strong>
            </div>
            <div className="hardware-item">
              <small>{t("larpVendor")}</small>
              <strong data-testid="larp-vendor">
                {isUniversalPort(port) ? t("universalBuild") : info.build.vendor ?? "?"} · {info.build.kind ?? "?"}
              </strong>
            </div>
            <div className="hardware-item">
              <small>{t("integrity")}</small>
              <strong
                className={
                  info.integrity === "ok"
                    ? "ok-text"
                    : info.integrity === "mismatch"
                      ? "error-text"
                      : ""
                }
                data-testid="larp-integrity"
              >
                {info.integrity === "ok"
                  ? t("integrityOkShort")
                  : info.integrity === "mismatch"
                    ? t("integrityMismatchShort")
                    : t("integrityUnknownShort")}
              </strong>
            </div>
            {port === "larpcity" && (
              <div className="hardware-item" data-testid="larp-commit">
                <small>{t("larpCommit")}</small>
                <strong className="mono">
                  {info.build.commit?.slice(0, 12) ?? "?"}
                </strong>
              </div>
            )}
            <div className="hardware-item wide">
              <small>{t("gameDirLabel")}</small>
              <strong className="path">{info.gameDir ?? "—"}</strong>
              {gameDirState === "mismatch" && (
                <span className="hardware-sub">{t("gameDirMismatch")}</span>
              )}
              {gameDirState === "missing" && (
                <span className="hardware-sub">{t("gameDirMissing")}</span>
              )}
            </div>
          </div>
        )}
        {info?.ok && info.components && info.components.length > 0 && (
          <PortComponents info={info} onInfo={larp.setInfo} />
        )}
        {info?.ok && port !== "larpcity" && (
          <div className="muted-note" data-testid="port-launcher-note">
            {t("portLauncherNote", { port: PORT_NAMES[port] })}
          </div>
        )}
        {port === "clancy" && nvidiaGpu ? (
          <div className="muted-note">{t("nvProfileClancyNote")}</div>
        ) : port === "bogdy" && nvidiaGpu ? (
          <div className="muted-note">{info?.build?.vendor === "NVIDIA" ? t("nvProfileBogdyNote").replace("victory-amd.exe nvprofile", `victory-nvidia.exe nv-profile --mb ${(primaryGpu(settings.systemInfo?.gpuDetails)?.vramGB ?? 16) <= 10 ? 1024 : 2048}`) : t("nvProfileBogdyNote")}</div>
        ) : port !== "clancy" && info?.build?.vendor === "NVIDIA" ? (
          <div className="muted-note">{t("nvProfileNote")}</div>
        ) : null}
        {message && (
          <div className={`inline-result ${message.ok ? "ok" : "error"}`}>
            {message.text}
          </div>
        )}
        {info && (
          <div className="button-row">
            <button
              className="button secondary"
              onClick={() => void configure()}
              disabled={!info.ok || !exe}
              data-testid="configure"
            >
              {t(port === "larpcity" ? "configureNow" : "configureNowPort")}
            </button>
            <button
              className="button secondary"
              onClick={() => void api.openPath("larp")}
            >
              {t("openFolder")}
            </button>
          </div>
        )}
      </article>

      {info && (
        <details className="settings-card play-log">
          <summary>{t("playLogSection")}</summary>
          <pre className="log-view">
            {playLog === null ? t("loading") : playLog || t("emptyPlayLog")}
          </pre>
          <div className="button-row">
            <button className="button secondary" onClick={refreshPlayLog}>
              {t("refreshLogs")}
            </button>
            <button
              className="button secondary"
              onClick={() => void api.openPath("logs-larp")}
            >
              {t("openLarpLogs")}
            </button>
          </div>
        </details>
      )}
    </div>
  );
}

/** Nomes dos componentes de terceiros (marcas: iguais em todos os idiomas). */
const COMPONENT_NAMES: Record<string, string> = {
  D3D12: "Direct3D 12 (Agility SDK)",
  FSR: "AMD FidelityFX (FSR)",
  DLSS: "NVIDIA DLSS",
  Streamline: "NVIDIA Streamline",
  MFG: "MFG Unlocker",
  XeSS: "Intel XeSS",
  SDL3: "SDL3",
  Shaders: "shader-replace",
};

/**
 * Componentes de terceiros que o port usa ao lado dele (VODKA: get-runtimes.ps1; Clancy: Agility SDK, FSR e DLSS
 * das fontes oficiais, com SHA-256 e assinatura conferidos). O VIceStation baixa o que falta também antes de jogar.
 */
function PortComponents({ info, onInfo }: { info: LarpInfo; onInfo(info: LarpInfo): void }) {
  const { t } = useApp();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const list = info.components ?? [];
  const missing = list.filter((c) => !c.ok);
  async function install() {
    setBusy(true);
    setMessage(null);
    try {
      const r = await api.installPortComponents();
      if (r.ok && r.data) {
        onInfo(r.data);
        const still = (r.data.components ?? []).filter((c) => !c.ok);
        setMessage(still.length ? { ok: false, text: t("componentsPartial", { list: still.map((c) => COMPONENT_NAMES[c.id] ?? c.id).join(", ") }) } : { ok: true, text: t("componentsDone") });
      } else setMessage({ ok: false, text: r.error ?? "" });
    } catch (e) {
      setMessage({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="port-components" data-testid="port-components">
      <h3>{t("componentsTitle")}</h3>
      <ul className="component-list">
        {list.map((c) => (
          <li key={c.id} data-testid={`component-${c.id}`} data-ok={c.ok ? "1" : "0"}>
            <span className={c.ok ? "ok-text" : c.optional ? "" : "error-text"}>{c.ok ? "✓" : "○"}</span>{" "}
            <strong>{COMPONENT_NAMES[c.id] ?? c.id}</strong>{" "}
            <small>{c.ok ? t("componentOk") : c.optional ? t("componentOptionalMissing") : t("componentMissing")}</small>
          </li>
        ))}
      </ul>
      {message && <div className={`inline-result ${message.ok ? "ok" : "error"}`}>{message.text}</div>}
      {missing.length > 0 && (
        <div className="button-row">
          <button className="button secondary" disabled={busy} onClick={() => void install()} data-testid="components-install">
            {busy ? t("componentsInstalling") : t("componentsInstall")}
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Pacotes de edição comprados no Xbox (Ultimate / Vintage Vice City): o usuário liga só os que
 * comprou; o VIceStation grava os Store IDs (durables.txt + LARP_OWNED) e instala o desbloqueio
 * Otter conferido por SHA-256. Nada vem ligado por padrão.
 */
function EditionsCard() {
  const { t, settings, setSettings } = useApp();
  const [state, setState] = useState<EditionsState | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  // Otimista: o clique muda a caixa na hora; se a gravação falhar, volta ao valor das configurações.
  const [ult, setUlt] = useState(settings.editionUltimate);
  const [vin, setVin] = useState(settings.editionVintage);
  useEffect(() => setUlt(settings.editionUltimate), [settings.editionUltimate]);
  useEffect(() => setVin(settings.editionVintage), [settings.editionVintage]);

  const refresh = useCallback(async () => {
    try {
      const r = await api.getEditions();
      if (r.ok && r.data) setState(r.data);
      else if (r.error) setMessage({ ok: false, text: t("edFailed", { error: r.error }) });
    } catch (e) {
      setMessage({ ok: false, text: t("edFailed", { error: errorMessage(e) }) });
    }
    // t muda com o idioma; o estado em si só depende da pasta do port.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.larpDir]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function apply(pack: "ultimate" | "vintage", value: boolean) {
    setBusy(pack);
    setMessage(null);
    const revert = () => (pack === "ultimate" ? setUlt(settings.editionUltimate) : setVin(settings.editionVintage));
    try {
      const r = await api.setEditions({ [pack]: value });
      if (r.ok && r.data) {
        setSettings(r.data.settings);
        setState(r.data.state);
        setMessage({ ok: true, text: t("edSaved") });
      } else {
        revert();
        setMessage({ ok: false, text: t("edFailed", { error: r.error ?? "" }) });
      }
    } catch (e) {
      revert();
      setMessage({ ok: false, text: t("edFailed", { error: errorMessage(e) }) });
    } finally {
      setBusy(null);
    }
  }

  async function install() {
    setBusy("install");
    setMessage(null);
    try {
      const r = await api.installEditionUnlocker();
      if (r.ok && r.data) {
        setSettings(r.data.settings);
        setState(r.data.state);
        setMessage({ ok: true, text: t("edSaved") });
      } else setMessage({ ok: false, text: t("edFailed", { error: r.error ?? "" }) });
    } catch (e) {
      setMessage({ ok: false, text: t("edFailed", { error: errorMessage(e) }) });
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (!(await askConfirm(t("edRemoveConfirm")))) return;
    setBusy("remove");
    setMessage(null);
    try {
      const r = await api.removeEditionUnlocker();
      if (r.ok && r.data) {
        setSettings(r.data.settings);
        setState(r.data.state);
        setMessage({ ok: true, text: t("edSaved") });
      } else setMessage({ ok: false, text: t("edFailed", { error: r.error ?? "" }) });
    } catch (e) {
      setMessage({ ok: false, text: t("edFailed", { error: errorMessage(e) }) });
    } finally {
      setBusy(null);
    }
  }

  const installed = state?.unlockerInstalled ?? false;
  // Estes ports aceitam os pacotes na própria abertura: não há desbloqueio a instalar.
  const builtIn = ["bogdy", "lmb", "suspect", "tequila", "mandy", "darner"].includes(settings.larpPort ?? "");
  return (
    <article className="settings-card editions" data-testid="editions-card">
      <div className="editions-copy">
        <h2>{t("edTitle")}</h2>
        <p>{t("edText")}</p>
        <p className="muted-note">{t("edOnlyOwned")}</p>
      </div>
      <div className="editions-packs">
      <label className={`edition-pack${ult ? " on" : ""}`}>
        <input
          type="checkbox"
          checked={ult}
          onChange={(e) => {
            setUlt(e.target.checked);
            void apply("ultimate", e.target.checked);
          }}
          disabled={busy !== null || !settings.larpDir}
          data-testid="edition-ultimate"
        />
        <span>
          <strong>{t("edUltimate")}</strong>
          <small>{t("edUltimateHint")}</small>
        </span>
      </label>
      <label className={`edition-pack${vin ? " on" : ""}`}>
        <input
          type="checkbox"
          checked={vin}
          onChange={(e) => {
            setVin(e.target.checked);
            void apply("vintage", e.target.checked);
          }}
          disabled={busy !== null || !settings.larpDir}
          data-testid="edition-vintage"
        />
        <span>
          <strong>{t("edVintage")}</strong>
          <small>{t("edVintageHint")}</small>
        </span>
      </label>
      </div>
      <div className="editions-foot">
      {!builtIn && (
        <div className={`inline-result ${installed ? "ok" : ""}`} data-testid="edition-unlocker-status">
          {installed ? t("edUnlockerReady") : t("edUnlockerMissing")}
        </div>
      )}
      {message && (
        <div className={`inline-result ${message.ok ? "ok" : "error"}`} data-testid="editions-message">
          {message.text}
        </div>
      )}
      {!builtIn && <div className="button-row">
        <button
          className="button secondary"
          onClick={() => void install()}
          disabled={busy !== null || !settings.larpDir}
          data-testid="edition-install"
        >
          {busy === "install" ? t("edInstalling") : t("edInstall")}
        </button>
        {installed && (
          <button
            className="button secondary"
            onClick={() => void remove()}
            disabled={busy !== null}
            data-testid="edition-remove"
          >
            {t("edRemove")}
          </button>
        )}
        <button
          className="button secondary"
          onClick={() => void api.openExternal("https://cupears.github.io/ue-vcc-otter-larp-unlocker/")}
        >
          {t("edDocs")}
        </button>
      </div>}
      </div>
    </article>
  );
}
