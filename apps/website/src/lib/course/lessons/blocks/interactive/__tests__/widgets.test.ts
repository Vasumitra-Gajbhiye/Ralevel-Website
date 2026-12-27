import { describe, expect, it } from "vitest";
import { blockSchema, readBlock } from "../../index";
import interactiveBlock, {
  checkInteractiveBlock,
  interactiveBlockSchema,
  interactiveSchema,
  interactiveTextEquivalent,
  widgets,
} from "../index";
import { formulaSubstitutionLine } from "../formula-explorer";
import { computeAreaBetween, computeGradientAt, computeIntercepts, graphPredictionAnswer } from "../graph-explorer";
import { WIDGET_SAMPLES } from "../samples";
import { resolveOntoAxes, toVectorXY, vectorPredictionAnswer, vectorResultant } from "../vector-board";

describe("widget samples", () => {
  it("contains at least two samples per widget kind", () => {
    for (const kind of ["formula-explorer", "graph-explorer", "vector-board", "step-through-figure"] as const) {
      expect(WIDGET_SAMPLES.filter((s) => s.block.widget === kind).length, kind).toBeGreaterThanOrEqual(2);
    }
  });

  it("every sample passes strict schemas, checks, and textEquivalent with zero problems", () => {
    for (const sample of WIDGET_SAMPLES) {
      const b = sample.block;
      expect(interactiveBlockSchema.safeParse(b).success, `${sample.slug} interactiveBlockSchema`).toBe(true);
      expect(interactiveSchema.safeParse(b).success, `${sample.slug} interactiveSchema`).toBe(true);
      expect(blockSchema.safeParse(b).success, `${sample.slug} blockSchema`).toBe(true);
      const findings = checkInteractiveBlock(b);
      const problems = findings.filter((f) => f.level === "problem");
      expect(problems, `${sample.slug} problems: ${JSON.stringify(problems)}`).toEqual([]);
      const text = interactiveTextEquivalent(b);
      expect(text.length, `${sample.slug} textEquivalent`).toBeGreaterThan(20);
      expect(text).toContain(b.caption);
    }
  });
});

describe("formula-explorer", () => {
  const base = {
    kind: "interactive" as const,
    widget: "formula-explorer" as const,
    caption: "Force equals mass times acceleration.",
    settings: {
      title: "F = ma",
      tex: "F = ma",
      expression: "m * a",
      quantities: [
        { id: "m", symbol: "m", name: "Mass", unit: "kg", min: 1, max: 10, step: 1, start: 4 },
        { id: "a", symbol: "a", name: "Acceleration", unit: "m s⁻²", min: -5, max: 5, step: 1, start: 2 },
      ],
      result: { id: "F", symbol: "F", name: "Force", unit: "N", sigFigs: 3 },
      holdable: ["m"],
      condition: "Constant mass.",
      presets: [{ label: "Double mass", values: { m: 8 } }],
    },
  };

  it("builds a clean substituted working line", () => {
    expect(formulaSubstitutionLine(base.settings, { m: 4, a: 2 })).toBe("F = 4 × 2 = 8\u00a0N");
    expect(formulaSubstitutionLine(base.settings, { m: 4, a: -2 })).toBe("F = 4 × (−2) = −8\u00a0N");
  });

  it("catches undeclared variables, invalid TeX, bad ranges, and non-finite outputs", () => {
    const badVar = { ...base, settings: { ...base.settings, expression: "m * z" } };
    expect(widgets["formula-explorer"].check(badVar).some((f) => /unknown|not declared/i.test(f.message))).toBe(true);

    const badTex = { ...base, settings: { ...base.settings, tex: "\\frac{1}{" } };
    expect(widgets["formula-explorer"].check(badTex).some((f) => /TeX/i.test(f.message))).toBe(true);

    const divZero = {
      ...base,
      settings: {
        ...base.settings,
        expression: "m / a",
      },
    };
    expect(widgets["formula-explorer"].check(divZero).some((f) => /not finite/i.test(f.message))).toBe(true);

    const badRange = {
      ...base,
      settings: {
        ...base.settings,
        quantities: [
          { id: "m", symbol: "m", name: "Mass", unit: "kg", min: 5, max: 2, step: 1, start: 3 },
          base.settings.quantities[1],
        ],
      },
    };
    expect(widgets["formula-explorer"].check(badRange).some((f) => f.level === "problem")).toBe(true);

    const badHold = { ...base, settings: { ...base.settings, holdable: ["nope"] } };
    expect(widgets["formula-explorer"].check(badHold).some((f) => /Holdable/i.test(f.message))).toBe(true);

    const badPreset = { ...base, settings: { ...base.settings, presets: [{ label: "Too big", values: { m: 99 } }] } };
    expect(widgets["formula-explorer"].check(badPreset).some((f) => /outside/i.test(f.message))).toBe(true);
  });

  it("checks prediction choices against the computed formula result", () => {
    const wrong = {
      ...base,
      predict: {
        prompt: "Force?",
        choices: [
          { value: 1, reply: "Wrong" },
          { value: 2, reply: "Also wrong" },
        ],
      },
    };
    expect(widgets["formula-explorer"].check(wrong).some((f) => /No prediction choice matches/i.test(f.message))).toBe(true);
  });
});

describe("graph-explorer", () => {
  const vtSample = WIDGET_SAMPLES.find((s) => s.slug === "velocity-time-line")!.block;
  if (vtSample.widget !== "graph-explorer") throw new Error("Expected graph-explorer sample");

  it("reproduces straight velocity–time graph maths exactly", () => {
    const params = { u: 6, v_end: -2, T: 4 };
    const curve = vtSample.settings.curves[0];
    const grad = computeGradientAt(vtSample.settings, curve, params, 2);
    expect(grad).toBeCloseTo(-2, 6);

    const area = computeAreaBetween(vtSample.settings, curve, params, 0, 4);
    expect(area).not.toBeNull();
    expect(area!.signed).toBeCloseTo(8, 6);
    expect(area!.total).toBeCloseTo(10, 6);
    expect(area!.zeroCrossings).toHaveLength(1);
    expect(area!.zeroCrossings[0]).toBeCloseTo(3, 5);

    const intercepts = computeIntercepts(vtSample.settings, curve, params);
    expect(intercepts.yIntercept).toBeCloseTo(6, 6);
    expect(intercepts.xIntercepts[0]).toBeCloseTo(3, 5);

    expect(graphPredictionAnswer(vtSample.settings)).toEqual({ target: "area", value: 8 });
  });

  it("flags curves leaving fixed axes but allows them with rescaleRule fit", () => {
    const tight = {
      ...vtSample,
      predict: undefined,
      settings: {
        ...vtSample.settings,
        axes: { ...vtSample.settings.axes, y: { label: "Velocity", unit: "m s⁻¹", min: -2, max: 2, tickStep: 1 } },
        rescaleRule: "fixed" as const,
      },
    };
    expect(widgets["graph-explorer"].check(tight).some((f) => /outside the y-axis/i.test(f.message))).toBe(true);

    const autoFit = { ...tight, settings: { ...tight.settings, rescaleRule: "fit" as const } };
    expect(widgets["graph-explorer"].check(autoFit).filter((f) => f.level === "problem")).toEqual([]);
  });

  it("rejects non-finite curves and unknown variables", () => {
    const bad = {
      ...vtSample,
      predict: undefined,
      settings: {
        ...vtSample.settings,
        curves: [{ id: "c1", label: "Bad", expression: "1 / (x - 2)" }],
      },
    };
    expect(widgets["graph-explorer"].check(bad).some((f) => /not finite/i.test(f.message))).toBe(true);
  });
});

describe("vector-board", () => {
  it("adds perpendicular vectors and computes resultant magnitude and angle", () => {
    const f1 = toVectorXY({ id: "f1", label: "F₁", x: 6, y: 0 }, 0);
    const f2 = toVectorXY({ id: "f2", label: "F₂", x: 0, y: 8 }, 1);
    const r = vectorResultant([f1, f2]);
    expect(r.magnitude).toBeCloseTo(10, 8);
    expect(r.angleDeg).toBeCloseTo(53.1301, 3);
  });

  it("resolves weight onto a 30° rotated slope", () => {
    const w = toVectorXY({ id: "w", label: "W", magnitude: 10, angleDeg: 270 }, 0);
    const proj = resolveOntoAxes(w, 30);
    expect(proj.parallel).toBeCloseTo(-5, 6);
    expect(proj.perpendicular).toBeCloseTo(-8.660254, 4);
  });

  it("computes prediction answers and flags invalid boards", () => {
    const sample = WIDGET_SAMPLES.find((s) => s.slug === "add-perpendicular-forces")!.block;
    if (sample.widget !== "vector-board") throw new Error("Expected vector-board");
    expect(vectorPredictionAnswer(sample.settings)).toEqual({ target: "resultant-magnitude", value: 10 });

    const single = { ...sample, predict: undefined, settings: { ...sample.settings, vectors: [sample.settings.vectors[0]] } };
    expect(widgets["vector-board"].check(single).some((f) => /at least two/i.test(f.message))).toBe(true);

    const tooBig = {
      ...sample,
      predict: undefined,
      settings: { ...sample.settings, scale: { maxMagnitude: 5, unit: "N" } },
    };
    expect(widgets["vector-board"].check(tooBig).some((f) => /exceeds|outside/i.test(f.message))).toBe(true);
  });
});

describe("step-through-figure", () => {
  it("lists every stage in order in the text equivalent and checks duplicate stage IDs", () => {
    const sample = WIDGET_SAMPLES.find((s) => s.slug === "free-fall-experiment")!.block;
    if (sample.widget !== "step-through-figure") throw new Error("Expected step-through-figure");
    const text = widgets["step-through-figure"].textEquivalent(sample);
    expect(text).toContain("Stage 1");
    expect(text).toContain("Stage 2");
    expect(text).toContain("Stage 3");

    const dup = {
      ...sample,
      settings: {
        ...sample.settings,
        stages: [
          { ...sample.settings.stages[0], id: "same" },
          { ...sample.settings.stages[1], id: "same" },
        ],
      },
    };
    expect(widgets["step-through-figure"].check(dup).some((f) => /more than once/i.test(f.message))).toBe(true);
  });
});

describe("interactive block definition", () => {
  it("reads an empty object into a blank interactive draft and exposes title and fields", () => {
    const blank = readBlock("interactive", {});
    expect(blank).not.toBeNull();
    expect(blank?.kind).toBe("interactive");
    expect(interactiveBlock.title(WIDGET_SAMPLES[0].block)).toContain("Formula explorer");
    const fields = interactiveBlock.fields(WIDGET_SAMPLES[0].block, {
      name: "Widget",
      key: "blocks.0",
      at: (part, label, md) => (md ? [{ key: `blocks.0.${part}`, label, md }] : []),
    });
    expect(fields.length).toBeGreaterThanOrEqual(2);
  });
});
