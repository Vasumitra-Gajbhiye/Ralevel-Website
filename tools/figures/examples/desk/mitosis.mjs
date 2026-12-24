import { figure } from "../../kit/index.mjs";

export default figure({
  id: "mitosis",
  use: "notes",
  recipe: "steps in order",
  subject: "Biology 9700, the mitotic cell cycle",
  point: "The chromosomes condense, line up, are pulled apart and end up in two matching nuclei.",
  title: "The four stages of mitosis",
  desc: "Four cells in a row. Prophase: two pairs of chromosomes have condensed. Metaphase: they line up across the middle. Anaphase: the halves are pulled to opposite ends. Telophase: two new nuclei form as the cell pinches in.",
  size: [640, 300],
  draw: ({ blob, oval, curve, stroke, card, link, text }) => {
    const X = (i) => 86 + i * 156, y = 116, r = 62;
    // One chromosome: two joined halves. The same pair of colours runs through all four stages.
    const whole = (x, cy, c, s = 1) => [-1, 1].map((d) => curve([[x + d * 9 * s, cy - 15 * s], [x + d * 2.4 * s, cy], [x + d * 9 * s, cy + 15 * s]], { c, w: 6 }));
    const half = (x, cy, c, dir) => curve([[x - 10, cy + dir * 9], [x, cy], [x + 10, cy + dir * 9]], { c, w: 6 });
    const cell = (i, pts = oval(X(i), y, r)) => blob(pts, "greenTint", { flush: true });
    const spindle = (i) => [-26, -9, 9, 26].map((d) => curve([[X(i), y - 54], [X(i) + d * 1.5, y], [X(i), y + 54]], { w: 1.8, c: "soft" }));
    const pinched = Array.from({ length: 61 }, (_, k) => { const a = (k * Math.PI) / 30, w = 47 - 15 * Math.exp(-((Math.sin(a) * 3.2) ** 2)); return [X(3) + w * Math.cos(a), y + 70 * Math.sin(a)]; });
    return [
      cell(0), blob(oval(X(0), y, 41), "sky", { flush: true, w: 2 }), whole(X(0) - 15, y - 8, "ink"), whole(X(0) + 15, y + 9, "teal"),
      cell(1), spindle(1), whole(X(1) - 19, y, "ink", 0.92), whole(X(1) + 19, y, "teal", 0.92),
      cell(2), spindle(2), half(X(2) - 14, y - 32, "ink", 1), half(X(2) + 14, y - 32, "teal", 1), half(X(2) - 14, y + 32, "ink", -1), half(X(2) + 14, y + 32, "teal", -1),
      blob(pinched, "greenTint", { flush: true }), [-34, 34].map((d) => [blob(oval(X(3), y + d, 27, 21), "sky", { flush: true, w: 2 }), curve([[X(3) - 13, y + d - 5], [X(3) - 8, y + d + 6], [X(3) - 3, y + d - 5]], { c: "ink", w: 5 }), curve([[X(3) + 4, y + d - 5], [X(3) + 9, y + d + 6], [X(3) + 14, y + d - 5]], { c: "teal", w: 5 })]),
      ["prophase", "metaphase", "anaphase", "telophase"].map((s, i) => card(X(i), 232, 148, 42, s, { c: "sky", bold: true, flush: true })),
      [0, 1, 2].map((i) => link([X(i) + 66, y], [X(i) + 90, y])),
      ["condense", "line up", "pull apart", "two nuclei"].map((s, i) => text(X(i), 280, s, { at: "middle" })),
    ];
  },
});
