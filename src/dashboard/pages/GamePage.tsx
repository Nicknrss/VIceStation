import { useCallback, useEffect, useState } from "react";
import type { ExeResult } from "../../../shared/types";
import { api, errorMessage } from "../../api";
import { LarpPicker, ProfilePicker } from "../../components/LarpPicker";
import { useApp } from "../../state/AppContext";
import { useGameStatus, useLarpInfo } from "../../state/useGame";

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
        <div className="eyebrow">LARP CITY</div>
        <h2>{t("larpSection")}</h2>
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
