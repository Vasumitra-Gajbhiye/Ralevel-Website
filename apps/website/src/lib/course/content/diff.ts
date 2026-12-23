// What changed between two revisions, field by field, for a reviewer. Text is
// cut so that maths, bold and links stay whole and can be shown as a student
// sees them. Pure and client-safe.

import { markingWords } from "./marking-words";
import { describeChart } from "../chart";
import type { LessonBlock, Step } from "../lessons/types";
import { UNITS, type UnitId } from "../practice/units";
import type { Body, QuestionBody, SectionBody } from "./types";

/** One labelled piece of text. `key` matches it with the same piece in another revision. */
export type Field = { key: string; label: string; md: string };

export type DiffPart = { kind: "same" | "removed" | "added"; md: string; /** Stands on its own line. */ block?: boolean };
export type FieldDiff = { key: string; label: string; change: "added" | "removed" | "changed"; parts: DiffPart[] };

const stepFields = (key: string, label: string, steps: readonly Step[]): Field[] =>
  steps.map((step, i) => ({ key: `${key}.${i}`, label: `${label}, step ${i + 1}`, md: `**${step.title}**\n\n${step.md}` }));

const graphText = (g: { start: number; end: number; duration: number }) => `${g.start} to ${g.end} m/s over ${g.duration} s`;

const BLOCK_NAMES: Record<LessonBlock["kind"], string> = {
  text: "Text",
  formula: "Formula",
  trap: "Watch out",
  steps: "Steps",
  example: "Worked example",
  figure: "Figure",
  "motion-graph": "Interactive graph",
  goal: "Part of the section",
  ask: "Think first",
};

function blockFields(block: LessonBlock, key: string): Field[] {
  const name = BLOCK_NAMES[block.kind];
  const at = (part: string, label: string, md: string | undefined): Field[] => (md ? [{ key: `${key}.${part}`, label, md }] : []);
  switch (block.kind) {
    case "text":
      return at("md", name, block.md);
    case "formula":
      return [...at("tex", name, `$$${block.tex}$$`), ...at("condition", `${name}, when it applies`, block.condition)];
    case "trap":
      return at("md", `${name}: ${block.title}`, `**${block.title}**\n\n${block.md}`);
    case "steps":
      return [
        ...at("md", `${name}: ${block.title}`, `**${block.title}**\n\n${block.md ?? ""}`),
        ...at("write", `${block.title}, to write first`, block.write?.prompt),
        ...stepFields(`${key}.steps`, block.title, block.steps),
        ...at("check", `${block.title}, what to check`, block.write?.check.map((c) => `- ${c}`).join("\n")),
      ];
    case "example":
      return [
        ...at("question", `${name}: ${block.title}`, `**${block.title}**\n\n${block.question}`),
        ...at("graph", `${block.title}, graph`, block.graph && graphText(block.graph)),
        ...stepFields(`${key}.steps`, block.title, block.steps),
        ...at("answer", `${block.title}, answer`, block.answer),
      ];
    case "figure":
      return at("figure", name, `Figure “${block.figure}”. ${block.caption}`);
    case "motion-graph": {
      const { prediction: p } = block;
      return [
        ...at("graph", name, graphText(block.graph)),
        ...at("prediction", `${name}, prediction`, `${p.intro}\n\n${p.question}\n\nAnswer: ${p.answer} m`),
        ...p.choices.flatMap((c, i) => at(`choice-${i}`, `${name}, reply to ${c.value} m`, c.reply)),
        ...at("next", `${name}, what to try next`, `${p.next.prompt}\n\nAt ${p.next.end} m/s: ${p.next.done}`),
        ...at("working", `${name}, calculation offered`, p.working),
      ];
    }
    case "goal":
      return [
        ...at("title", `${name}: ${block.title}`, `**${block.title}**${block.scope ? `\n\n${block.scope}` : ""}`),
        ...at("done", `${block.title}, where it ends`, block.done),
      ];
    case "ask":
      return [...at("prompt", name, block.prompt), ...at("answer", `${name}, answer`, block.answer)];
  }
}

function sectionFields({ opening, blocks, quick }: SectionBody): Field[] {
  const seen = new Map<string, number>();
  return [
    ...(opening ? [{ key: "opening", label: "Opening question", md: opening }] : []),
    ...blocks.flatMap((block) => {
      // A block without an ID is matched by its kind and turn, so adding one elsewhere isn't a change to it.
      const n = (seen.get(block.kind) ?? 0) + 1;
      if (!block.id) seen.set(block.kind, n);
      return blockFields(block, block.id ?? `${block.kind}-${n}`);
    }),
    ...quick.points.map((md, i) => ({ key: `quick.${i}`, label: `Quick revision, point ${i + 1}`, md })),
    { key: "quick.trap", label: "Quick revision, watch out", md: quick.trap },
    { key: "quick.recall", label: "Quick revision, recall", md: `${quick.recall.prompt}\n\n${quick.recall.answer}` },
    ...(quick.figure ? [{ key: "quick.figure", label: "Quick revision, figure", md: `Figure “${quick.figure.figure}”. ${quick.figure.caption}` }] : []),
  ];
}

const unit = (id: UnitId) => UNITS[id].label;

function questionFields(q: QuestionBody): Field[] {
  const mixUp = (id?: string) => (id ? `\n\nMix-up: ${id}` : "");
  return [
    { key: "prompt", label: "Question", md: q.prompt },
    ...(q.graph ? [{ key: "graph", label: "Graph", md: `${graphText(q.graph)}. Marks the ${q.reveal ?? "line"} afterwards.` }] : []),
    ...(q.chart ? [{ key: "chart", label: "Graph", md: `${describeChart(q.chart)} Marks the ${q.reveal ?? "line"} afterwards.` }] : []),
    ...(q.format === "choice"
      ? [
          { key: "answer", label: "Right answer", md: q.answer.toUpperCase() },
          ...q.choices.map((c) => ({
            key: `choice.${c.id}`,
            label: `Choice ${c.id.toUpperCase()}`,
            md: `${c.md}${c.chart ? `\n\nGraph: ${describeChart(c.chart)}` : ""}${c.reply ? `\n\n${c.reply}` : ""}${mixUp(c.misconception)}`,
          })),
        ]
      : [
          {
            key: "answer",
            label: "Right answer",
            md: `${q.answer.md}\n\n${markingWords(q.answer, unit(q.answer.unit))}`,
          },
          ...(q.sum ? [{ key: "sum", label: "Sum behind the answer", md: q.sum }] : []),
          { key: "units", label: "Units offered", md: q.units.map(unit).join(", ") },
          ...q.slips.map((s, i) => ({ key: `slip.${i}`, label: `Reply to ${Number(s.value.toPrecision(4))}`, md: s.reply + mixUp(s.misconception) })),
          { key: "otherwise", label: "Reply to any other answer", md: q.otherwise },
        ]),
    { key: "right", label: "Why it’s right", md: q.right },
    { key: "hint", label: "Hint", md: q.hint },
    ...stepFields("solution", "Solution", q.solution),
    { key: "explain", label: "Link to the notes", md: `${q.explain.title} (${q.explain.section}, ${q.explain.block})` },
    { key: "mapping", label: "Syllabus and marks", md: `${q.points.join(", ")}. ${q.skill}. Difficulty ${q.difficulty}, ${q.marks} mark${q.marks === 1 ? "" : "s"}.` },
  ];
}

export const fieldsOf = (body: Body): Field[] => ("blocks" in body ? sectionFields(body) : questionFields(body));

/* ---------------------------------- Text ---------------------------------- */

/** The longest common run of equal items, as pairs of indexes. */
function common(a: readonly string[], b: readonly string[]): [number, number][] {
  const table = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
  const pairs: [number, number][] = [];
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (a[i] === b[j]) pairs.push([i++, j++]);
    else if (table[i + 1][j] >= table[i][j + 1]) i++;
    else j++;
  }
  return pairs;
}

function runs(a: readonly string[], b: readonly string[]): { kind: DiffPart["kind"]; items: string[] }[] {
  const out: { kind: DiffPart["kind"]; items: string[] }[] = [];
  const push = (kind: DiffPart["kind"], items: string[]) => {
    if (!items.length) return;
    const last = out.at(-1);
    if (last?.kind === kind) last.items.push(...items);
    else out.push({ kind, items });
  };
  let [i, j] = [0, 0];
  for (const [x, y] of [...common(a, b), [a.length, b.length] as [number, number]]) {
    push("removed", a.slice(i, x));
    push("added", b.slice(j, y));
    if (x < a.length) push("same", [a[x]]);
    [i, j] = [x + 1, y + 1];
  }
  return out;
}

const WORDS = /\$[^$\n]+\$[^\s$]*|\*\*[^*]+\*\*\S*|\[[^\]]+\]\([^)]+\)\S*|\S+/g;
const words = (md: string) => md.match(WORDS) ?? [];
/** Tables, lists and set-out maths can't be cut into words. */
const whole = (md: string) => /^\s*(\||\$\$|- |\d+\. )/.test(md);

export function diffText(before: string, after: string): DiffPart[] {
  const parts: DiffPart[] = [];
  const paragraphs = (md: string) => md.split(/\n{2,}/).filter((p) => p.trim());
  const blocks = runs(paragraphs(before), paragraphs(after));
  for (let i = 0; i < blocks.length; i++) {
    const { kind, items } = blocks[i];
    const next = blocks[i + 1];
    if (kind === "removed" && next?.kind === "added") {
      items.forEach((old, n) => {
        const now = next.items[n];
        if (now === undefined || whole(old) || whole(now)) {
          parts.push({ kind: "removed", md: old, block: true });
          if (now !== undefined) parts.push({ kind: "added", md: now, block: true });
          return;
        }
        const inline = runs(words(old), words(now)).map((r): DiffPart => ({ kind: r.kind, md: r.items.join(" ") }));
        if (parts.length) inline[0] = { ...inline[0], block: true };
        parts.push(...inline);
      });
      parts.push(...next.items.slice(items.length).map((md): DiffPart => ({ kind: "added", md, block: true })));
      i++;
    } else parts.push(...items.map((md): DiffPart => ({ kind, md, block: true })));
  }
  return parts;
}

/** Only what differs, in the order of the newer revision, with removed parts last. */
export function diffBodies(before: Body, after: Body): FieldDiff[] {
  const [old, now] = [fieldsOf(before), fieldsOf(after)];
  const was = new Map(old.map((f) => [f.key, f]));
  const kept = new Set(now.map((f) => f.key));
  return [
    ...now.flatMap((f): FieldDiff[] => {
      const earlier = was.get(f.key);
      if (!earlier) return [{ key: f.key, label: f.label, change: "added", parts: [{ kind: "added", md: f.md, block: true }] }];
      return earlier.md === f.md ? [] : [{ key: f.key, label: f.label, change: "changed", parts: diffText(earlier.md, f.md) }];
    }),
    ...old
      .filter((f) => !kept.has(f.key))
      .map((f): FieldDiff => ({ key: f.key, label: f.label, change: "removed", parts: [{ kind: "removed", md: f.md, block: true }] })),
  ];
}
