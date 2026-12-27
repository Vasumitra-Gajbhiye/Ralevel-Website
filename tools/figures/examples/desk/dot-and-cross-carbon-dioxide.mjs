import { figure } from "../../kit/index.mjs";

export default figure({
  id: "dot-and-cross-carbon-dioxide",
  use: "notes",
  recipe: "molecule",
  subject: "Chemistry 9701, chemical bonding",
  point: "In carbon dioxide each oxygen shares two pairs of electrons with the carbon, so there are two double bonds.",
  title: "Dot-and-cross diagram of carbon dioxide",
  desc: "Three overlapping circles in a row: oxygen, carbon, oxygen, showing outer electrons only. Each overlap holds two shared pairs, and each pair is one dot from oxygen and one cross from carbon. Each oxygen also has two pairs of dots outside the overlap. Below, lined up with the circles, is O double bond C double bond O.",
  colours: { cyan: "shared electrons" },
  size: [640, 474],
  draw: ({ atom, bond, fill, shift, oval, disc, line, guide, electron, polar, tag, text }) => {
    // Outer shells: radius r, centres 2h apart, so each overlap is 2(r − h) wide and 2k high.
    const r = 118, h = 90, k = Math.sqrt(r * r - h * h), y = 188, xs = [320 - 2 * h, 320, 320 + 2 * h], mids = [xs[0] + h, xs[1] + h];
    const half = (Math.acos(h / r) * 180) / Math.PI;
    const overlap = (left) => [...oval(left, y, r, r, -half, half), ...oval(left + 2 * h, y, r, r, 180 - half, 180 + half)];
    // Carbon brings 4 crosses. Each oxygen brings 6 dots: 2 shared, 4 in two lone pairs. That makes 8 round every atom.
    const shared = (x, dotSide) => [-26, 26].map((dy) => [electron(x + 11 * dotSide, y + dy, "dot"), electron(x - 11 * dotSide, y + dy, "cross")]);
    const lone = (x, deg) => [-7, 7].map((d) => electron(...polar([x, y], 92, deg + d), "dot"));
    const low = 360, key = 446;
    return [
      xs.slice(0, 2).map((x) => fill(shift(overlap(x), 4, 3), "cyanTint")),
      xs.map((x) => disc(x, y, r, "none")),
      ["O", "C", "O"].map((s, i) => atom(xs[i], y, s, { size: 36 })),
      shared(mids[0], -1), shared(mids[1], 1),
      lone(xs[0], 120), lone(xs[0], 240), lone(xs[2], 60), lone(xs[2], 300),
      mids.map((x) => guide([x, y + k + 6], [x, low - 14])),
      [0, 1].map((i) => bond([xs[i], low], [xs[i + 1], low], { order: 2, gap: 24 })),
      ["O", "C", "O"].map((s, i) => atom(xs[i], low, s)),
      // These pointers have no end dot, because here a dot is an electron.
      mids.map((x) => line([[x, 57], [x, y - k + 22]], { w: 2 })),
      tag(320, 34, "two shared pairs each", { c: "cyanTint" }),
      mids.map((x) => text(x, low + 40, "double bond", { at: "middle" })),
      electron(136, key, "dot"), text(152, key + 7, "from oxygen"), electron(356, key, "cross"), text(372, key + 7, "from carbon"),
    ];
  },
});
