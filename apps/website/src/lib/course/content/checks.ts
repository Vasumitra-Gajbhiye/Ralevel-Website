import { courseSettings } from "@/lib/course/settings";
import katex from "katex";
import { chartProblems, gradientAt, regions, type MotionChart } from "../chart";
import { TAKEN_ADDRESSES } from "../lessons/pages";
import type { LessonBlock, MotionGraph } from "../lessons/types";
import { motion, T_MAX, V_MAX } from "../motion-graph";
import { evaluate } from "../practice/calculator";
import { accepts, grade } from "../practice/grade";
import { parseNumber } from "../practice/number";
import { UNITS } from "../practice/units";
import type { Question } from "../questions/types";
import { asking, shownUnit, type Finding } from "./findings";
import type { QuestionBody, SectionBody } from "./types";

export type CheckContext = {
  /** Syllabus point IDs of the topic. */ points: readonly string[];
  skills: readonly { id: string; section: string; title: string }[];
  misconceptions: readonly { id: string; label: string }[];
  /** Block IDs that exist in each lesson section now. */ sections: readonly { id: string; blocks: readonly string[] }[];
  /** Other questions, to find repeats. */ prompts: readonly { ref: string; prompt: string }[];
  /** Glossary slugs, or undefined when they couldn't be read. */ glossary?: readonly string[];
  /** Explanations that questions link to, so a needed block isn't removed. */ linked: readonly { section: string; block: string; question: string }[];
};

export const problems = (findings: Finding[]) => findings.filter((f) => f.level === "problem");

export type { Finding };

const CHOICE_IDS = ["a", "b", "c", "d"] as const;
const EPSILON = 1e-9;
/** A reading range has to be explained in at least a short sentence. */
const MIN_REASON = 20;

const near = (a: number, b: number, tolerance = 0) =>
  Math.abs(a - b) <= tolerance + EPSILON * Math.max(1, Math.abs(b));

const squash = (md: string) => md.replace(/\s+/g, " ").trim().toLowerCase();

const stripUnitsAndPowers = (md: string) =>
  md.replace(/\\text\{[^}]*\}|\^\{[^}]*\}|\^[-+\d]+/g, " ");

/** `typed` is the number as a student would enter it, so it can be marked. */
function parseShownNumber(md: string): { value: number; raw: string; typed: string } | null {
  const sci = /([-+−]?\d+(?:\.\d+)?)\s*(?:\\times|×)\s*10\^\{?([-+−]?\d+)\}?/.exec(md);
  if (sci) {
    const mantissa = Number(sci[1].replace("−", "-"));
    const exp = Number(sci[2].replace("−", "-"));
    return { value: mantissa * 10 ** exp, raw: sci[0], typed: `${mantissa}e${exp}` };
  }
  const match = /[-+−]?\d+(?:\.\d+)?/.exec(stripUnitsAndPowers(md));
  if (!match) return null;
  return { value: Number(match[0].replace("−", "-")), raw: match[0], typed: match[0].replace("−", "-") };
}

function extractNumbers(md: string): number[] {
  const out: number[] = [];
  const rest = stripUnitsAndPowers(md).replace(
    /([-+−]?\d+(?:\.\d+)?)\s*(?:\\times|×)\s*10\^\{?([-+−]?\d+)\}?/g,
    (_, m: string, e: string) => {
      out.push(Number(m.replace("−", "-")) * 10 ** Number(e.replace("−", "-")));
      return " ";
    },
  );
  for (const m of rest.matchAll(/[-+−]?\d+(?:\.\d+)?/g)) {
    out.push(Number(m[0].replace("−", "-")));
  }
  return out;
}

function checkTex(findings: Finding[], field: string, tex: string, displayMode: boolean) {
  try {
    katex.renderToString(tex, { throwOnError: true, displayMode, strict: "error" });
  } catch (error) {
    const detail = error instanceof Error ? error.message.replace(/^KaTeX parse error:\s*/i, "") : "check the syntax";
    findings.push({ level: "problem", field, message: `This maths can’t be shown: ${detail}` });
  }
}

function checkMarkdown(findings: Finding[], field: string, md: string, context: CheckContext) {
  const display = [...md.matchAll(/\$\$([\s\S]+?)\$\$/g)].map((m) => ({ tex: m[1], display: true }));
  const withoutDisplay = md.replace(/\$\$[\s\S]+?\$\$/g, " ");
  const inline = [...withoutDisplay.matchAll(/\$([^$\n]+?)\$/g)].map((m) => ({ tex: m[1], display: false }));
  const plain = withoutDisplay.replace(/\$[^$\n]+?\$/g, " ");

  if (plain.includes("$")) {
    findings.push({ level: "problem", field, message: "There’s an unmatched $ sign in the maths." });
  }
  for (const { tex, display: isDisplay } of [...display, ...inline]) {
    checkTex(findings, field, tex, isDisplay);
  }
  if (/<\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s[^>\n]*\/?>|\/?>)|<!--/.test(plain)) {
    findings.push({ level: "problem", field, message: "Remove the HTML tags. Use Markdown instead." });
  }
  if (/!\[[^\]]*\]\([^)]*\)|!\[[^\]]*\]\[[^\]]*\]/.test(plain)) {
    findings.push({ level: "problem", field, message: "Images aren’t allowed in text. Use a figure block instead." });
  }
  for (const match of plain.matchAll(/(?<!!)\[[^\]]*\]\(([^)]*)\)/g)) {
    const target = match[1].trim().split(/\s+/)[0] ?? "";
    if (target.startsWith("glossary:")) {
      const slug = target.slice("glossary:".length);
      if (!slug) {
        findings.push({ level: "problem", field, message: "Add a glossary term after glossary:." });
      } else if (context.glossary !== undefined && !context.glossary.includes(slug)) {
        findings.push({ level: "problem", field, message: `The glossary has no entry for “${slug}”.` });
      }
    } else if (!/^https:\/\/\S+/.test(target)) {
      findings.push({ level: "problem", field, message: "Links must start with https:// or glossary:." });
    }
  }
}

function checkGraph(findings: Finding[], prefix: string, g: MotionGraph) {
  if (!Number.isFinite(g.start) || Math.abs(g.start) > V_MAX) {
    findings.push({ level: "problem", field: `${prefix}.start`, message: `Start velocity must be between −${V_MAX} and ${V_MAX} m s⁻¹.` });
  }
  if (!Number.isFinite(g.end) || Math.abs(g.end) > V_MAX) {
    findings.push({ level: "problem", field: `${prefix}.end`, message: `End velocity must be between −${V_MAX} and ${V_MAX} m s⁻¹.` });
  }
  if (!Number.isFinite(g.duration) || g.duration <= 0 || g.duration > T_MAX) {
    findings.push({ level: "problem", field: `${prefix}.duration`, message: `Duration must be above 0 and at most ${T_MAX} s.` });
  }
}

const asQuestion = (ref: string, body: QuestionBody): Question =>
  ({ ...body, id: ref, revision: 1, course: courseSettings.key, topicId: body.points[0]?.split(".").slice(0, -1).join(".") ?? courseSettings.model.topicId, review: { status: "unverified", note: "" } }) as Question;

/** What a drawn graph's highlight shows, worked out from the graph. */
export function chartAnswer(chart: MotionChart, reveal: "area" | "gradient", prompt: string): { kind: string; value: number; unit: "m" | "m/s" | "m/s2" } | null {
  if (reveal === "gradient") {
    if (!chart.tangent || chart.shows === "acceleration") return null;
    const speed = chart.shows === "displacement";
    return { kind: speed ? "a velocity of" : "an acceleration of", value: gradientAt(chart, chart.tangent.at), unit: speed ? "m/s" : "m/s2" };
  }
  if (chart.shows !== "velocity") return null;
  const total = /\bdistance\b/i.test(asking(prompt)) && !/displacement/i.test(asking(prompt));
  const value = regions(chart).reduce((sum, r) => sum + (total ? Math.abs(r.area) : r.area), 0);
  return { kind: total ? "a distance of" : "a displacement of", value, unit: "m" };
}

function checkCharts(findings: Finding[], body: QuestionBody) {
  const problem = (field: string, message: string) => findings.push({ level: "problem", field, message });
  if (body.chart && body.graph) problem("chart", "Use one graph, not two.");
  for (const message of body.chart ? chartProblems(body.chart) : []) problem("chart", message);
  if (body.format === "choice") {
    const drawn = body.choices.filter((c) => c.chart);
    if (drawn.length && drawn.length < body.choices.length) problem("choices", "Give every choice a graph, or none of them.");
    const axes = drawn.map(({ chart }) => JSON.stringify([chart!.shows, chart!.time, chart!.values]));
    if (new Set(axes).size > 1) problem("choices", "Graphs that are choices must share the same axes.");
    body.choices.forEach((c, i) => {
      for (const message of c.chart ? chartProblems(c.chart) : []) problem(`choices.${i}.chart`, message);
    });
  }
  if (!body.chart || !body.reveal || chartProblems(body.chart).length) return;

  const expected = chartAnswer(body.chart, body.reveal, body.prompt);
  if (!expected) {
    problem("reveal", body.reveal === "gradient" ? "Only a graph with a tangent can highlight a gradient." : "Only a velocity–time graph can highlight an area.");
    return;
  }
  const right = body.format === "choice" ? body.choices.findIndex((c) => c.id === body.answer) : -1;
  const shown = body.format === "number" ? { value: body.answer.value } : right < 0 ? null : parseShownNumber(body.choices[right].md);
  const unit = body.format === "number" ? body.answer.unit : right < 0 ? null : shownUnit(body.choices[right].md);
  if (!shown) return;
  if ((unit && UNITS[unit].dimension !== UNITS[expected.unit].dimension) || Math.abs(shown.value * (unit ? UNITS[unit].si : 1) - expected.value) > 1e-6) {
    problem(
      body.format === "number" ? "answer.value" : `choices.${right}.md`,
      `The graph gives ${expected.kind} ${Number(expected.value.toPrecision(4))} ${UNITS[expected.unit].label}, which doesn’t match the answer.`,
    );
  }
}

function checkQuestionGraph(findings: Finding[], body: QuestionBody) {
  if (body.graph && !body.reveal) {
    findings.push({ level: "problem", field: "reveal", message: "Choose whether to highlight the area or gradient on the graph." });
  }
  if (!body.graph && !body.chart && body.reveal) {
    findings.push({ level: "problem", field: "reveal", message: "Remove the graph highlight, because this question has no graph." });
  }
  if (!body.graph) return;

  checkGraph(findings, "graph", body.graph);
  if (!(body.graph.duration > 0)) return;

  const m = motion(body.graph);
  const asked = asking(body.prompt);
  const asks: [string, number | null, "area" | "gradient", "m/s2" | "m" | "s"] | null =
    /acceleration/i.test(asked)
      ? ["acceleration", m.acceleration, "gradient", "m/s2"]
      : /furthest/i.test(asked)
        ? ["turning time", m.zeroAt, "area", "s"]
        : /\bdistance\b/i.test(asked) && !/displacement/i.test(asked)
          ? ["distance", m.distance, "area", "m"]
          : /displacement/i.test(asked)
            ? ["displacement", m.displacement, "area", "m"]
            : null;

  if (!asks) {
    findings.push({
      level: "warning",
      field: "prompt",
      message: "Say whether this asks for acceleration, displacement, distance or when it’s furthest so the graph answer can be checked.",
    });
    return;
  }

  const [kind, expected, expectedReveal, expectedUnit] = asks;
  if (body.reveal && body.reveal !== expectedReveal) {
    findings.push({ level: "problem", field: "reveal", message: `This asks for ${kind}, so the graph should highlight the ${expectedReveal}.` });
  }
  if (expected === null) {
    findings.push({ level: "problem", field: "graph", message: "This asks when it’s furthest, so the start and end velocities need opposite signs." });
    return;
  }
  if (body.format === "number") {
    const unit = UNITS[body.answer.unit];
    if (unit.dimension !== UNITS[expectedUnit].dimension) {
      findings.push({ level: "problem", field: "answer.unit", message: `A graph question about ${kind} should use ${UNITS[expectedUnit].label}.` });
    } else if (Math.abs(body.answer.value * unit.si - expected) > 1e-6) {
      findings.push({ level: "problem", field: "answer.value", message: `The graph gives ${kind} ${expected}, which doesn’t match the answer (${body.answer.value}).` });
    }
  } else {
    const idx = body.choices.findIndex((c) => c.id === body.answer);
    if (idx !== -1) {
      const shown = parseShownNumber(body.choices[idx].md);
      const unit = shownUnit(body.choices[idx].md);
      if (unit && UNITS[unit].dimension !== UNITS[expectedUnit].dimension) {
        findings.push({ level: "problem", field: `choices.${idx}.md`, message: `The right choice is in ${UNITS[unit].label}, but ${kind} is measured in ${UNITS[expectedUnit].label}.` });
      } else if (shown && Math.abs(shown.value * (unit ? UNITS[unit].si : 1) - expected) > 1e-6) {
        findings.push({ level: "problem", field: `choices.${idx}.md`, message: `The graph gives ${kind} ${expected}, which doesn’t match the right choice.` });
      }
    }
  }
}

function checkChoiceQuestion(findings: Finding[], body: Extract<QuestionBody, { format: "choice" }>, misconceptions: Set<string>) {
  const seenText = new Set<string>();
  let answerIdx = -1;

  body.choices.forEach((c, i) => {
    if (c.id !== CHOICE_IDS[i]) {
      findings.push({ level: "problem", field: `choices.${i}.id`, message: `Choice ${i + 1} must have ID “${CHOICE_IDS[i] ?? "?"}”.` });
    }
    const label = CHOICE_IDS[i]?.toUpperCase() ?? String(i + 1);
    const isAnswer = c.id === body.answer;
    if (isAnswer) answerIdx = i;

    const hasReply = Boolean(c.reply?.trim());
    if (isAnswer && hasReply) {
      findings.push({ level: "problem", field: `choices.${i}.reply`, message: `Choice ${label} is the right answer, so leave its reply empty.` });
    } else if (!isAnswer && !hasReply) {
      findings.push({ level: "problem", field: `choices.${i}.reply`, message: `Choice ${label} needs a reply, because it’s wrong.` });
    }

    if (isAnswer && c.misconception) {
      findings.push({ level: "problem", field: `choices.${i}.misconception`, message: `Choice ${label} is the right answer, so remove its mix-up.` });
    } else if (!isAnswer && c.misconception && !misconceptions.has(c.misconception)) {
      findings.push({ level: "problem", field: `choices.${i}.misconception`, message: `Mix-up “${c.misconception}” isn’t in this topic’s list.` });
    }

    const key = c.md.trim();
    if (seenText.has(key)) {
      findings.push({ level: "problem", field: `choices.${i}.md`, message: `Choice ${label} repeats the text of another choice.` });
    } else {
      seenText.add(key);
    }
  });

  if (answerIdx === -1) {
    findings.push({ level: "problem", field: "answer", message: "The answer must match one of the choice IDs." });
  } else {
    const shown = parseShownNumber(body.choices[answerIdx].md);
    if (shown && extractNumbers(body.hint).some((n) => Math.abs(n - shown.value) <= EPSILON)) {
      findings.push({ level: "warning", field: "hint", message: "The hint seems to give away the answer’s number." });
    }
  }
}

function checkNumberQuestion(
  findings: Finding[],
  ref: string,
  body: Extract<QuestionBody, { format: "number" }>,
  misconceptions: Set<string>,
) {
  const { answer } = body;
  const hasAnswerUnit = body.units.includes(answer.unit);
  if (!hasAnswerUnit) {
    findings.push({ level: "problem", field: "answer.unit", message: "Add the answer’s unit to the offered units." });
  }

  const seenUnits = new Set<string>();
  body.units.forEach((u, i) => {
    if (seenUnits.has(u)) {
      findings.push({ level: "problem", field: `units.${i}`, message: `Unit “${u}” is listed more than once.` });
    } else {
      seenUnits.add(u);
    }
  });

  // How far from the value is still marked right. Zero for an exact answer.
  const { marking } = answer;
  let span = 0;
  let marked = true;
  if (!marking) {
    marked = false;
    findings.push({
      level: "problem",
      field: "answer.marking",
      message:
        answer.tolerance === undefined
          ? "Choose how the answer is marked: worked out exactly, or read from a graph."
          : `This revision marks anything within ${answer.tolerance} as right, which is the old rule. Choose how the answer is marked: worked out exactly, or read from a graph.`,
    });
  } else {
    if (answer.tolerance !== undefined) {
      findings.push({ level: "problem", field: "answer.tolerance", message: "Remove the old “give or take”. The marking rule replaces it." });
    }
    if (marking.rule === "measured") {
      if (!(Number.isFinite(marking.range) && marking.range > 0)) {
        marked = false;
        findings.push({ level: "problem", field: "answer.marking.range", message: "The reading range must be greater than 0." });
      } else {
        span = marking.range;
      }
      if (marking.reason.trim().length < MIN_REASON) {
        findings.push({
          level: "problem",
          field: "answer.marking.reason",
          message: "Say what limits the reading, such as the size of one grid square. A reviewer checks it.",
        });
      }
    }
  }

  const q = asQuestion(ref, body);
  if (hasAnswerUnit && marked) {
    const text = answer.value.toPrecision(Math.max(8, answer.figures ?? 8));
    const byField = grade(q, { text, unit: answer.unit });
    const byText = grade(q, { text: `${text} ${answer.unit}` });
    if (!byField.valid || !byField.correct || !byText.valid || !byText.correct) {
      findings.push({ level: "problem", field: "answer.value", message: "The marking doesn’t accept the answer itself." });
    }
  }

  const seenSlipValues = new Set<number>();
  body.slips.forEach((slip, i) => {
    if (slip.tolerance !== undefined && !(slip.tolerance > 0)) {
      findings.push({ level: "problem", field: `slips.${i}.tolerance`, message: `Wrong answer ${i + 1} needs a tolerance greater than 0.` });
    }
    let valueProblem = false;
    if (seenSlipValues.has(slip.value)) {
      valueProblem = true;
      findings.push({ level: "problem", field: `slips.${i}.value`, message: `Wrong answer ${i + 1} has the same value as another one.` });
    } else {
      seenSlipValues.add(slip.value);
    }
    if (marked && Math.abs(slip.value - answer.value) <= span + EPSILON) {
      valueProblem = true;
      findings.push({
        level: "problem",
        field: `slips.${i}.value`,
        message: span ? `Wrong answer ${i + 1} is inside the reading range, so it would be marked right.` : `Wrong answer ${i + 1} is the answer itself, so it would be marked right.`,
      });
    }
    if (!valueProblem && hasAnswerUnit && marked) {
      const res = grade(q, { text: slip.value.toPrecision(8), unit: answer.unit });
      // As a student would type it, where 20.3 may be a rounding of 20.25.
      const short = grade(q, { text: String(Number(slip.value.toPrecision(10))), unit: answer.unit });
      if ((res.valid && res.correct) || (short.valid && short.correct)) {
        findings.push({ level: "problem", field: `slips.${i}.value`, message: `Wrong answer ${i + 1} is a correct rounding of the answer, so it would be marked right.` });
      } else if (!res.valid || res.reply !== slip.reply || res.misconception !== slip.misconception) {
        findings.push({ level: "problem", field: `slips.${i}.value`, message: `Wrong answer ${i + 1} doesn’t get its own reply when marked. It may overlap another one, so change its value.` });
      }
    }
    if (slip.misconception && !misconceptions.has(slip.misconception)) {
      findings.push({ level: "problem", field: `slips.${i}.misconception`, message: `Mix-up “${slip.misconception}” isn’t in this topic’s list.` });
    }
  });

  const shown = parseShownNumber(answer.md);
  if (!shown) {
    findings.push({ level: "problem", field: "answer.md", message: "Include the number in the shown answer." });
  } else {
    // The answer a student is shown must itself be marked right, at the figures the question asks for.
    const typed = parseNumber(shown.typed);
    if (marked && typed.ok && !accepts(answer, typed)) {
      findings.push({
        level: "problem",
        field: "answer.md",
        message: span
          ? `The shown answer (${shown.raw}) would be marked wrong. The answer is ${answer.value}, give or take ${span}.`
          : `The shown answer (${shown.raw}) would be marked wrong. Show ${answer.value}, or a correct rounding of it to at least ${answer.figures ?? 2} significant figures.`,
      });
    } else if (marked && typed.ok && answer.figures && typed.figures < answer.figures) {
      findings.push({ level: "problem", field: "answer.md", message: `The shown answer (${shown.raw}) has fewer than the ${answer.figures} significant figures the question asks for.` });
    }
    const unit = shownUnit(answer.md);
    if (unit && unit !== answer.unit) {
      findings.push({ level: "problem", field: "answer.md", message: `The shown answer is in ${UNITS[unit].label}, but the answer’s unit is ${UNITS[answer.unit].label}.` });
    }
  }

  if (answer.figures !== undefined) {
    if (!new RegExp(`\\bat least ${answer.figures} significant figures`, "i").test(body.prompt)) {
      findings.push({ level: "problem", field: "prompt", message: `Ask for “at least ${answer.figures} significant figures” in the prompt.` });
    }
  } else if (/(give|answer|at least)[^.?!]*significant figures/i.test(body.prompt)) {
    findings.push({ level: "problem", field: "answer.figures", message: "The prompt mentions significant figures, so set how many in the answer." });
  }

  if (!body.sum?.trim()) {
    findings.push({ level: "warning", field: "sum", message: "Add the sum behind the answer so it can be checked." });
  }

  if (
    extractNumbers(body.hint).some(
      (n) => Math.abs(n - answer.value) <= span + EPSILON || (shown !== null && Math.abs(n - shown.value) <= EPSILON),
    )
  ) {
    findings.push({ level: "warning", field: "hint", message: "The hint seems to give away the answer’s number." });
  }
}

export function checkQuestion(ref: string, body: QuestionBody, context: CheckContext): Finding[] {
  const findings: Finding[] = [];
  const misconceptions = new Set(context.misconceptions.map((m) => m.id));

  if (!context.skills.some((s) => s.id === body.skill)) {
    findings.push({ level: "problem", field: "skill", message: `Skill “${body.skill}” isn’t in this topic.` });
  }

  const seenPoints = new Set<string>();
  body.points.forEach((p, i) => {
    if (!context.points.includes(p)) {
      findings.push({ level: "problem", field: `points.${i}`, message: `Syllabus point “${p}” isn’t in this topic.` });
    }
    if (seenPoints.has(p)) {
      findings.push({ level: "problem", field: `points.${i}`, message: `Syllabus point “${p}” is listed more than once.` });
    } else {
      seenPoints.add(p);
    }
  });

  const explainSection = context.sections.find((s) => s.id === body.explain.section);
  if (!explainSection) {
    findings.push({ level: "problem", field: "explain.section", message: `Explanation section “${body.explain.section}” doesn’t exist.` });
  } else if (!explainSection.blocks.includes(body.explain.block)) {
    findings.push({ level: "problem", field: "explain.block", message: `Block “${body.explain.block}” isn’t in section “${body.explain.section}”.` });
  }

  const norm = squash(body.prompt);
  const repeat = context.prompts.find((p) => p.ref !== ref && squash(p.prompt) === norm);
  if (repeat) {
    findings.push({ level: "problem", field: "prompt", message: `This prompt repeats question ${repeat.ref}.` });
  }

  if (body.sum !== undefined) {
    const calc = evaluate(body.sum);
    if (!calc.ok) {
      findings.push({ level: "problem", field: "sum", message: "The sum can’t be calculated. Use only numbers, + - * / ^ √ and brackets, with no units." });
    } else if (body.format === "number" && !near(calc.value, body.answer.value, body.answer.marking?.rule === "measured" ? Math.max(0, body.answer.marking.range) : 0)) {
      findings.push({ level: "problem", field: "sum", message: `The sum gives ${calc.value}, which doesn’t match the answer (${body.answer.value}).` });
    }
  }

  if (body.format === "choice") {
    checkChoiceQuestion(findings, body, misconceptions);
  } else {
    checkNumberQuestion(findings, ref, body, misconceptions);
  }

  checkQuestionGraph(findings, body);
  checkCharts(findings, body);

  const mdFields: [string, string][] = [
    ["prompt", body.prompt],
    ["hint", body.hint],
    ["right", body.right],
    ["explain.title", body.explain.title],
    ...body.solution.flatMap((s, i): [string, string][] => [
      [`solution.${i}.title`, s.title],
      [`solution.${i}.md`, s.md],
    ]),
    ...(body.format === "choice"
      ? body.choices.flatMap((c, i): [string, string][] => [
          [`choices.${i}.md`, c.md],
          ...(c.reply !== undefined ? [[`choices.${i}.reply`, c.reply] as [string, string]] : []),
        ])
      : [
          ["answer.md", body.answer.md] as [string, string],
          ["otherwise", body.otherwise] as [string, string],
          ...body.slips.map((s, i): [string, string] => [`slips.${i}.reply`, s.reply]),
        ]),
  ];
  for (const [field, md] of mdFields) checkMarkdown(findings, field, md, context);

  return findings;
}

function checkBlock(findings: Finding[], i: number, block: LessonBlock, context: CheckContext) {
  const prefix = `blocks.${i}`;
  switch (block.kind) {
    case "text":
      checkMarkdown(findings, `${prefix}.md`, block.md, context);
      break;
    case "formula":
      checkTex(findings, `${prefix}.tex`, block.tex, true);
      checkMarkdown(findings, `${prefix}.condition`, block.condition, context);
      break;
    case "trap":
      checkMarkdown(findings, `${prefix}.title`, block.title, context);
      checkMarkdown(findings, `${prefix}.md`, block.md, context);
      break;
    case "steps":
      checkMarkdown(findings, `${prefix}.title`, block.title, context);
      if (block.md !== undefined) checkMarkdown(findings, `${prefix}.md`, block.md, context);
      block.steps.forEach((s, j) => {
        checkMarkdown(findings, `${prefix}.steps.${j}.title`, s.title, context);
        checkMarkdown(findings, `${prefix}.steps.${j}.md`, s.md, context);
      });
      if (block.write) {
        checkMarkdown(findings, `${prefix}.write.prompt`, block.write.prompt, context);
        block.write.check.forEach((c, j) => checkMarkdown(findings, `${prefix}.write.check.${j}`, c, context));
      }
      break;
    case "example":
      if (block.graph) checkGraph(findings, `${prefix}.graph`, block.graph);
      checkMarkdown(findings, `${prefix}.title`, block.title, context);
      checkMarkdown(findings, `${prefix}.question`, block.question, context);
      block.steps.forEach((s, j) => {
        checkMarkdown(findings, `${prefix}.steps.${j}.title`, s.title, context);
        checkMarkdown(findings, `${prefix}.steps.${j}.md`, s.md, context);
      });
      checkMarkdown(findings, `${prefix}.answer`, block.answer, context);
      break;
    case "figure":
      checkMarkdown(findings, `${prefix}.caption`, block.caption, context);
      break;
    case "motion-graph": {
      checkGraph(findings, `${prefix}.graph`, block.graph);
      const { prediction } = block;
      if (block.graph.duration > 0) {
        const m = motion(block.graph);
        if (Math.abs(prediction.answer - m.displacement) > EPSILON) {
          findings.push({
            level: "problem",
            field: `${prefix}.prediction.answer`,
            message: `Prediction answer (${prediction.answer}) doesn’t match the graph’s displacement (${m.displacement}).`,
          });
        }
        if (!prediction.choices.some((c) => Math.abs(c.value - prediction.answer) <= EPSILON)) {
          findings.push({
            level: "problem",
            field: `${prefix}.prediction.answer`,
            message: "The prediction answer must be one of the choices.",
          });
        }
        const seenValues = new Set<number>();
        prediction.choices.forEach((c, j) => {
          if (seenValues.has(c.value)) {
            findings.push({
              level: "problem",
              field: `${prefix}.prediction.choices.${j}.value`,
              message: `Two prediction choices have the same value (${c.value}).`,
            });
          } else {
            seenValues.add(c.value);
          }
        });
        if (!Number.isFinite(prediction.next.end) || Math.abs(prediction.next.end) > V_MAX) {
          findings.push({
            level: "problem",
            field: `${prefix}.prediction.next.end`,
            message: `Next end velocity must be between −${V_MAX} and ${V_MAX} m s⁻¹.`,
          });
        }
        const next = motion({ ...block.graph, end: prediction.next.end });
        if (Math.abs(next.distance - next.displacement) > EPSILON) {
          findings.push({
            level: "problem",
            field: `${prefix}.prediction.next.end`,
            message: `Setting the end velocity to ${prediction.next.end} doesn’t make distance equal displacement.`,
          });
        }
      }
      checkMarkdown(findings, `${prefix}.prediction.intro`, prediction.intro, context);
      checkMarkdown(findings, `${prefix}.prediction.question`, prediction.question, context);
      prediction.choices.forEach((c, j) => {
        checkMarkdown(findings, `${prefix}.prediction.choices.${j}.reply`, c.reply, context);
      });
      checkMarkdown(findings, `${prefix}.prediction.next.prompt`, prediction.next.prompt, context);
      checkMarkdown(findings, `${prefix}.prediction.next.done`, prediction.next.done, context);
      if (prediction.working !== undefined) checkMarkdown(findings, `${prefix}.prediction.working`, prediction.working, context);
      break;
    }
    case "goal":
      if (!block.id) {
        findings.push({ level: "problem", field: `${prefix}.id`, message: "A part of the section needs an ID, so the list of parts can link to it." });
      }
      checkMarkdown(findings, `${prefix}.title`, block.title, context);
      if (block.scope !== undefined) checkMarkdown(findings, `${prefix}.scope`, block.scope, context);
      if (block.done !== undefined) checkMarkdown(findings, `${prefix}.done`, block.done, context);
      break;
    case "ask":
      checkMarkdown(findings, `${prefix}.prompt`, block.prompt, context);
      checkMarkdown(findings, `${prefix}.answer`, block.answer, context);
      break;
  }
}

export function checkSection(ref: string, body: SectionBody, context: CheckContext): Finding[] {
  const findings: Finding[] = [];
  const seenIds = new Set<string>();

  body.blocks.forEach((b, i) => {
    if (b.id) {
      if (seenIds.has(b.id)) {
        findings.push({ level: "problem", field: `blocks.${i}.id`, message: `Block ID “${b.id}” is used more than once in this section.` });
      } else {
        seenIds.add(b.id);
      }
    }
    checkBlock(findings, i, b, context);
    // A part with nothing in it would be a heading followed straight away by “a good place to stop”.
    const following = body.blocks[i + 1];
    if (b.kind === "goal" && (!following || following.kind === "goal")) {
      findings.push({ level: "problem", field: `blocks.${i}`, message: `The part “${b.title}” has nothing in it.` });
    }
    // Each part is a page, and its ID is the page's address. Two pages can't share one.
    if (b.kind === "goal" && b.id) {
      const { id } = b;
      const taken = TAKEN_ADDRESSES.includes(id) || context.sections.some((s) => s.id === id || (s.id !== ref && s.blocks.includes(id)));
      if (taken) findings.push({ level: "problem", field: `blocks.${i}.id`, message: `“${id}” is already used in this lesson or its address. Give the part “${b.title}” another ID.` });
    }
  });
  const firstGoal = body.blocks.findIndex((b) => b.kind === "goal");
  if (firstGoal > 0) {
    findings.push({ level: "problem", field: `blocks.${firstGoal}`, message: "A section divided into parts must start with one, so nothing is left outside them." });
  }

  for (const link of context.linked) {
    if (link.section === ref && !seenIds.has(link.block)) {
      findings.push({
        level: "problem",
        field: "blocks",
        message: `Question ${link.question} links to block “${link.block}”, which is missing from this section.`,
      });
    }
  }

  if (!body.blocks.some((b) => b.kind === "text")) {
    findings.push({ level: "problem", field: "blocks", message: "Add at least one text block to explain this section." });
  }
  if (!body.blocks.some((b) => b.kind === "example")) {
    findings.push({ level: "warning", field: "blocks", message: "Add a worked example so students can see the method." });
  }
  if (!body.blocks.some((b) => b.kind === "trap")) {
    findings.push({ level: "warning", field: "blocks", message: "Add a common mistake block so students know what to watch out for." });
  }
  if (body.quick.points.length < 3) {
    findings.push({ level: "warning", field: "quick.points", message: "Add at least 3 quick revision points." });
  }

  if (body.opening !== undefined) checkMarkdown(findings, "opening", body.opening, context);
  body.quick.points.forEach((p, i) => checkMarkdown(findings, `quick.points.${i}`, p, context));
  checkMarkdown(findings, "quick.trap", body.quick.trap, context);
  checkMarkdown(findings, "quick.recall.prompt", body.quick.recall.prompt, context);
  checkMarkdown(findings, "quick.recall.answer", body.quick.recall.answer, context);
  if (body.quick.figure) checkMarkdown(findings, "quick.figure.caption", body.quick.figure.caption, context);

  return findings;
}
