import { figure } from "../../kit/index.mjs";

export default figure({
  id: "nucleophilic-substitution",
  use: "notes",
  recipe: "reaction mechanism",
  subject: "Chemistry 9701, halogenoalkanes",
  point: "The hydroxide ion's lone pair forms the new bond while the C–Br bond's electrons leave with bromine.",
  title: "How hydroxide replaces bromine",
  desc: "A hydroxide ion with a lone pair and a negative charge sits left of bromoethane. One curly arrow runs from the lone pair to the carbon joined to bromine. Another runs from the carbon–bromine bond to the bromine. The products are ethanol and a bromide ion.",
  colours: { coral: "electron pairs moving" },
  size: [640, 410],
  draw: ({ atom, bond, curly, lonePair, text, link, tag }) => {
    const O = [92, 130], C = [290, 130], Br = [430, 130];
    return [
      tag(92, 60, "nucleophile"), tag(486, 60, "bromoethane"),
      // Every carbon keeps four bonds: CH₃, H, H and Br here.
      bond(C, Br, { gap: 20 }), bond(C, [290, 56], { gap: 18 }), bond(C, [290, 206], { gap: 18 }), bond([222, 176], C, { gap: 20 }),
      atom(...C, "C"), atom(...Br, "Br"), atom(290, 56, "H"), atom(290, 206, "H"), atom(206, 188, "CH_3"),
      atom(...O, "HO"), text(118, 112, "−", { bold: true, size: 26, as: "symbol" }), lonePair(O[0], O[1], 0, { r: 33 }),
      text(306, 112, "δ+", { size: 22, as: "symbol" }), text(446, 112, "δ−", { size: 22, as: "symbol" }),
      curly([134, 122], [200, 66], [270, 124]), curly([362, 138], [392, 196], [428, 148]),
      link([320, 232], [320, 288]),
      atom(206, 330, "CH_3CH_2OH"), text(322, 340, "+", { at: "middle", bold: true, size: 28, as: "symbol" }), atom(430, 330, "Br^−"),
      tag(206, 378, "ethanol"), tag(430, 378, "bromide ion"),
    ];
  },
});
