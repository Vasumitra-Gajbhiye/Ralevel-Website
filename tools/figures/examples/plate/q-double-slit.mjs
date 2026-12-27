import { figure } from "../../kit/index.mjs";

export default figure({
  id: "q-double-slit",
  use: "question",
  recipe: "practical set-up",
  subject: "Physics 9702, superposition",
  point: "Use the slit separation, the distance to the screen and the fringe spacing to find the wavelength.",
  title: "Double-slit experiment",
  desc: "Light from a laser passes through two slits 0.25 millimetres apart and reaches a screen 1.8 metres away. Evenly spaced bright fringes, a distance x apart, are seen on the screen. The drawing is not to scale.",
  focus: "the fringe spacing",
  answer: ["wavelength =", "nm"],
  numbers: { "1.8 m": "given in the question", "0.25 mm": "given in the question" },
  size: [640, 400],
  draw: ({ rod, shape, box, stroke, line, dim, name, text, fill, guide, block }) => {
    const y = 176, slit = 232, screen = 540;
    return [
      block(26, y - 20, 104, 40, "page"), text(78, y + 54, "laser", { at: "middle" }), stroke([[142, y - 12], [slit, y - 12]], { w: 1.6 }),
      shape(box(slit - 5, 62, 10, y - 86), "dark"), shape(box(slit - 5, y - 14, 10, 8), "dark"), shape(box(slit - 5, y + 4, 10, 116), "dark"),
      // Light spreads from both slits and overlaps at the screen.
      [y - 19, y - 1].map((s) => [stroke([[slit + 6, s], [screen, s - 78]], { w: 1.1, dash: "5 5" }), stroke([[slit + 6, s], [screen, s + 78]], { w: 1.1, dash: "5 5" })]),
      shape(box(screen, 40, 40, 272), "page"), [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((n) => fill(box(screen + 3, y - 14 + n * 28, 34, 9), "cyanTint")),
      dim([596, y - 10 + 28], [596, y - 10], "", { c: "cyan" }), text(608, y + 12, "*x*", { bold: true, size: 28, c: "cyanText" }),
      name(212, 34, "slits, 0.25 mm apart", [slit, y - 28], { from: "bottom" }), text(screen + 20, 28, "screen", { at: "middle" }),
      guide([slit, 300], [slit, 358]), guide([screen, 316], [screen, 358]), dim([slit, 350], [screen, 350], "1.8 m"), text(26, 358, "not to scale", { size: 23 }),
    ];
  },
});
