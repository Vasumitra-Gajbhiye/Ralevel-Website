import { figure } from "../../kit/index.mjs";

export default figure({
  id: "q-cell-parts",
  use: "question",
  recipe: "labelled structure",
  subject: "Biology 9700, cell structure",
  point: "Name the parts A to E of a plant cell.",
  title: "A plant cell with parts marked A to E",
  desc: "A box-shaped cell with a thick outer layer marked A, a thin layer just inside it marked B, small oval bodies with bands across them marked C, a large clear space in the middle marked D, and a round body with a dark spot marked E.",
  focus: "nothing",
  answer: ["cell wall", "membrane", "chloroplast", "vacuole", "nucleus"],
  size: [640, 420],
  draw: ({ blob, roundBox, hatch, nucleus, name, turn, oval, stroke }) => {
    const wall = roundBox(28, 24, 400, 372, 56), inside = roundBox(48, 44, 360, 332, 40);
    const green = ([x, y, deg]) => turn(deg, [x, y], blob(oval(x, y, 28, 14), "page", { flush: true }), [-14, -5, 4, 13].map((d) => stroke([[x + d, y - 8], [x + d, y + 8]], { w: 2.6 })));
    return [
      blob(wall, "page"), hatch(wall, { gap: 6, angle: 45 }), blob(inside, "page"), blob(roundBox(54, 50, 348, 320, 35), "none", { w: 1.1 }), blob(roundBox(130, 122, 222, 180, 62), "page"),
      nucleus(330, 314, 44), [[108, 102, -45], [226, 84, 0], [346, 92, 45], [92, 220, 90], [106, 326, 45], [214, 340, 0], [380, 206, 90]].map(green),
      [["A", [419, 66]], ["B", [404, 138]], ["C", [386, 206]], ["D", [322, 240]], ["E", [352, 318]]].map(([s, to], i) => name(566, 60 + i * 74, s, to, { bold: true, size: 30, from: "left" })),
    ];
  },
});
