import { openReportDialog } from '../../components/ReportCard';
import { openRepo } from "../../components/StarCard";
import { isHybrid, primaryGpu } from "../../../shared/gpu";
import { useCallback, useEffect, useState } from "react";
import {
  APP_REPO,
  PALETTES,
  type Palette,
  type ThemeMode,
} from "../../../shared/types";
import { api, errorMessage } from "../../api";
import { HardwareGrid } from "../../components/HardwareGrid";
import { LanguageSelect } from "../../onboarding/Onboarding";
import { useApp } from "../../state/AppContext";
import type { StringKey } from "../../i18n";
import { askConfirm } from "../../components/ConfirmDialog";
import { ACH_SOUND_KEY } from "../../components/AchievementToast";
import { playNavSound } from "../../gamepad/sounds";

type SettingsTab = "look" | "play" | "pad" | "system" | "help";
const SETTINGS_TABS: {
  id: SettingsTab;
  label: StringKey;
  hint: StringKey;
  icon: string;
}[] = [
  {
    id: "look",
    label: "setTabLook",
    hint: "setTabLookHint",
    icon: "M12 3a9 9 0 1 0 0 18c1 0 1.6-.8 1.6-1.6 0-.5-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16a5 5 0 0 0 5-5c0-4.1-4-7.6-9-7.6zM7.5 12.5h0M9.5 8h0M14.5 8h0M17 11.5h0",
  },
  {
    id: "play",
    label: "setTabPlay",
    hint: "setTabPlayHint",
    icon: "M7 5l12 7-12 7z",
  },
  {
    id: "pad",
    label: "setTabPad",
    hint: "setTabPadHint",
    icon: "M6 9h12a4 4 0 0 1 3.9 4.8l-.6 2.9a2.3 2.3 0 0 1-4 1L15.5 16h-7l-1.8 1.7a2.3 2.3 0 0 1-4-1l-.6-2.9A4 4 0 0 1 6 9zM8 11.5v3M6.5 13h3M15.5 12.5h0M17.5 14h0",
  },
  {
    id: "system",
    label: "setTabSystem",
    hint: "setTabSystemHint",
    icon: "M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4",
  },
  {
    id: "help",
    label: "setTabHelp",
    hint: "setTabHelpHint",
    icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.2a2.6 2.6 0 0 1 5 1c0 1.8-2.5 2.2-2.5 3.8M12 17h0",
  },
];
// A última aba aberta continua aberta ao voltar para a página.
let lastSettingsTab: SettingsTab = "look";

export function SettingsPage({ onGuide }: { onGuide(): void }) {
  const { t, settings, update, setSettings, locale, info } = useApp();
  const [detecting, setDetecting] = useState(false);
  const [overlay, setOverlay] = useState<'testing' | 'shown' | 'exclusive' | 'failed' | null>(null);
  const [detectError, setDetectError] = useState("");
  const [logs, setLogs] = useState<string | null>(null);
  const [tab, setTabState] = useState<SettingsTab>(lastSettingsTab);
  const setTab = (id: SettingsTab) => {
    lastSettingsTab = id;
    setTabState(id);
  };
  const current = SETTINGS_TABS.find((x) => x.id === tab)!;

  const refreshLogs = useCallback(() => {
    void api
      .readLogTail(80)
      .then(setLogs)
      .catch((e) => setLogs(errorMessage(e)));
  }, []);
  useEffect(refreshLogs, [refreshLogs]);

  async function redetect() {
    setDetecting(true);
    setDetectError("");
    try {
      const r = await api.detectSystem();
      if (r.ok && r.data) await update({ systemInfo: r.data });
      else setDetectError(r.error ?? t("detectFailed"));
    } catch (e) {
      setDetectError(errorMessage(e));
    } finally {
      setDetecting(false);
      refreshLogs();
    }
  }

  async function redoOnboarding() {
    if (!(await askConfirm(t("redoConfirm")))) return;
    setSettings(await api.resetOnboarding());
  }

  const paletteInfo: Record<
    Palette,
    { name: string; desc: StringKey; swatch: string }
  > = {
    graphite: {
      name: t("paletteGraphite"),
      desc: "paletteGraphiteDesc",
      swatch: "linear-gradient(135deg, #3a3a3a, #9a9a9a)",
    },
    "vice-city": {
      name: "Vice City",
      desc: "paletteViceDesc",
      swatch: "linear-gradient(135deg, #ff4fa3, #7b3fe4 55%, #22d3ee)",
    },
    sunset: {
      name: "Sunset",
      desc: "paletteSunsetDesc",
      swatch: "linear-gradient(135deg, #ffc15e, #ff8a3d 40%, #d04ad8)",
    },
    leonida: {
      name: "Leonida",
      desc: "paletteLeonidaDesc",
      swatch: "linear-gradient(135deg, #2cc5b0, #7fd8c8 50%, #f2b54a)",
    },
    xbox: {
      name: "XBOX",
      desc: "paletteXboxDesc",
      swatch: "linear-gradient(135deg, #0e0e0e, #107c10 55%, #9bf00b)",
    },
    gold: {
      name: "Gold",
      desc: "paletteGoldDesc",
      swatch:
        "linear-gradient(135deg, #0d0b07, #8a6a1f 40%, #f5d27a 70%, #fff1c4)",
    },
  };

  const themes: { id: ThemeMode; label: "light" | "dark" | "system" }[] = [
    { id: "light", label: "light" },
    { id: "dark", label: "dark" },
    { id: "system", label: "system" },
  ];

  return (
    <div data-testid="settings-page" data-tab={tab}>
      <nav
        className="gs-tabs set-tabs"
        role="tablist"
        aria-label={t("settings")}
        data-testid="settings-tabs"
      >
        {SETTINGS_TABS.map((x) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={tab === x.id}
            className={`gs-tab${tab === x.id ? " active" : ""}`}
            onClick={() => setTab(x.id)}
            data-testid={`settings-tab-${x.id}`}
          >
            <svg className="gs-tab-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d={x.icon} />
            </svg>
            <span>{t(x.label)}</span>
          </button>
        ))}
      </nav>
      <p className="set-tab-hint" data-testid="settings-tab-hint">
        {t(current.hint)}
      </p>

      {tab === "look" && (
        <>
          <article className="settings-card">
            <h2>{t("theme")}</h2>
            <p>
              {info.material === "mica" ? t("themeText") : t("themeNoMica")}
            </p>
            <div
              className="theme-options"
              role="radiogroup"
              aria-label={t("theme")}
            >
              {themes.map((th) => (
                <button
                  key={th.id}
                  role="radio"
                  aria-checked={settings.themeMode === th.id}
                  className={`button secondary${settings.themeMode === th.id ? " selected" : ""}`}
                  data-theme-choice={th.id}
                  onClick={() => void update({ themeMode: th.id })}
                >
                  {t(th.label)}
                </button>
              ))}
            </div>
            <h3 className="palette-title">{t("navPlaceTitle")}</h3>
            <div className="theme-options" role="radiogroup" aria-label={t("navPlaceTitle")} data-testid="nav-place">
              {(["top", "side"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={settings.navPlace === p}
                  className={`button secondary nav-place${settings.navPlace === p ? " selected" : ""}`}
                  data-testid={`nav-place-${p}`}
                  onClick={() => void update({ navPlace: p })}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="3" y="4" width="18" height="16" rx="2.5" />
                    <path d={p === "top" ? "M3 9h18" : "M9 4v16"} />
                  </svg>
                  {t(p === "top" ? "navPlaceTop" : "navPlaceSide")}
                </button>
              ))}
            </div>
            {settings.navPlace === "top" && (
              <label className="check-row">
                <input type="checkbox" checked={settings.navAutoHide} onChange={(e) => void update({ navAutoHide: e.target.checked })} data-testid="nav-autohide" />
                <span>
                  <strong>{t("navAutoHide")}</strong>
                  <small>{t("navAutoHideHint")}</small>
                </span>
              </label>
            )}
            <h3 className="palette-title">{t("paletteTitle")}</h3>
            <div
              className="palette-options"
              role="radiogroup"
              aria-label={t("paletteTitle")}
            >
              {PALETTES.map((p) => (
                <button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={settings.palette === p}
                  className={`palette-option${settings.palette === p ? " selected" : ""}`}
                  onClick={() => void update({ palette: p })}
                  data-palette-choice={p}
                >
                  <span
                    className="palette-swatch"
                    style={{ background: paletteInfo[p].swatch }}
                    aria-hidden="true"
                  />
                  <strong>{paletteInfo[p].name}</strong>
                  <small>{t(paletteInfo[p].desc)}</small>
                </button>
              ))}
            </div>
          </article>

          <article className="settings-card">
            <h2>{t("languageLabel")}</h2>
            <LanguageSelect
              id="settings-language"
              value={locale}
              onChange={(l) =>
                void update({ language: l, languageChosen: true })
              }
            />
          </article>

          <SoundsCard />
        </>
      )}

      {tab === "system" && (
        <article className="settings-card">
          <h2>{t("systemSection")}</h2>
          {settings.systemInfo ? (
            <>
              <p className="muted-note">
                {t("detectedAt", {
                  date: new Date(
                    settings.systemInfo.detectedAt ?? Date.now(),
                  ).toLocaleString(locale),
                })}
              </p>
              <HardwareGrid info={settings.systemInfo} detailed />
            </>
          ) : (
            <p>{t("notDetected")}</p>
          )}
          {detectError && (
            <div className="inline-result error">{detectError}</div>
          )}
          <div className="button-row">
            <button
              className="button secondary"
              onClick={() => void redetect()}
              disabled={detecting}
            >
              {detecting ? t("detecting") : t("redetect")}
            </button>
          </div>
        </article>
      )}

      {tab === "play" && (
        <article className="settings-card">
          <h2>{t("setPlayTitle")}</h2>
          <label className="check-row">
            <input
              type="checkbox"
              checked={settings.minimizeOnLaunch}
              onChange={(e) =>
                void update({ minimizeOnLaunch: e.target.checked })
              }
              data-testid="minimize-on-launch"
            />
            <span>
              <strong>{t("minimizeOnLaunch")}</strong>
              <small>{t("minimizeOnLaunchHint")}</small>
            </span>
          </label>
          {(
            [
              ["hideUpdateNotices", "noticeUpdates", "noticeUpdatesHint"],
              ["hidePortNotices", "noticePorts", "noticePortsHint"],
            ] as const
          ).map(([key, label, hint]) => (
            <label key={key} className="check-row">
              <input
                type="checkbox"
                checked={!settings[key]}
                onChange={(e) => void update({ [key]: !e.target.checked })}
                data-testid={label}
              />
              <span>
                <strong>{t(label)}</strong>
                <small>{t(hint)}</small>
              </span>
            </label>
          ))}
          <label className="check-row">
            <input
              type="checkbox"
              checked={settings.compatLaunch}
              onChange={(e) => void update({ compatLaunch: e.target.checked })}
              data-testid="compat-launch"
            />
            <span>
              <strong>{t("compatLaunch")}</strong>
              <small>{t("compatLaunchHint")}</small>
            </span>
          </label>
          <label className="check-row">
            <input
              type="checkbox"
              checked={settings.gameOnAppMonitor}
              onChange={(e) =>
                void update({ gameOnAppMonitor: e.target.checked })
              }
              data-testid="game-on-app-monitor"
            />
            <span>
              <strong>{t("gameOnAppMonitor")}</strong>
              <small>{t("gameOnAppMonitorHint")}</small>
            </span>
          </label>
          <label className="check-row">
            <input
              type="checkbox"
              checked={settings.discordPresence}
              onChange={(e) =>
                void update({ discordPresence: e.target.checked })
              }
              data-testid="discord-presence"
            />
            <span>
              <strong>{t("discordPresence")}</strong>
              <small>{t("discordPresenceHint")}</small>
            </span>
          </label>
          <label className="check-row">
            <input
              type="checkbox"
              checked={settings.achievementOverlay}
              onChange={(e) =>
                void update({ achievementOverlay: e.target.checked })
              }
              data-testid="achievement-overlay"
            />
            <span>
              <strong>{t("setAchOverlay")}</strong>
              <small>{t("setAchOverlayHint")}</small>
            </span>
          </label>
          {settings.achievementOverlay && (
            <div className="overlay-test">
              <button
                className="button secondary small"
                disabled={overlay === "testing"}
                data-testid="overlay-test"
                onClick={() => {
                  setOverlay("testing");
                  void api.testOverlay().then(setOverlay).catch(() => setOverlay("failed"));
                }}
              >
                {t("overlayTest")}
              </button>
              {overlay && (
                <span role="status" data-testid="overlay-test-result" data-result={overlay}>
                  {t(overlay === "testing" ? "overlayTesting" : overlay === "shown" ? "overlayShown" : overlay === "exclusive" ? "overlayExclusive" : "overlayFailed")}
                </span>
              )}
            </div>
          )}
          {isHybrid(settings.systemInfo?.gpuDetails) && (
            <label className="check-row">
              <input
                type="checkbox"
                checked={settings.preferDedicatedGpu}
                onChange={(e) =>
                  void update({ preferDedicatedGpu: e.target.checked })
                }
                data-testid="prefer-dedicated-gpu"
              />
              <span>
                <strong>
                  {t("preferDedicatedGpu", {
                    gpu:
                      primaryGpu(settings.systemInfo?.gpuDetails)?.name ?? "",
                  })}
                </strong>
                <small>{t("preferDedicatedGpuHint")}</small>
              </span>
            </label>
          )}
        </article>
      )}

      {tab === "pad" && (
        <article className="settings-card" data-testid="gamepad-card">
          <h2>{t("padSection")}</h2>
          <p className="muted-note">{t("padSectionText")}</p>
          <div className="check-list">
          <label className="check-row">
            <input
              type="checkbox"
              checked={settings.gamepadNav}
              onChange={(e) => void update({ gamepadNav: e.target.checked })}
              data-testid="gamepad-nav"
            />
            <span>
              <strong>{t("padNav")}</strong>
              <small>{t("padNavHint")}</small>
            </span>
          </label>
          <label className="check-row">
            <input
              type="checkbox"
              checked={settings.bigPictureIntro}
              onChange={(e) => void update({ bigPictureIntro: e.target.checked })}
              data-testid="big-intro"
            />
            <span>
              <strong>{t("bigIntro")}</strong>
              <small>{t("bigIntroHint")}</small>
            </span>
          </label>
          </div>
          <div className="button-row">
            <button
              className="button primary"
              onClick={() => void update({ bigPicture: true })}
              data-testid="big-enter"
            >
              {t("padHintBig")}
            </button>
          </div>
        </article>
      )}

      {tab === "help" && (
        <>
          <article className="settings-card">
            <h2>{t("onboardingSection")}</h2>
            <p>{t("onboardingText")}</p>
            <div className="button-row">
              <button
                className="button secondary"
                onClick={() => void redoOnboarding()}
                data-testid="redo-setup"
              >
                {t("redoSetup")}
              </button>
            </div>
          </article>

          <article className="settings-card">
            <h2>{t("logsSection")}</h2>
            <p>{t("logsText")}</p>
            <pre className="log-view" data-testid="log-view">
              {logs === null ? t("loading") : logs || t("emptyLogs")}
            </pre>
            <div className="button-row">
              <button className="button secondary" onClick={refreshLogs}>
                {t("refreshLogs")}
              </button>
              <button
                className="button secondary"
                onClick={() => void api.openLogFolder()}
              >
                {t("openLogs")}
              </button>
              <button className="button secondary" onClick={openReportDialog} data-testid="help-report">
                {t("rpTitle")}
              </button>
            </div>
          </article>

          <article className="settings-card">
            <h2>{t("aboutSection")}</h2>
            <p className="made-by" data-testid="made-by">
              {t("madeBy")}{" "}
              <button
                className="link-button"
                onClick={() =>
                  void api.openExternal(
                    `https://github.com/${APP_REPO.owner}/${APP_REPO.repo}`,
                  )
                }
              >
                Nicknrss
              </button>
            </p>
            <p className="muted-note">{t("madeByNote")}</p>
            <button className="button secondary small" onClick={onGuide} data-testid="guide-open">
              {t("guideOpen")}
            </button>
            <p>
              {t("versionLabel")}: {info.version}
            </p>
            <p className="path">
              {t("dataFolder")}: {info.userDataPath}
            </p>
            <button className="button secondary" onClick={openRepo} data-testid="about-star">
              ★ {t("starGo")}
            </button>
          </article>
        </>
      )}
    </div>
  );
}

/** Sons do VIceStation: volume geral, sons de navegação e som das conquistas. */
function SoundsCard() {
  const { t, settings, update } = useApp();
  const [volume, setVolume] = useState(settings.soundVolume);
  const [ach, setAch] = useState(() => localStorage.getItem(ACH_SOUND_KEY) !== "off");
  useEffect(() => setVolume(settings.soundVolume), [settings.soundVolume]);
  const muted = volume === 0;
  return (
    <article className="settings-card" data-testid="sounds-card">
      <h2>{t("setSoundsTitle")}</h2>
      <p className="muted-note">{t("setSoundsText")}</p>
      <div className="sound-volume">
        <label htmlFor="sound-volume">{t("setSoundVolume")}</label>
        <input
          id="sound-volume"
          type="range"
          min={0}
          max={100}
          step={5}
          value={volume}
          onChange={(e) => setVolume(Number(e.target.value))}
          onPointerUp={() => void update({ soundVolume: volume })}
          onKeyUp={() => void update({ soundVolume: volume })}
          onBlur={() => volume !== settings.soundVolume && void update({ soundVolume: volume })}
          data-testid="sound-volume"
        />
        <output htmlFor="sound-volume" data-testid="sound-volume-value">
          {muted ? t("setSoundMuted") : `${volume}%`}
        </output>
        <button
          className="button secondary small"
          disabled={muted}
          onClick={() => playNavSound("select")}
          data-testid="sound-test"
        >
          {t("setSoundTest")}
        </button>
      </div>
      <label className="check-row">
        <input
          type="checkbox"
          checked={settings.navSounds}
          onChange={(e) => void update({ navSounds: e.target.checked })}
          data-testid="nav-sounds"
        />
        <span>
          <strong>{t("padSounds")}</strong>
          <small>{t("padSoundsHint")}</small>
        </span>
      </label>
      <label className="check-row">
        <input
          type="checkbox"
          checked={ach}
          onChange={(e) => {
            setAch(e.target.checked);
            localStorage.setItem(ACH_SOUND_KEY, e.target.checked ? "on" : "off");
          }}
          data-testid="ach-sound-setting"
        />
        <span>
          <strong>{t("setAchSound")}</strong>
          <small>{t("setAchSoundHint")}</small>
        </span>
      </label>
    </article>
  );
}
