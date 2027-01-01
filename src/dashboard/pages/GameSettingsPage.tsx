import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { type BogdyLaunchOptions, type ClancyLaunchOptions, type GameSettingsInfo, type VodkaLaunchOptions } from "../../../shared/types";
import type { LarpSettingDef } from "../../../shared/larp/catalog";
import {
  currentKey,
  isAdvanced,
  keyInPort,
  qualityKeysFor,
  settingsByKeyFor,
  settingsFor,
} from "../../../shared/larp/port-settings";
import { coreVersion } from "../../../shared/versions";
import { api, errorMessage } from "../../api";
import {
  choiceLabel,
  settingAbout,
  settingLabel,
} from "../../i18n/larpSettings";
import { type StringKey } from "../../i18n";
import { remapContext, VC_SETTINGS_DICTS, type PadContext } from "../../i18n/locales/vc-settings";
import { VC_DLSS_PRESETS, VC_GAME_LANGUAGES, VC_INT8_MODES, VC_LANGUAGE_NAMES, VC_RR_PRESETS } from "../../../shared/vodka/launch";
import { useApp } from "../../state/AppContext";
import { useGameStatus } from "../../state/useGame";
import { RecommendedSetup } from "../../components/RecommendedSetup";
import { SettingsTransfer } from "../../components/SettingsTransfer";
import { SettingControl } from "../../components/SettingControl";
import { SelfManaged } from "../../components/SelfManaged";
import { LarpOptionsCard } from "../../components/LarpOptionsCard";
import { useLarpInfo } from "../../state/useGame";
import { useUnsavedGuard } from "../../state/unsaved";
import { askConfirm } from "../../components/ConfirmDialog";

type TabId =
  | "recommended"
  | "screen"
  | "graphics"
  | "interface"
  | "pad"
  | "system"
  | "larp"
  | "advanced"
  | "files";

/**
 * Abas: o que é da tela, o que é dos gráficos, e o resto separado, em vez de uma página só para rolar. Cada port
 * mostra só as opções que ele tem (settingsFor); o que não estiver listado aqui cai em Sistema.
 */
const TAB_KEYS: Partial<Record<TabId, string[]>> = {
  screen: [
    "picture_mode",
    "resolution",
    "display_mode",
    "borderless",
    "ultrawide",
    "frame_rate",
    "background_fps",
    "frame_pacing",
    "vsync",
    "sync_interval",
    "scaling_mode",
    "gamma",
    "exposure",
    "hdr",
    "hdr_paper_white",
    "hdr_peak_nits",
  ],
  graphics: [
    "upscaler",
    "upscaler_mode",
    "upscaler_sharpening",
    "upscaler_sharpener",
    "fsr_version",
    "fsr_hudless",
    "dlss_preset",
    "ray_reconstruction",
    "dlss_rr",
    "title_denoisers",
    "neural_rendering",
    "neural_rendering_scale",
    "shadow_smoothing",
    "frame_generation",
    "frame_generator",
    "reflex",
    "reflex_warp",
    "frame_warp",
    "frame_warp_reach",
    "anti_lag",
    "antilag2",
    "antilag2_max_fps",
    "fps_mode",
    "ray_tracing",
    "host_ray_tracing",
    "rt_ultra",
    "vram_limit",
    "low_memory",
    "prewarm_tier",
    "anisotropy",
    "texture_detail",
    "taa",
    "motion_blur",
    "motion_blur_limit",
    "motion_blur_scale",
    "depth_of_field",
    "vignette",
    "aim_vignette",
    "dark_edges",
    "heat_haze",
    "film_grain",
    "lens_flares",
    "draw_scale",
    "crowd_density",
    "traffic_density",
  ],
  interface: [
    "language",
    "hud_placement",
    "hud_scale",
    "panel_scale",
    "perf_overlay",
    "panel_position",
    "overlay_opacity",
    "menu_key",
    "panel_key",
    "prompts",
    "first_person",
    "first_person_key",
    "first_person_fov",
    "fov_third_on_foot",
    "fov_third_vehicle",
    "fov_first_on_foot",
    "fov_first_vehicle",
    "rain_fix",
    "weather_fix",
    "discord_presence",
    "skip_intro",
  ],
  // O VIctory Bogdy e o Vodka Continued guardam o controle no settings.ini; nos outros ports a aba não aparece.
  // As opções controller_* (Vodka Continued) entram por prefixo, em grupos (PAD_GROUPS).
  pad: [
    "ds_triggers",
    "ds_strength_left",
    "ds_strength_right",
    "ds_haptics",
    "ds_lightbar",
    ...["a", "b", "x", "y", "lb", "rb", "ls", "rs", "view", "menu", "up", "down", "left", "right"].map((b) => `pad_${b}`),
  ],
  system: ["nvapi_cvv", "keep_graphics_pipelines"],
};

const TABS: { id: TabId; label: StringKey }[] = [
  { id: "recommended", label: "gsTabRecommended" },
  { id: "screen", label: "gsTabScreen" },
  { id: "graphics", label: "gsTabGraphics" },
  { id: "interface", label: "gsTabInterface" },
  { id: "pad", label: "controls" },
  { id: "system", label: "gsTabSystem" },
  { id: "larp", label: "gsTabLarp" },
  { id: "advanced", label: "gsTabAdvanced" },
  { id: "files", label: "gsTabFiles" },
];

/** Grupos da aba Controles no Vodka Continued: são mais de cem opções, quase todas de troca de botão. */
type PadGroup = "main" | "touch" | PadContext;
const PAD_GROUPS: PadGroup[] = ["main", "touch", "foot", "drive", "boat", "fly", "drone"];
const padGroup = (key: string): PadGroup =>
  remapContext(key) ?? (/^controller_(touchpad|swipe|edge)/.test(key) ? "touch" : "main");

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
  ADV_RULES.find(([, re]) => re.test(currentKey(key)))?.[0] ?? "other";
/** Presets das Opções avançadas: valem para as de qualidade (Baixo/Médio/Alto/Ultra) que o jogo lê. */
type Preset = "low" | "medium" | "high" | "ultra" | "default";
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
  pad: "M7 8h10a4 4 0 0 1 4 4v2a3 3 0 0 1-5.4 1.8L15 15H9l-.6.8A3 3 0 0 1 3 14v-2a4 4 0 0 1 4-4zM8 10v3M6.5 11.5h3M15.5 11.5h0M17.5 11.5h0",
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

/** Rótulos do VSync (sync_interval): 1 = todo refresh do monitor, 2/3/4 = a cada 2/3/4. */
const VSYNC_LABELS: Record<string, StringKey> = {
  "1": "vsyncOn",
  "2": "vsync2",
  "3": "vsync3",
  "4": "vsync4",
};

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
  const [openTab, setTabState] = useState<TabId>(lastTab);
  const [adv, setAdv] = useState<AdvCat | "all">("all");
  const [pad, setPad] = useState<PadGroup>("main");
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

  if (info?.port === "cnf")
    return (
      <div data-testid="game-settings-page">
        <SelfManaged port="cnf" what="selfSettings" />
      </div>
    );

  const port = info?.port ?? "larpcity";
  const catalog = settingsFor(port);
  const catalogByKey = settingsByKeyFor(port);
  const inTabs = new Set(Object.values(TAB_KEYS).flat());
  const extraSystem = catalog.filter(
    (s) =>
      !isAdvanced(s) &&
      !inTabs.has(s.key) &&
      !s.key.startsWith("controller_") &&
      s.key !== "pipeline_cache_dir",
  );
  const defsOf = (id: TabId): LarpSettingDef[] => {
    if (id === "advanced")
      return catalog.filter(isAdvanced);
    const keys = TAB_KEYS[id];
    if (!keys) return [];
    const defs = keys.map((k) => catalogByKey[k]).filter(Boolean);
    if (id === "pad") return [...defs, ...catalog.filter((s) => s.key.startsWith("controller_"))];
    return id === "system" ? [...defs, ...extraSystem] : defs;
  };
  const padGrouped = !!catalogByKey.controller_remap_cross;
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
  const tabs = TABS.filter((tb) => tb.id !== "pad" || defsOf("pad").length > 0);
  // Na troca de port, a aba lembrada pode não existir mais.
  const tab = tabs.some((tb) => tb.id === openTab) ? openTab : "screen";
  const results = tabs.map((tb) => ({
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
      for (const k of qualityKeysFor(port))
        next[k] = currentKey(k) === "rt_local_shadows" ? RT_LOCAL_CAP : p;
      for (const k of RT_TOGGLES.map((k) => keyInPort(k, port)).filter((k) => catalogByKey[k]))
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
    const isVsync = def.key === "sync_interval";
    const label = isVsync ? t("vsyncTitle") : settingLabel(def.key, locale);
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
          <small>{isVsync ? t("vsyncHint") : settingAbout(def.key, locale)}</small>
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
            choiceLabel={(c) => (isVsync ? t(VSYNC_LABELS[c] ?? "vsyncOn") : choiceLabel(def.key, c, locale))}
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

      <div className="tabs-side">
      {!filtering && (
        <nav
          className="gs-tabs"
          role="tablist"
          aria-label={t("gsJump")}
          data-testid="gs-tabs"
        >
          {tabs.map((tb) => {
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

      <div className="tabs-main">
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
          tab === "pad" ||
          tab === "system") && (
          <article className="settings-card" data-testid={`gs-panel-${tab}`}>
            {tab === "pad" && padGrouped && (
              <div className="gs-subtabs" role="radiogroup" aria-label={t("controls")}>
                {PAD_GROUPS.map((g) => {
                  const defs = defsOf("pad").filter((d) => padGroup(d.key) === g);
                  const n = defs.filter(isDirty).length;
                  return (
                    <button
                      key={g}
                      type="button"
                      role="radio"
                      aria-checked={pad === g}
                      className={`gs-chip${pad === g ? " active" : ""}`}
                      onClick={() => setPad(g)}
                      data-testid={`gs-pad-${g}`}
                    >
                      {g === "main" ? "DualSense" : g === "touch" ? "Touchpad / Edge" : VC_SETTINGS_DICTS[locale].contexts[g]}{" "}
                      <span className="gs-chip-n">{defs.length}</span>
                      {n > 0 && <b className="gs-count">{n}</b>}
                    </button>
                  );
                })}
              </div>
            )}
            <div className="gs-list">
              {defsOf(tab)
                .filter((d) => tab !== "pad" || !padGrouped || padGroup(d.key) === pad)
                .map(row)}
            </div>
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

      </div>
      </div>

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
  const port = info.build?.port ?? "larpcity";
  const vodka = port === "vodka" || port === "vodka-rdna";
  // Clancy: as opções ficam no launcher.ini (as do Clancy Launcher), não num options.ini.
  if (port === "clancy") return info.ok ? <ClancyLaunchCard /> : null;
  // VIctory Bogdy (vicestation-bogdy.json) LARP More Better (lmb.toml), Suspect e Tequila: as mesmas opções; as de Radeon só no primeiro.
  if (port === "bogdy" || port === "lmb" || port === "suspect" || port === "tequila" || port === "mandy" || port === "darner") return info.ok ? <BogdyLaunchCard bogdy={port === "bogdy"} deluxe={info.build?.mode === "native"} /> : null;
  return (
    <>
      {!info.ok || Object.keys(info.options).length === 0 ? (
        <article className="settings-card">
          <h2>{t("optionsSection")}</h2>
          <p className="muted-note" data-testid="larp-options-missing">
            {t("larpNotConfigured")}
          </p>
        </article>
      ) : (
        <LarpOptionsCard options={info.options} onSaved={larp.setInfo} />
      )}
      {vodka && <VodkaLaunchCard nvidia={port === "vodka"} />}
    </>
  );
}

/** Orçamentos de streaming que o Clancy e o VIctory Bogdy aceitam (--stream-budget, 2000 a 16000 MB). */
const STREAM_BUDGETS = [2000, 3000, 4000, 6000, 8000, 10000, 12000, 16000];

/**
 * Opções de abertura do Clancy (launcher.ini, as mesmas chaves e padrões do Clancy Launcher), no lugar da tela
 * dele: o VIceStation grava no mesmo arquivo e as aplica ao abrir o clancy.exe. Perfil (Series X/S), pular a
 * intro e as edições compradas ficam onde já estão (Meu jogo e Configurações) e valem para o Clancy também.
 */
function ClancyLaunchCard() {
  const { t, settings } = useApp();
  const [opts, setOpts] = useState<ClancyLaunchOptions | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const refresh = useCallback(async () => {
    try {
      const r = await api.getClancyLaunch();
      if (r.ok && r.data) setOpts(r.data);
      else if (!r.ok) setMsg({ ok: false, text: r.error ?? "" });
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh, settings.larpDir]);

  async function save(patch: Partial<ClancyLaunchOptions>) {
    setBusy(true);
    setMsg(null);
    setOpts((o) => (o ? { ...o, ...patch } : o));
    try {
      const r = await api.setClancyLaunch(patch);
      if (r.ok && r.data) {
        setOpts(r.data);
        setMsg({ ok: true, text: t("ctlSaved") });
      } else {
        setMsg({ ok: false, text: r.error ?? "" });
        void refresh();
      }
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
      void refresh();
    } finally {
      setBusy(false);
    }
  }

  if (!opts) return msg ? <div className="inline-result error">{msg.text}</div> : null;
  type Flag = "screenSize" | "weatherFix" | "rtOmm" | "priority" | "mmcss" | "mods" | "evenPacing" | "pipelinesAll" | "metrics";
  const flag = (key: Flag, label: StringKey, hint: StringKey) => (
    <label className="check-row" key={key}>
      <input type="checkbox" checked={opts[key]} disabled={busy} onChange={(e) => void save({ [key]: e.target.checked })} data-testid={`cl-${key}`} />
      <span>
        <strong>{t(label)}</strong>
        <small>{t(hint)}</small>
      </span>
    </label>
  );
  const row = (title: string, hint: string, control: ReactNode) => (
    <div className="gs-row">
      <div className="gs-text">
        <strong>{title}</strong>
        {hint && <small>{hint}</small>}
      </div>
      {control}
    </div>
  );
  const sel = (value: string, choices: [string, string][], onChange: (v: string) => void, testId: string) => (
    <select value={value} disabled={busy} onChange={(e) => onChange(e.target.value)} data-testid={testId}>
      {choices.map(([v, l]) => (
        <option key={v} value={v}>{l}</option>
      ))}
    </select>
  );
  const budget = opts.streamBudget === null ? "default" : String(opts.streamBudget);
  const budgetChoices: [string, string][] = [["default", t("gsDefault")], ...STREAM_BUDGETS.map((b) => [String(b), `${b} MB`] as [string, string])];
  if (!budgetChoices.some(([v]) => v === budget)) budgetChoices.push([budget, `${budget} MB`]);

  return (
    <article className="settings-card" data-testid="clancy-launch-card">
      <h2>{t("clTitle")}</h2>
      <p className="muted-note">{t("clText")}</p>
      {msg && (
        <div className={`inline-result ${msg.ok ? "ok" : "error"}`} data-testid="cl-result">
          {msg.text}
        </div>
      )}

      <h3>{t("clSecDisplay")}</h3>
      <div className="gs-list">
        {row(t("clWindowMode"), t("clWindowModeHint"), sel(opts.windowMode, [["borderless", t("clBorderless")], ["fullscreen", t("clFullscreen")]], (v) => void save({ windowMode: v as ClancyLaunchOptions["windowMode"] }), "cl-windowMode"))}
        {row(t("clFsrVersion"), t("clFsrVersionHint"), sel(opts.fsrVersion, [["newest", t("clFsrNewest")], ["3.1", "FSR 3.1"]], (v) => void save({ fsrVersion: v as ClancyLaunchOptions["fsrVersion"] }), "cl-fsrVersion"))}
        {row(t("clStreamBudget"), t("clStreamBudgetHint"), sel(budget, budgetChoices, (v) => void save({ streamBudget: v === "default" ? null : Number(v) }), "cl-streamBudget"))}
        {row(t("clAudioLock"), t("clAudioLockHint"), sel(opts.audioLock, [["auto", t("clAuto")], ["on", t("ctlOn")], ["off", t("ctlOff")]], (v) => void save({ audioLock: v as ClancyLaunchOptions["audioLock"] }), "cl-audioLock"))}
      </div>
      {flag("screenSize", "clScreenSize", "clScreenSizeHint")}

      <h3>{t("clSecGame")}</h3>
      {flag("weatherFix", "clWeatherFix", "clWeatherFixHint")}
      {flag("rtOmm", "clRtOmm", "clRtOmmHint")}
      {flag("mods", "clMods", "clModsHint")}

      <h3>{t("clSecPerformance")}</h3>
      {flag("priority", "clPriority", "clPriorityHint")}
      {flag("mmcss", "clMmcss", "clMmcssHint")}
      {flag("evenPacing", "clEvenPacing", "clEvenPacingHint")}
      {flag("pipelinesAll", "clPipelinesAll", "clPipelinesAllHint")}
      {flag("metrics", "clMetrics", "clMetricsHint")}

      <h3>{t("clSecAdvanced")}</h3>
      <div className="gs-list">
        {row(
          t("clExtra"),
          t("clExtraHint"),
          <input
            className="text-input"
            type="text"
            defaultValue={opts.extra}
            key={opts.extra}
            disabled={busy}
            placeholder="CLANCY_NAME=value; ..."
            onBlur={(e) => {
              const v = e.target.value.trim();
              if (v !== opts.extra) void save({ extra: v });
            }}
            data-testid="cl-extra"
          />,
        )}
      </div>
    </article>
  );
}

/**
 * O que o launcher e os scripts do VIctory Bogdy decidem na abertura e não é ajuste do jogo. O resto (imagem,
 * upscaler, controle...) fica no settings.ini dele, nas outras abas.
 */
function BogdyLaunchCard({ bogdy, deluxe }: { bogdy: boolean; deluxe: boolean }) {
  const { t, settings } = useApp();
  const [opts, setOpts] = useState<BogdyLaunchOptions | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const refresh = useCallback(async () => {
    try {
      const r = await api.getBogdyLaunch();
      if (r.ok && r.data) setOpts(r.data);
      else if (!r.ok) setMsg({ ok: false, text: r.error ?? "" });
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh, settings.larpDir]);

  async function save(patch: Partial<BogdyLaunchOptions>) {
    setBusy(true);
    setMsg(null);
    setOpts((o) => (o ? { ...o, ...patch } : o));
    try {
      const r = await api.setBogdyLaunch(patch);
      if (r.ok && r.data) {
        setOpts(r.data);
        setMsg({ ok: true, text: t("ctlSaved") });
      } else {
        setMsg({ ok: false, text: r.error ?? "" });
        void refresh();
      }
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
      void refresh();
    } finally {
      setBusy(false);
    }
  }

  if (!opts) return msg ? <div className="inline-result error">{msg.text}</div> : null;
  const budgets = [...new Set([...STREAM_BUDGETS, ...(opts.streamBudget === null ? [] : [opts.streamBudget])])].sort((a, b) => a - b);
  const flag = (key: "mods" | "amdTuning", label: StringKey, hint: StringKey) => (
    <label className="check-row">
      <input type="checkbox" checked={opts[key]} disabled={busy} onChange={(e) => void save({ [key]: e.target.checked })} data-testid={`bg-${key}`} />
      <span>
        <strong>{t(label)}</strong>
        <small>{t(hint)}</small>
      </span>
    </label>
  );
  return (
    <article className="settings-card" data-testid="bogdy-launch-card">
      <h2>{t("bgTitle")}</h2>
      <p className="muted-note">{t("bgText")}</p>
      {msg && (
        <div className={`inline-result ${msg.ok ? "ok" : "error"}`} data-testid="bg-result">
          {msg.text}
        </div>
      )}
      {/* A DELUXE não lê o orçamento, os ajustes do motor antigo nem as variáveis extras. */}
      {!deluxe && <div className="gs-list">
        <div className="gs-row">
          <div className="gs-text">
            <strong>{t("clStreamBudget")}</strong>
            <small>{t("bgStreamBudgetHint")}</small>
          </div>
          <select value={opts.streamBudget ?? "default"} disabled={busy} onChange={(e) => void save({ streamBudget: e.target.value === "default" ? null : Number(e.target.value) })} data-testid="bg-streamBudget">
            <option value="default">{t("gsDefault")}</option>
            {budgets.map((b) => (
              <option key={b} value={b}>{`${b} MB`}</option>
            ))}
          </select>
        </div>
      </div>}
      {bogdy && !deluxe && flag("amdTuning", "bgAmdTuning", "bgAmdTuningHint")}
      {flag("mods", "clMods", "bgModsHint")}
      {bogdy && !deluxe && <div className="gs-list">
        <div className="gs-row">
          <div className="gs-text">
            <strong>{t("clExtra")}</strong>
            <small>{t("bgExtraHint")}</small>
          </div>
          <input
            className="text-input"
            type="text"
            defaultValue={opts.extra}
            key={opts.extra}
            disabled={busy}
            placeholder="BOGDY_NAME=value; ..."
            onBlur={(e) => {
              const v = e.target.value.trim();
              if (v !== opts.extra) void save({ extra: v });
            }}
            data-testid="bg-extra"
          />
        </div>
      </div>}
    </article>
  );
}

/**
 * Opções de abertura do launcher do VODKA (launcher-config.json › launch + paths), no lugar da
 * tela de configurações dele: o VIceStation lê, mostra e aplica todas na abertura direta —
 * inclusive clima dinâmico (weatherFix), VSync, tearing, DualSense e as edições compradas.
 */
function VodkaLaunchCard({ nvidia }: { nvidia: boolean }) {
  const { t, settings, update, setSettings, locale } = useApp();
  const [opts, setOpts] = useState<VodkaLaunchOptions | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const refresh = useCallback(async () => {
    try {
      const r = await api.getVodkaLaunch();
      if (r.ok && r.data) setOpts(r.data);
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh, settings.larpDir]);

  async function save(patch: Partial<VodkaLaunchOptions>, okText?: string) {
    setBusy(true);
    setMsg(null);
    setOpts((o) => (o ? { ...o, ...patch } : o));
    try {
      const r = await api.setVodkaLaunch(patch);
      if (r.ok && r.data) {
        setOpts(r.data);
        setMsg({ ok: true, text: okText ?? t("ctlSaved") });
      } else {
        setMsg({ ok: false, text: r.error ?? "" });
        void refresh();
      }
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
      void refresh();
    } finally {
      setBusy(false);
    }
  }

  async function toggleVsync(on: boolean) {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api.setGameSettings({ sync_interval: on ? "1" : "default" });
      if (!r.ok) throw new Error(r.error ?? "");
      await refresh();
      setMsg({ ok: true, text: t("ctlSaved") });
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }

  async function toggleEdition(pack: "ultimate" | "vintage", value: boolean) {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api.setEditions({ [pack]: value });
      if (!r.ok || !r.data) throw new Error(r.error ?? "");
      setSettings(r.data.settings);
      setOpts(r.data.state ? { ...(opts ?? ({} as VodkaLaunchOptions)), ultimateEdition: r.data.settings.editionUltimate, viceCityPack: r.data.settings.editionVintage } : opts);
      setMsg({ ok: true, text: t("edSaved") });
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }

  if (!opts) return null;
  const disabled = busy;
  // O que só o Vodka Continued entende não aparece numa pasta do VODKA antigo.
  const vc = opts.continued;
  const plain = (list: readonly string[]) => list.map((c) => [c, c === "default" ? t("gsDefault") : c === "auto" ? t("ctlAuto") : c === "off" ? t("ctlOff") : c] as [string, string]);
  const row = (title: string, hint: string, control: ReactNode) => (
    <div className="gs-row">
      <div className="gs-text">
        <strong>{title}</strong>
        {hint && <small>{hint}</small>}
      </div>
      {control}
    </div>
  );
  const check = (label: StringKey, checked: boolean, onChange: (v: boolean) => void, testId?: string, hint?: StringKey) => (
    <label className="check-row">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} data-testid={testId} />
      <span>
        <strong>{t(label)}</strong>
        {hint && <small>{t(hint)}</small>}
      </span>
    </label>
  );
  const sel = (value: string, choices: [string, string][], onChange: (v: string) => void, testId?: string) => (
    <select value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} data-testid={testId}>
      {choices.map(([v, l]) => (
        <option key={v} value={v}>{l}</option>
      ))}
    </select>
  );
  const numField = (testId: string, value: number | null, apply: (v: number | null) => void) => (
    <input
      className="text-input"
      type="text"
      inputMode="decimal"
      defaultValue={value ?? ""}
      disabled={disabled}
      data-testid={testId}
      onBlur={(e) => {
        const raw = e.target.value.trim();
        if (raw === "") return apply(null);
        const n = Number(raw.replace(",", "."));
        if (Number.isFinite(n)) apply(n);
        else e.target.value = String(value ?? "");
      }}
    />
  );
  const pathField = (field: "modsDir" | "shaderReplace" | "mfgUnlocker", value: string) => (
    <input
      className="text-input"
      type="text"
      defaultValue={value}
      disabled={disabled}
      placeholder={field === "mfgUnlocker" ? "…\\mfg\\MFGUnlocker.dll" : ""}
      onBlur={(e) => {
        const v = e.target.value.trim();
        if (v !== value) void save({ [field]: v } as Partial<VodkaLaunchOptions>);
      }}
      data-testid={`vl-${field}`}
    />
  );
  const resChoices: [string, string][] = [
    ["default", t("gsDefault")],
    ...(settingsByKeyFor("vodka").resolution?.choices.map((c) => [c, c] as [string, string]) ?? []),
  ];
  if (opts.resolution && !resChoices.some(([v]) => v === opts.resolution)) resChoices.push([opts.resolution, opts.resolution]);

  return (
    <article className="settings-card" data-testid="vodka-launch-card">
      <h2>{t("vlTitle")}</h2>
      <p className="muted-note">{t("vlText")}</p>
      {!vc && <div className="inline-result error" data-testid="vl-old">{t("vlOldText")}</div>}
      {msg && (
        <div className={`inline-result ${msg.ok ? "ok" : "error"}`} data-testid="vl-result">
          {msg.text}
        </div>
      )}

      <h3>{t("vlSecLaunch")}</h3>
      <div className="gs-list">
        {row(t("profileLabel"), "", sel(settings.profile ?? opts.console, [["series-x", t("seriesX")], ["series-s", t("seriesS")]], (v) => { void save({ console: v }); void update({ profile: v as "series-x" | "series-s" }); }, "vl-console"))}
        {row(settingLabel("resolution", locale), "", sel(opts.resolution || "default", resChoices, (v) => void save({ resolution: v }), "vl-resolution"))}
        {row(t("vsyncTitle"), t("vsyncHint"), <input type="checkbox" checked={opts.vsync} disabled={disabled} onChange={(e) => void toggleVsync(e.target.checked)} data-testid="vl-vsync" />)}
        {check("skipIntroLabel", opts.skipIntro, (v) => { void save({ skipIntro: v }); void update({ skipIntro: v }); })}
      </div>

      <h3>{t("vlSecEditions")}</h3>
      <label className="check-row">
        <input type="checkbox" checked={settings.editionUltimate} disabled={disabled} onChange={(e) => void toggleEdition("ultimate", e.target.checked)} data-testid="vl-edition-ultimate" />
        <span><strong>{t("edUltimate")}</strong><small>{t("edUltimateHint")}</small></span>
      </label>
      <label className="check-row">
        <input type="checkbox" checked={settings.editionVintage} disabled={disabled} onChange={(e) => void toggleEdition("vintage", e.target.checked)} data-testid="vl-edition-vintage" />
        <span><strong>{t("edVintage")}</strong><small>{t("edVintageHint")}</small></span>
      </label>
      <p className="muted-note">{t("edOnlyOwned")}</p>

      <h3>{t("vlSecPerf")}</h3>
      <div className="gs-list">
        {vc && row(t("vlRenderer"), t("vlRendererHint"), sel(opts.renderer, [["normal", t("modeLegacy")], ["native", t("modeNative")]], (v) => void save({ renderer: v }), "vl-renderer"))}
        {vc && nvidia && opts.renderer !== "native" && check("vlPathTracing", opts.pathTracing, (v) => void save({ pathTracing: v }), "vl-pt", "vlPathTracingHint")}
        {check("vlWeather", opts.weatherFix, (v) => void save({ weatherFix: v }), "vl-weather")}
        {vc && check("vlRainFix", opts.rainFix, (v) => void save({ rainFix: v }), "vl-rain")}
        {vc && check("vlResizableBar", opts.resizableBar, (v) => void save({ resizableBar: v }), "vl-rebar", "vlResizableBarHint")}
        {vc && check("vlLetterbox", opts.noLetterbox, (v) => void save({ noLetterbox: v }), "vl-letterbox")}
        {vc && check("vlSteadySound", opts.steadierSound, (v) => void save({ steadierSound: v }), "vl-sound", "vlSteadySoundHint")}
        {check("vlTearing", opts.allowTearing, (v) => void save({ allowTearing: v }), "vl-tearing")}
        {check("vlAsyncCompute", opts.asyncCompute, (v) => void save({ asyncCompute: v }), "vl-async")}
        {!vc && check("vlPerfOverlay", opts.perfOverlay, (v) => void save({ perfOverlay: v }))}
        {check("vlHideBanner", opts.hidePipelineBanner, (v) => void save({ hidePipelineBanner: v }))}
        {check("vlLazy", opts.lazyPipelines, (v) => void save({ lazyPipelines: v }))}
        {check("vlUltrawide", opts.ultrawide, (v) => void save({ ultrawide: v }))}
        {check("vlGpuDiag", opts.gpuCrashDiagnostics, (v) => void save({ gpuCrashDiagnostics: v }))}
        {row(t("vlCardBudget"), "", numField("vl-card-budget", opts.cardBudget, (v) => void save({ cardBudget: v })))}
        {row(t("vlKeptMips"), "", numField("vl-kept-mips", opts.keptMipsMb, (v) => void save({ keptMipsMb: v })))}
        {row(t("vlDstorage"), "", numField("vl-dstorage", opts.dstorageCacheGb, (v) => void save({ dstorageCacheGb: v })))}
        {row(t("vlMipBias"), "", numField("vl-mip-bias", opts.mipBias, (v) => void save({ mipBias: v })))}
        {row(t("vlSubrender"), "", numField("vl-subrender", opts.subrenderWorkers, (v) => void save({ subrenderWorkers: v ?? 0 })))}
      </div>

      <h3>{t("vlSecMods")}</h3>
      <div className="gs-list">
        {nvidia && row(t("vlDlssPreset"), "", sel(opts.dlssPreset, plain(VC_DLSS_PRESETS), (v) => void save({ dlssPreset: v }), "vl-dlss-preset"))}
        {vc && nvidia && row(t("vlRrPreset"), "", sel(opts.rrPreset, plain(VC_RR_PRESETS), (v) => void save({ rrPreset: v }), "vl-rr-preset"))}
        {nvidia && row(t("vlDlssInt8"), "", sel(opts.dlssInt8, plain(VC_INT8_MODES), (v) => void save({ dlssInt8: v }), "vl-int8"))}
        {row(t("vlPrepareMode"), "", sel(opts.prepareMode, [["full", "Full"], ["balanced", "Balanced"], ["fast", "Fast"]], (v) => void save({ prepareMode: v })))}
        {check("vlDisableMods", opts.disableNativeMods, (v) => void save({ disableNativeMods: v }))}
        {row(t("vlModsDir"), "", pathField("modsDir", opts.modsDir))}
        {row(t("vlShaderReplace"), "", pathField("shaderReplace", opts.shaderReplace))}
        {nvidia && check("vlMfgUnlocker", opts.useMfgUnlocker, (v) => void save({ useMfgUnlocker: v }))}
        {nvidia && row(t("vlMfgPath"), "", pathField("mfgUnlocker", opts.mfgUnlocker))}
      </div>

      <h3>{t("vlSecPad")}</h3>
      <div className="gs-list">
        {row(t("vlDsInput"), "", sel(opts.dsInput, [["auto", t("ctlAuto")], ["native", t("vlDsNative")], ["sdl", t("vlDsSdl")]], (v) => void save({ dsInput: v }), "vl-ds-input"))}
        {check("ctlDsTriggers", opts.dsTriggers, (v) => void save({ dsTriggers: v }))}
        {check("ctlDsHaptics", opts.dsHaptics, (v) => void save({ dsHaptics: v }))}
        {row(t("ctlDsStrength"), "", sel(opts.dsTriggerStrength, [["strong", t("ctlStrong")], ["medium", t("ctlMedium")], ["weak", t("ctlWeak")], ["off", t("ctlOff")]], (v) => void save({ dsTriggerStrength: v })))}
        {row(t("ctlDsLightbar"), "", sel(opts.dsLightbar, [["dynamic", t("ctlDynamic")], ["off", t("ctlOff")], ["blue", t("ctlBlue")], ["red", t("ctlRed")], ["amber", t("ctlAmber")], ["magenta", t("ctlMagenta")], ["white", t("ctlWhite")]], (v) => void save({ dsLightbar: v })))}
      </div>

      <h3>{t("vlSecAdvanced")}</h3>
      <div className="gs-list">
        {row(t("vlLanguage"), "", sel(opts.gameLanguage, VC_GAME_LANGUAGES.map((l) => [l, l === "auto" ? t("ctlAuto") : VC_LANGUAGE_NAMES[l]] as [string, string]), (v) => void save({ gameLanguage: v }), "vl-language"))}
        {check("vlAutoMinimize", opts.autoMinimize, (v) => void save({ autoMinimize: v }))}
        {vc && row(t("vlCustomEnv"), t("vlCustomEnvHint"), (
          <input
            key={opts.customEnv}
            className="text-input"
            type="text"
            defaultValue={opts.customEnv}
            disabled={disabled}
            onBlur={(e) => { if (e.target.value.trim() !== opts.customEnv) void save({ customEnv: e.target.value.trim() }); }}
            data-testid="vl-custom-env"
          />
        ))}
      </div>
    </article>
  );
}
