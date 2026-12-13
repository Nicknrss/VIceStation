import { useCallback, useEffect, useState } from "react";
import { PORT_NAMES, type EditionsState, type ExeResult } from "../../../shared/types";
import { api, errorMessage } from "../../api";
import { LarpPicker, ProfilePicker } from "../../components/LarpPicker";
import { useApp } from "../../state/AppContext";
import { useGameStatus, useLarpInfo } from "../../state/useGame";
import { askConfirm } from "../../components/ConfirmDialog";

export function GamePage() {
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
      <article className="settings-card">
        <div className="eyebrow">{t("originalGame")}</div>
        <h2>{t("selectedExe")}</h2>
        <p className="path">{exe ?? t("noExe")}</p>
        {exe && check && (
          <div className={`inline-result ${check.ok ? "ok" : "error"}`}>
            {check.ok ? t("exeOk") : t("exeMissing")}
          </div>
        )}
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

      <article className="settings-card" data-testid="larp-card">
        <div className="eyebrow">{PORT_NAMES[info?.build?.port ?? settings.larpPort ?? 'larpcity'].toUpperCase()}</div>
        <h2>{t("portInstallTitle")}</h2>
        <LarpPicker info={info} onInfo={larp.setInfo} />
        {info?.build && (
          <div className="hardware-grid">
            <div className="hardware-item">
              <small>{t("larpVersion")}</small>
              <strong data-testid="larp-version">
                {info.build.version ? `v${info.build.version}` : "?"}
              </strong>
            </div>
            <div className="hardware-item">
              <small>{t("larpVendor")}</small>
              <strong>
                {info.build.vendor ?? "?"} · {info.build.kind ?? "?"}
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
            <div className="hardware-item">
              <small>{t("larpCommit")}</small>
              <strong className="mono">
                {info.build.commit?.slice(0, 12) ?? "?"}
              </strong>
            </div>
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
        {info?.build?.vendor === "NVIDIA" && (
          <div className="muted-note">{t("nvProfileNote")}</div>
        )}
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
              {t("configureNow")}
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

      <article className="settings-card">
        <h2>{t("profileLabel")}</h2>
        <ProfilePicker />
      </article>

      <EditionsCard />

      {info && (
        <article className="settings-card">
          <h2>{t("playLogSection")}</h2>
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
        </article>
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
  return (
    <article className="settings-card" data-testid="editions-card">
      <h2>{t("edTitle")}</h2>
      <p>{t("edText")}</p>
      <label className="check-row">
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
      <label className="check-row">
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
      <p className="muted-note">{t("edOnlyOwned")}</p>
      <div className={`inline-result ${installed ? "ok" : ""}`} data-testid="edition-unlocker-status">
        {installed ? t("edUnlockerReady") : t("edUnlockerMissing")}
      </div>
      {message && (
        <div className={`inline-result ${message.ok ? "ok" : "error"}`} data-testid="editions-message">
          {message.text}
        </div>
      )}
      <div className="button-row">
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
      </div>
    </article>
  );
}
