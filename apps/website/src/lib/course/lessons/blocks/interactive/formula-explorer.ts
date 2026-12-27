import katex from "katex";
import { z } from "zod";
import {
  formatSigFigs,
  formatValue,
  formatWithUnit,
  getConstant,
  parseExpression,
} from "../../../calc";
import type { Finding } from "../../../content/findings";
import { text } from "../shared";
import {
  angleModeSchema,
  checkNumericPrediction,
  checkPresets,
  checkSlider,
  displayUnit,
  presetSchema,
  quantitySliderSchema,
  sampleSliderSpace,
  unitSchema,
  varIdSchema,
  widgetTitleSchema,
  type WidgetPrediction,
} from "./shared";

export const formulaSettingsSchema = z.strictObject({
  title: widgetTitleSchema,
  tex: text(400),
  expression: text(240),
  angleMode: angleModeSchema.optional(),
  quantities: z.array(quantitySliderSchema).min(1).max(8),
  result: z.strictObject({
    id: varIdSchema,
    symbol: text(24),
    name: text(80),
    unit: unitSchema,
    sigFigs: z.number().int().min(1).max(6).optional(),
  }),
  holdable: z.array(varIdSchema).max(8).optional(),
  condition: text(500),
  presets: z.array(presetSchema).max(6).optional(),
});

export type FormulaSettings = z.infer<typeof formulaSettingsSchema>;
type FormulaBlock = {
  id?: string;
  kind: "interactive";
  widget: "formula-explorer";
  settings: FormulaSettings;
  caption: string;
  predict?: WidgetPrediction;
};

/** Default starting slider values from settings. */
export function formulaInitialValues(settings: FormulaSettings): Record<string, number> {
  const out: Record<string, number> = {};
  for (const q of settings.quantities) out[q.id] = q.start;
  return out;
}

/** Evaluate the formula for a given map of quantity values. */
export function evaluateFormula(
  settings: FormulaSettings,
  values: Readonly<Record<string, number>>,
): { ok: true; value: number } | { ok: false; error: string } {
  const parsed = parseExpression(settings.expression, {
    angleMode: settings.angleMode ?? "deg",
    allowVariables: true,
    allowConstants: true,
  });
  if (!parsed.ok) return parsed;
  const result = parsed.expr.eval(values);
  if (!result.ok) return { ok: false, error: result.error ?? "Result is not finite." };
  return { ok: true, value: result.value };
}

/** Build a plain-text substituted working line such as `F = 4 × 2.5 = 10 N`. */
export function formulaSubstitutionLine(
  settings: FormulaSettings,
  values: Readonly<Record<string, number>>,
): string {
  const outcome = evaluateFormula(settings, values);
  const sigFigs = settings.result.sigFigs ?? 3;
  let substituted = settings.expression;

  // Replace identifiers longest-first so e.g. `m_e` isn't partially replaced by `m`.
  const names = [
    ...settings.quantities.map((q) => ({ id: q.id, text: formatValue(values[q.id] ?? q.start, { maxDecimals: 4 }) })),
  ].sort((a, b) => b.id.length - a.id.length);

  const byId = new Map(names.map((n) => [n.id, n.text]));
  substituted = substituted.replace(/[a-zA-Z_][a-zA-Z0-9_]*/g, (token) => {
    const val = byId.get(token);
    if (val !== undefined) return val.startsWith("−") ? `(${val})` : val;
    const c = getConstant(token);
    if (c) return formatSigFigs(c.value, 3);
    return token;
  });

  substituted = substituted.replaceAll("*", " × ").replaceAll("/", " ÷ ").replace(/\s+/g, " ").trim();
  const rhs = outcome.ok
    ? formatWithUnit(outcome.value, displayUnit(settings.result.unit), { sigFigs })
    : "undefined";
  return `${settings.result.symbol} = ${substituted} = ${rhs}`;
}

/** Build a sensitivity table varying one chosen quantity across its range while holding others fixed. */
export function formulaTableRows(
  settings: FormulaSettings,
  values: Readonly<Record<string, number>>,
  varyId: string,
  steps = 5,
): { input: number; output: number | null }[] {
  const q = settings.quantities.find((item) => item.id === varyId) ?? settings.quantities[0];
  if (!q) return [];
  const count = Math.max(2, Math.min(11, Math.trunc(steps)));
  const rows: { input: number; output: number | null }[] = [];
  for (let i = 0; i < count; i++) {
    const raw = q.min + ((q.max - q.min) * i) / (count - 1);
    const snapped = q.min + Math.round((raw - q.min) / q.step) * q.step;
    const input = Math.min(q.max, Math.max(q.min, Number(snapped.toPrecision(10))));
    const res = evaluateFormula(settings, { ...values, [q.id]: input });
    rows.push({ input, output: res.ok ? res.value : null });
  }
  return rows;
}

/** Server-computed answer for the optional predict-first gate. */
export function formulaPredictionAnswer(settings: FormulaSettings): number | null {
  const res = evaluateFormula(settings, formulaInitialValues(settings));
  return res.ok ? res.value : null;
}

export function checkFormulaBlock(block: FormulaBlock): Finding[] {
  const findings: Finding[] = [];
  const { settings } = block;

  // 1. Display TeX must render with KaTeX.
  try {
    katex.renderToString(settings.tex, { throwOnError: true, displayMode: true, strict: "error" });
  } catch (error) {
    const detail = error instanceof Error ? error.message.replace(/^KaTeX parse error:\s*/i, "") : "check syntax";
    findings.push({ level: "problem", field: "settings.tex", message: `The formula TeX can’t be shown: ${detail}` });
  }

  // 2. Quantities unique and physically sensible.
  const declaredIds = new Set<string>();
  settings.quantities.forEach((q, i) => {
    if (declaredIds.has(q.id)) {
      findings.push({ level: "problem", field: `settings.quantities.${i}.id`, message: `Quantity ID “${q.id}” is declared more than once.` });
    } else {
      declaredIds.add(q.id);
    }
    if (q.id === settings.result.id) {
      findings.push({ level: "problem", field: `settings.quantities.${i}.id`, message: `Input quantity “${q.id}” cannot share the result ID.` });
    }
    checkSlider(findings, `settings.quantities.${i}`, q);
  });

  // 3. Expression parses and uses only declared quantities (or built-in constants).
  const parsed = parseExpression(settings.expression, {
    angleMode: settings.angleMode ?? "deg",
    allowVariables: true,
    allowConstants: true,
  });
  if (!parsed.ok) {
    findings.push({ level: "problem", field: "settings.expression", message: `The formula expression can’t be parsed: ${parsed.error}` });
  } else {
    for (const variable of parsed.expr.variables) {
      if (!declaredIds.has(variable)) {
        findings.push({
          level: "problem",
          field: "settings.expression",
          message: `Expression uses “${variable}”, which is not declared in quantities.`,
        });
      }
    }
    const referenced = new Set([...parsed.expr.variables, ...parsed.expr.constants]);
    settings.quantities.forEach((q, i) => {
      if (!referenced.has(q.id)) {
        findings.push({
          level: "warning",
          field: `settings.quantities.${i}.id`,
          message: `Quantity “${q.name}” (${q.id}) is not used in the expression.`,
        });
      }
    });

    // 4. Finite across the slider range.
    if (findings.every((f) => f.level !== "problem" || !f.field?.startsWith("settings.quantities"))) {
      const missingVar = parsed.expr.variables.some((v) => !declaredIds.has(v));
      if (!missingVar) {
        const samples = sampleSliderSpace(settings.quantities, 256);
        for (const vars of samples) {
          const outcome = parsed.expr.eval(vars);
          if (!outcome.ok) {
            const desc = Object.entries(vars)
              .map(([k, v]) => `${k}=${formatValue(v, { maxDecimals: 3 })}`)
              .join(", ");
            findings.push({
              level: "problem",
              field: "settings.expression",
              message: `Formula is not finite at ${desc}. Check slider ranges to avoid division by zero or invalid roots/logs.`,
            });
            break;
          }
        }
      }
    }
  }

  // 5. Holdable quantities.
  const seenHold = new Set<string>();
  (settings.holdable ?? []).forEach((hid, i) => {
    if (!declaredIds.has(hid)) {
      findings.push({ level: "problem", field: `settings.holdable.${i}`, message: `Holdable quantity “${hid}” is not declared in quantities.` });
    } else if (seenHold.has(hid)) {
      findings.push({ level: "warning", field: `settings.holdable.${i}`, message: `Quantity “${hid}” is listed as holdable more than once.` });
    }
    seenHold.add(hid);
  });

  // 6. Presets.
  checkPresets(findings, settings.presets, settings.quantities);

  // 7. Predict-first computed answer.
  const sigFigs = settings.result.sigFigs ?? 3;
  checkNumericPrediction(findings, block.predict, formulaPredictionAnswer(settings), "formula result", sigFigs);

  return findings;
}

export function formulaTextEquivalent(block: FormulaBlock): string {
  const { settings } = block;
  const starts = formulaInitialValues(settings);
  const working = formulaSubstitutionLine(settings, starts);
  const qtyLines = settings.quantities.map(
    (q) => `${q.name} (${q.symbol}, ${q.unit}): ${formatValue(q.min)} to ${formatValue(q.max)}, step ${formatValue(q.step)}, starts at ${formatValue(q.start)}`,
  );
  const parts = [
    `${settings.title ?? "Formula explorer"}: ${settings.result.name} (${settings.result.symbol}, ${settings.result.unit}) = ${settings.expression}.`,
    `Applies when: ${settings.condition}`,
    `Quantities: ${qtyLines.join("; ")}.`,
    `Starting calculation: ${working}.`,
    ...(settings.holdable?.length ? [`Can hold fixed: ${settings.holdable.join(", ")}.`] : []),
    `Caption: ${block.caption}`,
  ];
  return parts.join(" ");
}
