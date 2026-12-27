import { figure } from "../../kit/index.mjs";

export default figure({
  id: "q-copper-electrolysis",
  use: "question",
  recipe: "practical set-up",
  subject: "Chemistry 9701, electrochemistry",
  point: "State and explain what happens to the mass of the electrode joined to the positive terminal.",
  title: "Electrolysis with copper electrodes",
  desc: "A beaker of aqueous copper(II) sulfate with two copper electrodes of the same size dipping into it. Electrode X, on the left, is wired to the positive terminal of a d.c. supply. The other electrode is wired to the negative terminal.",
  focus: "electrode X",
  answer: ["decreases", "decrease", "oxidised", "Cu^{2+}", "anode"],
  size: [640, 372],
  draw: ({ beaker, rod, wire, comp, ground, name, text, stroke, box }) => {
    // Both electrodes are drawn exactly alike, so the picture says nothing about which one changes.
    const top = 130, w = 26, h = 180, left = 230, right = 330, Y = 74;
    return [
      ground(16, 624, 346),
      beaker(280, 346, { w: 250, h: 184, level: 0.68 }),
      wire([[left, top], [left, Y], [right, Y], [right, top]]),
      comp("supply", 280, Y),
      [left, right].map((x) => rod(x - w / 2, top, w, h)),
      stroke([...box(left - w / 2, top, w, h), [left - w / 2, top]], { c: "cyan", w: 3 }),
      text(280, 34, "d.c. supply", { at: "middle" }),
      name(70, 168, "X", [left - w / 2, 190], { ink: "cyanText", bold: true, size: 32 }),
      name(516, 150, "copper\nelectrodes", [right + w / 2, 190]),
      name(530, 280, "aqueous\ncopper(II) sulfate", [382, 280]),
    ];
  },
});
