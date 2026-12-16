/**
 * Aba VIceMenu: o menu de todos os ports (ViceMenuCard) e, recolhido, o menu clássico (Z-ROX), que fica como
 * reserva. Os dois nunca entram juntos no jogo. Do clássico: situação no jogo, colocar/tirar do jogo, abrir junto com o jogo, funções que
 * ligam e desligam na hora, e editor de teclas, valores e opções. Por baixo, o motor é o Z-ROX (com crédito):
 * tudo passa pelo "Z-ROX settings.txt", que o menu relê em segundos enquanto o jogo roda; a janela dele não abre.
 */
import { useEffect, useMemo, useState } from "react";
import type {
  ModMenuState,
  ZroxEntry,
  ZroxGroup,
  ZroxSettings,
} from "../../../shared/modmenu";
import { MENU_NAME } from "../../../shared/zroxTheme";
import { ViceMenuCard } from "./ViceMenuCard";
import { PadComboPicker } from "./ModMenuPadCombo";
import type { IpcResult } from "../../../shared/types";
import { api, errorMessage } from "../../api";
import type { StringKey } from "../../i18n";
import { useApp } from "../../state/AppContext";
import { useUnsavedGuard } from "../../state/unsaved";

type Tab = "start" | "pad" | "values" | "keys" | "more";
const TABS: { id: Tab; label: StringKey }[] = [
  { id: "start", label: "modStartSwitches" },
  { id: "pad", label: "modController" },
  { id: "values", label: "modValues" },
  { id: "keys", label: "modKeys" },
  { id: "more", label: "modMore" },
];

function useModMenu(): ModMenuState | null {
  const [state, setState] = useState<ModMenuState | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => void api.getModMenu().then((s) => alive && setState(s));
    load();
    // O log do menu muda sozinho enquanto o jogo roda: relê a cada 3 s com a aba aberta.
    const timer = window.setInterval(load, 3000);
    const off = api.onModMenu(setState);
    return () => {
      alive = false;
      window.clearInterval(timer);
      off();
    };
  }, []);
  return state;
}

export function ModMenuPage() {
  const { t, settings, update } = useApp();
  const state = useModMenu();
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  const [zrox, setZrox] = useState<ZroxSettings | null | undefined>(undefined);
  const settingsFound = !!state?.settingsFound;
  useEffect(() => {
    void api.getModMenuSettings().then(setZrox);
  }, [settingsFound]);

  async function run(fn: () => Promise<IpcResult<null>>, okText: StringKey) {
    setResult(null);
    try {
      const r = await fn();
      setResult(
        r.ok
          ? { ok: true, text: t(okText) }
          : { ok: false, text: r.error ?? "" },
      );
    } catch (error) {
      setResult({ ok: false, text: errorMessage(error) });
    }
  }

  if (!state) return <ViceMenuCard />;
  const menuKey =
    zrox?.entries.find((e) => e.name === "key.menu")?.value || "F4";
  const inGame: Record<
    ModMenuState["inGame"],
    { label: StringKey; tone: string }
  > = {
    off: {
      label: state.gameRunning ? "modNotInGame" : "modGameClosed",
      tone: "",
    },
    loading: { label: "modLoading", tone: "tone-warn" },
    loaded: { label: "modLoaded", tone: "tone-ok" },
    unloaded: { label: "modUnloaded", tone: "" },
  };
  const status = inGame[state.inGame];

  return (
    <div data-testid="modmenu-page">
      <ViceMenuCard />
      <details className="mod-classic" data-testid="modmenu-classic">
        <summary>{t("vmClassic")}</summary>
        <p className="mod-note">{t("vmClassicHint")}</p>
      <article className="settings-card">
        <div className="mod-head">
          <div className="mod-brand">
            <span className="mod-logo" aria-hidden="true">
              VI
            </span>
            <div>
              <h2 data-testid="modmenu-name">
                Z-ROX
              </h2>
              <p>{t("modIntro", { key: menuKey })}</p>
            </div>
          </div>
          <span
            className={`status-pill ${status.tone}`}
            data-testid="modmenu-status"
            data-state={state.inGame}
          >
            {t(status.label)}
          </span>
        </div>
        {state.error && (
          <p className="error-text" data-testid="modmenu-error">
            {state.error}
          </p>
        )}
        <label className="check-row">
          <input
            type="checkbox"
            checked={settings.modMenuAutoStart && !settings.viceMenu}
            onChange={(e) =>
              void update(
                e.target.checked
                  ? { modMenuAutoStart: true, viceMenu: false }
                  : { modMenuAutoStart: false },
              )
            }
            data-testid="modmenu-autostart"
          />
          <span>
            <strong>{t("modAutoStart")}</strong>
            <small>{t("modAutoStartHint")}</small>
          </span>
        </label>
        <label className="check-row">
          <input
            type="checkbox"
            checked={settings.modMenuTheme}
            onChange={(e) => void update({ modMenuTheme: e.target.checked })}
            data-testid="modmenu-theme"
          />
          <span>
            <strong>{t("modTheme", { name: MENU_NAME })}</strong>
            <small data-testid="modmenu-theme-state" data-state={state.theme}>
              {t(
                state.theme === "unsupported" && settings.modMenuTheme
                  ? "modThemeUnsupported"
                  : "modThemeHint",
              )}
            </small>
          </span>
        </label>
        <div className="button-row">
          <button
            className="button secondary"
            disabled={!state.installed || !state.gameRunning}
            onClick={() =>
              void run(() => api.modMenuUnload(), "modUnloadAsked")
            }
            data-testid="modmenu-unload"
          >
            {t("modUnload")}
          </button>
          <button
            className="button text"
            onClick={() => void api.modMenuOpenFolder()}
            data-testid="modmenu-folder"
          >
            {t("openFolder")}
          </button>
        </div>
        {result && (
          <p
            className={result.ok ? "ok-text" : "error-text"}
            role="status"
            data-testid="modmenu-result"
          >
            {result.text}
          </p>
        )}
        <p className="mod-note">{t("modAntivirusNote")}</p>
        <p className="mod-note mod-credit" data-testid="modmenu-credit">
          {t("modEngine")}
        </p>
        {state.logTail.length > 0 && (
          <details className="mod-log">
            <summary>{t("modLog")}</summary>
            <pre data-testid="modmenu-log">{state.logTail.join("\n")}</pre>
          </details>
        )}
      </article>

      <article className="settings-card" data-testid="modmenu-editor">
        <h2>{t("modEditorTitle")}</h2>
        {zrox ? (
          <ZroxEditor initial={zrox} onSaved={setZrox} />
        ) : (
          zrox === null && (
            <p data-testid="modmenu-no-settings">{t("modNoSettings")}</p>
          )
        )}
      </article>
      </details>
    </div>
  );
}

function ZroxEditor({
  initial,
  onSaved,
}: {
  initial: ZroxSettings;
  onSaved(s: ZroxSettings): void;
}) {
  const { t } = useApp();
  const [tab, setTab] = useState<Tab>("start");
  const [busy, setBusy] = useState<string | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState("");
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  const byName = useMemo(
    () => new Map(initial.entries.map((e) => [e.name, e])),
    [initial],
  );
  const changed = Object.entries(draft).filter(
    ([k, v]) => byName.get(k)?.value !== v,
  );

  /** Funções: ligar/desligar grava na hora (o menu aplica em segundos com o jogo aberto). */
  async function toggle(e: ZroxEntry, on: boolean) {
    setResult(null);
    setBusy(e.name);
    try {
      const r = await api.setModMenuSettings({ [e.name]: on ? "1" : "0" });
      if (r.ok && r.data) onSaved(r.data);
      else setResult({ ok: false, text: r.error ?? "" });
    } catch (error) {
      setResult({ ok: false, text: errorMessage(error) });
    } finally {
      setBusy(null);
    }
  }
  const value = (e: ZroxEntry) => draft[e.name] ?? e.value;
  const set = (name: string, v: string) =>
    setDraft((d) => ({ ...d, [name]: v }));

  async function save(): Promise<boolean> {
    setResult(null);
    try {
      const r = await api.setModMenuSettings(Object.fromEntries(changed));
      if (!r.ok || !r.data) {
        setResult({ ok: false, text: r.error ?? "" });
        return false;
      }
      onSaved(r.data);
      setDraft({});
      setResult({ ok: true, text: t("modSaved") });
      return true;
    } catch (error) {
      setResult({ ok: false, text: errorMessage(error) });
      return false;
    }
  }
  useUnsavedGuard("modmenu", {
    count: changed.length,
    save,
    discard: () => setDraft({}),
  });

  const groups: Record<Tab, ZroxGroup[]> = {
    keys: ["key"],
    values: ["num"],
    start: ["start"],
    pad: [],
    more: ["language", "opt"],
  };
  const f = filter.trim().toLowerCase();
  let prevSection: string | undefined;
  const list = initial.entries.filter(
    (e) =>
      groups[tab].includes(e.group) &&
      (!f ||
        `${e.label} ${e.section ?? ""} ${e.name}`.toLowerCase().includes(f)),
  );

  return (
    <>
      <div className="mod-tabs" role="tablist">
        {TABS.map((x) => (
          <button
            key={x.id}
            role="tab"
            aria-selected={tab === x.id}
            className={tab === x.id ? "active" : ""}
            onClick={() => setTab(x.id)}
            data-testid={`modmenu-tab-${x.id}`}
          >
            {t(x.label)}
          </button>
        ))}
        {tab !== "pad" && (
          <input
            className="mod-filter"
            type="search"
            placeholder={t("modFilter")}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        )}
      </div>
      {tab === "pad" ? (
        <PadComboPicker zrox={initial} onSaved={onSaved} />
      ) : (
        <>
          <p className="mod-note">
            {t(
              tab === "keys"
                ? "modKeysHint"
                : tab === "values"
                  ? "modValuesHint"
                  : tab === "start"
                    ? "modStartHint"
                    : "modMoreHint",
            )}
          </p>
          <div className={`mod-list${tab === "start" ? " mod-switches" : ""}`}>
            {list.map((e) => {
              const dirty =
                draft[e.name] !== undefined && draft[e.name] !== e.value;
              if (e.group === "key") {
                const pad = byName.get(`pad.${e.name.slice(4)}`);
                return (
                  <div
                    key={e.name}
                    className={`mod-row${dirty || (pad && draft[pad.name] !== undefined && draft[pad.name] !== pad.value) ? " dirty" : ""}`}
                  >
                    <span className="mod-label">{e.label}</span>
                    <input
                      className="mod-input"
                      value={value(e)}
                      onChange={(ev) => set(e.name, ev.target.value)}
                      aria-label={`${e.label} (${t("modKeyboard")})`}
                      title={t("modKeyboard")}
                      data-testid={`zrox-${e.name}`}
                    />
                    {pad && (
                      <input
                        className="mod-input"
                        value={value(pad)}
                        onChange={(ev) => set(pad.name, ev.target.value)}
                        aria-label={`${e.label} (${t("modController")})`}
                        title={t("modController")}
                        data-testid={`zrox-${pad.name}`}
                      />
                    )}
                  </div>
                );
              }
              if (e.group === "start") {
                const on = e.value === "1";
                const head =
                  e.section && e.section !== prevSection ? e.section : null;
                prevSection = e.section;
                return (
                  <div key={e.name} className="mod-switch-wrap">
                    {head && <h3 className="mod-section">{head}</h3>}
                    <label
                      className={`mod-row check mod-switch${on ? " on" : ""}`}
                    >
                      <span className="mod-label">{e.label}</span>
                      <input
                        type="checkbox"
                        role="switch"
                        checked={on}
                        disabled={busy === e.name}
                        onChange={(ev) => void toggle(e, ev.target.checked)}
                        data-testid={`zrox-${e.name}`}
                      />
                    </label>
                  </div>
                );
              }
              if (e.group === "language" || e.choices)
                return (
                  <div
                    key={e.name}
                    className={`mod-row${dirty ? " dirty" : ""}`}
                  >
                    <span className="mod-label">
                      {e.group === "language" ? t("modLanguage") : e.label}
                      {e.section && <small>{e.section}</small>}
                    </span>
                    <select
                      className="select-control mod-input"
                      value={value(e)}
                      onChange={(ev) => set(e.name, ev.target.value)}
                      data-testid={`zrox-${e.name}`}
                    >
                      {(e.group === "language"
                        ? languagesFor(e, initial)
                        : e.choices!
                      ).map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              return (
                <div key={e.name} className={`mod-row${dirty ? " dirty" : ""}`}>
                  <span className="mod-label">
                    {e.label}
                    {e.section && <small>{e.section}</small>}
                  </span>
                  <input
                    className="mod-input"
                    inputMode="decimal"
                    value={value(e)}
                    placeholder={e.default ?? ""}
                    onChange={(ev) => set(e.name, ev.target.value)}
                    title={
                      e.min !== undefined
                        ? t("modRange", { min: e.min, max: e.max ?? "" })
                        : undefined
                    }
                    data-testid={`zrox-${e.name}`}
                  />
                  {e.min !== undefined && (
                    <small className="mod-range">
                      {t("modRange", { min: e.min, max: e.max ?? "" })}
                    </small>
                  )}
                </div>
              );
            })}
          </div>
          <div className="mod-save">
            <button
              className="button primary"
              disabled={changed.length === 0}
              onClick={() => void save()}
              data-testid="modmenu-save"
            >
              {changed.length
                ? t("modSaveN", { n: changed.length })
                : t("modSaveNone")}
            </button>
            {changed.length > 0 && (
              <button className="button text" onClick={() => setDraft({})}>
                {t("unsavedDiscard")}
              </button>
            )}
            {result && (
              <span
                className={result.ok ? "ok-text" : "error-text"}
                role="status"
                data-testid="modmenu-save-result"
              >
                {result.text}
              </span>
            )}
          </div>
        </>
      )}
    </>
  );
}

/** Idiomas do menu (a lista vem da nota do próprio arquivo); garante que o valor atual esteja na lista. */
function languagesFor(e: ZroxEntry, s: ZroxSettings): string[] {
  return s.languages.includes(e.value) || !e.value
    ? s.languages
    : [e.value, ...s.languages];
}
