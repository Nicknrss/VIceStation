/**
 * VIceMenu na aba: o mesmo menu em todos os ports. Liga e desliga, mostra a situação no jogo (ou por que ele não
 * entrou) e escolhe o atalho do controle, um só para todos os ports.
 */
import { useEffect, useState } from "react";
import { PORT_NAMES } from "../../../shared/types";
import { viceMenuKey, type ViceMenuState } from "../../../shared/vicemenu";
import { api, errorMessage } from "../../api";
import type { StringKey } from "../../i18n";
import { useApp } from "../../state/AppContext";
import { ViceMenuPadPicker } from "./ModMenuPadCombo";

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

  if (!state) return <article className="settings-card" aria-busy="true" />;
  const status = statusOf(state);
  return (
    <article className="settings-card" data-testid="vicemenu">
      <div className="mod-head">
        <div className="mod-brand">
          <span className="mod-logo" aria-hidden="true">
            VI
          </span>
          <div>
            <h2 data-testid="vicemenu-name">
              VIce<span>Menu</span>
            </h2>
            <p>{t("vmIntro", { key: viceMenuKey(state.port) })}</p>
          </div>
        </div>
        <span className={`status-pill ${status.tone}`} data-testid="vicemenu-status" data-state={state.inGame}>
          {t(status.label)}
        </span>
      </div>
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
            void update(
              e.target.checked
                ? { viceMenu: true, modMenuAutoStart: false }
                : { viceMenu: false },
            )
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
      <p className="mod-note mod-credit" data-testid="vicemenu-credit">
        {t("vmCredit")}
      </p>
    </article>
  );
}
