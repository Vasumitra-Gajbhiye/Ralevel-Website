import "server-only";
import { courseSettings } from "../../settings";
import type { Kind } from "../mcp/instructions";
import type { FigureRecord } from "../figure";
import type { Item } from "../types";
import { approved } from "./queue";
import { validate } from "./validate";
import { samples } from "./widgets";

export function examples(kind: Kind, items: Item[]) {
  if (kind === "interactive") return samples;
  const model = items.filter(i => i.topicId === courseSettings.model.topicId && i.kind === kind);
  const result: unknown[] = [];
  for (const item of model) {
    const revision = approved(item);
    if (!revision) continue;
    // An early human approval must not expose a key before the blind check.
    if (kind === "question" && revision.origin === "ai" && !revision.blind) continue;
    if (kind === "figure") result.push((revision.body as FigureRecord).source);
    else if (kind !== "check") {
      const { ref, topicId } = item;
      const checked = validate({ kind, ref }, revision.body, topicId, items);
      if (!checked.errors.length) result.push({ ref, body: checked.body });
    }
    if (result.length === 2) break;
  }
  return result;
}
