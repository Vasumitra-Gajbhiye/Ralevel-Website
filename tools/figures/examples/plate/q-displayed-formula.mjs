import { figure } from "../../kit/index.mjs";

export default figure({
  id: "q-displayed-formula",
  use: "question",
  recipe: "molecule",
  subject: "Chemistry 9701, organic chemistry",
  point: "Name the functional group in the marked part of the molecule.",
  title: "Displayed formula of an organic compound",
  desc: "A chain of two carbon atoms. The first carbon has three hydrogen atoms. The second is double-bonded to one oxygen atom and single-bonded to another oxygen, which holds a hydrogen. The second carbon and its oxygens are marked.",
  focus: "the group to name",
  answer: ["carboxylic acid", "carboxyl", "ethanoic acid"],
  size: [640, 340],
  draw: ({ atom, bond, fill, roundBox, polar, stroke }) => {
    const C1 = [210, 180], C2 = [350, 180], O1 = polar(C2, 118, 60), O2 = polar(C2, 118, -60), H4 = [O2[0] + 112, O2[1]], H = [[210, 68], [210, 292], [98, 180]];
    const zone = [[318, 146], [386, 42], [444, 42], [444, 110], [408, 172], [446, 240], [560, 244], [560, 314], [386, 316], [318, 214]];
    return [
      fill(zone, "wash"), stroke([...zone, zone[0]], { c: "cyan", w: 2, dash: "7 6" }),
      bond(C1, C2, { gap: 20 }), bond(C2, O1, { order: 2, gap: 20 }), bond(C2, O2, { gap: 20 }), bond(O2, H4, { gap: 20 }), H.map((h) => bond(C1, h, { gap: 19 })),
      // The marked atoms sit on the wash, so they are drawn without clearing room behind them.
      [[C1, "C"], ...H.map((h) => [h, "H"])].map(([p, s]) => atom(...p, s)), [[C2, "C"], [O1, "O"], [O2, "O"], [H4, "H"]].map(([p, s]) => atom(...p, s, { on: "wash" })),
    ];
  },
});
