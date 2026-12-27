import { figure } from "../../kit/index.mjs";

// card-synapse-front.mjs is this drawing with a "?" in place of the answer. Change both together.
export default figure({
  id: "card-synapse-back",
  use: "flashcard",
  recipe: "flashcard front and back",
  subject: "Biology 9700, the nervous system",
  point: "Back of the card: a neurotransmitter, for example acetylcholine, crosses the gap at a synapse.",
  title: "What crosses the gap at a synapse?",
  desc: "A synapse. The end of one neurone holds vesicles filled with dots. Dots cross a narrow gap to receptors on the next cell. The dots in the gap are labelled neurotransmitter, for example acetylcholine.",
  colours: { indigo: "neurotransmitter" },
  size: [640, 400],
  draw: ({ blob, shape, disc, curve, arrow, name, dim, guide, move }) => {
    const dot = ([x, y], r = 7) => disc(x, y, r, "indigo", { bare: true });
    const vesicle = (x, y) => [disc(x, y, 23, "paper"), [[-8, -5], [8, -3], [-1, 9]].map(([a, b]) => dot([x + a, y + b], 5.5))];
    const receptor = (x) => shape([[x - 15, 290], [x - 7, 290], [x - 7, 302], [x + 7, 302], [x + 7, 290], [x + 15, 290], [x + 15, 312], [x - 15, 312]], "teal", { flush: true });
    // The cells are drawn about x = 250 and then moved across, to leave room for the labels.
    const cells = [
      blob([[228, 16], [272, 16], [274, 68], [334, 102], [356, 162], [340, 208], [250, 216], [160, 208], [144, 162], [166, 102], [226, 68]], "sky"),
      shape([[134, 306], [366, 306], [356, 382], [144, 382]], "greenTint"),
      [208, 250, 292].map(receptor),
      vesicle(204, 124), vesicle(292, 138),
      // One vesicle has joined the membrane and opened into the gap.
      blob([[229, 222], [225, 188], [250, 172], [275, 188], [271, 222]], "paper", { bare: true, flush: true }),
      curve([[229, 215], [225, 188], [250, 172], [275, 188], [271, 215]], { w: 3 }),
      [[240, 196], [260, 198], [250, 218], [236, 238], [266, 244], [214, 258], [250, 266], [288, 264]].map((p) => dot(p)),
      [208, 250].map((x) => dot([x, 291])),
      arrow([320, 228], [320, 282], "plain", { weight: "part" }),
    ];
    return [
      move(30, 0, cells),
      guide([190, 214], [118, 214]), guide([166, 306], [118, 306]), dim([128, 214], [128, 306], "gap", { side: 1, size: 26 }),
      name(72, 122, "vesicle", [213, 122], { size: 26 }),
      name(78, 354, "receptor", [225, 308], { size: 26 }),
      name(502, 252, "neurotransmitter,\ne.g. acetylcholine", [319, 264], { c: "yellow", size: 26 }),
    ];
  },
});
