import { vi, describe, expect, it } from "vitest";

vi.mock("server-only", () => ({}));

import { T_MAX, V_MAX } from "../../motion-graph";
import { questionBanks } from "../../questions";
import { findEntry } from "../../registry";
import { checkQuestion, checkSection, problems, type CheckContext, type Finding } from "../checks";
import { topicPlanSchema } from "../plan";
import { figureRecordSchema, figureSourceSchema } from "../figure";
import { questionSchema, sectionSchema } from "../schema";
import { interactiveSchema, widgets } from "../../lessons/blocks/interactive";
import { seedItems } from "../seeds";
import type { Item, QuestionBody, SectionBody } from "../types";

const KEY = "cambridge/physics/9702/2025-2027";
const entry = findEntry(KEY)!;
const [bank] = questionBanks(KEY);
const topic = entry.edition.chapters.flatMap((c) => c.topics).find((t) => t.id === "2.1")!;
const items = seedItems(KEY);

const sectionItems = items.filter((i) => i.kind === "section" && i.revisions.length > 0);
const questionItems = items.filter((i) => i.kind === "question" && i.revisions.length > 0);

const baseContext: CheckContext = {
  points: topic.points.map((p) => p.id),
  skills: bank.skills.map((s) => ({ id: s.id, section: s.section, title: s.title })),
  misconceptions: bank.misconceptions.map((m) => ({ id: m.id, label: m.label })),
  sections: sectionItems.map((s) => ({
    id: s.ref,
    blocks: (s.revisions[0].body as SectionBody).blocks.flatMap((b) => (b.id ? [b.id] : [])),
  })),
  prompts: questionItems.map((q) => ({ ref: q.ref, prompt: (q.revisions[0].body as QuestionBody).prompt })),
  linked: questionItems.map((q) => {
    const body = q.revisions[0].body as QuestionBody;
    return { section: body.explain.section, block: body.explain.block, question: q.ref };
  }),
};

const warnings = (findings: Finding[]) => findings.filter((f) => f.level === "warning");

const clone = <T>(value: T): T => structuredClone(value);

const firstChoice = () => {
  const item = questionItems.find((i) => (i.revisions.at(-1)!.body as QuestionBody).format === "choice")!;
  return { ref: item.ref, body: clone(item.revisions.at(-1)!.body as Extract<QuestionBody, { format: "choice" }>) };
};

const firstNumber = () => {
  const item = questionItems.find((i) => (i.revisions.at(-1)!.body as QuestionBody).format === "number")!;
  return { ref: item.ref, body: clone(item.revisions.at(-1)!.body as Extract<QuestionBody, { format: "number" }>) };
};

const firstGraphQuestion = (format: "choice" | "number") => {
  const item = questionItems.find((i) => {
    const b = i.revisions.at(-1)!.body as QuestionBody;
    return b.format === format && Boolean(b.graph);
  })!;
  return { ref: item.ref, body: clone(item.revisions.at(-1)!.body as QuestionBody) };
};

const sectionByRef = (ref: string) => {
  const item = sectionItems.find((i) => i.ref === ref)!;
  return { ref: item.ref, body: clone(item.revisions.at(-1)!.body as SectionBody) };
};

describe("seed content", () => {
  it("produces zero problems for every seed section and question", () => {
    expect(sectionItems.length).toBeGreaterThan(0);
    expect(questionItems.length).toBeGreaterThan(0);

    for (const item of sectionItems) {
      const found = problems(checkSection(item.ref, item.revisions.at(-1)!.body as SectionBody, baseContext));
      expect(found, `section ${item.ref}`).toEqual([]);
    }
    for (const item of questionItems) {
      const found = problems(checkQuestion(item.ref, item.revisions.at(-1)!.body as QuestionBody, baseContext));
      expect(found, `question ${item.ref}`).toEqual([]);
    }
  });
});

describe("pinned figures", () => {
  const notes = items.find((item): item is Item<"figure"> => item.kind === "figure")!;
  const picture = { id: notes.ref, revision: 1 };
  const withPlate = () => {
    const plate = clone(notes);
    plate.revisions[0].body.source = {
      id: plate.ref, use: "question", subject: "Physics", recipe: "practical set-up",
      title: "A measured rod", point: "Find the mass.", numbers: { "24 m": "given" },
      desc: "A steel rod stretches across the bench with its length marked above it.",
      focus: "nothing", answer: ["12 kg"],
      parts: [{ part: "text", at: [50, 100], label: "24 m" }],
    };
    return { ...baseContext, figures: [plate] };
  };

  it("checks a reused prompt picture against the displayed answer, keeping units distinct", () => {
    const { ref, body } = firstNumber();
    body.picture = picture;
    body.answer = { value: 24.012, unit: "m", md: "24 m", marking: { rule: "exact" } };
    const check = () => problems(checkQuestion(ref, body, withPlate())).filter((f) => f.field === "picture");
    expect(check()).toContainEqual(expect.objectContaining({ message: expect.stringContaining('shows the answer "24 m"') }));
    body.answer = { ...body.answer, unit: "s", md: "24 s" };
    expect(check()).toEqual([]);
  });

  it("checks a right choice against the prompt, allowing the option to illustrate itself", () => {
    const { ref, body } = firstChoice();
    const right = body.choices.find((c) => c.id === body.answer)!;
    right.md = "steel rod";
    right.picture = picture;
    body.picture = picture;
    const fields = (context: CheckContext) => problems(checkQuestion(ref, body, context))
      .map((f) => f.field).filter((field) => field?.endsWith("picture"));
    const both = ["picture", `choices.${body.choices.indexOf(right)}.picture`];
    expect(fields(baseContext)).toEqual(both);
    expect(fields({ ...baseContext, figures: [notes] })).toEqual(both);
    expect(fields(withPlate())).toEqual(["picture"]);
    expect(fields({ ...withPlate(), publishing: true })).toEqual(both);
  });

  it("checks both the lesson block and quick revision before publication", () => {
    const { ref, body } = sectionByRef("quantities");
    const figure = { figure: picture, caption: "Distance and displacement." };
    const i = body.blocks.push({ kind: "figure", ...figure }) - 1;
    body.quick.figure = figure;
    const fields = (context: CheckContext) => problems(checkSection(ref, body, context))
      .map((f) => f.field).filter((field) => field?.endsWith(".figure"));
    const both = [`blocks.${i}.figure`, "quick.figure"];
    expect(fields(baseContext)).toEqual(both);
    expect(fields(withPlate())).toEqual(both);
    expect(fields({ ...baseContext, figures: [notes] })).toEqual([]);
    expect(fields({ ...baseContext, figures: [notes], publishing: true })).toEqual(both);
  });
});

describe("checkQuestion problems", () => {
  it("flags unknown skill, syllabus point, repeated point, misconception, and explain target", () => {
    const { ref, body } = firstChoice();
    body.skill = "missing-skill";
    body.points = ["2.1.99", "2.1.1", "2.1.1"];
    body.explain = { section: "missing-section", block: "nope", title: "Nope" };
    const wrongIdx = body.choices.findIndex((c) => c.id !== body.answer);
    body.choices[wrongIdx].misconception = "missing-mixup";

    const found = problems(checkQuestion(ref, body, baseContext));
    expect(found.map((f) => f.field)).toEqual(
      expect.arrayContaining(["skill", "points.0", "points.2", "explain.section", `choices.${wrongIdx}.misconception`]),
    );

    const badBlock = firstChoice();
    badBlock.body.explain.block = "missing-block";
    expect(problems(checkQuestion(badBlock.ref, badBlock.body, baseContext)).map((f) => f.field)).toContain("explain.block");

    const num = firstNumber();
    num.body.slips[0].misconception = "missing-mixup";
    expect(problems(checkQuestion(num.ref, num.body, baseContext)).map((f) => f.field)).toContain("slips.0.misconception");
  });

  it("enforces choice structure, replies, misconceptions, distinct texts, and a-d order", () => {
    const missingReply = firstChoice();
    const wrongIdx = missingReply.body.choices.findIndex((c) => c.id !== missingReply.body.answer);
    delete missingReply.body.choices[wrongIdx].reply;
    const missingReplyProblems = problems(checkQuestion(missingReply.ref, missingReply.body, baseContext));
    expect(missingReplyProblems.map((f) => f.field)).toContain(`choices.${wrongIdx}.reply`);

    const answerWithExtras = firstChoice();
    const rightIdx = answerWithExtras.body.choices.findIndex((c) => c.id === answerWithExtras.body.answer);
    answerWithExtras.body.choices[rightIdx].reply = "Should not have a reply";
    answerWithExtras.body.choices[rightIdx].misconception = bank.misconceptions[0].id;
    const extraFields = problems(checkQuestion(answerWithExtras.ref, answerWithExtras.body, baseContext)).map((f) => f.field);
    expect(extraFields).toContain(`choices.${rightIdx}.reply`);
    expect(extraFields).toContain(`choices.${rightIdx}.misconception`);

    const duplicateText = firstChoice();
    duplicateText.body.choices[1].md = duplicateText.body.choices[0].md;
    expect(problems(checkQuestion(duplicateText.ref, duplicateText.body, baseContext)).map((f) => f.field)).toContain("choices.1.md");

    const badOrder = firstChoice();
    badOrder.body.choices[0].id = "b";
    badOrder.body.choices[1].id = "a";
    const orderFields = problems(checkQuestion(badOrder.ref, badOrder.body, baseContext)).map((f) => f.field);
    expect(orderFields).toContain("choices.0.id");
    expect(orderFields).toContain("choices.1.id");
  });

  it("enforces number units, the marking rule, grading, slips, shown answer, figures, and sum", () => {
    const badUnits = firstNumber();
    badUnits.body.units = ["s", "s"];
    const unitFields = problems(checkQuestion(badUnits.ref, badUnits.body, baseContext)).map((f) => f.field);
    expect(unitFields).toContain("answer.unit");
    expect(unitFields).toContain("units.1");

    // The old rule: anything within a range is right. No new revision may use it.
    const oldRule = firstNumber();
    oldRule.body.answer = { value: oldRule.body.answer.value, unit: oldRule.body.answer.unit, md: oldRule.body.answer.md, tolerance: 0.05 };
    const oldFound = problems(checkQuestion(oldRule.ref, oldRule.body, baseContext));
    expect(oldFound.map((f) => f.field)).toContain("answer.marking");
    expect(oldFound.find((f) => f.field === "answer.marking")!.message).toMatch(/within 0\.05 as right, which is the old rule/);

    const noRule = firstNumber();
    delete noRule.body.answer.marking;
    expect(problems(checkQuestion(noRule.ref, noRule.body, baseContext)).map((f) => f.field)).toContain("answer.marking");

    const both = firstNumber();
    both.body.answer.tolerance = 0.05;
    expect(problems(checkQuestion(both.ref, both.body, baseContext)).map((f) => f.field)).toContain("answer.tolerance");

    const badRange = firstNumber();
    badRange.body.answer.marking = { rule: "measured", range: 0, reason: "Half a small square on the velocity axis." };
    expect(problems(checkQuestion(badRange.ref, badRange.body, baseContext)).map((f) => f.field)).toContain("answer.marking.range");

    const noReason = firstNumber();
    noReason.body.answer.marking = { rule: "measured", range: 0.1, reason: "graph" };
    expect(problems(checkQuestion(noReason.ref, noReason.body, baseContext)).map((f) => f.field)).toContain("answer.marking.reason");

    const measured = firstNumber();
    measured.body.answer.marking = { rule: "measured", range: 0.1, reason: "Half a small square on the velocity axis is 0.1." };
    expect(problems(checkQuestion(measured.ref, measured.body, baseContext)).filter((f) => f.field?.startsWith("answer.marking"))).toEqual([]);

    const ungradable = firstNumber();
    ungradable.body.answer.value = Number.POSITIVE_INFINITY;
    expect(problems(checkQuestion(ungradable.ref, ungradable.body, baseContext)).map((f) => f.field)).toContain("answer.value");

    // A wrong answer inside a reading range would be marked right.
    const slipInRange = firstNumber();
    slipInRange.body.answer.marking = { rule: "measured", range: 0.1, reason: "Half a small square on the velocity axis is 0.1." };
    slipInRange.body.slips[0].value = slipInRange.body.answer.value + 0.05;
    const inRange = problems(checkQuestion(slipInRange.ref, slipInRange.body, baseContext)).filter((f) => f.field === "slips.0.value");
    expect(inRange.map((f) => f.message).join()).toMatch(/inside the reading range/);

    // So would one that is a correct rounding of an exact answer.
    const slipRounds = firstNumber();
    slipRounds.body.answer = { value: 20.25, unit: slipRounds.body.answer.unit, marking: { rule: "exact" }, md: slipRounds.body.answer.md.replace(/[-+−]?\d+(?:\.\d+)?/, "20.25") };
    slipRounds.body.slips = [{ value: 20.3, reply: "A reply" }];
    const rounds = problems(checkQuestion(slipRounds.ref, slipRounds.body, baseContext)).filter((f) => f.field === "slips.0.value");
    expect(rounds.map((f) => f.message).join()).toMatch(/correct rounding of the answer/);

    const dupSlip = firstNumber();
    dupSlip.body.slips = [...dupSlip.body.slips, { value: dupSlip.body.slips[0].value, reply: "Another reply" }];
    expect(problems(checkQuestion(dupSlip.ref, dupSlip.body, baseContext)).map((f) => f.field)).toContain(`slips.${dupSlip.body.slips.length - 1}.value`);

    const collidingSlip = firstNumber();
    collidingSlip.body.slips = [
      { value: 10.00000001, reply: "First slip" },
      { value: 10.00000002, reply: "Second slip" },
    ];
    expect(problems(checkQuestion(collidingSlip.ref, collidingSlip.body, baseContext)).map((f) => f.field)).toContain("slips.1.value");

    const badMd = firstNumber();
    badMd.body.answer.md = "$999\\ \\text{m s}^{-1}$";
    expect(problems(checkQuestion(badMd.ref, badMd.body, baseContext)).map((f) => f.field)).toContain("answer.md");

    const missingFiguresPrompt = firstNumber();
    missingFiguresPrompt.body.answer.figures = 3;
    missingFiguresPrompt.body.prompt = "Find the velocity.";
    expect(problems(checkQuestion(missingFiguresPrompt.ref, missingFiguresPrompt.body, baseContext)).map((f) => f.field)).toContain("prompt");

    const unexpectedFiguresPrompt = firstNumber();
    unexpectedFiguresPrompt.body.answer.figures = undefined;
    unexpectedFiguresPrompt.body.prompt += " Give 2 significant figures.";
    expect(problems(checkQuestion(unexpectedFiguresPrompt.ref, unexpectedFiguresPrompt.body, baseContext)).map((f) => f.field)).toContain(
      "answer.figures",
    );

    const badSum = firstNumber();
    badSum.body.sum = "1 / 0";
    expect(problems(checkQuestion(badSum.ref, badSum.body, baseContext)).map((f) => f.field)).toContain("sum");

    const wrongSum = firstNumber();
    wrongSum.body.sum = "1 + 1";
    expect(problems(checkQuestion(wrongSum.ref, wrongSum.body, baseContext)).map((f) => f.field)).toContain("sum");
  });

  it("checks graph range, reveal pairing, and numeric agreement with motion(graph)", () => {
    const outOfRange = firstGraphQuestion("number");
    outOfRange.body.graph = { start: V_MAX + 1, end: -(V_MAX + 1), duration: T_MAX + 1 };
    const rangeFields = problems(checkQuestion(outOfRange.ref, outOfRange.body, baseContext)).map((f) => f.field);
    expect(rangeFields).toContain("graph.start");
    expect(rangeFields).toContain("graph.end");
    expect(rangeFields).toContain("graph.duration");

    const noReveal = firstGraphQuestion("number");
    delete noReveal.body.reveal;
    expect(problems(checkQuestion(noReveal.ref, noReveal.body, baseContext)).map((f) => f.field)).toContain("reveal");

    const strayReveal = firstNumber();
    strayReveal.body.graph = undefined;
    strayReveal.body.reveal = "area";
    expect(problems(checkQuestion(strayReveal.ref, strayReveal.body, baseContext)).map((f) => f.field)).toContain("reveal");

    const wrongNumAnswer = firstGraphQuestion("number");
    if (wrongNumAnswer.body.format === "number") {
      wrongNumAnswer.body.answer.value += 10;
    }
    expect(problems(checkQuestion(wrongNumAnswer.ref, wrongNumAnswer.body, baseContext)).map((f) => f.field)).toContain("answer.value");

    const wrongChoiceAnswer = firstGraphQuestion("choice");
    if (wrongChoiceAnswer.body.format === "choice") {
      const idx = wrongChoiceAnswer.body.choices.findIndex((c) => c.id === wrongChoiceAnswer.body.answer);
      wrongChoiceAnswer.body.choices[idx].md = "$999\\ \\text{m}$";
      expect(problems(checkQuestion(wrongChoiceAnswer.ref, wrongChoiceAnswer.body, baseContext)).map((f) => f.field)).toContain(`choices.${idx}.md`);
    }
  });

  it("checks maths, HTML, images, links, and duplicate prompts", () => {
    const badText = firstChoice();
    badText.body.prompt += " $x";
    badText.body.hint += " $\\notacommand$";
    badText.body.solution[0].md += " <b>html</b>";
    badText.body.right += " ![img](https://example.com/a.png)";
    badText.body.choices[0].md += " [bad](http://example.com)";
    const textProblems = problems(checkQuestion(badText.ref, badText.body, baseContext));
    expect(textProblems.map((f) => f.field)).toEqual(
      expect.arrayContaining(["prompt", "hint", "solution.0.md", "right", "choices.0.md"]),
    );
    expect(textProblems.every((f) => !/katex/i.test(f.message))).toBe(true);

    const dup = firstChoice();
    const other = questionItems.find((q) => q.ref !== dup.ref)!;
    dup.body.prompt = `  ${(other.revisions[0].body as QuestionBody).prompt.toUpperCase()}  `;
    expect(problems(checkQuestion(dup.ref, dup.body, baseContext)).map((f) => f.field)).toContain("prompt");
  });
});

describe("checkQuestion warnings", () => {
  it("refuses a shown answer that would be marked wrong, or is in another unit", () => {
    const answerProblems = (md: string, figures?: number) => {
      const q = firstNumber();
      q.body.answer = { value: 20.25, marking: { rule: "exact" }, unit: "m", md, ...(figures && { figures }) };
      q.body.units = ["m"];
      if (figures) q.body.prompt += ` Give at least ${figures} significant figures.`;
      return problems(checkQuestion(q.ref, q.body, baseContext)).filter((f) => f.field === "answer.md");
    };
    // A value that is only near the answer is not what a student may be shown.
    expect(answerProblems("$20.6\\ \\text{m}$")).toHaveLength(1);
    expect(answerProblems("$20.0\\ \\text{m}$")).toHaveLength(1);
    expect(answerProblems("$20.25\\ \\text{m s}^{-1}$")).toHaveLength(1);
    expect(answerProblems("$20.25\\ \\text{m}$")).toEqual([]);
    // A correct rounding may be shown, unless the question asks for more figures than it has.
    expect(answerProblems("$20\\ \\text{m}$")).toEqual([]);
    expect(answerProblems("$20.3\\ \\text{m}$")).toEqual([]);
    expect(answerProblems("$20\\ \\text{m}$", 3)).toHaveLength(1);
    expect(answerProblems("$20.3\\ \\text{m}$", 3)).toEqual([]);
  });

  it("checks what a graph question asks for, not every quantity it mentions", () => {
    const graphProblems = (unit: "m" | "km" | "s", value: number) => {
      const q = structuredClone(questionItems.map((i) => ({ ref: i.ref, body: i.revisions.at(-1)!.body as QuestionBody })).find((i) => i.body.format === "number"))!;
      if (q.body.format !== "number") throw new Error("Expected a number question");
      q.body.graph = { start: 2, end: 6, duration: 5 };
      q.body.reveal = "area";
      q.body.prompt = "A car moves with constant acceleration. What is its displacement after 5.0 s?";
      q.body.answer = { value, unit, tolerance: 0.0001, md: `${value} ${unit}` };
      return problems(checkQuestion(q.ref, q.body, baseContext)).filter((f) => ["reveal", "answer.value"].includes(f.field!) && /graph/i.test(f.message));
    };
    expect(graphProblems("m", 20)).toEqual([]);
    expect(graphProblems("km", 0.02)).toEqual([]);
    expect(graphProblems("m", 21)).toHaveLength(1);
  });

  it("warns on missing sum, unclassifiable graph prompt and number in hint", () => {
    const noSum = firstNumber();
    delete noSum.body.sum;
    expect(warnings(checkQuestion(noSum.ref, noSum.body, baseContext)).map((f) => f.field)).toContain("sum");

    const unknownGraph = firstGraphQuestion("number");
    unknownGraph.body.prompt = "Find the value shown on the graph.";
    expect(warnings(checkQuestion(unknownGraph.ref, unknownGraph.body, baseContext)).map((f) => f.field)).toContain("prompt");

    const leakyHint = firstNumber();
    leakyHint.body.hint = `The value is ${leakyHint.body.answer.value}.`;
    expect(warnings(checkQuestion(leakyHint.ref, leakyHint.body, baseContext)).map((f) => f.field)).toContain("hint");
    const choiceHint = firstGraphQuestion("choice");
    if (choiceHint.body.format === "choice") {
      const rightMd = choiceHint.body.choices.find((c) => c.id === choiceHint.body.answer)!.md;
      const rightNum = rightMd.match(/[-+−]?\d+(?:\.\d+)?/)![0].replace("−", "-");
      choiceHint.body.hint = `The value is ${rightNum}.`;
      expect(warnings(checkQuestion(choiceHint.ref, choiceHint.body, baseContext)).map((f) => f.field)).toContain("hint");
    }
  });
});

describe("drawn graphs", () => {
  const drawn = (id: string) => {
    const { ref, body } = seedItems(KEY).filter((i) => i.ref === id).map((i) => ({ ref: i.ref, body: structuredClone(i.revisions.at(-1)!.body) as QuestionBody }))[0];
    return { ref, body };
  };
  const found = ({ ref, body }: { ref: string; body: QuestionBody }) => problems(checkQuestion(ref, body, baseContext));

  it("have no problems as written", () => {
    for (const id of ["p21-robot-route", "p21-lift-acceleration", "p21-cable-car", "p21-tangent-cyclist", "p21-ramp-trolley"]) expect(found(drawn(id)), id).toEqual([]);
  });

  it("must agree with a typed answer and with the right choice", () => {
    const car = drawn("p21-cable-car");
    car.body.chart = { ...car.body.chart!, points: [{ t: 0, y: 0 }, { t: 2, y: 4 }, { t: 9, y: 4 }] };
    expect(found(car).map((f) => f.field)).toContain("answer.value");
    const cyclist = drawn("p21-tangent-cyclist");
    cyclist.body.chart = { ...cyclist.body.chart!, tangent: { at: 1, from: 1, to: 4 } };
    expect(found(cyclist).map((f) => f.field)).toContain("choices.2.md");
  });

  it("need something to highlight, on the right kind of graph", () => {
    const car = drawn("p21-cable-car");
    car.body.reveal = "gradient";
    expect(found(car).map((f) => f.field)).toContain("reveal");
    const cyclist = drawn("p21-tangent-cyclist");
    cyclist.body.reveal = "area";
    expect(found(cyclist).map((f) => f.field)).toContain("reveal");
  });

  it("are given to every choice or none, on shared axes", () => {
    const route = drawn("p21-robot-route");
    if (route.body.format !== "choice") throw new Error("expected choices");
    const [first] = route.body.choices;
    first.chart = { ...first.chart!, time: { max: 12, step: 2 } };
    expect(found(route).some((f) => /same axes/.test(f.message))).toBe(true);
    delete first.chart;
    expect(found(route).some((f) => /every choice a graph/.test(f.message))).toBe(true);
  });
});

describe("checkSection", () => {
  it("flags duplicate block IDs, missing linked blocks, and missing text block", () => {
    const { ref, body } = sectionByRef("quantities");
    const dupIdx = body.blocks.findIndex((b, i) => i > 0 && b.id);
    body.blocks[0] = { ...body.blocks[0], id: body.blocks[dupIdx].id };
    expect(problems(checkSection(ref, body, baseContext)).map((f) => f.field)).toContain(`blocks.${dupIdx}.id`);

    const missingLinked = sectionByRef("quantities");
    const linkedCtx: CheckContext = {
      ...baseContext,
      linked: [...baseContext.linked, { section: ref, block: "missing-block", question: "q-test" }],
    };
    const linkProblems = problems(checkSection(missingLinked.ref, missingLinked.body, linkedCtx));
    expect(linkProblems.some((f) => f.field === "blocks" && f.message.includes("q-test"))).toBe(true);

    const noText = sectionByRef("quantities");
    noText.body.blocks = noText.body.blocks.filter((b) => b.kind !== "text");
    expect(problems(checkSection(noText.ref, noText.body, baseContext)).map((f) => f.field)).toContain("blocks");
  });

  it("checks motion-graph predictions and graph ranges", () => {
    const { ref, body } = sectionByRef("motion-graphs");
    const mgIdx = body.blocks.findIndex((b) => b.kind === "motion-graph");
    const mg = body.blocks[mgIdx];
    if (mg.kind !== "motion-graph") throw new Error("Expected motion-graph");

    mg.graph = { start: V_MAX + 1, end: 0, duration: 0 };
    const rangeFields = problems(checkSection(ref, body, baseContext)).map((f) => f.field);
    expect(rangeFields).toContain(`blocks.${mgIdx}.graph.start`);
    expect(rangeFields).toContain(`blocks.${mgIdx}.graph.duration`);

    const badPred = sectionByRef("motion-graphs");
    const badMg = badPred.body.blocks[mgIdx];
    if (badMg.kind !== "motion-graph") throw new Error("Expected motion-graph");
    badMg.prediction.answer = 999;
    badMg.prediction.choices[1].value = badMg.prediction.choices[0].value;
    badMg.prediction.next.end = -4;
    const predProblems = problems(checkSection(badPred.ref, badPred.body, baseContext));
    const predFields = predProblems.map((f) => f.field);
    expect(predFields).toContain(`blocks.${mgIdx}.prediction.answer`);
    expect(predFields).toContain(`blocks.${mgIdx}.prediction.choices.1.value`);
    expect(predFields).toContain(`blocks.${mgIdx}.prediction.next.end`);
    expect(predProblems.filter((f) => f.field === `blocks.${mgIdx}.prediction.answer`)).toHaveLength(2);
  });

  it("holds a section divided into parts to three rules", () => {
    const { ref, body } = sectionByRef("quantities");
    expect(problems(checkSection(ref, body, baseContext))).toEqual([]);
    const messages = (blocks: typeof body.blocks) => problems(checkSection(ref, { ...body, blocks }, baseContext)).map((f) => f.message);
    const goalAt = body.blocks.findIndex((b, i) => i > 0 && b.kind === "goal");

    // Nothing may be left outside a part.
    expect(messages([body.blocks[1], ...body.blocks])).toContain("A section divided into parts must start with one, so nothing is left outside them.");
    // A part needs something in it.
    const empty = [...body.blocks.slice(0, goalAt), { kind: "goal" as const, id: "empty-part", title: "Empty" }, ...body.blocks.slice(goalAt)];
    expect(messages(empty)).toContain("The part “Empty” has nothing in it.");
    expect(messages([...body.blocks, { kind: "goal" as const, id: "last-part", title: "Last" }])).toContain("The part “Last” has nothing in it.");
    // A part needs an ID, so the list of parts can link to it.
    const { id: _gone, ...unnamed } = body.blocks[0];
    expect(messages([unnamed as (typeof body.blocks)[number], ...body.blocks.slice(1)])).toContain("A part of the section needs an ID, so the list of parts can link to it.");
  });

  it("keeps each part's ID free to be the address of its page", () => {
    const { ref, body } = sectionByRef("quantities");
    const now = { ...baseContext, sections: sectionItems.map((s) => ({ id: s.ref, blocks: (s.revisions.at(-1)!.body as SectionBody).blocks.flatMap((b) => (b.id ? [b.id] : [])) })) };
    expect(sectionItems.flatMap((s) => problems(checkSection(s.ref, s.revisions.at(-1)!.body as SectionBody, now)))).toEqual([]);
    const renamed = (id: string) => problems(checkSection(ref, { ...body, blocks: [{ ...body.blocks[0], id } as (typeof body.blocks)[number], ...body.blocks.slice(1)] }, now)).map((f) => f.message).join(" ");
    expect(renamed("a-new-name")).not.toContain("already used");
    // The section itself, a part of another section, and an address the site already has.
    for (const id of ["quantities", "area-and-direction", "flashcards"]) expect(renamed(id), id).toContain(`“${id}” is already used`);
  });

  it("checks the text of a part and of a question to think about like any other", () => {
    const { ref, body } = sectionByRef("quantities");
    const fields = (blocks: typeof body.blocks) => problems(checkSection(ref, { ...body, blocks }, baseContext)).map((f) => f.field);
    const withAsk = [...body.blocks, { kind: "ask" as const, prompt: "Unmatched $ sign", answer: "<b>No HTML</b>" }];
    expect(fields(withAsk)).toEqual(expect.arrayContaining([`blocks.${body.blocks.length}.prompt`, `blocks.${body.blocks.length}.answer`]));
    const withGoal = [{ ...body.blocks[0], done: "See [this](#here)." } as (typeof body.blocks)[number], ...body.blocks.slice(1)];
    expect(fields(withGoal)).toContain("blocks.0.done");
  });

  it("checks maths, HTML, links, and glossary slugs", () => {
    const { ref, body } = sectionByRef("quantities");
    const formulaIdx = body.blocks.findIndex((b) => b.kind === "formula");
    if (body.blocks[formulaIdx].kind === "formula") {
      body.blocks[formulaIdx].tex = "\\badcommand";
    }
    // The section's first text block. A section divided into parts starts with a part, not with text.
    const textIdx = body.blocks.findIndex((b) => b.kind === "text");
    body.blocks[textIdx] = {
      kind: "text",
      md: "See [term](glossary:missing-term), [ok](glossary:distance), [web](https://example.com) and [site](http://example.com) and <div>x</div> and $a",
    };
    const found = problems(checkSection(ref, body, { ...baseContext, glossary: ["distance", "displacement"] }));
    const fields = found.map((f) => f.field);
    expect(fields).toContain(`blocks.${formulaIdx}.tex`);
    expect(fields).toContain(`blocks.${textIdx}.md`);
    expect(found.some((f) => f.message.includes("missing-term"))).toBe(true);
    expect(found.every((f) => !/katex/i.test(f.message))).toBe(true);

    const validLinks = sectionByRef("quantities");
    validLinks.body.blocks[textIdx] = { kind: "text", md: "See [distance](glossary:distance) and [syllabus](https://example.com)." };
    expect(problems(checkSection(validLinks.ref, validLinks.body, { ...baseContext, glossary: ["distance", "scalar", "vector"] }))).toEqual([]);
  });

  it("warns when worked example, trap, or 3 quick points are missing", () => {
    const { ref, body } = sectionByRef("quantities");
    body.blocks = body.blocks.filter((b) => b.kind !== "example" && b.kind !== "trap");
    body.quick.points = body.quick.points.slice(0, 2);
    const found = warnings(checkSection(ref, body, baseContext));
    expect(found.map((f) => f.field)).toEqual(expect.arrayContaining(["blocks", "quick.points"]));
    expect(found).toHaveLength(3);
  });
});

describe("authoring contracts", () => {
  it("fits the model lesson and bank, including older check placements and smaller steps", () => {
    const plan = entry.associations.lessons.find((l) => l.topicId === topic.id)!;
    const sections = plan.sections.map((section) => ({
      ...section,
      parts: sectionByRef(section.id).body.blocks.flatMap((b) =>
        b.kind === "goal" ? [{ id: b.id, title: b.title, scope: b.scope, done: b.done }] : [],
      ),
    }));
    const { skills, misconceptions, checks, reserves, smaller } = bank;
    const data = { topicId: topic.id, points: topic.points, sections, evidence: plan.evidence, skills, misconceptions, checks, reserves, smaller };
    expect(topicPlanSchema.parse(data)).toEqual(data);
    expect(topicPlanSchema.safeParse({ ...data, questions: bank.questions }).success).toBe(false);
  });

  it("keeps style and generated SVG out of kit input and pins pictures to a revision", () => {
    const source = {
      use: "question", id: "q-force", subject: "Physics", recipe: "forces", point: "Find the force.", title: "Force",
      desc: "A single arrow points horizontally to the right.", focus: "nothing", answer: ["3 N"], numbers: {},
      parts: [{ part: "arrow", from: [100, 150], to: [400, 150], quantity: "force" }],
    };
    expect(figureRecordSchema.safeParse({ source, sourceRevision: 1, svg: "<svg/>" }).success).toBe(true);
    for (const extra of [{ style: "desk-ink" }, { svg: "<svg/>" }, { parts: [{ part: "script" }] }]) {
      expect(figureSourceSchema.safeParse({ ...source, ...extra }).success).toBe(false);
    }
    const { body } = firstChoice();
    const picture = { id: source.id, revision: 1 };
    body.picture = picture;
    body.choices[0].picture = picture;
    expect(questionSchema.parse(body)).toEqual(body);
    expect(questionSchema.safeParse({ ...body, picture: { id: source.id } }).success).toBe(false);
  });

  it("validates registered interactive widgets strictly in saved sections", () => {
    expect(Object.keys(widgets).sort()).toEqual([
      "formula-explorer",
      "graph-explorer",
      "step-through-figure",
      "vector-board",
    ]);
    const empty = { kind: "interactive", widget: "vector-board", settings: {}, caption: "Add the vectors." };
    expect(interactiveSchema.safeParse(empty).success).toBe(false);
    expect(interactiveSchema.safeParse({ ...empty, settings: { run: () => 1 } }).success).toBe(false);
    expect(sectionSchema.safeParse({ ...sectionByRef("quantities").body, blocks: [empty] }).success).toBe(false);

    const valid = {
      kind: "interactive",
      widget: "vector-board",
      caption: "Add the two perpendicular forces.",
      settings: {
        task: "add",
        scale: { maxMagnitude: 10, unit: "N", tickStep: 2 },
        vectors: [
          { id: "f1", label: "F₁", x: 6, y: 0 },
          { id: "f2", label: "F₂", x: 0, y: 8 },
        ],
      },
    };
    expect(interactiveSchema.safeParse(valid).success).toBe(true);
    expect(sectionSchema.safeParse({ ...sectionByRef("quantities").body, blocks: [valid] }).success).toBe(true);
  });
});
