import { figure } from "../../kit/index.mjs";

export default figure({
  id: "titration",
  use: "notes",
  recipe: "practical set-up",
  subject: "Chemistry 9701, titration",
  point: "Read a burette from the bottom of the curve, to the nearest 0.05 cm³.",
  title: "Titration apparatus",
  desc: "A burette held by a clamp stands above a conical flask on a white tile. A close-up shows the reading taken from the bottom of the liquid's curved surface, 23.65 cubic centimetres.",
  colours: { coral: "where to read" },
  numbers: { "23": "scale mark", "24": "scale mark", "23.65 cm^3": "matches the drawn scale: 6.5 small marks of 0.1 below 23" },
  size: [640, 480],
  draw: ({ stand, burette, conical, block, blob, oval, clip, fill, stroke, guide, text, tag, name }) => {
    const x = 236, cx = 496, cy = 122, mark = (cm) => 74 + (cm - 23) * 108; // the close-up's scale: 108 units for 1 cm³
    const level = mark(23.65), surface = oval(cx, level - 26, 60, 26, 180, 0, 18);
    return [
      stand(86, 460, 24, 118, x), block(x - 90, 446, 180, 14, "card"), conical(x, 446, { c: "coralTint", h: 116 }), burette(x, 26, 242, { fillTo: 88 }),
      guide([x + 14, 80], [cx - 76, 74]), guide([x + 14, 94], [cx - 78, 166]),
      blob(oval(cx, cy, 86), "card"),
      clip(oval(cx, cy, 83),
        fill([[cx - 90, level - 20], ...surface, [cx + 90, level - 20], [cx + 90, 230], [cx - 90, 230]], "liquid"), stroke([[cx - 90, level - 26], ...surface, [cx + 90, level - 26]], { w: 3 }),
        Array.from({ length: 16 }, (_, i) => stroke([[cx - 90, mark(22.7 + i / 10)], [cx - (i === 3 || i === 13 ? 42 : 60), mark(22.7 + i / 10)]], { w: 2.2, amp: 0 })),
        stroke([[cx - 76, level], [cx + 80, level]], { c: "coral", w: 3, dash: "8 7", amp: 0 })),
      text(cx - 34, mark(23) + 8, "23", { bold: true, size: 22 }), text(cx - 34, mark(24) + 8, "24", { bold: true, size: 22 }),
      tag(cx + 22, 236, "read the bottom", { c: "coralTint" }), text(cx, 288, "23.65 cm^3", { at: "middle", bold: true, size: 25 }),
      name(342, 190, "burette", [x + 14, 206]), name(352, 288, "tap", [x + 26, 286]), name(420, 352, "flask + indicator", [x + 44, 412], { from: "left" }), name(432, 424, "white tile", [x + 92, 452]),
    ];
  },
});
