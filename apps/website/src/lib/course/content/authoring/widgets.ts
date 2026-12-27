import { evaluateExpression } from "../../calc";
import { checkInteractiveBlock, interactiveBlockSchema, interactiveTextEquivalent, type InteractiveBlock } from "../../lessons/blocks/interactive";
import { formulaInitialValues, formulaPredictionAnswer, formulaTableRows } from "../../lessons/blocks/interactive/formula-explorer";
import { computeReadouts, graphInitialValues, graphPredictionAnswer, graphTableRows } from "../../lessons/blocks/interactive/graph-explorer";
import { WIDGET_SAMPLES } from "../../lessons/blocks/interactive/samples";
import { stepThroughPredictionAnswer } from "../../lessons/blocks/interactive/step-through-figure";
import { toVectorXY, vectorPredictionAnswer, vectorResultant } from "../../lessons/blocks/interactive/vector-board";
import { ContentError } from "../errors";
import { widgetImage } from "./widget-image";
import { shapeProblems } from "../schema";

// The widget kit and safe calculator as the authoring tools use them.

export const samples: InteractiveBlock[] = WIDGET_SAMPLES.map(s => s.block);

/** A sum with no units. Data-sheet constants such as g and c are known by name. */
export function calculate(sum: string) {
  const result = evaluateExpression(sum, { allowConstants: true, allowVariables: false, angleMode: "deg" });
  return result.ok ? { ok: true as const, value: result.value } : { ok: false as const, error: result.error };
}

/** What the widget would show at its starting settings. */
function values(block: InteractiveBlock) {
  switch (block.widget) {
    case "formula-explorer": {
      const { settings } = block;
      const start = formulaInitialValues(settings);
      return {
        start, result: formulaPredictionAnswer(settings),
        tables: settings.quantities.map(q => ({ varies: q.id, rows: formulaTableRows(settings, start, q.id) })),
      };
    }
    case "graph-explorer": {
      const { settings } = block;
      const start = graphInitialValues(settings);
      return { start, readouts: computeReadouts(settings, start), prediction: graphPredictionAnswer(settings), rows: graphTableRows(settings, start) };
    }
    case "vector-board": {
      const vectors = block.settings.vectors.map((v, i) => toVectorXY(v, i));
      return {
        vectors, prediction: vectorPredictionAnswer(block.settings),
        ...(block.settings.task === "add" && { resultant: vectorResultant(vectors) }),
      };
    }
    case "step-through-figure":
      return { stages: block.settings.stages.map(({ title, figure }) => ({ title, figure })), prediction: stepThroughPredictionAnswer(block.settings) };
  }
}

export async function preview(raw: unknown, runId: string) {
  const parsed = interactiveBlockSchema.safeParse(raw);
  if (!parsed.success) throw new ContentError(422, "Check the block against get_examples.", "problems", shapeProblems(parsed.error));
  const block = parsed.data as InteractiveBlock;
  const findings = checkInteractiveBlock(block);
  const errors = findings.filter(f => f.level === "problem").map(f => f.message);
  const warnings = findings.filter(f => f.level === "warning").map(f => f.message);
  return { ok: !errors.length, errors, warnings, ...(!errors.length && { text: interactiveTextEquivalent(block), values: values(block), png: await widgetImage(block, runId, warnings) }) };
}
