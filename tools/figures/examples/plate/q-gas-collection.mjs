import { figure } from "../../kit/index.mjs";

export default figure({
  id: "q-gas-collection",
  use: "question",
  recipe: "practical set-up",
  subject: "Chemistry 9701, reaction kinetics",
  point: "Name apparatus X and say how it is used to follow the rate of the reaction.",
  title: "Collecting gas from a reaction",
  desc: "A conical flask holds dilute hydrochloric acid and pieces of calcium carbonate that are giving off bubbles. A bung closes the flask, and a tube leads from it to a horizontal piece of apparatus marked X, which has a scale and a plunger.",
  focus: "the apparatus to name",
  answer: ["gas syringe", "syringe"],
  size: [640, 376],
  draw: ({ conical, bung, tube, gasSyringe, ground, name, text, blob, disc, shape, stroke, box, stand }) => [
    ground(16, 624, 346), stand(556, 346, 62, 118, 470), tube([[150, 212], [150, 118], [278, 118]]), conical(150, 346, { w: 160, h: 148, level: 0.4, neck: 19 }), bung(150, 206, 46),
    [[118, 336], [146, 338], [178, 335]].map(([x, y]) => blob([[x - 13, y + 5], [x - 9, y - 7], [x + 5, y - 9], [x + 13, y], [x + 9, y + 6]], "page", { flush: true })),
    [[122, 316, 4], [150, 306, 5], [176, 314, 4], [138, 298, 3.6], [164, 296, 4]].map(([x, y, r]) => disc(x, y, r, "page")),
    gasSyringe(304, 118, { w: 176, out: 0.42 }), name(330, 44, "X", [352, 98], { ink: "cyanText", bold: true, size: 32 }),
    stroke([[304, 146], [480, 146]], { c: "cyan", w: 3 }),
    name(356, 246, "dilute hydrochloric\nacid", [198, 304], { from: "left" }), name(356, 312, "calcium carbonate", [188, 338], { from: "left" }),
  ],
});
