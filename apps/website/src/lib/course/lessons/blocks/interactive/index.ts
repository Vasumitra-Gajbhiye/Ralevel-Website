import type { ComponentType } from "react";
import { z } from "zod";
import type { Finding } from "../../../content/findings";
import { id, text } from "../shared";

const widgetKind = z.enum([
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

// The prediction has no supplied answer key. The widget computes the result.
const prediction = z.strictObject({
  prompt: text(2000),
  choices: z.array(z.strictObject({ value: z.union([z.number().finite(), text(200)]), reply: text(1000) })).min(2).max(6),
});

/** The common shape only. Keep it out of sectionSchema until every enabled kind has a strict settings schema. */
export const interactiveSchema = z.strictObject({
  id: id.optional(),
  kind: z.literal("interactive"),
  widget: widgetKind,
  settings: z.record(z.string(), z.json()),
  caption: text(1000),
  predict: prediction.optional(),
});
export type InteractiveBlock = z.infer<typeof interactiveSchema>;

type SettingsSchemas = Partial<Record<WidgetKind, z.ZodObject>>;
type WidgetBlock<K, S> = Omit<InteractiveBlock, "widget" | "settings"> & { widget: K; settings: z.output<S> };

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

// Type-only example: WidgetRegistry<{ "formula-explorer": typeof formulaSettings }>.
// No widget is enabled in the course yet.
export const widgetSettings = {} satisfies SettingsSchemas;
export const widgets: WidgetRegistry<typeof widgetSettings> = {};
