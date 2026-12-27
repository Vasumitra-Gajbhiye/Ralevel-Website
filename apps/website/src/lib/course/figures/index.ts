import "server-only";
import { ContentError } from "../content/errors";
import { figureSourceSchema, type FigureSource } from "../content/figure";
import { changeItem } from "../content/store";
import { latestRevision, type Item } from "../content/types";
import { saveDraft, type Actor } from "../content/workflow";
import type { CourseKey } from "../ids";
import { renderFigure } from "./draw";

export { drawFigure, renderFigure } from "./draw";

type SaveFigure = {
  course: CourseKey;
  topicId: string;
  actor: Actor;
  source: FigureSource;
  version?: number;
  note?: string;
};

/** Only trusted server callers supply the actor and target course. */
export async function saveFigure({ course, topicId, actor, source: raw, version = 0, note }: SaveFigure): Promise<Item<"figure">> {
  const source = figureSourceSchema.parse(raw);
  const { svg, findings } = renderFigure(source);
  const problems = findings.filter((f) => f.level === "problem");
  if (problems.length) throw new ContentError(422, "Fix the figure first.", "problems", problems.map((f) => f.message));
  return changeItem({ course, topicId, kind: "figure", ref: source.id }, version, (item) => {
    const body = { source, svg, sourceRevision: latestRevision(item) + 1 };
    return saveDraft(item, actor, { body, note }, new Date());
  }, { create: true }) as Promise<Item<"figure">>;
}
