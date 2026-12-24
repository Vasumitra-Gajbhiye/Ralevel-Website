import { figure } from "../../kit/index.mjs";

export default figure({
  id: "q-internal-resistance",
  use: "question",
  recipe: "circuit",
  subject: "Physics 9702, d.c. circuits",
  point: "Find the internal resistance of the cell from the e.m.f., the current and the outside resistor.",
  title: "A cell with internal resistance",
  desc: "Inside a dashed box, a cell of e.m.f. 1.50 volts is in series with its internal resistance r. The cell is connected to a 2.40 ohm resistor and an ammeter that reads 0.50 amps.",
  focus: "the internal resistance",
  answer: ["0.60 Ω", "0.60", "0.6"],
  numbers: { "1.50 V": "given in the question", "2.40 Ω": "given in the question", "0.50 A": "given in the question" },
  size: [640, 344],
  draw: ({ wire, comp, stroke, box, text, name }) => [
    wire([[90, 92], [550, 92], [550, 310], [90, 310], [90, 92]]),
    stroke([...box(158, 40, 324, 118), [158, 40]], { c: "soft", w: 1.4, dash: true, as: "guide" }),
    comp("cell", 244, 92, { label: "1.50 V", side: "below", flip: true }), comp("resistor", 396, 92, { label: "*r*", side: "below", ink: "cyanText", c: "cyanTint" }),
    comp("resistor", 320, 310, { label: "2.40 Ω" }), comp("ammeter", 550, 201), text(516, 210, "0.50 A", { at: "end", bold: true }),
    text(320, 26, "the cell", { at: "middle" }),
  ],
});
