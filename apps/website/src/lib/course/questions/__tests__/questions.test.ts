// Data checks over the whole question bank. Fails when a new question is
// inconsistent, not only when the code is.
import katex from "katex";
import { describe, expect, it, vi } from "vitest";
import { grade } from "../../practice/grade";
import { toHtml } from "../../practice/html";
import { isUnitId } from "../../practice/units";
import { lessonRevisions } from "../../lessons";
import { chartProblems, gradientAt, regions, tangentEnds } from "../../chart";
import { motion } from "../../motion-graph";
import { isSectionId } from "../../urls";
import { findEntry } from "../../registry";
import { questionBanks } from "..";
import { checkRefs, placeOf } from "../placed";
import { seedCourse } from "../../content/__tests__/helpers";
import type { ChoiceQuestion, NumberQuestion, Question } from "../types";

vi.mock("server-only", () => ({}));

const KEY = "cambridge/physics/9702/2025-2027";
const banks = questionBanks(KEY);
const [bank] = banks;
const entry = findEntry(KEY)!;
const lesson = lessonRevisions(KEY).find((l) => l.topicId === "2.1")!;
const topic = entry.edition.chapters.flatMap((c) => c.topics).find((t) => t.id === "2.1")!;
const questions = banks.flatMap((b) => b.questions);
const choices = questions.filter((q): q is ChoiceQuestion => q.format === "choice");
const numbers = questions.filter((q): q is NumberQuestion => q.format === "number");
const label = (q: Question) => `${q.id}@${q.revision}`;

/** Every piece of Markdown a student can end up reading. */
const texts = (q: Question): string[] => [
  q.prompt,
  q.hint,
  q.right,
  q.explain.title,
  ...q.solution.flatMap((s) => [s.title, s.md]),
  ...(q.format === "choice" ? q.choices.flatMap((c) => [c.md, c.reply ?? ""]) : [q.answer.md, q.otherwise, ...q.slips.map((s) => s.reply)]),
];

describe("the bank", () => {
  it("has questions for the 2.1 pilot, and only for it", () => {
    expect(banks).toHaveLength(1);
    expect(bank).toMatchObject({ course: KEY, topicId: "2.1" });
    expect(questions.length).toBeGreaterThan(0);
    expect(questions.every((q) => q.course === KEY && q.topicId === "2.1")).toBe(true);
  });

  it("gives each revision of each question one place, with plain IDs", () => {
    const keys = questions.map(label);
    expect(new Set(keys).size).toBe(keys.length);
    for (const q of questions) {
      expect(isSectionId(q.id), q.id).toBe(true);
      expect(Number.isInteger(q.revision) && q.revision >= 1, label(q)).toBe(true);
      expect([1, 2, 3]).toContain(q.difficulty);
      expect(q.marks).toBeGreaterThanOrEqual(1);
      expect(q.prompt.trim() && q.hint.trim() && q.right.trim(), q.id).toBeTruthy();
      expect(q.solution.length, q.id).toBeGreaterThan(0);
    }
  });

  it("numbers revisions from 1 without gaps", () => {
    for (const id of new Set(questions.map((q) => q.id))) {
      const revisions = questions.filter((q) => q.id === id).map((q) => q.revision).sort((a, b) => a - b);
      expect(revisions, id).toEqual(revisions.map((_, i) => i + 1));
    }
  });

  it("is not approved by a reviewer yet, so none claims to be", () => {
    for (const q of questions) expect(q.review.status, label(q)).not.toBe("approved");
  });
});

describe("choice questions", () => {
  it("have four choices a to d, and exactly one without a reply: the answer", () => {
    expect(choices.length).toBeGreaterThan(0);
    for (const q of choices) {
      expect(q.choices.map((c) => c.id), label(q)).toEqual(["a", "b", "c", "d"]);
      const bare = q.choices.filter((c) => !c.reply);
      expect(bare.map((c) => c.id), label(q)).toEqual([q.answer]);
      expect(q.choices.find((c) => c.id === q.answer)!.misconception, label(q)).toBeUndefined();
      expect(new Set(q.choices.map((c) => c.md)).size, `${label(q)} has two choices with the same text`).toBe(4);
    }
  });

  it("mark each choice as the data says", () => {
    for (const q of choices) {
      for (const c of q.choices) {
        const result = grade(q, { choice: c.id });
        expect(result, `${label(q)} ${c.id}`).toMatchObject({ valid: true, correct: c.id === q.answer });
        if (c.id !== q.answer) expect(result).toMatchObject({ reply: c.reply, misconception: c.misconception });
      }
    }
  });

  it("don't put every answer in one or two positions", () => {
    const positions = new Set(choices.map((q) => q.answer));
    expect(positions.size).toBeGreaterThanOrEqual(3);
    for (const letter of positions) expect(choices.filter((q) => q.answer === letter).length / choices.length).toBeLessThanOrEqual(0.5);
  });
});

describe("number questions", () => {
  it("offer the answer's unit among believable others", () => {
    expect(numbers.length).toBeGreaterThan(0);
    for (const q of numbers) {
      expect(q.units.every(isUnitId), label(q)).toBe(true);
      expect(q.units, label(q)).toContain(q.answer.unit);
      expect(new Set(q.units).size, label(q)).toBe(q.units.length);
      expect(q.units.length, label(q)).toBeGreaterThanOrEqual(2);
      // Revision 1 keeps the range it was answered under. Every later revision follows the marking contract.
      if (q.revision === 1) expect(q.answer.tolerance, label(q)).toBeGreaterThan(0);
      else expect(q.answer.tolerance, label(q)).toBeUndefined();
      expect(q.answer.marking === undefined, label(q)).toBe(q.revision === 1);
    }
  });

  it("show the number the answer holds", () => {
    for (const q of numbers) {
      const shown = Number(q.answer.md.replace(/\\text\{[^}]*\}|\^\{[^}]*\}/g, " ").match(/[-+−]?\d+(?:\.\d+)?/)![0].replace("−", "-"));
      const slack = Math.max(q.answer.tolerance ?? 0, 0.5 * 10 ** -(q.answer.md.match(/\d+\.(\d+)/)?.[1].length ?? 0));
      expect(Math.abs(shown - q.answer.value), `${label(q)}: ${q.answer.md} vs ${q.answer.value}`).toBeLessThanOrEqual(slack + 1e-9);
      // What a student is shown as the answer must itself be marked right.
      const written = q.answer.md.replace(/\\text\{[^}]*\}|\^\{[^}]*\}/g, " ").match(/[-+−]?\d+(?:\.\d+)?/)![0];
      expect(grade(q, { text: written, unit: q.answer.unit }), `${label(q)}: ${written}`).toMatchObject({ valid: true, correct: true });
    }
  });

  it("mark the answer itself, and its own unit by name, as right", () => {
    for (const q of numbers) {
      const text = q.answer.value.toPrecision(8);
      expect(grade(q, { text, unit: q.answer.unit }), label(q)).toMatchObject({ valid: true, correct: true });
      expect(grade(q, { text: `${text} ${q.answer.unit}` }), `${label(q)} typed`).toMatchObject({ valid: true, correct: true });
    }
  });

  it("ask for figures only in the prompt, so the student can see the rule", () => {
    for (const q of numbers) {
      if (q.answer.figures) expect(q.prompt, label(q)).toMatch(new RegExp(`at least ${q.answer.figures} significant figures`));
      else expect(q.prompt, label(q)).not.toMatch(/significant figures/);
    }
  });

  it("have slips that grade as their own reply, and never as right", () => {
    for (const q of numbers) {
      q.slips.forEach((slip, i) => {
        const name = `${label(q)} slip ${i} (${slip.value})`;
        expect(Math.abs(slip.value - q.answer.value), `${name} sits inside the answer's tolerance`).toBeGreaterThan(q.answer.tolerance ?? 0);
        // Written the short way too, where a slip could pass as a rounding of the answer.
        const short = grade(q, { text: String(Number(slip.value.toPrecision(10))), unit: q.answer.unit });
        expect(short.valid && short.correct, `${name} typed short`).toBe(false);
        const result = grade(q, { text: slip.value.toPrecision(8), unit: q.answer.unit });
        expect(result, name).toMatchObject({ valid: true, correct: false, reply: slip.reply, misconception: slip.misconception });
      });
    }
  });

  it("have slips that are distinct from each other", () => {
    for (const q of numbers) {
      const values = q.slips.map((s) => s.value);
      expect(new Set(values).size, label(q)).toBe(values.length);
      for (const s of q.slips) expect(s.reply.trim(), label(q)).not.toBe("");
    }
  });

  it("give any other value the question's own reply", () => {
    for (const q of numbers) {
      const far = q.answer.value + 1000 * Math.max(1, Math.abs(q.answer.value));
      expect(grade(q, { text: far.toPrecision(8), unit: q.answer.unit }), label(q)).toMatchObject({ correct: false, reply: q.otherwise });
    }
  });
});

describe("graph questions", () => {
  const withGraph = questions.filter((q) => q.graph);

  it("exist, and say what to mark on the graph once answered", () => {
    expect(withGraph.length).toBeGreaterThan(0);
    for (const q of withGraph) expect(["area", "gradient"], label(q)).toContain(q.reveal);
    for (const q of questions.filter((q) => !q.graph && !q.chart)) expect(q.reveal, label(q)).toBeUndefined();
  });

  it("have an answer that agrees with the graph, recomputed", () => {
    let checked = 0;
    for (const q of withGraph) {
      const m = motion(q.graph!);
      const asks = /acceleration/i.test(q.prompt)
        ? ["acceleration", m.acceleration]
        : /furthest/i.test(q.prompt)
          ? ["turning time", m.zeroAt]
          : /\bdistance\b/i.test(q.prompt) && !/displacement/i.test(q.prompt)
            ? ["distance", m.distance]
            : /displacement/i.test(q.prompt)
              ? ["displacement", m.displacement]
              : null;
      if (!asks) continue;
      checked++;
      expect(q.reveal, `${label(q)} reveals ${q.reveal} but asks for ${asks[0]}`).toBe(asks[0] === "acceleration" ? "gradient" : "area");
      if (q.format === "number") {
        expect(q.answer.value, `${label(q)} ${asks[0]}`).toBeCloseTo(asks[1] as number, 6);
        expect(q.answer.unit, label(q)).toBe(asks[0] === "acceleration" ? "m/s2" : "m");
      } else {
        const shown = q.choices.find((c) => c.id === q.answer)!.md.replace(/\\text\{[^}]*\}|\^\{[^}]*\}/g, " ");
        expect(Number(shown.match(/[-+−]?\d+(?:\.\d+)?/)![0].replace("−", "-")), `${label(q)} ${asks[0]}`).toBeCloseTo(asks[1] as number, 6);
      }
    }
    // A graph question that asks for something this test doesn't know would be skipped silently.
    expect(checked).toBe(withGraph.length);
  });

  it("have a graph the drawing can show", () => {
    for (const q of withGraph) {
      const { start, end, duration } = q.graph!;
      expect(duration, label(q)).toBeGreaterThan(0);
      expect(Math.abs(start) <= 8 && Math.abs(end) <= 8 && duration <= 6, label(q)).toBe(true);
    }
  });
});

describe("drawn graphs", () => {
  const drawn = questions.filter((q) => q.chart);
  const withChoices = choices.filter((q) => q.choices.some((c) => c.chart));
  const shown = (md: string) => Number(md.replace(/\\text\{[^}]*\}|\^\{[^}]*\}/g, " ").match(/[-+−]?\d+(?:\.\d+)?/)![0].replace("−", "-"));
  const answerOf = (q: Question) => (q.format === "number" ? q.answer.value : shown(q.choices.find((c) => c.id === q.answer)!.md));

  it("fit their axes, and are never beside a second graph", () => {
    expect(drawn.length).toBeGreaterThan(4);
    for (const q of drawn) {
      expect(chartProblems(q.chart!), label(q)).toEqual([]);
      expect(q.graph, label(q)).toBeUndefined();
    }
  });

  it("agree with the answer, recomputed from the graph", () => {
    const measured = drawn.filter((q) => q.reveal);
    expect(measured.length).toBeGreaterThan(3);
    for (const q of measured) {
      const chart = q.chart!;
      const value = q.reveal === "gradient" ? gradientAt(chart, chart.tangent!.at) : regions(chart).reduce((n, r) => n + r.area, 0);
      expect(answerOf(q), label(q)).toBeCloseTo(value, 6);
    }
  });

  it("have a tangent that is easy to read at both ends", () => {
    for (const q of drawn.filter((x) => x.chart!.tangent)) {
      const [a, b] = tangentEnds(q.chart!)!;
      for (const p of [a, b]) expect([p.t, p.y].every((n) => Math.abs(n - Math.round(n)) < 1e-9), `${label(q)} ${p.t}, ${p.y}`).toBe(true);
      expect(b.t - a.t, label(q)).toBeGreaterThanOrEqual(3);
    }
  });

  it("are given to all four choices or none, on the same axes, and all differ", () => {
    expect(withChoices.length).toBeGreaterThan(0);
    for (const q of withChoices) {
      const charts = q.choices.map((c) => c.chart!);
      expect(charts.every(Boolean), label(q)).toBe(true);
      for (const c of charts) expect(chartProblems(c), label(q)).toEqual([]);
      expect(new Set(charts.map((c) => JSON.stringify([c.shows, c.time, c.values]))).size, label(q)).toBe(1);
      expect(new Set(charts.map((c) => JSON.stringify(c.points))).size, label(q)).toBe(4);
    }
  });

  it("show the lift's own acceleration in the right choice, and only there", () => {
    const lift = choices.find((q) => q.id === "p21-lift-acceleration")!;
    const matches = lift.choices.filter((c) => [1, 4, 8].every((t) => Math.abs(gradientAt(lift.chart!, t) - (c.chart!.points.filter((p) => p.t <= t).at(-1)?.y ?? NaN)) < 1e-9));
    expect(matches.map((c) => c.id)).toEqual([lift.answer]);
  });
});

describe("syllabus points", () => {
  const ids = topic.points.map((p) => p.id);

  it("are the nine of 2.1", () => {
    expect(ids).toHaveLength(9);
  });

  it("all exist in the edition's 2.1", () => {
    for (const q of questions) for (const p of q.points) expect(ids, `${label(q)} → ${p}`).toContain(p);
    for (const q of questions) expect(new Set(q.points).size, label(q)).toBe(q.points.length);
  });

  it("are each the primary point of at least one question", () => {
    const primary = new Set(questions.map((q) => q.points[0]));
    for (const id of ids) expect(primary, `no question has ${id} as its primary point`).toContain(id);
  });
});

describe("skills", () => {
  const checks = checkRefs(bank);

  it("exist for every question, and are in a real section", () => {
    const sections = lesson.sections.map((s) => s.id);
    expect(new Set(bank.skills.map((s) => s.id)).size).toBe(bank.skills.length);
    for (const q of questions) expect(bank.skills.map((s) => s.id), label(q)).toContain(q.skill);
    for (const s of bank.skills) expect(sections, s.id).toContain(s.section);
  });

  it("each have at least two questions, and three when one is a lesson check", () => {
    for (const s of bank.skills) {
      const own = questions.filter((q) => q.skill === s.id);
      expect(own.length, s.id).toBeGreaterThanOrEqual(own.some((q) => checks.includes(q.id)) ? 3 : 2);
    }
  });

  it("have a similar question for every question, so a miss always has a next step", () => {
    for (const q of questions) expect(questions.filter((x) => x.skill === q.skill && x.id !== q.id).length, label(q)).toBeGreaterThanOrEqual(1);
  });
});

describe("reserves", () => {
  const reserveIds = Object.values(bank.reserves);
  const ordinary = (skill: string) => questions.filter((q) => q.skill === skill && !reserveIds.includes(q.id) && !q.withdrawn);

  it("are one question for each skill, and for no other", () => {
    expect(Object.keys(bank.reserves).sort()).toEqual(bank.skills.map((s) => s.id).sort());
    expect(new Set(reserveIds).size, "a question is the reserve of two skills").toBe(reserveIds.length);
  });

  it("exist, belong to their skill, and are not withdrawn", () => {
    for (const [skill, id] of Object.entries(bank.reserves)) {
      const own = questions.filter((q) => q.id === id);
      expect(own.length, `${skill} → ${id} doesn't exist`).toBeGreaterThan(0);
      for (const q of own) expect(q.skill, label(q)).toBe(skill);
      expect(
        own.some((q) => !q.withdrawn),
        `${id} is withdrawn in every revision`,
      ).toBe(true);
    }
  });

  it("are never a lesson check", () => {
    for (const id of checkRefs(bank)) expect(reserveIds, id).not.toContain(id);
  });

  it("leave every skill at least two ordinary questions", () => {
    for (const s of bank.skills) expect(new Set(ordinary(s.id).map((q) => q.id)).size, s.id).toBeGreaterThanOrEqual(2);
  });

  it("are not a copy of another question's prompt", () => {
    const squash = (md: string) => md.replace(/\s+/g, " ").trim().toLowerCase();
    for (const id of reserveIds) {
      const reserve = questions.find((q) => q.id === id)!;
      for (const other of questions.filter((q) => q.id !== id)) {
        expect(squash(other.prompt), `${id} repeats the prompt of ${other.id}`).not.toBe(squash(reserve.prompt));
      }
    }
  });
});

describe("lesson checks", () => {
  it("ask about every syllabus point once, in the section that teaches it", () => {
    expect(Object.keys(bank.checks).sort()).toEqual(lesson.sections.map((s) => s.id).sort());
    const about = Object.entries(bank.checks).flatMap(([section, list]) =>
      list.map(({ question: id, title }) => {
        const q = questions.find((x) => x.id === id);
        expect(q, id).toBeDefined();
        expect(title.trim(), id).not.toBe("");
        expect(bank.skills.find((s) => s.id === q!.skill)!.section, id).toBe(section);
        return q!.points[0];
      }),
    );
    expect([...new Set(about)].sort()).toEqual(topic.points.map((p) => p.id).sort());
    expect(new Set(checkRefs(bank)).size).toBe(checkRefs(bank).length);
  });

  it("come straight after a real part of the lesson as it is served, at most one of them at the end", () => {
    const served = seedCourse(KEY).lessons.find((l) => l.topicId === "2.1")!;
    for (const [section, list] of Object.entries(bank.checks)) {
      const { blocks, revision } = served.sections.find((s) => s.id === section)!;
      const ids = blocks.map((b) => b.id);
      const at = list.map((c) => placeOf(c, revision!, ids));
      // A place that is named is a block of the section on screen.
      list.forEach((c, i) => {
        if (c.from && revision! >= c.from.revision) expect(at[i], `${c.question} from revision ${c.from.revision}`).toBe(c.from.after);
        else if (c.after) expect(at[i], `${c.question} after ${c.after}`).toBe(c.after);
      });
      expect(at.filter((place) => !place).length, section).toBeLessThanOrEqual(1);
      // In the bank's order they also read down the page, and no two share a place.
      const places = at.map((place) => (place ? ids.indexOf(place) : ids.length));
      expect(new Set(places).size, section).toBe(places.length);
    }
  });
});

describe("misconceptions", () => {
  const used = new Set(
    questions.flatMap((q) => (q.format === "choice" ? q.choices.flatMap((c) => c.misconception ?? []) : q.slips.flatMap((s) => s.misconception ?? []))),
  );
  const registered = bank.misconceptions.map((m) => m.id);

  it("are registered once each, with a label", () => {
    expect(new Set(registered).size).toBe(registered.length);
    for (const m of bank.misconceptions) expect(m.label.trim(), m.id).not.toBe("");
  });

  it("are all registered when used", () => {
    for (const id of used) expect(registered, id).toContain(id);
  });

  it("are all used, so none is left over", () => {
    for (const id of registered) expect(used, `${id} is registered but no question shows it`).toContain(id);
  });
});

describe("explanations", () => {
  it("point at a real section of the lesson", () => {
    for (const q of questions) expect(lesson.sections.map((s) => s.id), label(q)).toContain(q.explain.section);
  });

  it("point at a real block inside that section", () => {
    for (const q of questions) {
      const ids = lesson.sections.find((s) => s.id === q.explain.section)!.blocks.map((b) => b.id);
      expect(ids, `${label(q)} → ${q.explain.section}#${q.explain.block}`).toContain(q.explain.block);
    }
  });
});

describe("maths and text", () => {
  /** The TeX between $…$ and $$…$$, and whatever stray dollar signs are left. */
  const maths = (md: string) => {
    const display = [...md.matchAll(/\$\$([\s\S]+?)\$\$/g)].map((m) => ({ tex: m[1], display: true }));
    const rest = md.replace(/\$\$[\s\S]+?\$\$/g, " ");
    const inline = [...rest.matchAll(/\$([^$\n]+?)\$/g)].map((m) => ({ tex: m[1], display: false }));
    return { formulas: [...display, ...inline], stray: rest.replace(/\$[^$\n]+?\$/g, "").includes("$") };
  };

  it("compiles in KaTeX, with errors thrown", () => {
    let count = 0;
    for (const q of questions) {
      for (const md of texts(q)) {
        const { formulas, stray } = maths(md);
        expect(stray, `${label(q)}: unbalanced $ in ${md.slice(0, 60)}`).toBe(false);
        for (const { tex, display } of formulas) {
          count++;
          expect(() => katex.renderToString(tex, { throwOnError: true, displayMode: display, strict: "error" }), `${label(q)}: ${tex}`).not.toThrow();
        }
      }
    }
    expect(count).toBeGreaterThan(100);
  });

  it("renders with no KaTeX error in any HTML", () => {
    for (const q of questions) for (const md of texts(q)) expect(toHtml(md), `${label(q)}: ${md.slice(0, 60)}`).not.toContain("katex-error");
  });

  it("renders no raw HTML or script", () => {
    for (const q of questions) for (const md of texts(q)) expect(toHtml(md), label(q)).not.toMatch(/<script|onerror=|javascript:/i);
  });
});
