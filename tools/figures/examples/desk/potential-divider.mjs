import { figure } from "../../kit/index.mjs";

export default figure({
  id: "potential-divider",
  use: "notes",
  recipe: "circuit",
  subject: "Physics 9702, d.c. circuits",
  point: "The supply voltage is shared in proportion to resistance, so the larger resistor takes the larger share.",
  title: "A potential divider",
  desc: "A 12 volt battery is connected across two resistors in series, R1 of 2 kilohms and R2 of 4 kilohms. A voltmeter across R2 gives the output of 8 volts.",
  colours: { cyan: "current" },
  numbers: { "12 V": "chosen", "2 kΩ": "chosen", "4 kΩ": "chosen", "8 V": "12 × 4 ÷ (2 + 4)", "4 V": "12 × 2 ÷ (2 + 4)" },
  size: [640, 420],
  draw: ({ wire, joint, comp, arrow, tag, text }) => [
    // One closed loop, then the parts on top of it.
    wire([[110, 60], [350, 60], [350, 364], [110, 364], [110, 60]]), wire([[350, 212], [500, 212], [500, 364], [350, 364]]),
    comp("battery", 110, 212, { dir: "v", label: "12 V", flip: true }),
    comp("resistor", 350, 136, { dir: "v", label: "*R*_1\n2 kΩ", side: "left", c: "yellow" }), comp("resistor", 350, 288, { dir: "v", label: "*R*_2\n4 kΩ", side: "left", c: "yellow" }),
    comp("voltmeter", 500, 288), joint(350, 212), joint(350, 364),
    arrow([180, 60], [262, 60], "current", { label: "*I*", at: "mid", side: 1 }),
    tag(404, 136, "4 V", { c: "paper" }), tag(570, 288, "8 V", { c: "yellow", size: 28 }), text(548, 250, "output", { bold: true }),
  ],
});
