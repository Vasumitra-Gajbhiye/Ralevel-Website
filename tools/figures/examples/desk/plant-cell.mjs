import { figure } from "../../kit/index.mjs";

export default figure({
  id: "plant-cell",
  use: "notes",
  recipe: "labelled structure",
  subject: "Biology 9700, cell structure",
  point: "A plant cell has a wall, a large vacuole and chloroplasts that an animal cell does not.",
  title: "A plant cell",
  desc: "A plant cell with its cell wall, cell membrane, large vacuole, nucleus and chloroplasts labelled.",
  size: [640, 440],
  draw: ({ blob, roundBox, curve, nucleus, chloroplast, name }) => [
    blob(roundBox(28, 30, 376, 376, 44), "green", { flush: true, w: 4 }), blob(roundBox(48, 50, 336, 336, 34), "greenTint", { flush: true, w: 2.6 }),
    blob(roundBox(128, 128, 214, 190, 70), "liquid"), curve([[160, 170], [180, 154], [204, 150]], { c: "paper", w: 5 }),
    nucleus(318, 326, 43),
    [[108, 104, -45], [222, 88, 4], [338, 94, 48], [86, 226, 84], [96, 332, -52], [206, 354, 3], [363, 220, 90]].map(([x, y, deg]) => chloroplast(x, y, deg)),
    // Labels share one column, in the same order as the things they name, so no pointers cross.
    [["cell wall", [402, 70], "green"], ["membrane", [384, 140], "greenTint"], ["chloroplast", [366, 212], "green"], ["vacuole", [306, 262], "liquid"], ["nucleus", [348, 334], "second"]]
      .map(([s, to, c], i) => name(540, 56 + i * 76, s, to, { c, from: "left", curl: 0.06 })),
  ],
});
