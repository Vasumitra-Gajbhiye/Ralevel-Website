import katex from "katex";
import { checkInteractiveBlock, type InteractiveBlock } from "../../lessons/blocks/interactive";
import { alike, wordOverlap, WORDS_ALONE } from "../alike";
import { fieldName } from "../findings";
import { bodySchema, shapeProblems } from "../schema";
import { checkBody } from "../staff";
import type { Item, QuestionBody, SectionBody } from "../types";
import { current, type Slot } from "./queue";
import { context, planProblems } from "./topics";

// Include nested fields outside the editor's Markdown checks, such as plan
// summaries and labels. Only a formula's tex field is bare display maths.
export function maths(value: unknown, path = "body", errors: string[] = []) {
  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) maths(child, path + "." + key, errors);
  } else if (typeof value === "string") {
    function render(tex: string, displayMode: boolean) {
      try {
        katex.renderToString(tex, { displayMode, strict: "error", throwOnError: true, trust: false });
      } catch {
        errors.push(`Fix the maths in ${path} (${tex.slice(0, 80)}).`);
      }
    }
    if (path.endsWith(".tex")) render(value, true);
    else {
      const plain = value.replace(/\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g, (_, display, inline) => {
        render(display ?? inline, display !== undefined);
        return " ";
      });
      if (plain.includes("$") || /\\[a-zA-Z()[\]{}]|[_^]\{/.test(plain)) errors.push(`Enclose maths in matching $ signs in ${path}.`);
    }
  }
  return errors;
}

const prose = (s: SectionBody) => s.blocks.flatMap(b => b.kind === "text" ? [b.md] : []).join(" ");

export function validate(slot: Slot, raw: unknown, topicId: string, items: Item[], glossary?: readonly string[]) {
  const { kind, ref } = slot;
  const parsed = bodySchema(kind).safeParse(raw);
  const errors = maths(raw);
  const warnings: string[] = [];
  if (!parsed.success) return { errors: [...errors, ...shapeProblems(parsed.error)], warnings };
  const body = parsed.data;
  for (const finding of checkBody(kind, ref, body, context(items, topicId, ref, glossary))) {
    (finding.level === "problem" ? errors : warnings).push(fieldName(finding));
  }
  // The section checks report widget problems only.
  for (const block of "blocks" in body ? body.blocks : []) {
    if (block.kind !== "interactive") continue;
    for (const finding of checkInteractiveBlock(block as InteractiveBlock)) {
      if (finding.level === "warning") warnings.push(finding.message);
    }
  }
  if ("sections" in body) {
    errors.push(...planProblems(body, topicId, items));
    if (Object.values(body.checks).flat().length < body.points.length) warnings.push("Plan a separate lesson check for each point.");
    if (Object.keys(body.reserves).length < body.points.length) warnings.push("Plan enough skills for each point to have a reserve.");
    for (const section of body.sections) {
      if (section.points.length > 1 && section.points.some(id => !body.evidence?.[id])) {
        warnings.push(`Name the explanation, example and quick revision evidence for each point in ${section.id}.`);
      }
    }
    if (Object.values(body.smaller ?? {}).some(s => s.review.status !== "unverified")) errors.push("Leave smaller steps unverified for a reviewer.");
  }
  if ("format" in body) {
    if (body.format === "number" && !body.sum) errors.push("Supply the sum behind the number answer.");
    if (slot.point && body.points[0] !== slot.point) errors.push(`Test ${slot.point} and list it first in points.`);
    if (slot.skill && body.skill !== slot.skill) errors.push(`Use the assigned skill ${slot.skill}.`);
    if (slot.section && body.explain.section !== slot.section) errors.push(`Link to ${slot.section}.`);
  }
  for (const item of items) {
    if (item.kind !== kind || (item.ref === ref && item.topicId === topicId)) continue;
    const other = current(item)?.body;
    if (!other) continue;
    if ("format" in body && alike(body, other as QuestionBody)) warnings.push(`Compare the question with ${item.ref}. They look alike.`);
    if ("blocks" in body && wordOverlap(prose(body), prose(other as SectionBody)) >= WORDS_ALONE) warnings.push(`Check for repeated wording from ${item.ref}.`);
  }
  return { body, errors, warnings };
}
