import type { ComponentType } from "react";
import { z } from "zod";
import type { Finding } from "../../../content/findings";
import { defineBlock, type BlockData } from "../definition";
import { firstWords, id, isRecord, str, text } from "../shared";
import {
  checkFormulaBlock,
  formulaSettingsSchema,
  formulaTextEquivalent,
  type FormulaSettings,
} from "./formula-explorer";
import {
  checkGraphBlock,
  graphSettingsSchema,
  graphTextEquivalent,
  type GraphSettings,
} from "./graph-explorer";
import { predictionSchema, type WidgetPrediction } from "./shared";
import {
  checkStepThroughBlock,
  stepThroughSettingsSchema,
  stepThroughTextEquivalent,
  type StepThroughSettings,
} from "./step-through-figure";
import {
  checkVectorBlock,
  vectorSettingsSchema,
  vectorTextEquivalent,
  type VectorSettings,
} from "./vector-board";

export const widgetKind = z.enum([
  /** A calculator expression, quantities with units and slider ranges, initial values and optional fixed quantity. */
  "formula-explorer",
  /** Axes, units, ranges, a curve with adjustable parameters and optional gradient or area limits. */
  "graph-explorer",
  /** A scale and units, labelled vectors with components and a task to add or resolve them. */
  "vector-board",
  /** An ordered list of figure revision references with a short explanation for each stage. */
  "step-through-figure",
]);
export type WidgetKind = z.infer<typeof widgetKind>;

type SettingsSchemas = Partial<Record<WidgetKind, z.ZodObject>>;

export const widgetSettings = {
  "formula-explorer": formulaSettingsSchema,
  "graph-explorer": graphSettingsSchema,
  "vector-board": vectorSettingsSchema,
  "step-through-figure": stepThroughSettingsSchema,
} satisfies SettingsSchemas;

export type EnabledWidgetKind = keyof typeof widgetSettings;
export const ENABLED_WIDGET_KINDS = Object.keys(widgetSettings) as [EnabledWidgetKind, ...EnabledWidgetKind[]];

export type WidgetSettingsMap = {
  "formula-explorer": FormulaSettings;
  "graph-explorer": GraphSettings;
  "vector-board": VectorSettings;
  "step-through-figure": StepThroughSettings;
};

type BaseInteractiveBlock = {
  id?: string;
  kind: "interactive";
  caption: string;
  predict?: WidgetPrediction;
};

export type InteractiveBlock = {
  [K in EnabledWidgetKind]: BaseInteractiveBlock & {
    widget: K;
    settings: WidgetSettingsMap[K];
  };
}[EnabledWidgetKind];

export type WidgetBlock<K, S> = Omit<BaseInteractiveBlock, "widget" | "settings"> & {
  widget: K;
  settings: S extends z.ZodType ? z.output<S> : never;
};

/** Keep checks and accessible text usable on the server without importing React components. */
export type WidgetRegistry<S extends SettingsSchemas> = {
  [K in keyof S]: {
    settings: S[K];
    check: (block: WidgetBlock<K, S[K]>) => Finding[];
    textEquivalent: (block: WidgetBlock<K, S[K]>) => string;
  };
};

export type WidgetRenderers<S extends SettingsSchemas> = {
  [K in keyof S]: ComponentType<{ block: WidgetBlock<K, S[K]> }>;
};

export const widgets: WidgetRegistry<typeof widgetSettings> = {
  "formula-explorer": {
    settings: formulaSettingsSchema,
    check: checkFormulaBlock,
    textEquivalent: formulaTextEquivalent,
  },
  "graph-explorer": {
    settings: graphSettingsSchema,
    check: checkGraphBlock,
    textEquivalent: graphTextEquivalent,
  },
  "vector-board": {
    settings: vectorSettingsSchema,
    check: checkVectorBlock,
    textEquivalent: vectorTextEquivalent,
  },
  "step-through-figure": {
    settings: stepThroughSettingsSchema,
    check: checkStepThroughBlock,
    textEquivalent: stepThroughTextEquivalent,
  },
};

const baseShape = {
  id: id.optional(),
  kind: z.literal("interactive"),
  caption: text(1000),
  predict: predictionSchema.optional(),
};

/** Strict discriminated union narrowing settings to the matching widget kind. */
export const interactiveBlockSchema = z.discriminatedUnion("widget", [
  z.strictObject({ ...baseShape, widget: z.literal("formula-explorer"), settings: formulaSettingsSchema }),
  z.strictObject({ ...baseShape, widget: z.literal("graph-explorer"), settings: graphSettingsSchema }),
  z.strictObject({ ...baseShape, widget: z.literal("vector-board"), settings: vectorSettingsSchema }),
  z.strictObject({ ...baseShape, widget: z.literal("step-through-figure"), settings: stepThroughSettingsSchema }),
]);

// defineBlock expects a ZodObject with a literal `kind`; superRefine narrows settings by widget kind.
export const interactiveSchema = z
  .strictObject({
    ...baseShape,
    widget: widgetKind,
    settings: z.union([formulaSettingsSchema, graphSettingsSchema, vectorSettingsSchema, stepThroughSettingsSchema]),
  })
  .superRefine((value, ctx) => {
    const schema = widgetSettings[value.widget];
    const parsed = schema.safeParse(value.settings);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        ctx.addIssue({
          ...issue,
          path: ["settings", ...issue.path],
        });
      }
    }
  });

export function checkInteractiveBlock(block: InteractiveBlock): Finding[] {
  switch (block.widget) {
    case "formula-explorer":
      return widgets["formula-explorer"].check(block);
    case "graph-explorer":
      return widgets["graph-explorer"].check(block);
    case "vector-board":
      return widgets["vector-board"].check(block);
    case "step-through-figure":
      return widgets["step-through-figure"].check(block);
  }
}

export function interactiveTextEquivalent(block: InteractiveBlock): string {
  switch (block.widget) {
    case "formula-explorer":
      return widgets["formula-explorer"].textEquivalent(block);
    case "graph-explorer":
      return widgets["graph-explorer"].textEquivalent(block);
    case "vector-board":
      return widgets["vector-board"].textEquivalent(block);
    case "step-through-figure":
      return widgets["step-through-figure"].textEquivalent(block);
  }
}

export function blankInteractiveSettings(widget: EnabledWidgetKind = "formula-explorer"): WidgetSettingsMap[EnabledWidgetKind] {
  switch (widget) {
    case "formula-explorer":
      return {
        tex: "",
        expression: "",
        quantities: [{ id: "x", symbol: "x", name: "Input", unit: "m", min: 0, max: 10, step: 1, start: 2 }],
        result: { id: "y", symbol: "y", name: "Result", unit: "m", sigFigs: 3 },
        condition: "",
      };
    case "graph-explorer":
      return {
        axes: {
          x: { label: "Time", unit: "s", min: 0, max: 6, tickStep: 1 },
          y: { label: "Value", unit: "m", min: 0, max: 10, tickStep: 2 },
        },
        curves: [{ id: "c1", label: "Line", expression: "m * x" }],
        parameters: [{ id: "m", symbol: "m", name: "Gradient", unit: "m s⁻¹", min: 0, max: 2, step: 0.5, start: 1 }],
      };
    case "vector-board":
      return {
        task: "add",
        scale: { maxMagnitude: 10, unit: "N", tickStep: 2 },
        vectors: [
          { id: "v1", label: "F₁", magnitude: 4, angleDeg: 0 },
          { id: "v2", label: "F₂", magnitude: 3, angleDeg: 90 },
        ],
      };
    case "step-through-figure":
      return {
        stages: [
          { title: "Stage 1", figure: { id: "stage-one", revision: 1 }, explanation: "" },
          { title: "Stage 2", figure: { id: "stage-two", revision: 1 }, explanation: "" },
        ],
      };
  }
}

export const WIDGET_LABELS: Readonly<Record<EnabledWidgetKind, string>> = {
  "formula-explorer": "Formula explorer",
  "graph-explorer": "Graph explorer",
  "vector-board": "Vector board",
  "step-through-figure": "Step-through figure",
};

type SchemaOutput = BlockData<z.infer<typeof interactiveSchema>>;

export default defineBlock(interactiveSchema, {
  order: 75,
  name: "Interactive widget",
  hint: "A formula, graph, vector board or step-through figure configured by JSON.",
  idPrefix: "widget",
  read(v) {
    const rawWidget = typeof v.widget === "string" && ENABLED_WIDGET_KINDS.includes(v.widget as EnabledWidgetKind)
      ? (v.widget as EnabledWidgetKind)
      : "formula-explorer";
    const settings = isRecord(v.settings) ? v.settings : blankInteractiveSettings(rawWidget);
    const predict = isRecord(v.predict) ? v.predict : undefined;
    return {
      kind: "interactive" as const,
      widget: rawWidget,
      settings,
      caption: str(v.caption),
      ...(predict ? { predict } : {}),
    } as SchemaOutput;
  },
  title: (block) => {
    const label = WIDGET_LABELS[block.widget] ?? "Interactive widget";
    const fromCaption = firstWords(block.caption);
    return fromCaption ? `${label}: ${fromCaption}` : label;
  },
  check(block, { markdown, problem }) {
    const parsed = interactiveBlockSchema.safeParse(block);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        problem(issue.path.join(".") || "settings", issue.message);
      }
      return;
    }
    const findings = checkInteractiveBlock(parsed.data);
    for (const f of findings) {
      if (f.level === "problem") {
        problem(f.field ?? "settings", f.message);
      }
    }
    markdown("caption", parsed.data.caption);
    if (parsed.data.predict) {
      markdown("predict.prompt", parsed.data.predict.prompt);
      parsed.data.predict.choices.forEach((choice, i) => {
        markdown(`predict.choices.${i}.reply`, choice.reply);
      });
    }
  },
  fields(block, { name, at }) {
    const parsed = interactiveBlockSchema.safeParse(block);
    const summary = parsed.success ? interactiveTextEquivalent(parsed.data) : `${WIDGET_LABELS[block.widget]}: ${block.caption}`;
    return [
      ...at("widget", name, summary),
      ...at("caption", `${name}, caption`, block.caption),
      ...(block.predict ? at("predict", `${name}, prediction`, block.predict.prompt) : []),
    ];
  },
});

export type {
  FormulaSettings,
  GraphSettings,
  VectorSettings,
  StepThroughSettings,
  WidgetPrediction,
};
export type { FigureStage } from "./step-through-figure";
export type { QuantitySlider, WidgetPreset, ColorRole, AngleMode } from "./shared";
export type { VectorSpec, VectorXY } from "./vector-board";
export type { GraphCurve, GraphPredictTarget, ComputedReadouts } from "./graph-explorer";
