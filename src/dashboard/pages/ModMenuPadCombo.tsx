/**
 * A combinação de botões do controle que abre o menu no jogo: a do VIceMenu (a mesma em todos os ports) e a do
 * menu clássico (pad.menu do Z-ROX). Opções prontas (RB + ← é o padrão dos dois) ou "Criar a minha": aperta 2 ou 3 botões juntos no controle, solta,
 * e a combinação aparece para confirmar. Enquanto grava, a navegação pelo controle fica parada
 * ([data-gamepad-capture="on"], como no teste de controle da página Controles).
 */
import { useEffect, useRef, useState } from "react";
import type { ZroxSettings } from "../../../shared/modmenu";
import { viceMenuPadConflict } from "../../../shared/vicemenu";
import { api, errorMessage } from "../../api";
import { padKind, type PadKind } from "../../gamepad/GamepadNav";
import { useApp } from "../../state/AppContext";

/** Botões do VIceMenu pelo índice da Gamepad API: aceita também os gatilhos. */
const VICE_NAME: Record<number, string> = {
  0: "A",
  1: "B",
  2: "X",
  3: "Y",
  4: "LB",
  5: "RB",
  6: "LT",
  7: "RT",
  8: "View",
  9: "Menu",
  10: "LS",
  11: "RS",
  12: "Up",
  13: "Down",
  14: "Left",
  15: "Right",
};

/** Botões do controle padrão (Gamepad API) que o Z-ROX aceita, com o nome que ele usa. Gatilhos e o botão Xbox não. */
const ZROX_NAME: Record<number, string> = {
  0: "A",
  1: "B",
  2: "X",
  3: "Y",
  4: "LB",
  5: "RB",
  8: "View",
  9: "Menu",
  10: "L3",
  11: "R3",
  12: "D-pad up",
  13: "D-pad down",
  14: "D-pad left",
  15: "D-pad right",
};

const SHOW: Record<PadKind, Record<string, string>> = {
  xbox: {
    LS: "L3",
    RS: "R3",
    Up: "↑",
    Down: "↓",
    Left: "←",
    Right: "→",
    "D-pad up": "↑",
    "D-pad down": "↓",
    "D-pad left": "←",
    "D-pad right": "→",
  },
  playstation: {
    LT: "L2",
    RT: "R2",
    LS: "L3",
    RS: "R3",
    Up: "↑",
    Down: "↓",
    Left: "←",
    Right: "→",
    A: "✕",
    B: "○",
    X: "□",
    Y: "△",
    LB: "L1",
    RB: "R1",
    View: "Create",
    Menu: "Options",
    "D-pad up": "↑",
    "D-pad down": "↓",
    "D-pad left": "←",
    "D-pad right": "→",
  },
};

/** Opções prontas: valor de pad.menu ("none" = o padrão do menu, RB + ←) e os botões mostrados. */
type Preset = { value: string; buttons: string[]; isDefault?: boolean };
const PRESETS: Preset[] = [
  { value: "none", buttons: ["RB", "D-pad left"], isDefault: true },
  { value: "LB+RB", buttons: ["LB", "RB"] },
  { value: "L3+R3", buttons: ["L3", "R3"] },
  { value: "View+Menu", buttons: ["View", "Menu"] },
];

/** No VIceMenu, sem View + Menu: esses botões já abrem os ajustes do próprio port (viceMenuPadConflict). */
const VICE_PRESETS: Preset[] = [
  { value: "RB+Left", buttons: ["RB", "Left"], isDefault: true },
  { value: "RB+Right", buttons: ["RB", "Right"] },
  { value: "LB+RB", buttons: ["LB", "RB"] },
  { value: "LS+RS", buttons: ["LS", "RS"] },
];

const splitCombo = (v: string) =>
  v
    .split("+")
    .map((s) => s.trim())
    .filter(Boolean);
const sameCombo = (a: string, b: string) =>
  splitCombo(a).sort().join("+").toLowerCase() ===
  splitCombo(b).sort().join("+").toLowerCase();

type Rec =
  | { state: "idle" }
  | { state: "recording"; error?: "few" | "many" | "nopad" }
  | { state: "done"; buttons: string[] };

/** O atalho do VIceMenu, um só para todos os ports. */
export function ViceMenuPadPicker({
  pad,
  save,
}: {
  pad: string;
  save(pad: string): Promise<string | null>;
}) {
  const { t } = useApp();
  return (
    <Picker
      id="vicemenu-pad"
      current={pad}
      presets={VICE_PRESETS}
      names={VICE_NAME}
      note={t("vmPadAllPorts")}
      warning={viceMenuPadConflict(pad) ? t("vmPadConflict") : null}
      save={save}
    />
  );
}

/** O atalho do menu clássico. */
export function PadComboPicker({
  zrox,
  onSaved,
}: {
  zrox: ZroxSettings;
  onSaved(s: ZroxSettings): void;
}) {
  const { t } = useApp();
  const entry = zrox.entries.find((e) => e.name === "pad.menu");
  if (!entry) return null;
  return (
    <Picker
      id="modmenu-pad"
      current={entry.value && entry.value !== "none" ? entry.value : "none"}
      presets={PRESETS}
      names={ZROX_NAME}
      note={t("modPadIntro")}
      warning={null}
      save={async (value) => {
        const patch: Record<string, string> = { "pad.menu": value };
        // Com o controle abrindo o menu, ele também navega no menu.
        if (zrox.entries.some((e) => e.name === "start.sw.pad_menu"))
          patch["start.sw.pad_menu"] = "1";
        const r = await api.setModMenuSettings(patch);
        if (!r.ok || !r.data) return r.error ?? "";
        onSaved(r.data);
        return null;
      }}
    />
  );
}

function Picker({
  id,
  current,
  presets,
  names,
  note,
  warning,
  save,
}: {
  id: string;
  current: string;
  presets: Preset[];
  names: Record<number, string>;
  note: string;
  warning: string | null;
  /** Grava; devolve o erro, ou null se deu certo. */
  save(value: string): Promise<string | null>;
}) {
  const { t } = useApp();
  const [kind, setKind] = useState<PadKind>("xbox");
  const [rec, setRec] = useState<Rec>({ state: "idle" });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const show = (b: string) => SHOW[kind][b] ?? b;
  const chips = (buttons: string[]) => (
    <span className="pad-chips">
      {buttons.map((b, i) => (
        <span key={b + i} className="pad-chip-wrap">
          {i > 0 && <span className="pad-plus">+</span>}
          <kbd className="pad-chip">{show(b)}</kbd>
        </span>
      ))}
    </span>
  );

  // Nome dos botões conforme o controle ligado (Xbox ou PlayStation).
  useEffect(() => {
    const p = navigator.getGamepads?.().find(Boolean);
    if (p) setKind(padKind(p.id));
  }, [rec.state]);

  // Gravação: guarda todos os botões apertados juntos; quando todos são soltos, mostra a combinação.
  const recRef = useRef(rec);
  const recEl = useRef<HTMLDivElement>(null);
  recRef.current = rec;
  useEffect(() => {
    if (rec.state !== "recording") return;
    // Timer fixo, não requestAnimationFrame: o Chromium pausa os quadros com a janela fora de vista.
    let timer = 0;
    let held = new Set<number>();
    let started = false;
    // Botões já apertados ao começar (o A que escolheu "Criar a minha"): só contam depois de soltos.
    let blocked: Set<number> | null = null;
    const t0 = performance.now();
    const loop = () => {
      const pad =
        navigator.getGamepads?.().find((p) => p && p.connected) ?? null;
      if (!pad) {
        if (
          performance.now() - t0 > 600 &&
          recRef.current.state === "recording" &&
          !recRef.current.error
        )
          setRec({ state: "recording", error: "nopad" });
        return;
      }
      setKind(padKind(pad.id));
      const now = new Set<number>();
      pad.buttons.forEach((b, i) => {
        if (b.pressed && names[i]) now.add(i);
      });
      if (!blocked) blocked = new Set(now);
      for (const i of [...blocked]) if (!now.has(i)) blocked.delete(i);
      for (const i of blocked) now.delete(i);
      if (now.size) {
        started = true;
        for (const i of now) held.add(i);
        // Quantos botões já foram vistos juntos (os testes esperam por isso, em vez de contar tempo).
        if (recEl.current) recEl.current.dataset.held = String(held.size);
      } else if (started) {
        const buttons = [...held]
          .sort((a, b) => a - b)
          .map((i) => names[i]);
        held = new Set();
        started = false;
        if (recEl.current) recEl.current.dataset.held = "0";
        if (buttons.length < 2) setRec({ state: "recording", error: "few" });
        else if (buttons.length > 3)
          setRec({ state: "recording", error: "many" });
        else {
          window.clearInterval(timer);
          setRec({ state: "done", buttons });
          return;
        }
      }
    };
    timer = window.setInterval(loop, 16);
    return () => window.clearInterval(timer);
  }, [rec.state, names]);

  async function choose(value: string, buttons: string[]) {
    setMsg(null);
    try {
      const error = await save(value);
      if (error === null) {
        setRec({ state: "idle" });
        setMsg({
          ok: true,
          text: t("modPadSaved", { combo: buttons.map(show).join(" + ") }),
        });
      } else setMsg({ ok: false, text: error });
    } catch (error) {
      setMsg({ ok: false, text: errorMessage(error) });
    }
  }

  const isPreset = presets.some((p) => sameCombo(p.value, current));
  const recError = rec.state === "recording" ? rec.error : undefined;

  return (
    <div className="pad-combo" data-testid={id}>
      <h3>{t("modPadTitle")}</h3>
      <p className="mod-note">{note}</p>
      {warning && (
        <p className="warn-text" role="status" data-testid={`${id}-conflict`}>
          {warning}
        </p>
      )}
      <div
        className="pad-combo-grid"
        role="radiogroup"
        aria-label={t("modPadTitle")}
      >
        {presets.map((p) => {
          const on = sameCombo(p.value, current);
          return (
            <button
              key={p.value}
              type="button"
              role="radio"
              aria-checked={on}
              className={`pad-combo-card${on ? " on" : ""}`}
              onClick={() => void choose(p.value, p.buttons)}
              data-testid={`${id}-${p.value}`}
            >
              {chips(p.buttons)}
              {p.isDefault && <small>{t("modPadDefault")}</small>}
            </button>
          );
        })}
        {!isPreset && (
          <button
            type="button"
            role="radio"
            aria-checked
            className="pad-combo-card on"
            data-testid={`${id}-custom`}
          >
            {chips(splitCombo(current))}
            <small>{t("modPadCustom")}</small>
          </button>
        )}
        <button
          type="button"
          className={`pad-combo-card create${rec.state !== "idle" ? " on" : ""}`}
          onClick={() => {
            setMsg(null);
            setRec({ state: "recording" });
          }}
          data-testid={`${id}-create`}
        >
          <span className="pad-create-plus" aria-hidden="true">
            +
          </span>
          <small>{t("modPadCreate")}</small>
        </button>
      </div>

      {rec.state === "recording" && (
        <div
          className="pad-record"
          ref={recEl}
          data-gamepad-capture="on"
          data-testid={`${id}-recording`}
          role="status"
        >
          <span className="pad-record-dot" aria-hidden="true" />
          <span>
            <strong>
              {t(
                recError === "nopad" ? "modPadNoController" : "modPadRecording",
              )}
            </strong>
            {recError === "few" && (
              <small className="error-text">{t("modPadTooFew")}</small>
            )}
            {recError === "many" && (
              <small className="error-text">{t("modPadTooMany")}</small>
            )}
          </span>
          <button
            type="button"
            className="button text"
            onClick={() => setRec({ state: "idle" })}
          >
            {t("cancel")}
          </button>
        </div>
      )}
      {rec.state === "done" && (
        <div className="pad-record done" data-testid={`${id}-recorded`}>
          {chips(rec.buttons)}
          <span className="pad-record-actions">
            <button
              type="button"
              className="button primary"
              onClick={() => void choose(rec.buttons.join("+"), rec.buttons)}
              data-testid={`${id}-use`}
            >
              {t("modPadUse")}
            </button>
            <button
              type="button"
              className="button secondary"
              onClick={() => setRec({ state: "recording" })}
            >
              {t("modPadAgain")}
            </button>
            <button
              type="button"
              className="button text"
              onClick={() => setRec({ state: "idle" })}
            >
              {t("cancel")}
            </button>
          </span>
        </div>
      )}
      {msg && (
        <p
          className={msg.ok ? "ok-text" : "error-text"}
          role="status"
          data-testid={`${id}-result`}
        >
          {msg.text}
        </p>
      )}
    </div>
  );
}
