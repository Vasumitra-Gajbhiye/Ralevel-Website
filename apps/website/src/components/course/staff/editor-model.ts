// Plain helpers for the staff editor: blank items, moving things about,
// reading half-finished drafts and typed numbers. No React, so they're easy to
// test. A draft is loose on purpose: numbers a writer hasn't typed yet are
// simply missing until validation asks for them.

import { readChart } from "@/lib/course/content/schema";
import type { Body, ItemKind, QuestionBody, SectionBody } from "@/lib/course/content/types";
import type { FigureId, LessonBlock, MotionGraph, WriteFirst } from "@/lib/course/lessons/types";
import { T_MAX, V_MAX } from "@/lib/course/motion-graph";
import { isUnitId } from "@/lib/course/practice/units";

export type ChoiceBody = Extract<QuestionBody, { format: "choice" }>;
export type NumberBody = Extract<QuestionBody, { format: "number" }>;
export type Format = QuestionBody["format"];
export type BlockKind = LessonBlock["kind"];
export type Path = readonly (string | number)[];

export const BLOCK_KINDS: { kind: BlockKind; name: string; hint: string }[] = [
  { kind: "text", name: "Text", hint: "A few paragraphs of explanation." },
  { kind: "formula", name: "Formula", hint: "A relationship and when it applies." },
  { kind: "trap", name: "Watch out", hint: "A common mistake." },
  { kind: "steps", name: "Steps", hint: "A method, one step at a time." },
  { kind: "example", name: "Worked example", hint: "A question with its working." },
  { kind: "figure", name: "Figure", hint: "One of our drawn figures." },
  { kind: "motion-graph", name: "Interactive graph", hint: "A graph students can change." },
  { kind: "goal", name: "Part of the section", hint: "A heading that starts something a student can do, then stop." },
  { kind: "ask", name: "Think first", hint: "A question to think about before the notes answer it. Never marked." },
];

export const blockName = (kind: BlockKind) => BLOCK_KINDS.find((b) => b.kind === kind)?.name ?? kind;

export const FIGURES: { id: FigureId; name: string }[] = [
  { id: "journey", name: "A journey on a map" },
  { id: "three-graphs", name: "Three motion graphs" },
  { id: "secant-tangent", name: "Secant and tangent" },
  { id: "free-fall-apparatus", name: "Free-fall apparatus" },
  { id: "projectile", name: "A projectile" },
  { id: "area-split", name: "Area as a rectangle and a triangle" },
  { id: "launch", name: "A launch at an angle" },
];

export const CHOICE_IDS = ["a", "b", "c", "d"] as const;
export const REVEALS = ["area", "gradient"] as const;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" ? v : "");
const finite = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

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
  const name = kind === "motion-graph" ? "graph" : kind;
  for (let i = 0; i < 20; i++) {
    const id = newRef(name, pick);
    if (!taken.includes(id)) return id;
  }
  return newRef(name, pick);
}

/** Numbers start empty, so a writer has to choose them. */
export const blankGraph = (): MotionGraph => ({}) as MotionGraph;

export const blankStep = () => ({ title: "", md: "" });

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
  const at = id ? { id } : {};
  switch (kind) {
    case "text":
      return { ...at, kind, md: "" };
    case "formula":
      return { ...at, kind, tex: "", condition: "" };
    case "trap":
      return { ...at, kind, title: "", md: "" };
    case "steps":
      return { ...at, kind, title: "", steps: [blankStep()] };
    case "example":
      return { ...at, kind, title: "", question: "", steps: [blankStep()], answer: "" };
    case "figure":
      return { ...at, kind, figure: "journey", caption: "" };
    case "motion-graph":
      return {
        ...at,
        kind,
        graph: blankGraph(),
        prediction: {
          intro: "",
          question: "",
          answer: undefined as unknown as number,
          choices: [blankPredictionChoice(), blankPredictionChoice()],
          next: { end: undefined as unknown as number, prompt: "", done: "" },
        },
      };
    case "goal":
      return { ...at, kind, title: "" };
    case "ask":
      return { ...at, kind, prompt: "", answer: "" };
  }
}

export const blankPredictionChoice = () => ({ value: undefined as unknown as number, reply: "" });

export const blankSlip = (): NumberBody["slips"][number] => ({ value: undefined as unknown as number, reply: "" });

export function blankSection({ opening = false }: { opening?: boolean } = {}): SectionBody {
  return {
    ...(opening && { opening: "" }),
    blocks: [],
    quick: { points: [""], trap: "", recall: { prompt: "", answer: "" } },
  };
}

export const blankBody = (kind: ItemKind, skill = "", points: readonly string[] = []): Body =>
  kind === "section" ? blankSection() : blankQuestion(skill, points);

/* ------------------------------ Changing format ---------------------------- */

const SHARED = ["skill", "points", "difficulty", "marks", "prompt", "graph", "chart", "reveal", "hint", "right", "solution", "explain"] as const;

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

const steps = (v: unknown) => {
  const list = Array.isArray(v) ? v.filter(isRecord).map((s) => ({ title: str(s.title), md: str(s.md) })) : [];
  return list.length ? list : [blankStep()];
};

/** The task to do on paper first, if the block has one. */
function writeOf(v: unknown): WriteFirst | undefined {
  if (!isRecord(v)) return undefined;
  const check = Array.isArray(v.check) ? v.check.map(str) : [];
  return { prompt: str(v.prompt), check: check.length ? check : [""] };
}

export const blankWrite = (): WriteFirst => ({ prompt: "", check: [""] });

function graphOf(v: unknown): MotionGraph | undefined {
  if (!isRecord(v)) return undefined;
  const { start, end, duration } = v;
  return { start: finite(start), end: finite(end), duration: finite(duration) } as MotionGraph;
}

function blockOf(v: unknown): LessonBlock | null {
  if (!isRecord(v)) return null;
  const id = typeof v.id === "string" && v.id ? { id: v.id } : {};
  switch (v.kind) {
    case "text":
      return { ...id, kind: "text", md: str(v.md) };
    case "formula":
      return { ...id, kind: "formula", tex: str(v.tex), condition: str(v.condition) };
    case "trap":
      return { ...id, kind: "trap", title: str(v.title), md: str(v.md) };
    case "steps": {
      const write = writeOf(v.write);
      return { ...id, kind: "steps", title: str(v.title), ...(typeof v.md === "string" && { md: v.md }), steps: steps(v.steps), ...(write && { write }) };
    }
    case "example": {
      const graph = graphOf(v.graph);
      return { ...id, kind: "example", title: str(v.title), question: str(v.question), ...(graph && { graph }), steps: steps(v.steps), answer: str(v.answer) };
    }
    case "figure": {
      const known = FIGURES.some((f) => f.id === v.figure);
      return { ...id, kind: "figure", figure: known ? (v.figure as FigureId) : "journey", caption: str(v.caption) };
    }
    case "motion-graph": {
      const p = isRecord(v.prediction) ? v.prediction : {};
      const next = isRecord(p.next) ? p.next : {};
      const choices = (Array.isArray(p.choices) ? p.choices : []).filter(isRecord).map((c) => ({ value: finite(c.value), reply: str(c.reply) }));
      return {
        ...id,
        kind: "motion-graph",
        graph: graphOf(v.graph) ?? blankGraph(),
        prediction: {
          intro: str(p.intro),
          question: str(p.question),
          answer: finite(p.answer),
          choices: choices.length ? choices : [blankPredictionChoice(), blankPredictionChoice()],
          next: { end: finite(next.end), prompt: str(next.prompt), done: str(next.done) },
          ...(typeof p.working === "string" && p.working && { working: p.working }),
        },
      } as LessonBlock;
    }
    case "goal":
      return {
        ...id,
        kind: "goal",
        title: str(v.title),
        ...(typeof v.scope === "string" && v.scope && { scope: v.scope }),
        ...(typeof v.done === "string" && v.done && { done: v.done }),
      };
    case "ask":
      return { ...id, kind: "ask", prompt: str(v.prompt), answer: str(v.answer) };
    default:
      return null;
  }
}

function sectionOf(raw: unknown): SectionBody {
  const o = isRecord(raw) ? raw : {};
  const quick = isRecord(o.quick) ? o.quick : {};
  const recall = isRecord(quick.recall) ? quick.recall : {};
  const points = Array.isArray(quick.points) ? quick.points.map(str) : [];
  const shown = isRecord(quick.figure) && FIGURES.some((f) => f.id === (quick.figure as Record<string, unknown>).figure) ? quick.figure : null;
  return {
    ...(typeof o.opening === "string" && { opening: o.opening }),
    blocks: (Array.isArray(o.blocks) ? o.blocks : []).flatMap((b) => blockOf(b) ?? []),
    quick: {
      points: points.length ? points : [""],
      trap: str(quick.trap),
      recall: { prompt: str(recall.prompt), answer: str(recall.answer) },
      ...(shown && { figure: { figure: shown.figure as FigureId, caption: str(shown.caption) } }),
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
    ...(graph && { graph }),
    ...(chart && { chart }),
    ...(reveal && { reveal }),
    hint: str(o.hint),
    right: str(o.right),
    solution: steps(o.solution),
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
export const normaliseDraft = (raw: unknown, kind: ItemKind): Body => (kind === "section" ? sectionOf(raw) : questionOf(raw));

/* -------------------------------- Saving ---------------------------------- */

const emptyOptional = (v: unknown) => v === undefined || v === "";

/** What is sent: no empty optional text, nothing that belongs to the other format, and no leftovers on the right choice. */
export function cleanBody(body: Body): Body {
  const copy = JSON.parse(JSON.stringify(body)) as Record<string, unknown>;
  if ("blocks" in copy) {
    for (const block of copy.blocks as Record<string, unknown>[]) {
      if (emptyOptional(block.id)) delete block.id;
      if (block.kind === "steps" && emptyOptional(block.md)) delete block.md;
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

const graphGap = (g: Partial<MotionGraph> | undefined, where: string): string | null => {
  if (!g) return null;
  const ok = (v: unknown, max: number) => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= max;
  if (!ok(g.start, V_MAX) || !ok(g.end, V_MAX) || !ok(g.duration, T_MAX) || (g.duration as number) <= 0) {
    return `Fill in the start, end and duration of ${where} (velocities up to ${V_MAX} m s⁻¹, time up to ${T_MAX} s)`;
  }
  return null;
};

/** The first thing missing before a preview can be drawn, in words, or null. Not the same as a finished draft. */
export function previewGap(body: Body): string | null {
  if ("blocks" in body) {
    for (const [i, b] of body.blocks.entries()) {
      const at = `block ${i + 1}`;
      if (b.kind === "example") {
        const gap = graphGap(b.graph, `the graph in ${at}`);
        if (gap) return gap;
      }
      if (b.kind === "motion-graph") {
        const gap = graphGap(b.graph, `the graph in ${at}`);
        if (gap) return gap;
        const { prediction: p } = b;
        const numbers = [p.answer, p.next.end, ...p.choices.map((c) => c.value)];
        if (numbers.some((n) => typeof n !== "number" || !Number.isFinite(n))) {
          return `Fill in the numbers in ${at}’s question, choices and next step`;
        }
      }
    }
    return null;
  }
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

/** The first few words of some text, for a card heading. Markdown and maths are trimmed to plain words. */
export function firstWords(text: string, count = 6) {
  const plain = text.replace(/\$+[^$]*\$+/g, " … ").replace(/[*_`#>\[\]()]/g, "").replace(/\s+/g, " ").trim();
  const words = plain.split(" ").filter(Boolean);
  return words.length > count ? `${words.slice(0, count).join(" ")}…` : words.join(" ");
}

export function blockTitle(block: LessonBlock): string {
  switch (block.kind) {
    case "text":
      return firstWords(block.md);
    case "formula":
      return firstWords(block.tex.replace(/\\[a-z]+/g, " "), 4);
    case "trap":
    case "steps":
    case "example":
    case "goal":
      return firstWords(block.title);
    case "ask":
      return firstWords(block.prompt);
    case "figure":
      return FIGURES.find((f) => f.id === block.figure)?.name ?? "";
    case "motion-graph":
      return firstWords(block.prediction.question);
  }
}
