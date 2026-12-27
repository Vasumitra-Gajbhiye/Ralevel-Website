import { figure } from "../../kit/index.mjs";

export default figure({
  id: "q-walk-there-and-back",
  use: "question",
  recipe: "two ideas side by side",
  subject: "Physics 9702, topic 2.1",
  point: "Find the walker's displacement after going 12 m out and 4 m back.",
  title: "A walk out and back along a line",
  desc: "A walker starts at 0 on a straight scale, goes 12 metres to a flag, then turns round and goes 4 metres back.",
  focus: "where the walk starts",
  answer: ["8 m", "8", "16 m", "16"],
  numbers: { "12 m": "given in the question", "4 m": "given in the question" },
  size: [640, 300],
  draw: ({ ruler, arrow, guide, shape, stroke, hatch, disc, blob, oval, text }) => {
    const R = ruler(20, 206, 600, { from: 0, to: 14, number: 7, unit: "" }), X = R.px, y = 206;
    const person = (x) => [disc(x, y - 72, 9, "page"), shape([[x - 7, y - 61], [x + 7, y - 61], [x + 9, y - 31], [x - 9, y - 31]], "page"), stroke([[x - 6, y - 31], [x - 13, y - 2]], { w: 4 }), stroke([[x + 6, y - 31], [x + 14, y - 2]], { w: 4 }), stroke([[x + 6, y - 56], [x + 18, y - 38]], { w: 2.6 }), stroke([[x - 6, y - 56], [x - 15, y - 38]], { w: 2.6 })];
    const flag = [[X(12), 118], [X(12) + 36, 128], [X(12), 139]];
    return [
      R.body, person(X(0) + 10), stroke([[X(12), 116], [X(12), y]], { w: 2.4 }), shape(flag, "page"), hatch(flag, { gap: 4 }),
      guide([X(0), 52], [X(0), 118]), guide([X(12), 52], [X(12), 114]),
      arrow([X(0), 60], [X(12), 60], "plain", { weight: "part", label: "12 m out", at: "mid", side: -1 }), arrow([X(12), 104], [X(8), 104], "plain", { weight: "part", label: "4 m back", at: "tip" }),
      disc(X(0), y, 7, "cyan", { bare: true }), text(X(0) - 6, y + 78, "start", { c: "cyanText", bold: true }),
    ];
  },
});
