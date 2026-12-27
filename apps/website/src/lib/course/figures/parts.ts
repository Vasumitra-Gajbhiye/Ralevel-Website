import { z } from "zod";
import { text } from "../lessons/blocks/shared";

// Canvas coordinates are bounded separately from graph data. Never expose
// arbitrary kit options (some, such as dash, are emitted as SVG attributes).
const n = z.number().min(-1e9).max(1e9);
const coord = z.number().min(0).max(660);
const length = coord.positive();
const point = z.tuple([coord, coord]);
const data = z.tuple([n, n]);
const points = z.array(point).min(2).max(128);
const line = z.array(data).min(2).max(256);
const flag = z.boolean().optional();
const label = text(100).regex(/^[^<>]+$/);
const quantity = z.enum(["displacement", "velocity", "acceleration", "force", "current", "flow", "field", "change", "plain"]);
const meaning = { quantity: quantity.optional(), focus: flag };
const material = z.enum(["plain", "metal", "glass", "liquid", "wood", "card", "dark", "second"]).optional();
const side = z.literal([-1, 1]).optional();
const segment = { from: point, to: point };
const box = { at: point, width: length, height: length };
const vessel = { at: point, width: length.optional(), height: length.optional(), level: z.number().min(0).max(1).optional() };
const tick = z.union([n, z.tuple([n, label])]);
const ticks = z.array(tick).max(24).optional();
const strength = z.enum(["strong", "weak"]);
export const curveName = z.enum([
  "enzymeTemperature", "enzymePh", "saturation", "limitingFactor", "oxygen", "population", "actionPotential",
  "decay", "charging", "growth", "inverse", "inverseSquare", "lamp", "diode", "resonance", "damped",
  "boltzmann", "titration", "averageCost", "averageVariableCost", "marginalCost",
]);
const curve = z.strictObject({
  name: curveName, parameter: n.positive().optional(), acid: strength.optional(), alkali: strength.optional(),
  from: n.optional(), to: n.optional(), ...meaning,
  tangent: z.strictObject({ x: n, reach: n.positive() }).optional(),
});
const range = data.refine(([a, b]) => b > a, "Axes must increase");
const plot = z.strictObject({
  part: z.literal("plot"),
  at: z.tuple([coord, coord, length, length]),
  x: range, y: range, xName: label.optional(), yName: label.optional(),
  xTicks: ticks, yTicks: ticks, grid: z.tuple([n.positive(), n.positive()]).optional(), crossAt: n.optional(),
  ...meaning,
  lines: z.array(line).max(12),
  curves: z.array(curve).max(6).optional(),
  areas: z.array(z.strictObject({ points: line, floor: n.optional(), second: flag })).max(4).optional(),
  bars: z.array(z.strictObject({ from: n, to: n, height: n, shade: flag })).max(24).optional(),
  guides: z.array(line).max(12).optional(),
  dots: z.array(data).max(24).optional(),
}).refine(({ grid, x, y }) => !grid || [x, y].every(([a, b], i) => (b - a) / grid[i] <= 100), "Use at most 100 grid intervals per axis");

export const componentName = z.enum(["cell", "battery", "resistor", "variable", "thermistor", "ldr", "lamp", "ammeter", "voltmeter", "motor", "switch", "closed", "capacitor", "diode", "led", "supply"]);
export const figurePart = z.discriminatedUnion("part", [
  plot,
  z.strictObject({ part: z.enum(["line", "curve", "stroke"]), points, dash: flag, ...meaning }),
  z.strictObject({ part: z.enum(["shape", "blob"]), points, material }),
  z.strictObject({ part: z.enum(["wire", "tube"]), points }),
  z.strictObject({ part: z.enum(["ball", "disc"]), centre: point, radius: length, material, ghost: flag }),
  z.strictObject({ part: z.enum(["block", "rod", "crate"]), ...box, material }),
  z.strictObject({ part: z.enum(["guide", "link", "spring"]), ...segment }),
  z.strictObject({ part: z.literal("ray"), ...segment, focus: flag }),
  z.strictObject({ part: z.literal("arrow"), ...segment, focus: flag, quantity, label: label.optional(),
    at: z.enum(["mid", "tip", "tail"]).optional(), weight: z.enum(["main", "part"]).optional(), side, away: coord.optional() }),
  z.strictObject({ part: z.literal("dim"), ...segment, label, side, ...meaning }),
  z.strictObject({ part: z.literal("angle"), at: point, from: n, to: n, label, put: point.optional() }),
  z.strictObject({ part: z.literal("text"), at: point, label, align: z.enum(["start", "middle", "end"]).optional(), bold: flag, ...meaning }),
  z.strictObject({ part: z.literal("tag"), at: point, label, paper: flag, ...meaning }),
  z.strictObject({ part: z.literal("name"), at: point, label, to: z.union([point, z.array(point).min(1).max(6)]),
    from: z.enum(["left", "right", "top", "bottom"]).optional(), dot: flag, ...meaning }),
  z.strictObject({ part: z.literal("comp"), kind: componentName, at: point, label: label.optional(), dir: z.enum(["v", "h"]).optional(),
    side: z.enum(["above", "below", "left", "right"]).optional(), flip: flag, focus: flag }),
  z.strictObject({ part: z.enum(["joint", "lightGate", "mass", "bung", "tripod", "bunsen", "flame", "heat"]), at: point }),
  z.strictObject({ part: z.enum(["pulley", "ring"]), at: point, radius: length.max(80).optional() }),
  z.strictObject({ part: z.enum(["ground", "hangingFrom"]), x: point, y: coord, to: coord.optional() }),
  z.strictObject({ part: z.literal("wall"), x: coord, y: point, side }),
  z.strictObject({ part: z.literal("trolley"), at: point, width: length.optional() }),
  z.strictObject({ part: z.literal("slope"), at: point, length, degrees: coord.max(90), crateAt: coord.optional() }),
  z.strictObject({ part: z.literal("stand"), at: point, top: coord, arm: point }),
  z.strictObject({ part: z.enum(["beaker", "testTube", "conical", "cylinder"]), ...vessel }),
  z.strictObject({ part: z.literal("thermometer"), at: point, height: length, level: vessel.level }),
  z.strictObject({ part: z.literal("burette"), at: point, height: length, fillTo: coord.optional() }),
  z.strictObject({ part: z.literal("gasSyringe"), at: point, width: length.optional(), out: vessel.level }),
  z.strictObject({ part: z.literal("meterBox"), ...box, reading: label }),
  z.strictObject({ part: z.literal("ruler"), at: point, width: length, from: n, to: n, every: n.positive(), number: n.positive() })
    .refine(({ from, to, every }) => to > from && (to - from) / every <= 100, "Use 1 to 100 ruler intervals"),
]);
