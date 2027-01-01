/**
 * VIceMenu na aba: o mesmo menu em todos os ports. Liga e desliga, mostra a situação no jogo (ou por que ele não
 * entrou) e escolhe o atalho do controle, um só para todos os ports.
 */
import { useEffect, useState } from "react";
import { isSelfManaged, PORT_NAMES } from "../../../shared/types";
import { SelfManaged } from "../../components/SelfManaged";
import { VICEMENU_VERSION, viceMenuKey, type ViceMenuState } from "../../../shared/vicemenu";
import { api, errorMessage } from "../../api";
import type { StringKey } from "../../i18n";
import { useApp } from "../../state/AppContext";
import icon from "../../vicemenu.png";
import { ViceMenuPadPicker } from "./ViceMenuPadCombo";

const PROBLEM: Record<NonNullable<ViceMenuState["problem"]>, StringKey> = {
  "mods-off": "vmProblemMods",
  missing: "vmProblemMissing",
  error: "vmProblemError",
};

function statusOf(s: ViceMenuState): { label: StringKey; tone: string } {
  if (!s.enabled) return { label: "vmOff", tone: "" };
  if (s.problem || s.inGame === "failed") return { label: "vmFailed", tone: "tone-warn" };
  if (!s.gameRunning) return { label: "vmReady", tone: "tone-ok" };
  return s.inGame === "loaded" ? { label: "modLoaded", tone: "tone-ok" } : { label: "modLoading", tone: "tone-warn" };
}

export function ViceMenuCard() {
  const { t, settings, update } = useApp();
  const [state, setState] = useState<ViceMenuState | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => void api.getViceMenu().then((s) => alive && setState(s));
    load();
    const timer = window.setInterval(load, 3000);
    const off = api.onViceMenu(setState);
    return () => {
      alive = false;
      window.clearInterval(timer);
      off();
    };
  }, [settings.viceMenu]);

  const [busy, setBusy] = useState<"check" | "update" | null>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  async function versions(what: "check" | "update") {
    setBusy(what);
    setNote(null);
    try {
      const r = await (what === "check" ? api.checkViceMenu(true) : api.updateViceMenu());
      if (!r.ok || !r.data) return setNote({ ok: false, text: r.error ?? "" });
      setState(r.data);
      window.dispatchEvent(new CustomEvent("vs-menu-update", { detail: r.data.update }));
      if (what === "update") setNote({ ok: true, text: t(r.data.gameRunning ? "vmUpdatedNext" : "vmUpdated", { version: r.data.version }) });
      else if (!r.data.update) setNote({ ok: true, text: t("vmNewest") });
    } catch (error) {
      setNote({ ok: false, text: errorMessage(error) });
    } finally {
      setBusy(null);
    }
  }

  if (!state) return <article className="settings-card" aria-busy="true" />;
  if (state.port && isSelfManaged(state.port)) return <SelfManaged port={state.port} what="selfMods" />;
  const status = statusOf(state);
  return (
    <>
    <article className="settings-card vicemenu-card" data-testid="vicemenu">
      <div className="mod-head">
        <div className="mod-brand">
          <img className="mod-logo-img" src={icon} alt="" width={64} height={64} data-testid="vicemenu-icon" />
          <div>
            <h2 data-testid="vicemenu-name">
              VIce<span>Menu</span>
            </h2>
            <p className="muted-note">{t("vmVersion", { version: state.version })}</p>
            <p>{t("vmIntro", { key: viceMenuKey(state.port) })}</p>
          </div>
        </div>
        <span className={`status-pill ${status.tone}`} data-testid="vicemenu-status" data-state={state.inGame}>
          {t(status.label)}
        </span>
      </div>
      <div className="mods-updates" data-testid="vicemenu-updates" data-update={state.update ?? ""}>
        <strong>{state.update ? t("vmNew", { version: state.update }) : t("vmFromGithub")}</strong>
        {state.update ? (
          <button className="button primary small" disabled={!!busy} onClick={() => void versions("update")} data-testid="vicemenu-update">
            {busy === "update" ? t("vmUpdating") : t("vmUpdate")}
          </button>
        ) : (
          <button className="button secondary small" disabled={!!busy} onClick={() => void versions("check")} data-testid="vicemenu-check">
            {busy ? t("vmChecking") : t("vmCheck")}
          </button>
        )}
      </div>
      {note && (
        <div className={`inline-result ${note.ok ? "ok" : "error"}`} data-testid="vicemenu-update-result">
          {note.text}
        </div>
      )}
      {state.problem && (
        <p className="error-text" data-testid="vicemenu-problem">
          {t(PROBLEM[state.problem])} {state.error}
        </p>
      )}
      {!state.problem && state.inGame === "failed" && (
        <p className="error-text" data-testid="vicemenu-problem">
          {t("vmProblemGame")}
        </p>
      )}
      <label className="check-row">
        <input
          type="checkbox"
          checked={settings.viceMenu}
          onChange={(e) =>
            void update({ viceMenu: e.target.checked })
          }
          data-testid="vicemenu-enabled"
        />
        <span>
          <strong>{t("vmEnable")}</strong>
          <small>
            {t("vmEnableHint", { ports: Object.values(PORT_NAMES).join(", ") })}
          </small>
        </span>
      </label>
      <ViceMenuPadPicker
        pad={state.pad}
        save={async (pad) => {
          try {
            const r = await api.setViceMenuPad(pad);
            if (!r.ok || !r.data) return r.error ?? "";
            setState(r.data);
            return null;
          } catch (error) {
            return errorMessage(error);
          }
        }}
      />
      <div className="button-row">
        <button
          className="button text"
          disabled={!state.dir}
          onClick={() => void api.viceMenuOpenFolder()}
          data-testid="vicemenu-folder"
        >
          {t("openFolder")}
        </button>
      </div>
      {state.version === VICEMENU_VERSION && <p className="mod-note">{t("vmHas")}</p>}
      <p className="mod-note" data-testid="vicemenu-warning">
        {t("vmCharacterWarning")}
      </p>
      <p className="mod-note mod-credit" data-testid="vicemenu-credit">
        {t("vmCredit")}
      </p>
    </article>
    <article className="settings-card">
      <label className="check-row">
        <input type="checkbox" checked={settings.exitRow} onChange={(e) => void update({ exitRow: e.target.checked })} data-testid="exit-row-enabled" />
        <span>
          <strong>{t("exitRow")}</strong>
          <small>{t("exitRowHint")}</small>
        </span>
      </label>
    </article>
    </>
  );
}
