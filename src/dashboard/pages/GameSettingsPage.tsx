import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { GameSettingsInfo } from "../../../shared/types";
import {
  LARP_SETTINGS,
  LARP_SETTINGS_BY_KEY,
  type LarpSettingDef,
} from "../../../shared/larp/catalog";
import { coreVersion } from "../../../shared/versions";
import { api, errorMessage } from "../../api";
import {
  choiceLabel,
  settingAbout,
  settingLabel,
} from "../../i18n/larpSettings";
import type { StringKey } from "../../i18n";
import { useApp } from "../../state/AppContext";
import { useGameStatus } from "../../state/useGame";
import { RecommendedSetup } from "../../components/RecommendedSetup";
import { SettingsTransfer } from "../../components/SettingsTransfer";
import { SettingControl } from "../../components/SettingControl";
import { LarpOptionsCard } from "../../components/LarpOptionsCard";
import { useLarpInfo } from "../../state/useGame";
import { useUnsavedGuard } from "../../state/unsaved";
import { askConfirm } from "../../components/ConfirmDialog";

type TabId =
  | "recommended"
  | "screen"
  | "graphics"
  | "interface"
  | "system"
  | "larp"
  | "advanced"
  | "files";

/** Abas: o que é da tela, o que é dos gráficos, e o resto separado, em vez de uma página só para rolar. */
const TAB_KEYS: Partial<Record<TabId, string[]>> = {
  screen: [
    "resolution",
    "frame_rate",
    "sync_interval",
    "scaling_mode",
    "gamma",
    "exposure",
  ],
  graphics: [
    "upscaler",
    "upscaler_mode",
    "upscaler_sharpening",
    "frame_generation",
    "frame_generator",
    "reflex",
    "texture_detail",
    "taa",
    "motion_blur",
    "motion_blur_limit",
    "motion_blur_scale",
  ],
  interface: ["language", "hud_placement", "hud_scale", "first_person"],
  system: ["nvapi_cvv", "keep_graphics_pipelines"],
};

const TABS: { id: TabId; label: StringKey }[] = [
  { id: "recommended", label: "gsTabRecommended" },
  { id: "screen", label: "gsTabScreen" },
  { id: "graphics", label: "gsTabGraphics" },
  { id: "interface", label: "gsTabInterface" },
  { id: "system", label: "gsTabSystem" },
  { id: "larp", label: "gsTabLarp" },
  { id: "advanced", label: "gsTabAdvanced" },
  { id: "files", label: "gsTabFiles" },
];

/** Subdivisão das 81 Opções avançadas pelo nome da chave (a primeira regra que bate vence). */
type AdvCat =
  "water" | "rt" | "shadows" | "textures" | "lighting" | "world" | "other";
const ADV_RULES: [AdvCat, RegExp][] = [
  ["water", /water/],
  ["rt", /^rt_|bvh/],
  ["shadows", /shadow/],
  ["textures", /texture|pom_/],
  [
    "lighting",
    /lighting|illumination|volumetric|timecycle|lens_flare|subsurface|alpha_transmission|ssro|reflection|mirror/,
  ],
  [
    "world",
    /lod|distance|tree|grass|imposter|cull|vehicle|fur|hair|deepsurface|tessellation|decal|particle|damage/,
  ],
];
const advCat = (key: string): AdvCat =>
  ADV_RULES.find(([, re]) => re.test(key))?.[0] ?? "other";
/** Presets das Opções avançadas: valem para as de qualidade (Baixo/Médio/Alto/Ultra) que o jogo lê. */
type Preset = "low" | "medium" | "high" | "ultra" | "default";
const QUALITY = ["low", "medium", "high", "ultra"];
const QUALITY_KEYS = LARP_SETTINGS.filter(
  (s) =>
    s.section === "untested" &&
    s.choices.join() === QUALITY.join() &&
    !/no reader/i.test(s.about),
).map((s) => s.key);
const RT_TOGGLES = ["rt_dynamic_shadows", "rt_lod_light_shadows"];
/** Acima de Baixo, o LARP desenha blocos quadrados nas sombras das luzes locais (larpcity/larp#2806). */
const RT_LOCAL_CAP = "low";

const ADV_CATS: { id: AdvCat; label: StringKey }[] = [
  { id: "textures", label: "gsAdvTextures" },
  { id: "shadows", label: "gsAdvShadows" },
  { id: "lighting", label: "gsAdvLighting" },
  { id: "rt", label: "gsAdvRt" },
  { id: "water", label: "gsAdvWater" },
  { id: "world", label: "gsAdvWorld" },
  { id: "other", label: "gsAdvOther" },
];

const ICON_PATHS: Record<TabId, string> = {
  recommended:
    "M12 3l2.4 5.6L20 9.3l-4.3 3.9 1.2 5.8L12 16l-4.9 3 1.2-5.8L4 9.3l5.6-.7z",
  screen: "M3 5h18v11H3zM8 20h8M12 16v4",
  graphics: "M4 19l5-7 4 5 3-4 4 6zM8 8.5a1.5 1.5 0 1 0 0-.01",
  interface: "M3 4h18v16H3zM3 9h18M8 9v11",
  system:
    "M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4",
  larp: "M5 4h10l4 4v12H5zM15 4v4h4M8 12h8M8 16h5",
  advanced:
    "M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M16 4v4M10 10v4M18 16v4",
  files: "M7 4v12M3 12l4 4 4-4M17 20V8M13 12l4-4 4 4",
};
function TabIcon({ id }: { id: TabId }): ReactNode {
  return (
    <svg className="gs-tab-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICON_PATHS[id]} />
    </svg>
  );
}

// A última aba aberta continua aberta ao voltar para a página.
let lastTab: TabId = "screen";

/**
 * Os ajustes do menu F10 do LARP City, gravados em data\7952987A\settings.ini.
 * Só grava com o jogo fechado (o F10 escreve no mesmo arquivo enquanto o jogo roda).
 */
export function GameSettingsPage() {
  const { t, settings, locale } = useApp();
  const status = useGameStatus();
  const running = !!status?.running;
  const [info, setInfo] = useState<GameSettingsInfo | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [query, setQuery] = useState("");
  const [onlyChanged, setOnlyChanged] = useState(false);
  const [live, setLive] = useState(false);
  const [tab, setTabState] = useState<TabId>(lastTab);
  const [adv, setAdv] = useState<AdvCat | "all">("all");
  const [advQuery, setAdvQuery] = useState("");
  const [presetMsg, setPresetMsg] = useState<string | null>(null);
  const setTab = (id: TabId) => {
    lastTab = id;
    setTabState(id);
  };

  const refresh = useCallback(async () => {
    try {
      setInfo(await api.getGameSettings());
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh, settings.larpDir, running]);

  // O F10 grava o settings.ini na hora: a página acompanha, mesmo com o jogo aberto.
  useEffect(
    () =>
      api.onLarpFilesChanged((files) => {
        if (!files.includes("settings.ini")) return;
        void refresh();
        setLive(true);
      }),
    [refresh],
  );

  const current = (key: string) => info?.values[key] ?? "default";
  const value = (key: string) => draft[key] ?? current(key);
  const changed = useMemo(
    () =>
      Object.entries(draft).filter(
        ([k, v]) => v !== (info?.values[k] ?? "default"),
      ),
    [draft, info],
  );

  async function save(): Promise<boolean> {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api.setGameSettings(Object.fromEntries(changed));
      if (r.ok && r.data) {
        setInfo(r.data);
        setDraft({});
        setMsg({ ok: true, text: t("gsSaved") });
        return true;
      }
      setMsg({ ok: false, text: r.error ?? "" });
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
    return false;
  }

  useUnsavedGuard("gameSettings", {
    count: changed.length,
    save,
    discard: () => setDraft({}),
  });

  async function resetAll() {
    if (!(await askConfirm(t("gsResetConfirm")))) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await api.resetGameSettings();
      if (r.ok && r.data) {
        setInfo(r.data);
        setDraft({});
        setMsg({ ok: true, text: t("gsSaved") });
      } else setMsg({ ok: false, text: r.error ?? "" });
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }

  if (!settings.larpDir) {
    return (
      <div data-testid="game-settings-page">
        <article className="settings-card">
          <p>{t("gsNoLarp")}</p>
        </article>
      </div>
    );
  }

  const inTabs = new Set(Object.values(TAB_KEYS).flat());
  const extraSystem = LARP_SETTINGS.filter(
    (s) =>
      s.section !== "untested" &&
      !inTabs.has(s.key) &&
      s.key !== "pipeline_cache_dir",
  );
  const defsOf = (id: TabId): LarpSettingDef[] => {
    if (id === "advanced")
      return LARP_SETTINGS.filter((s) => s.section === "untested");
    const keys = TAB_KEYS[id];
    if (!keys) return [];
    const defs = keys.map((k) => LARP_SETTINGS_BY_KEY[k]).filter(Boolean);
    return id === "system" ? [...defs, ...extraSystem] : defs;
  };
  const advancedAll = defsOf("advanced");

  // Busca no nome traduzido, no nome original e na chave; "Alterados" mostra o que difere do arquivo.
  const q = query.trim().toLowerCase();
  const isDirty = (def: LarpSettingDef) => value(def.key) !== current(def.key);
  const matches = (def: LarpSettingDef) =>
    (!q ||
      def.key.includes(q) ||
      def.label.toLowerCase().includes(q) ||
      settingLabel(def.key, locale).toLowerCase().includes(q)) &&
    (!onlyChanged || isDirty(def));
  const filtering = !!q || onlyChanged;
  const results = TABS.map((tb) => ({
    ...tb,
    defs: defsOf(tb.id).filter(matches),
  })).filter((r) => r.defs.length > 0);
  const tabChanged = (id: TabId) => defsOf(id).filter(isDirty).length;
  const larpVersion = info?.larpVersion ? coreVersion(info.larpVersion) : null;
  const disabled = busy || running;

  function applyPreset(p: Preset) {
    const free = (k: string) => !info?.overriddenBy[k];
    const next: Record<string, string> = {};
    if (p === "default") for (const d of advancedAll) next[d.key] = "default";
    else {
      for (const k of QUALITY_KEYS)
        next[k] = k === "rt_local_shadows" ? RT_LOCAL_CAP : p;
      for (const k of RT_TOGGLES)
        next[k] = p === "low" || p === "medium" ? "off" : "on";
    }
    const keys = Object.keys(next).filter(free);
    setDraft((d) => ({
      ...d,
      ...Object.fromEntries(keys.map((k) => [k, next[k]])),
    }));
    setPresetMsg(
      p === "default"
        ? t("gsPresetDefaultDone")
        : t("gsPresetDone", { n: keys.length }),
    );
  }

  async function applyRecommendedAdvanced() {
    setPresetMsg(null);
    try {
      const r = await api.getRecommendations();
      if (!r.ok || !r.data) {
        setPresetMsg(r.error ?? "");
        return;
      }
      const items = r.data.items.filter(
        (i) =>
          i.advanced && i.target === "settings" && !info?.overriddenBy[i.key],
      );
      setDraft((d) => ({
        ...d,
        ...Object.fromEntries(items.map((i) => [i.key, i.value])),
      }));
      setPresetMsg(
        items.length
          ? t("gsPresetRecDone", { n: items.length })
          : t("gsPresetRecNone"),
      );
    } catch (e) {
      setPresetMsg(errorMessage(e));
    }
  }

  const aq = advQuery.trim().toLowerCase();
  const advMatches = (d: LarpSettingDef) =>
    !aq ||
    d.key.includes(aq) ||
    d.label.toLowerCase().includes(aq) ||
    settingLabel(d.key, locale).toLowerCase().includes(aq);

  const row = (def: LarpSettingDef) => {
    const overridden = info?.overriddenBy[def.key];
    const v = value(def.key);
    const dirty = v !== current(def.key);
    const when =
      def.when.kind === "now"
        ? t("gsWhenNow")
        : def.when.kind === "reset"
          ? t("gsWhenReset")
          : t("gsWhenStart");
    const label = settingLabel(def.key, locale);
    return (
      <div
        key={def.key}
        className={`gs-row${dirty ? " dirty" : ""}`}
        data-testid={`gs-${def.key}`}
        data-value={v}
      >
        <div className="gs-text">
          <strong>
            {label}
            {dirty && <span className="gs-dirty-dot" aria-hidden="true" />}
          </strong>
          <small>{settingAbout(def.key, locale)}</small>
          <span className="gs-meta">
            <code>{def.key}</code> · {when}
            {overridden && (
              <b className="warn-text">
                {" "}
                · {t("gsOverridden", { by: overridden })}
              </b>
            )}
          </span>
        </div>
        <div className="gs-control">
          <SettingControl
            def={def}
            value={v}
            disabled={disabled || !!overridden}
            label={label}
            defaultLabel={t("gsDefault")}
            choiceLabel={(c) => choiceLabel(def.key, c, locale)}
            onChange={(next) => setDraft((d) => ({ ...d, [def.key]: next }))}
          />
          <button
            type="button"
            className="gs-reset-one"
            title={t("gsResetOne")}
            aria-label={`${t("gsResetOne")}: ${label}`}
            disabled={disabled || !!overridden || v === "default"}
            onClick={() => setDraft((d) => ({ ...d, [def.key]: "default" }))}
            data-testid={`gs-reset-${def.key}`}
          >
            ↺
          </button>
        </div>
      </div>
    );
  };

  return (
    <div data-testid="game-settings-page" className="gs-page">
      <article className="settings-card gs-head">
        <div>
          <p className="path-line">
            {info ? t("gsFile", { file: info.file }) : "…"}
          </p>
          {info && !info.exists && (
            <div className="muted-note">{t("gsFileMissing")}</div>
          )}
          {info && (
            <div className="muted-note">
              {t("gsCatalog", {
                catalog: info.catalogVersion,
                larp: larpVersion ?? "?",
              })}
              {larpVersion && larpVersion !== info.catalogVersion
                ? ` ${t("gsCatalogMismatch")}`
                : ""}
            </div>
          )}
          {info && info.unknownKeys.length > 0 && (
            <div className="muted-note">
              {t("gsUnknown", { keys: info.unknownKeys.join(", ") })}
            </div>
          )}
          {running && (
            <div className="inline-result error">{t("gsRunningLive")}</div>
          )}
          {live && (
            <div className="muted-note" data-testid="gs-live">
              {t("gsLiveUpdated")}
            </div>
          )}
          {msg && (
            <div
              className={`inline-result ${msg.ok ? "ok" : "error"}`}
              data-testid="gs-result"
            >
              {msg.text}
            </div>
          )}
        </div>
      </article>

      <div className="gs-toolbar" data-testid="gs-toolbar">
        <input
          className="text-input"
          type="search"
          placeholder={t("gsSearchAll")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          data-testid="gs-search"
        />
        <div className="segmented" role="radiogroup">
          <button
            type="button"
            role="radio"
            aria-checked={!onlyChanged}
            className={!onlyChanged ? "active" : ""}
            onClick={() => setOnlyChanged(false)}
          >
            {t("gsFilterAll")}
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={onlyChanged}
            className={onlyChanged ? "active" : ""}
            onClick={() => setOnlyChanged(true)}
            data-testid="gs-filter-changed"
          >
            {t("gsFilterChanged")}{" "}
            {changed.length > 0 && <b className="gs-count">{changed.length}</b>}
          </button>
        </div>
      </div>

      {!filtering && (
        <nav
          className="gs-tabs"
          role="tablist"
          aria-label={t("gsJump")}
          data-testid="gs-tabs"
        >
          {TABS.map((tb) => {
            const n = tabChanged(tb.id);
            return (
              <button
                key={tb.id}
                type="button"
                role="tab"
                aria-selected={tab === tb.id}
                className={`gs-tab${tab === tb.id ? " active" : ""}`}
                onClick={() => setTab(tb.id)}
                data-testid={`gs-tab-${tb.id}`}
              >
                <TabIcon id={tb.id} />
                <span>{t(tb.label)}</span>
                {n > 0 && <b className="gs-count">{n}</b>}
              </button>
            );
          })}
        </nav>
      )}

      {filtering && results.length === 0 && (
        <div className="muted-note gs-empty" data-testid="gs-no-match">
          {t("gsNoMatch")}
        </div>
      )}

      {filtering &&
        results.map((r) => (
          <article
            key={r.id}
            className="settings-card"
            data-testid={
              r.id === "advanced" ? "gs-advanced" : `gs-results-${r.id}`
            }
          >
            <h2>
              {r.id === "advanced"
                ? `${t("gsUntested")} (${r.defs.length}/${advancedAll.length})`
                : t(r.label)}
            </h2>
            {r.id === "advanced" && (
              <div className="inline-result error">{t("gsUntestedWarn")}</div>
            )}
            <div className="gs-list">{r.defs.map(row)}</div>
          </article>
        ))}

      {!filtering && tab === "recommended" && (
        <RecommendedSetup onApplied={() => void refresh()} />
      )}

      {!filtering && tab === "larp" && <LarpOptionsTab />}

      {!filtering && tab === "files" && (
        <>
          <SettingsTransfer onImported={() => void refresh()} />
          <article className="settings-card">
            <h2>{t("gsResetAll")}</h2>
            <p className="muted-note">{t("gsResetText")}</p>
            <div className="button-row">
              <button
                className="button secondary"
                disabled={disabled || !info?.exists}
                onClick={() => void resetAll()}
                data-testid="gs-reset"
              >
                {t("gsResetAll")}
              </button>
            </div>
          </article>
        </>
      )}

      {!filtering &&
        (tab === "screen" ||
          tab === "graphics" ||
          tab === "interface" ||
          tab === "system") && (
          <article className="settings-card" data-testid={`gs-panel-${tab}`}>
            <div className="gs-list">{defsOf(tab).map(row)}</div>
          </article>
        )}

      {!filtering && tab === "advanced" && (
        <article className="settings-card" data-testid="gs-panel-advanced">
          <div className="inline-result error">{t("gsUntestedWarn")}</div>
          <div className="gs-presets" data-testid="gs-presets">
            <span className="gs-presets-label">{t("gsPresetTitle")}</span>
            <button
              type="button"
              className="button primary small"
              disabled={disabled}
              onClick={() => void applyRecommendedAdvanced()}
              data-testid="gs-preset-recommended"
            >
              {t("gsPresetRecommended")}
            </button>
            {(["low", "medium", "high", "ultra"] as const).map((p) => (
              <button
                key={p}
                type="button"
                className="button secondary small"
                disabled={disabled}
                onClick={() => applyPreset(p)}
                data-testid={`gs-preset-${p}`}
              >
                {((l) => l.charAt(0).toLocaleUpperCase(locale) + l.slice(1))(
                  choiceLabel("directional_shadow_quality", p, locale),
                )}
              </button>
            ))}
            <button
              type="button"
              className="button text small"
              disabled={disabled}
              onClick={() => applyPreset("default")}
              data-testid="gs-preset-default"
            >
              {t("gsDefault")}
            </button>
          </div>
          <p className="muted-note">{t("gsPresetNote")}</p>
          {presetMsg && (
            <div className="inline-result ok" data-testid="gs-preset-result">
              {presetMsg}
            </div>
          )}
          <input
            className="text-input gs-adv-search"
            type="search"
            placeholder={t("gsAdvSearch")}
            value={advQuery}
            onChange={(e) => setAdvQuery(e.target.value)}
            data-testid="gs-adv-search"
          />
          <div
            className="gs-subtabs"
            role="radiogroup"
            aria-label={t("gsUntested")}
          >
            {[
              { id: "all" as const, label: "gsAdvAll" as StringKey },
              ...ADV_CATS,
            ].map((c) => {
              const defs = (
                c.id === "all"
                  ? advancedAll
                  : advancedAll.filter((d) => advCat(d.key) === c.id)
              ).filter(advMatches);
              const n = defs.filter(isDirty).length;
              return (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={adv === c.id}
                  className={`gs-chip${adv === c.id ? " active" : ""}`}
                  onClick={() => setAdv(c.id)}
                  data-testid={`gs-adv-${c.id}`}
                >
                  {t(c.label)} <span className="gs-chip-n">{defs.length}</span>
                  {n > 0 && <b className="gs-count">{n}</b>}
                </button>
              );
            })}
          </div>
          <div className="gs-list">
            {advancedAll
              .filter(
                (d) =>
                  (adv === "all" || advCat(d.key) === adv) && advMatches(d),
              )
              .map(row)}
          </div>
          {advancedAll.filter(
            (d) => (adv === "all" || advCat(d.key) === adv) && advMatches(d),
          ).length === 0 && (
            <div className="muted-note gs-empty" data-testid="gs-adv-no-match">
              {t("gsNoMatch")}
            </div>
          )}
        </article>
      )}

      {changed.length > 0 && (
        <div
          className="gs-savebar"
          role="region"
          aria-label={t("gsUnsaved", { n: changed.length })}
          data-testid="gs-savebar"
        >
          <span>{t("gsUnsaved", { n: changed.length })}</span>
          <div className="button-row">
            <button
              className="button secondary"
              disabled={busy}
              onClick={() => setDraft({})}
              data-testid="gs-discard"
            >
              {t("gsDiscard")}
            </button>
            <button
              className="button primary"
              disabled={disabled}
              onClick={() => void save()}
              data-testid="gs-save"
            >
              {t("gsSave")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Aba Opções do LARP: o options.ini (taxa de quadros, orçamento de streaming, versão do FSR). */
function LarpOptionsTab() {
  const { t } = useApp();
  const larp = useLarpInfo();
  const info = larp.info;
  if (!info) return null;
  if (!info.ok || Object.keys(info.options).length === 0)
    return (
      <article className="settings-card">
        <h2>{t("optionsSection")}</h2>
        <p className="muted-note" data-testid="larp-options-missing">
          {t("larpNotConfigured")}
        </p>
      </article>
    );
  return <LarpOptionsCard options={info.options} onSaved={larp.setInfo} />;
}
