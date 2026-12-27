"use client";

import { Note, TextField } from "@/components/course/staff/EditorFields";
import { input } from "@/components/course/staff/ui";
import { useMemo, useState } from "react";
import type { FormProps } from "../form";
import {
  blankInteractiveSettings,
  checkInteractiveBlock,
  ENABLED_WIDGET_KINDS,
  interactiveBlockSchema,
  WIDGET_LABELS,
  type EnabledWidgetKind,
  type InteractiveBlock,
} from "./index";

export default function Form({ block, patch, focusKey }: FormProps<"interactive">) {
  const [settingsText, setSettingsText] = useState(() => JSON.stringify(block.settings, null, 2));
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [predictText, setPredictText] = useState(() =>
    block.predict ? JSON.stringify(block.predict, null, 2) : "",
  );
  const [predictError, setPredictError] = useState<string | null>(null);

  const findings = useMemo(() => {
    const parsed = interactiveBlockSchema.safeParse(block);
    if (!parsed.success) {
      return parsed.error.issues.map((issue) => ({
        level: "problem" as const,
        field: issue.path.join(".") || "settings",
        message: issue.message,
      }));
    }
    return checkInteractiveBlock(parsed.data);
  }, [block]);

  function changeWidget(next: EnabledWidgetKind) {
    if (next === block.widget) return;
    const fresh = blankInteractiveSettings(next);
    setSettingsText(JSON.stringify(fresh, null, 2));
    setJsonError(null);
    patch({ widget: next, settings: fresh } as Partial<typeof block>);
  }

  function handleSettingsChange(raw: string) {
    setSettingsText(raw);
    try {
      const value = JSON.parse(raw) as unknown;
      if (typeof value !== "object" || value === null || Array.isArray(value)) {
        setJsonError("Settings must be a JSON object.");
        return;
      }
      setJsonError(null);
      patch({ settings: value as InteractiveBlock["settings"] });
    } catch (err) {
      setJsonError(err instanceof Error ? err.message : "Invalid JSON.");
    }
  }

  function handlePredictChange(raw: string) {
    setPredictText(raw);
    if (!raw.trim()) {
      setPredictError(null);
      patch({ predict: undefined });
      return;
    }
    try {
      const value = JSON.parse(raw) as unknown;
      if (typeof value !== "object" || value === null || Array.isArray(value)) {
        setPredictError("Prediction must be a JSON object.");
        return;
      }
      setPredictError(null);
      patch({ predict: value as InteractiveBlock["predict"] });
    } catch (err) {
      setPredictError(err instanceof Error ? err.message : "Invalid JSON.");
    }
  }

  return (
    <div className="space-y-4">
      <Note>
        Configure a kit widget with JSON. No code is run; expressions use the safe calculator and
        prediction answers are computed automatically from the settings.
      </Note>

      <div>
        <label className="block text-sm font-medium text-slate-900">Widget kind</label>
        <select
          className={`${input} mt-1.5`}
          value={block.widget}
          onChange={(e) => changeWidget(e.target.value as EnabledWidgetKind)}
        >
          {ENABLED_WIDGET_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {WIDGET_LABELS[kind]} ({kind})
            </option>
          ))}
        </select>
      </div>

      <TextField
        label="Caption"
        hint="A short sentence explaining what the student should notice."
        rows={2}
        value={block.caption}
        onChange={(caption) => patch({ caption })}
        focusKey={focusKey}
      />

      <TextField
        label="Settings (JSON)"
        hint="Validated against the selected widget's strict schema and physics checks."
        rows={14}
        mono
        value={settingsText}
        onChange={handleSettingsChange}
      />
      {jsonError && (
        <p role="alert" className="text-sm font-medium text-amber-800">
          JSON syntax error: {jsonError}
        </p>
      )}

      <details className="rounded-xl border border-slate-200 p-3">
        <summary className="cursor-pointer text-sm font-medium text-slate-700">
          Optional predict-first question (JSON)
        </summary>
        <div className="mt-3">
          <TextField
            label="Predict JSON"
            hint='Leave empty for none. Shape: {"prompt": "...", "choices": [{"value": 10, "reply": "..."}]}. Do not include an answer key.'
            rows={7}
            mono
            value={predictText}
            onChange={handlePredictChange}
          />
          {predictError && (
            <p role="alert" className="mt-1 text-sm font-medium text-amber-800">
              JSON syntax error: {predictError}
            </p>
          )}
        </div>
      </details>

      {findings.length > 0 ? (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950"
        >
          <p className="font-semibold">Checks ({findings.length})</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5">
            {findings.map((f, i) => (
              <li key={i}>
                <span className="font-medium">{f.level === "problem" ? "Problem" : "Warning"}</span>
                {f.field ? ` (${f.field})` : ""}: {f.message}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          All widget checks pass.
        </p>
      )}
    </div>
  );
}
