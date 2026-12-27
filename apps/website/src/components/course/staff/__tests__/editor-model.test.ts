import { questionSchema, sectionSchema } from "@/lib/course/content/schema";
import type { QuestionBody, SectionBody } from "@/lib/course/content/types";
import { describe, expect, it } from "vitest";
import {
  blankBlock,
  blankQuestion,
  blankSection,
  blockTitle,
  bodyJson,
  cleanBody,
  firstWords,
  insertAt,
  moveItem,
  newBlockId,
  newRef,
  normaliseDraft,
  parseNumber,
  previewGap,
  questionPrefix,
  removeAt,
  setIn,
  switchFormat,
  type ChoiceBody,
  type NumberBody,
} from "../editor-model";

const counter = () => {
  let i = 0;
  return (n: number) => i++ % n;
};

describe("parseNumber", () => {
  it("reads what people type", () => {
    expect(parseNumber("5")).toBe(5);
    expect(parseNumber("0.")).toBe(0);
    expect(parseNumber(".5")).toBe(0.5);
    expect(parseNumber("1e-3")).toBe(0.001);
    expect(parseNumber(" 12.50 ")).toBe(12.5);
  });
  it("accepts the real minus sign", () => {
    expect(parseNumber("−4.9")).toBe(-4.9);
    expect(parseNumber("-4.9")).toBe(-4.9);
  });
  it("gives nothing for unfinished or wrong text", () => {
    for (const text of ["", "-", "−", "1e", "1e-", "abc", "1 2", "Infinity", "1,5"]) expect(parseNumber(text)).toBeUndefined();
  });
});

describe("lists", () => {
  it("moves, inserts and removes without changing the original", () => {
    const list = ["a", "b", "c"];
    expect(moveItem(list, 0, 1)).toEqual(["b", "a", "c"]);
    expect(moveItem(list, 2, 0)).toEqual(["c", "a", "b"]);
    expect(moveItem(list, 0, 3)).toEqual(list);
    expect(moveItem(list, -1, 1)).toEqual(list);
    expect(insertAt(list, 1, "x")).toEqual(["a", "x", "b", "c"]);
    expect(insertAt(list, 99, "x")).toEqual(["a", "b", "c", "x"]);
    expect(removeAt(list, 1)).toEqual(["a", "c"]);
    expect(list).toEqual(["a", "b", "c"]);
  });
});

describe("setIn", () => {
  it("changes one value and leaves the rest alone", () => {
    const before = { a: { b: [1, 2, 3] }, c: 1 };
    const after = setIn(before, ["a", "b", 1], 9);
    expect(after).toEqual({ a: { b: [1, 9, 3] }, c: 1 });
    expect(before.a.b[1]).toBe(2);
    expect(after.c).toBe(before.c);
  });
  it("takes a field out when set to undefined", () => {
    expect(setIn({ a: 1, b: 2 }, ["a"], undefined)).toEqual({ b: 2 });
    expect("a" in setIn({ a: 1 }, ["a"], undefined)).toBe(false);
  });
  it("makes the path if it isn't there", () => {
    expect(setIn({}, ["graph", "start"], 3)).toEqual({ graph: { start: 3 } });
    expect(setIn({}, ["list", 1], "x")).toEqual({ list: [undefined, "x"] });
  });
});

describe("new IDs", () => {
  it("makes a ref that is safe and says nothing about the answer", () => {
    const ref = newRef(questionPrefix("2.1"), counter());
    expect(ref).toMatch(/^q21-[a-z0-9]{6}$/);
    expect(ref).toMatch(/^[a-z][a-z0-9-]{1,47}$/);
    expect(/[aeiou]/.test(ref.slice(4))).toBe(false);
  });
  it("makes block IDs that the schema accepts and that are not taken", () => {
    const pick = counter();
    const first = newBlockId("motion-graph", [], pick);
    expect(first).toMatch(/^graph-[a-z0-9]{6}$/);
    const again = newBlockId("text", [first], counter());
    expect(again).toMatch(/^text-/);
    const taken = [newRef("text", counter())];
    expect(newBlockId("text", taken, counter())).not.toBe(taken[0]);
  });
});

describe("blank things", () => {
  it("starts a choice question with four choices and no reply on the right one", () => {
    const q = blankQuestion("skill-1", ["2.1.1"]) as ChoiceBody;
    expect(q.format).toBe("choice");
    expect(q.choices.map((c) => c.id)).toEqual(["a", "b", "c", "d"]);
    expect(q.choices[0]).not.toHaveProperty("reply");
    expect(q.points).toEqual(["2.1.1"]);
    expect(q.solution).toHaveLength(1);
  });
  it("starts every block kind with the fields its kind needs", () => {
    const kinds = ["text", "formula", "trap", "steps", "example", "figure", "motion-graph"] as const;
    for (const kind of kinds) expect(blankBlock(kind, "x-abc")).toMatchObject({ kind, id: "x-abc" });
    expect(blankBlock("steps")).not.toHaveProperty("id");
  });
  it("starts planned sections with the approved goal IDs and wording in order", () => {
    const parts = [{ id: "one", title: "Mass", done: "Mass resists acceleration." }, { id: "two", title: "Force" }];
    const draft = blankSection({ parts });
    expect(draft.blocks).toEqual(parts.map((part) => ({ ...part, kind: "goal" })));
    expect(normaliseDraft(draft, "section")).toEqual(draft);
  });
  it("starts a section with an opening only when asked", () => {
    expect(blankSection()).not.toHaveProperty("opening");
    expect(blankSection({ opening: true }).opening).toBe("");
  });
});

describe("switchFormat", () => {
  const choice = (): ChoiceBody => ({
    ...(blankQuestion("s", ["2.1.1"]) as ChoiceBody),
    prompt: "What is it?",
    hint: "Think.",
    marks: 2,
    graph: { start: 0, end: 4, duration: 2 },
    reveal: "area",
  });

  it("keeps what both formats share", () => {
    const next = switchFormat(choice(), "number") as NumberBody;
    expect(next.format).toBe("number");
    expect(next).toMatchObject({ skill: "s", prompt: "What is it?", hint: "Think.", marks: 2, reveal: "area", points: ["2.1.1"] });
    expect(next.graph).toEqual({ start: 0, end: 4, duration: 2 });
    expect(next).not.toHaveProperty("choices");
    expect(next.units).toEqual(["m/s"]);
  });
  it("leaves a body alone when the format is the same", () => {
    const q = choice();
    expect(switchFormat(q, "choice")).toBe(q);
  });
  it("takes a removed graph with it, even when the parked body had one", () => {
    const parked = switchFormat(choice(), "number");
    const { graph: _graph, reveal: _reveal, ...noGraph } = choice();
    const next = switchFormat(noGraph as QuestionBody, "number", parked);
    expect(next).not.toHaveProperty("graph");
    expect(next).not.toHaveProperty("reveal");
  });
  it("brings back what the writer had in the other format", () => {
    const number = switchFormat(choice(), "number") as NumberBody;
    const filled: NumberBody = { ...number, otherwise: "Check the units.", answer: { ...number.answer, value: 5, tolerance: 0.1, md: "$5$" } };
    const asChoice = switchFormat(filled, "choice", { ...choice(), choices: choice().choices.map((c) => ({ ...c, md: `choice ${c.id}` })) as unknown as ChoiceBody["choices"] }) as ChoiceBody;
    expect(asChoice.choices[1].md).toBe("choice b");
    const back = switchFormat({ ...asChoice, prompt: "Changed" }, "number", filled) as NumberBody;
    expect(back.otherwise).toBe("Check the units.");
    expect(back.answer.value).toBe(5);
    expect(back.prompt).toBe("Changed");
  });
  it("doesn't carry the sum into a choice question", () => {
    const number = { ...(switchFormat(choice(), "number") as NumberBody), sum: "2+2" };
    expect(switchFormat(number, "choice")).not.toHaveProperty("sum");
  });
});

describe("normaliseDraft", () => {
  it("makes a loose question safe to edit", () => {
    const q = normaliseDraft({ format: "number", prompt: "Hi", answer: { value: "5", unit: "bad" }, slips: [{ reply: "x" }, 4], units: ["m", "m", "nope"], extra: 1 }, "question") as NumberBody;
    expect(q.format).toBe("number");
    expect(q.answer.value).toBeUndefined();
    expect(q.answer.unit).toBe("m/s");
    expect(q.units).toEqual(["m"]);
    expect(q.slips).toHaveLength(1);
    expect(q.solution).toHaveLength(1);
    expect(q).not.toHaveProperty("extra");
  });
  it("gives a choice question four choices in order whatever it was saved with", () => {
    const q = normaliseDraft({ choices: [{ md: "x" }, null], answer: "z" }, "question") as ChoiceBody;
    expect(q.choices.map((c) => c.id)).toEqual(["a", "b", "c", "d"]);
    expect(q.choices[0].md).toBe("x");
    expect(q.answer).toBe("a");
  });
  it("keeps a finished question exactly", () => {
    const q = questionSchema.parse({
      format: "choice",
      skill: "s",
      points: ["2.1.1"],
      difficulty: 2,
      marks: 1,
      prompt: "Which?",
      answer: "b",
      choices: [
        { id: "a", md: "A", reply: "no" },
        { id: "b", md: "B" },
        { id: "c", md: "C", reply: "no", misconception: "m" },
        { id: "d", md: "D", reply: "no" },
      ],
      ordered: true,
      hint: "h",
      right: "r",
      solution: [{ title: "t", md: "m" }],
      explain: { section: "s", block: "b", title: "T" },
    });
    expect(normaliseDraft(q, "question")).toEqual(q);
  });
  it("makes a loose section safe and drops blocks it can't read", () => {
    const raw = { opening: "Why?", blocks: [{ kind: "text", md: "x", id: "t-1" }, { kind: "nope" }, null, { kind: "example", title: "E", graph: { start: 1 } }], quick: { points: "no" } };
    const s = normaliseDraft(raw, "section") as SectionBody;
    expect(s.opening).toBe("Why?");
    expect(s.blocks).toHaveLength(2);
    expect(s.blocks[0]).toEqual({ id: "t-1", kind: "text", md: "x" });
    expect(s.blocks[1]).toMatchObject({ kind: "example", steps: [{ title: "", md: "" }] });
    expect(s.quick.points).toEqual([""]);
  });
  it("has nothing to say for nothing", () => {
    expect(normaliseDraft(null, "section")).toEqual({ blocks: [], quick: { points: [""], trap: "", recall: { prompt: "", answer: "" } } });
    expect((normaliseDraft(undefined, "question") as ChoiceBody).format).toBe("choice");
  });
  it("only has an opening when the draft had one", () => {
    expect(normaliseDraft({ blocks: [] }, "section")).not.toHaveProperty("opening");
  });
});

describe("cleanBody", () => {
  it("takes out empty optional text and what the right choice mustn't have", () => {
    const q = normaliseDraft(
      {
        format: "choice",
        answer: "b",
        choices: [
          { id: "a", md: "A", reply: "no", misconception: "" },
          { id: "b", md: "B", reply: "leftover", misconception: "m" },
          { id: "c", md: "C", reply: "" },
          { id: "d", md: "D", reply: "no", misconception: "m2" },
        ],
        sum: "1+1",
      },
      "question",
    ) as ChoiceBody;
    const clean = cleanBody(q) as ChoiceBody;
    expect(clean.choices[0]).toEqual({ id: "a", md: "A", reply: "no" });
    expect(clean.choices[1]).toEqual({ id: "b", md: "B" });
    expect(clean.choices[2]).toEqual({ id: "c", md: "C" });
    expect(clean.choices[3].misconception).toBe("m2");
    expect(clean).not.toHaveProperty("sum");
  });
  it("leaves out numbers that were never typed, so validation reports them", () => {
    const q = blankQuestion("s", ["2.1.1"], "number") as NumberBody;
    const clean = JSON.parse(bodyJson(q));
    // A new number question starts on the exact rule, never on a range.
    expect(clean.answer).toEqual({ unit: "m/s", marking: { rule: "exact" }, md: "" });
    expect(clean.answer).not.toHaveProperty("value");
    expect(questionSchema.safeParse(clean).success).toBe(false);
  });
  it("takes out an empty sum, block ID and optional steps intro", () => {
    const section = {
      blocks: [
        { ...blankBlock("steps", ""), md: "" },
        { ...blankBlock("text", "t-1"), md: "x" },
      ],
      quick: { points: ["p"], trap: "t", recall: { prompt: "p", answer: "a" } },
    } as SectionBody;
    const clean = cleanBody(section) as SectionBody;
    expect(clean.blocks[0]).not.toHaveProperty("id");
    expect(clean.blocks[0]).not.toHaveProperty("md");
    expect(clean.blocks[1]).toHaveProperty("id", "t-1");
    const q = { ...(blankQuestion("s", ["2.1.1"], "number") as NumberBody), sum: "" };
    expect(cleanBody(q)).not.toHaveProperty("sum");
  });
  it("makes a finished draft the schema accepts", () => {
    const body: NumberBody = {
      format: "number",
      skill: "s",
      points: ["2.1.1"],
      difficulty: 1,
      marks: 1,
      prompt: "How fast?",
      answer: { value: 5, unit: "m/s", tolerance: 0.1, md: "$5$" },
      units: ["m/s", "m"],
      slips: [{ value: 10, reply: "Speed, not velocity.", misconception: "" }],
      otherwise: "Check again.",
      hint: "h",
      right: "r",
      solution: [{ title: "t", md: "m" }],
      explain: { section: "s", block: "b", title: "T" },
      sum: "",
    };
    expect(questionSchema.safeParse(cleanBody(body)).success).toBe(true);
    const section: SectionBody = {
      blocks: [{ id: "t-1", kind: "text", md: "Hello" }],
      quick: { points: ["p"], trap: "t", recall: { prompt: "p", answer: "a" } },
    };
    expect(sectionSchema.safeParse(cleanBody(section)).success).toBe(true);
  });
});

describe("previewGap", () => {
  it("is quiet when a body can be drawn", () => {
    expect(previewGap(blankQuestion("s"))).toBeNull();
    expect(previewGap(blankSection())).toBeNull();
  });
  it("asks for the graph numbers", () => {
    const q = { ...blankQuestion("s"), graph: {} } as QuestionBody;
    expect(previewGap(q)).toMatch(/graph/);
    expect(previewGap({ ...q, graph: { start: 0, end: 4, duration: 0 } } as QuestionBody)).toMatch(/duration/);
    expect(previewGap({ ...q, graph: { start: 0, end: 40, duration: 2 } } as QuestionBody)).toMatch(/up to/);
    expect(previewGap({ ...q, graph: { start: 0, end: 4, duration: 2 } } as QuestionBody)).toBeNull();
  });
  it("asks for a number answer's numbers and wrong values", () => {
    const q = blankQuestion("s", [], "number") as NumberBody;
    expect(previewGap(q)).toMatch(/answer’s value/);
    const filled = { ...q, answer: { ...q.answer, value: 5 } };
    expect(previewGap(filled)).toBeNull();
    const measured = { ...filled, answer: { ...filled.answer, marking: { rule: "measured" as const, range: undefined as unknown as number, reason: "" } } };
    expect(previewGap(measured)).toMatch(/reading range/);
    expect(previewGap({ ...filled, slips: [{ reply: "x" } as NumberBody["slips"][number]] })).toMatch(/wrong answer/);
  });
  it("asks for an interactive graph's numbers", () => {
    const section = { ...blankSection(), blocks: [blankBlock("motion-graph")] };
    expect(previewGap(section)).toMatch(/block 1/);
  });
});

describe("names for cards", () => {
  it("cuts text to a few plain words", () => {
    expect(firstWords("**Average** velocity is $\\frac{s}{t}$ for the whole trip, always", 5)).toBe("Average velocity is … for…");
    expect(firstWords("Short")).toBe("Short");
  });
  it("names each kind of block", () => {
    expect(blockTitle({ kind: "text", md: "Some text here" })).toBe("Some text here");
    expect(blockTitle({ kind: "trap", title: "A trap", md: "x" })).toBe("A trap");
    expect(blockTitle({ kind: "figure", figure: "projectile", caption: "" })).toBe("A projectile");
  });
});
