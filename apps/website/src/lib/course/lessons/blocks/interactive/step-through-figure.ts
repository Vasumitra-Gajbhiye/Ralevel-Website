import { z } from "zod";
import { figureRefSchema } from "../../../content/figure";
import type { Finding } from "../../../content/findings";
import { id, text } from "../shared";
import { checkNumericPrediction, widgetTitleSchema, type WidgetPrediction } from "./shared";

export const stageSchema = z.strictObject({
  id: id.optional(),
  title: text(120),
  figure: figureRefSchema,
  explanation: text(1200),
});

export const stepThroughSettingsSchema = z.strictObject({
  title: widgetTitleSchema,
  stages: z.array(stageSchema).min(2).max(12),
});

export type StepThroughSettings = z.infer<typeof stepThroughSettingsSchema>;
export type FigureStage = z.infer<typeof stageSchema>;
type StepThroughBlock = {
  id?: string;
  kind: "interactive";
  widget: "step-through-figure";
  settings: StepThroughSettings;
  caption: string;
  predict?: WidgetPrediction;
};

/** Server-computed answer for the optional predict-first gate (number of stages). */
export function stepThroughPredictionAnswer(settings: StepThroughSettings): number {
  return settings.stages.length;
}

export function checkStepThroughBlock(block: StepThroughBlock): Finding[] {
  const findings: Finding[] = [];
  const { settings } = block;

  const seenIds = new Set<string>();
  const seenRefs = new Set<string>();
  settings.stages.forEach((stage, i) => {
    if (stage.id) {
      if (seenIds.has(stage.id)) {
        findings.push({ level: "problem", field: `settings.stages.${i}.id`, message: `Stage ID “${stage.id}” is used more than once.` });
      }
      seenIds.add(stage.id);
    }
    const refKey = `${stage.figure.id}@${stage.figure.revision}`;
    if (seenRefs.has(refKey)) {
      findings.push({
        level: "warning",
        field: `settings.stages.${i}.figure`,
        message: `Stage ${i + 1} reuses figure ${refKey} from an earlier stage.`,
      });
    }
    seenRefs.add(refKey);
  });

  if (block.predict) {
    checkNumericPrediction(findings, block.predict, stepThroughPredictionAnswer(settings), "stage count", 2);
  }

  return findings;
}

export function stepThroughTextEquivalent(block: StepThroughBlock): string {
  const { settings } = block;
  const stageText = settings.stages
    .map((s, i) => `Stage ${i + 1} (${s.title}, figure ${s.figure.id} r${s.figure.revision}): ${s.explanation}`)
    .join(" ");
  return `${settings.title ?? "Step-through figure"} (${settings.stages.length} stages). ${stageText} Caption: ${block.caption}`;
}
