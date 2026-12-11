/**
 * Opções do LARP (options.ini): taxa de quadros, orçamento de streaming e versão do FSR. Ficam na aba
 * "Opções do LARP" de Ajustes do jogo. O LARP lê o arquivo a cada inicialização.
 */
import { useEffect, useState } from "react";
import type { LarpOptionKey } from "../../shared/types";
import { api, errorMessage } from "../api";
import { useApp } from "../state/AppContext";
import { useUnsavedGuard } from "../state/unsaved";

const OPTION_META: {
  key: LarpOptionKey;
  label: "frameRate" | "streamBudget" | "fsrFg";
  hint: "frameRateHint" | "streamBudgetHint" | "fsrFgHint";
  choices?: string[];
}[] = [
  {
    key: "frame_rate",
    label: "frameRate",
    hint: "frameRateHint",
    choices: ["30", "40", "60"],
  },
  { key: "stream_budget", label: "streamBudget", hint: "streamBudgetHint" },
  { key: "fsr_fg_version", label: "fsrFg", hint: "fsrFgHint" },
];

export function LarpOptionsCard({
  options,
  onSaved,
}: {
  options: Partial<Record<LarpOptionKey, string>>;
  onSaved(info: Awaited<ReturnType<typeof api.writeLarpOptions>>): void;
}) {
  const { t } = useApp();
  const [draft, setDraft] = useState(options);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  useEffect(() => setDraft(options), [options]);
  const changedCount = OPTION_META.filter(
    (m) => draft[m.key] !== options[m.key],
  ).length;
  const dirty = changedCount > 0;

  async function save(): Promise<boolean> {
    setResult(null);
    try {
      const patch: Partial<Record<LarpOptionKey, string>> = {};
      for (const m of OPTION_META)
        if (draft[m.key] !== undefined && draft[m.key] !== options[m.key])
          patch[m.key] = draft[m.key]!.trim().toLowerCase();
      onSaved(await api.writeLarpOptions(patch));
      setResult({ ok: true, text: t("saved") });
      return true;
    } catch (e) {
      setResult({ ok: false, text: errorMessage(e) });
      return false;
    }
  }

  useUnsavedGuard("gameOptions", {
    count: changedCount,
    save,
    discard: () => setDraft(options),
  });

  return (
    <article className="settings-card" data-testid="options-card">
      <h2>{t("optionsSection")}</h2>
      <p>{t("optionsText")}</p>
      <div className="options-grid">
        {OPTION_META.filter((m) => options[m.key] !== undefined).map((m) => (
          <label key={m.key} className="option-field">
            <span className="option-label">{t(m.label)}</span>
            {m.choices ? (
              <select
                className="select-control"
                value={draft[m.key]}
                onChange={(e) =>
                  setDraft({ ...draft, [m.key]: e.target.value })
                }
                data-option={m.key}
              >
                {m.choices.map((c) => (
                  <option key={c} value={c}>
                    {c} FPS
                  </option>
                ))}
              </select>
            ) : (
              <input
                className="select-control"
                value={draft[m.key] ?? ""}
                onChange={(e) =>
                  setDraft({ ...draft, [m.key]: e.target.value })
                }
                data-option={m.key}
                spellCheck={false}
              />
            )}
            <span className="option-hint">{t(m.hint)}</span>
          </label>
        ))}
      </div>
      {result && (
        <div className={`inline-result ${result.ok ? "ok" : "error"}`}>
          {result.text}
        </div>
      )}
      <div className="button-row">
        <button
          className="button primary"
          disabled={!dirty}
          onClick={() => void save()}
          data-testid="save-options"
        >
          {t("save")}
        </button>
      </div>
    </article>
  );
}
