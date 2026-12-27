import { figure } from "../../kit/index.mjs";

export default figure({
  id: "displacement",
  use: "flashcard",
  recipe: "two ideas side by side",
  subject: "Physics 9702, topic 2.1",
  point: "Distance counts the whole path; displacement is the straight arrow from start to finish.",
  title: "Distance and displacement",
  desc: "A beetle walks 12 metres along a ruler, then 4 metres back. An arrow runs straight from where it started to where it finished.",
  colours: { indigo: "displacement" },
  numbers: { "12 m": "chosen", "4 m": "chosen" },
  size: [640, 380],
  draw: ({ ruler, blob, oval, line, disc, fade, curve, stroke, arrow, tag, name }) => {
    const R = ruler(28, 214, 584, { from: 0, to: 12, number: 4, h: 46 }), X = R.px, y = 194;
    const beetle = (x, dir) => [
      [-12, 0, 12].map((d) => stroke([[x + d, y + 8], [x + d * 1.2, y + 19]], { w: 2.4, amp: 0 })),
      blob([...oval(x, y + 10, 22, 26, 180, 360, 20), [x - 22, y + 10]], "indigoMid", { flush: true }),
      disc(x + 25 * dir, y + 3, 9, "ink"), line([[x, y - 15], [x, y + 9]], { w: 2.2, amp: 0 }), disc(x - 9, y - 1, 3.6, "ink"), disc(x + 10, y, 3.6, "ink"),
    ];
    return [
      R.body,
      curve([[X(0), 162], [X(2), 112], [X(6), 84], [X(10), 98], [X(11.9), 158]], { w: 3.2, dash: "3 11" }), stroke([[X(11.9) - 14, 148], [X(11.9), 162], [X(11.9) + 8, 144]], { w: 3 }),
      curve([[X(11.6), 184], [X(10.6), 152], [X(9.4), 150], [X(8.7), 168]], { w: 3.2, dash: "3 11" }), stroke([[X(8.7) - 7, 153], [X(8.7) - 1, 170], [X(8.7) + 13, 160]], { w: 3 }),
      fade(0.4, beetle(X(0), 1)), beetle(X(8), -1),
      tag(X(5), 48, "12 m out", { size: 26 }), name(X(6.4), 134, "4 m back", [X(9.7), 153], { size: 26, curl: -0.1 }),
      arrow([X(0), 296], [X(8), 296], "displacement"), tag(X(4), 338, "displacement", { c: "indigoTint", size: 26 }),
    ];
  },
});
