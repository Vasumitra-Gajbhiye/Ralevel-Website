import { interactiveSchema, widgets, widgetSettings, type InteractiveBlock } from "../../lessons/blocks/interactive";
import { evaluate } from "../../practice/calculator";
import { ContentError } from "../errors";
import type { Finding } from "../findings";

// Phase 4 adapter. Replace the preview and samples with the gallery exports.
export const calculate = evaluate;
export const samples: InteractiveBlock[] = [];
type Widget = { check(block: InteractiveBlock): Finding[]; textEquivalent(block: InteractiveBlock): string };
async function renderPreview(_block: InteractiveBlock): Promise<{ png: Uint8Array; values: unknown }> {
  throw new ContentError(409, "Interactive previews are not available yet. Use a figure and describe the widget in wanted.");
}
export async function preview(raw: unknown) {
  const block = interactiveSchema.safeParse(raw).data;
  if (!block) throw new ContentError(422, "Supply a kit block with widget, settings and caption.");
  const widget = (widgets as Partial<Record<string, Widget>>)[block.widget];
  if (!widget) throw new ContentError(409, "That widget is not available yet. Use a figure and describe it in wanted.");
  const schema = (widgetSettings as Record<string, import("zod").z.ZodType>)[block.widget];
  if (!schema.safeParse(block.settings).success) throw new ContentError(422, "Check the widget settings against get_examples.");
  return { ...await renderPreview(block), findings: widget.check(block), text: widget.textEquivalent(block) };
}
