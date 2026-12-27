import { figure } from "../../kit/index.mjs";

export default figure({
  id: "cover-chemical-bonding",
  use: "cover",
  recipe: "topic cover",
  subject: "Chemistry 9701, chemical bonding",
  point: "A ball-and-stick molecule on a desk: atoms held together by bonds.",
  title: "Topic cover for chemical bonding",
  desc: "A ball-and-stick model of ethanol stands on a desk beside a pot of pencils and a conical flask. The title reads: Chemical bonding, Chemistry 9701.",
  numbers: { "9701": "syllabus code" },
  size: [1200, 420],
  draw: ({ fill, box, squares, fade, ground, stroke, blob, oval, conical, pencilPot, text, tag }) => {
    // Ethanol, CH3CH2OH: two carbons, one oxygen, six hydrogens.
    const C1 = [742, 216], C2 = [850, 168], O = [950, 226], H = [[668, 172], [694, 286], [764, 300], [822, 84], [896, 90], [1020, 178]], links = [[C1, C2], [C2, O], [C1, H[0]], [C1, H[1]], [C1, H[2]], [C2, H[3]], [C2, H[4]], [O, H[5]]];
    const atom = (p, r, c) => [blob(oval(...p, r), c), stroke(oval(p[0], p[1], r * 0.62, r * 0.62, 195, 250, 8), { c: "paper", w: 4, amp: 0 })];
    return [
      fill(box(0, 0, 1200, 420), "greenTint"), fade(0.6, squares(10, 12, 1190, 330, 32)), ground(0, 1200, 344, { to: 420 }),
      conical(620, 344, { w: 118, h: 126, c: "coralTint", level: 0.4 }), pencilPot(1124, 344, 92),
      links.map(([a, b]) => [stroke([a, b], { w: 13, amp: 0.4 }), stroke([a, b], { w: 7, c: "paper", amp: 0.4 })]),
      H.map((p) => atom(p, 21, "paper")), atom(C1, 34, "teal"), atom(C2, 34, "teal"), atom(O, 32, "coralTint"),
      text(56, 160, "Chemical\nbonding", { size: 74, bold: true }), tag(180, 306, "Chemistry 9701", { c: "paper", size: 28 }),
    ];
  },
});
