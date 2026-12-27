// Plain helpers for the staff editor: blank items, moving things about,
// reading half-finished drafts and typed numbers. No React, so they're easy to
// test. A draft is loose on purpose: numbers a writer hasn't typed yet are
// simply missing until validation asks for them.

import { blocks, definitionFor, readBlock } from "@/lib/course/lessons/blocks";
import { figureRefSchema } from "@/lib/course/content/figure";
import { FIGURES, figure } from "@/lib/course/lessons/blocks/figure";
import { blankStep, graphGap, graphOf, isRecord, str, finite, readSteps } from "@/lib/course/lessons/blocks/shared";
import { readChart } from "@/lib/course/content/schema";
import type { TopicPlan } from "@/lib/course/content/plan";
import type { Body, ActiveItemKind, QuestionBody, SectionBody } from "@/lib/course/content/types";
import type { LessonBlock } from "@/lib/course/lessons/types";
import { isUnitId } from "@/lib/course/practice/units";

export { FIGURES, blankStep };
export { blankGraph, firstWords } from "@/lib/course/lessons/blocks/shared";
export { blankWrite } from "@/lib/course/lessons/blocks/steps";
export { blankPredictionChoice } from "@/lib/course/lessons/blocks/motion-graph";

export type ChoiceBody = Extract<QuestionBody, { format: "choice" }>;
export type NumberBody = Extract<QuestionBody, { format: "number" }>;
export type Format = QuestionBody["format"];
export type BlockKind = LessonBlock["kind"];
export type Path = readonly (string | number)[];

export const BLOCK_KINDS = blocks.map(({ schema, name, hint }) => ({ kind: schema.shape.kind.value, name, hint }));

export const blockName = (kind: BlockKind) => BLOCK_KINDS.find((b) => b.kind === kind)?.name ?? kind;

export const CHOICE_IDS = ["a", "b", "c", "d"] as const;
export const REVEALS = ["area", "gradient"] as const;

/* --------------------------------- Numbers -------------------------------- */

/** Reads what someone typed. Accepts "−" (the real minus), "0." and "1e-3". Anything unfinished gives undefined. */
export function parseNumber(text: string): number | undefined {
  const t = text.trim().replace(/[−–]/g, "-");
  if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t)) return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}

export const numberText = (n: number | undefined) => (n === undefined ? "" : String(n));

/* ---------------------------------- Lists --------------------------------- */

export const insertAt = <T>(list: readonly T[], index: number, item: T): T[] => {
  const at = Math.min(Math.max(index, 0), list.length);
  return [...list.slice(0, at), item, ...list.slice(at)];
};

export const removeAt = <T>(list: readonly T[], index: number): T[] => list.filter((_, i) => i !== index);

/** Moves one item. Out of range does nothing. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return [...list];
  const rest = removeAt(list, from);
  return insertAt(rest, to, list[from]);
}

/** A copy with one value changed. `undefined` takes a field out, so it isn't sent. */
export function setIn<T>(root: T, path: Path, value: unknown): T {
  if (!path.length) return value as T;
  const [head, ...rest] = path;
  const here = root ?? (typeof head === "number" ? [] : {});
  const next = setIn((here as Record<string | number, unknown>)[head], rest, value);
  if (Array.isArray(here)) {
    const copy: unknown[] = [...here];
    copy[head as number] = next;
    return copy as T;
  }
  const copy = { ...(here as Record<string, unknown>) };
  if (next === undefined) delete copy[head as string];
  else copy[head as string] = next;
  return copy as T;
}

export const getIn = (root: unknown, path: Path): unknown =>
  path.reduce<unknown>((at, key) => (at as Record<string | number, unknown> | undefined)?.[key], root);

/* ------------------------------- Blank things ------------------------------ */

const SAFE = "bcdfghjkmnpqrstvwxz23456789";

/** `q21-` and six letters or digits. Says nothing about the answer. `pick` gives a number from 0 up to but not including its argument. */
export function newRef(prefix: string, pick: (n: number) => number) {
  const tail = Array.from({ length: 6 }, () => SAFE[pick(SAFE.length)]).join("");
  return `${prefix}-${tail}`;
}

export const questionPrefix = (topicId: string) => `q${topicId.replace(/\D/g, "")}`;

/** An ID for a new block, so questions can link to it later. */
export function newBlockId(kind: BlockKind, taken: readonly string[], pick: (n: number) => number) {
  const name = blocks.find((b) => b.schema.shape.kind.value === kind)?.idPrefix ?? kind;
  for (let i = 0; i < 20; i++) {
    const id = newRef(name, pick);
    if (!taken.includes(id)) return id;
  }
  return newRef(name, pick);
}

const blankChoices = (): ChoiceBody["choices"] =>
  CHOICE_IDS.map((id) => ({ id, md: "", ...(id === "a" ? {} : { reply: "" }) })) as unknown as ChoiceBody["choices"];

/** The marking rule of a stored answer, if it has a readable one. */
function markingOf(value: unknown): NumberBody["answer"]["marking"] | undefined {
  if (!isRecord(value)) return undefined;
  if (value.rule === "exact") return { rule: "exact" };
  if (value.rule === "measured") return { rule: "measured", range: finite(value.range) as number, reason: str(value.reason) };
  return undefined;
}

export function blankQuestion(skill: string, points: readonly string[] = [], format: Format = "choice"): QuestionBody {
  const shared = {
    skill,
    points: points as unknown as QuestionBody["points"],
    difficulty: 1 as const,
    marks: 1,
    prompt: "",
    hint: "",
    right: "",
    solution: [blankStep()],
    explain: { section: "", block: "", title: "" },
  };
  return format === "choice"
    ? { ...shared, format, answer: "a", choices: blankChoices() }
    : { ...shared, format, answer: { unit: "m/s", marking: { rule: "exact" }, md: "" } as NumberBody["answer"], units: ["m/s"], slips: [], otherwise: "" };
}

export function blankBlock(kind: BlockKind, id?: string): LessonBlock {
  return readBlock(kind, { id })!;
}

export const blankSlip = (): NumberBody["slips"][number] => ({ value: undefined as unknown as number, reply: "" });

export function blankSection({ opening = false, parts = [] }: {
  opening?: boolean;
  parts?: TopicPlan["sections"][number]["parts"];
} = {}): SectionBody {
  return {
    ...(opening && { opening: "" }),
    blocks: parts.map((part) => ({ kind: "goal", ...part })),
    quick: { points: [""], trap: "", recall: { prompt: "", answer: "" } },
  };
}

export const blankBody = (kind: ActiveItemKind, skill = "", points: readonly string[] = []): Body =>
  kind === "section" ? blankSection() : blankQuestion(skill, points);

/* ------------------------------ Changing format ---------------------------- */

const SHARED = ["skill", "points", "difficulty", "marks", "prompt", "picture", "graph", "chart", "reveal", "hint", "right", "solution", "explain"] as const;

/**
 * Switches between choice and number. What both share stays. What belongs to
 * the other format comes back if `parked` is what the writer had in that
 * format a moment ago.
 */
export function switchFormat(body: QuestionBody, format: Format, parked?: QuestionBody): QuestionBody {
  if (body.format === format) return body;
  const start = parked?.format === format ? parked : blankQuestion(body.skill, body.points, format);
  const next: Record<string, unknown> = { ...start };
  for (const key of SHARED) {
    delete next[key];
    if (key in body) next[key] = (body as Record<string, unknown>)[key];
  }
  return next as QuestionBody;
}

/* ----------------------------- Reading a draft ----------------------------- */

function blockOf(v: unknown): LessonBlock | null {
  return isRecord(v) ? readBlock(v.kind, v) : null;
}

function sectionOf(raw: unknown): SectionBody {
  const o = isRecord(raw) ? raw : {};
  const quick = isRecord(o.quick) ? o.quick : {};
  const recall = isRecord(quick.recall) ? quick.recall : {};
  const points = Array.isArray(quick.points) ? quick.points.map(str) : [];
  const shown = isRecord(quick.figure) ? figure.safeParse(quick.figure.figure).data : null;
  return {
    ...(typeof o.opening === "string" && { opening: o.opening }),
    blocks: (Array.isArray(o.blocks) ? o.blocks : []).flatMap((b) => blockOf(b) ?? []),
    quick: {
      points: points.length ? points : [""],
      trap: str(quick.trap),
      recall: { prompt: str(recall.prompt), answer: str(recall.answer) },
      ...(shown && { figure: { figure: shown, caption: str(isRecord(quick.figure) && quick.figure.caption) } }),
    },
  };
}

function questionOf(raw: unknown): QuestionBody {
  const o = isRecord(raw) ? raw : {};
  const graph = graphOf(o.graph);
  const chart = readChart(o.chart);
  const reveal: "area" | "gradient" | undefined = o.reveal === "area" ? "area" : o.reveal === "gradient" ? "gradient" : undefined;
  const explain = isRecord(o.explain) ? o.explain : {};
  const shared = {
    skill: str(o.skill),
    points: (Array.isArray(o.points) ? o.points.filter((p): p is string => typeof p === "string") : []) as unknown as QuestionBody["points"],
    difficulty: ([1, 2, 3].includes(o.difficulty as number) ? o.difficulty : 1) as 1 | 2 | 3,
    marks: finite(o.marks) as number,
    prompt: str(o.prompt),
    ...(o.picture !== undefined && { picture: figureRefSchema.safeParse(o.picture).data }),
    ...(graph && { graph }),
    ...(chart && { chart }),
    ...(reveal && { reveal }),
    hint: str(o.hint),
    right: str(o.right),
    solution: readSteps(o.solution),
    explain: { section: str(explain.section), block: str(explain.block), title: str(explain.title) },
  };
  if (o.format === "number") {
    const a = isRecord(o.answer) ? o.answer : {};
    const slips = (Array.isArray(o.slips) ? o.slips : []).filter(isRecord).map((s) => ({
      value: finite(s.value),
      ...(finite(s.tolerance) !== undefined && { tolerance: finite(s.tolerance) }),
      reply: str(s.reply),
      ...(typeof s.misconception === "string" && s.misconception && { misconception: s.misconception }),
    }));
    const units = (Array.isArray(o.units) ? o.units : []).filter(isUnitId);
    return {
      ...shared,
      format: "number",
      answer: {
        value: finite(a.value),
        unit: isUnitId(a.unit) ? a.unit : "m/s",
        ...(markingOf(a.marking) && { marking: markingOf(a.marking) }),
        // An old revision's range is kept until the editor chooses a rule, so nothing changes unseen.
        ...(!markingOf(a.marking) && finite(a.tolerance) !== undefined && { tolerance: finite(a.tolerance) }),
        ...(finite(a.figures) !== undefined && { figures: finite(a.figures) }),
        md: str(a.md),
      } as NumberBody["answer"],
      units: [...new Set(units)],
      slips: slips as NumberBody["slips"],
      otherwise: str(o.otherwise),
      ...(typeof o.sum === "string" && { sum: o.sum }),
    };
  }
  const list = Array.isArray(o.choices) ? o.choices : [];
  const choices = CHOICE_IDS.map((id, i) => {
    const c = isRecord(list[i]) ? list[i] : {};
    const chart = readChart(c.chart);
    return {
      id,
      md: str(c.md),
      ...(c.picture !== undefined && { picture: figureRefSchema.safeParse(c.picture).data }),
      ...(chart && { chart }),
      ...(typeof c.reply === "string" && { reply: c.reply }),
      ...(typeof c.misconception === "string" && c.misconception && { misconception: c.misconception }),
    };
  }) as unknown as ChoiceBody["choices"];
  return {
    ...shared,
    format: "choice",
    answer: CHOICE_IDS.includes(o.answer as "a") ? (o.answer as "a") : "a",
    choices,
    ...(o.ordered === true && { ordered: true }),
  };
}

/** Whatever was saved, made safe to edit: every field the editor reads is there, and nothing unknown is kept. */
export const normaliseDraft = (raw: unknown, kind: ActiveItemKind): Body => (kind === "section" ? sectionOf(raw) : questionOf(raw));

/* -------------------------------- Saving ---------------------------------- */

const emptyOptional = (v: unknown) => v === undefined || v === "";

/** What is sent: no empty optional text, nothing that belongs to the other format, and no leftovers on the right choice. */
export function cleanBody(body: Body): Body {
  const copy = JSON.parse(JSON.stringify(body)) as Record<string, unknown>;
  if ("blocks" in copy) {
    for (const block of copy.blocks as LessonBlock[]) {
      if (emptyOptional(block.id)) delete block.id;
      definitionFor(block).clean();
    }
    return copy as unknown as Body;
  }
  if (copy.sum === "" || copy.format === "choice") delete copy.sum;
  if (copy.format === "choice") {
    for (const c of copy.choices as Record<string, unknown>[]) {
      if (emptyOptional(c.reply) || c.id === copy.answer) delete c.reply;
      if (emptyOptional(c.misconception) || c.id === copy.answer) delete c.misconception;
    }
    if (copy.ordered !== true) delete copy.ordered;
  } else {
    for (const s of copy.slips as Record<string, unknown>[]) if (emptyOptional(s.misconception)) delete s.misconception;
    const answer = copy.answer as Record<string, unknown>;
    if (answer.figures === undefined) delete answer.figures;
  }
  return copy as unknown as Body;
}

export const bodyJson = (body: Body) => JSON.stringify(cleanBody(body));

/* -------------------------------- Previewing ------------------------------- */

/** The first thing missing before a preview can be drawn, in words, or null. Not the same as a finished draft. */
export function previewGap(body: Body): string | null {
  if ("blocks" in body) {
    for (const [i, b] of body.blocks.entries()) {
      const gap = definitionFor(b).previewGap(`block ${i + 1}`);
      if (gap) return gap;
    }
    return null;
  }
  if (!("format" in body)) return "Open this item on the review page.";
  const gap = graphGap(body.graph, "the question’s graph");
  if (gap) return gap;
  if (body.format === "number") {
    const { answer, slips } = body;
    if (typeof answer.value !== "number") return "Fill in the answer’s value";
    if (answer.marking?.rule === "measured" && typeof answer.marking.range !== "number") return "Fill in the reading range";
    if (!isUnitId(answer.unit)) return "Choose the answer’s unit";
    if (slips.some((s) => typeof s.value !== "number")) return "Fill in the value of every wrong answer";
  }
  return null;
}

/* ------------------------------ Names for people ---------------------------- */

export function blockTitle(block: LessonBlock): string {
  return definitionFor(block).title();
}
