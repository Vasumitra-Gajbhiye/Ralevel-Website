import "server-only";
import { checkSourceAnswers } from "@ralevel/figures";
import { figureSourceSchema, type FigureRef, type FigureRecord, type FigureSource } from "../content/figure";
import type { Finding } from "../content/findings";
import { hiddenUpTo, latestRevision, type Item } from "../content/types";

export type FigureContext = {
  figures?: readonly Item<"figure">[];
  publishing?: boolean;
};

export function resolveFigure(item: Item<"figure"> | undefined, ref: FigureRef, preview: boolean): FigureRecord | undefined {
  if (!item || item.kind !== "figure" || item.ref !== ref.id || ref.revision <= hiddenUpTo(item)) return;
  if (!preview && !item.approvals.some((a) => a.revision === ref.revision)) return;
  const record = preview && item.draft && latestRevision(item) + 1 === ref.revision
    ? item.draft.body
    : item.revisions.find((r) => r.revision === ref.revision)?.body;
  if (record?.source.id === ref.id) return record;
}

export function checkPicture(
  context: FigureContext, field: string, ref: FigureRef | string | undefined, use: FigureSource["use"], answers: string[] = [],
): Finding[] {
  if (!ref || typeof ref === "string") return [];
  const item = context.figures?.find((i) => i.ref === ref.id);
  const record = resolveFigure(item, ref, true);
  const problem = (message: string): Finding[] => [{ field, level: "problem", message: `Figure ${ref.id} version ${ref.revision} ${message}.` }];
  if (!record) return problem("is missing or hidden");
  if (record.source.use !== use) return problem(use === "notes" ? "is for questions" : "is for notes");
  if (context.publishing && !resolveFigure(item, ref, false)) return problem("needs approval first");
  if (answers.length && use === "question") {
    const source = figureSourceSchema.safeParse(record.source);
    if (!source.success || source.data.use !== "question") return problem("has an invalid source");
    const { errors, notes } = checkSourceAnswers(source.data, answers);
    return [
      ...errors.map((message): Finding => ({ field, level: "problem", message })),
      ...notes.map((message): Finding => ({ field, level: "warning", message })),
    ];
  }
  return [];
}
