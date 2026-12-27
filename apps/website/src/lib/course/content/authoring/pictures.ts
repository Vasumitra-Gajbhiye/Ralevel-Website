import type { FigureRef } from "../figure";
import { resolveFigure } from "../../figures/references";
import type { Item } from "../types";
import { drawFigure } from "./figures";

/** Every `{ id, revision }` under a `picture` or `figure` key. */
function refs(value: unknown, found: FigureRef[] = []) {
  if (!value || typeof value !== "object") return found;
  for (const [key, child] of Object.entries(value)) {
    if ((key === "picture" || key === "figure") && typeof child?.id === "string") found.push(child);
    else refs(child, found);
  }
  return found;
}

/**
 * What a checker may see of the figures a body names: the description students
 * get and, for a question's own picture, the drawing. Never the source, whose
 * answer list would give the key away.
 */
export async function pictures(body: unknown, items: readonly Item[]) {
  const record = (ref: FigureRef) =>
    resolveFigure(items.find((i): i is Item<"figure"> => i.kind === "figure" && i.ref === ref.id), ref, true);
  const figures = refs(body).flatMap((ref) => {
    const found = record(ref);
    return found ? [{ ...ref, desc: found.source.desc }] : [];
  });
  const own = (body as { picture?: FigureRef }).picture;
  const source = own && record(own)?.source;
  return { ...(figures.length && { figures }), ...(source && { png: (await drawFigure(source)).png }) };
}
