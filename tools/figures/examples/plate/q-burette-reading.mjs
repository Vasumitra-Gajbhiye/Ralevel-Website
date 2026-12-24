import { figure } from "../../kit/index.mjs";

export default figure({
  id: "q-burette-reading",
  use: "question",
  recipe: "read the scale",
  subject: "Chemistry 9701, titration",
  point: "Read the burette to the nearest 0.05 cm³.",
  title: "Part of a burette scale",
  desc: "A close-up of a burette scale marked in tenths of a cubic centimetre, with 23 above and 24 below. The liquid's curved surface lies between them; its lowest point is halfway between the sixth and seventh small marks below 23.",
  focus: "the liquid",
  answer: ["23.65", "23.7", "23.6"],
  numbers: { "23": "scale mark", "24": "scale mark" },
  size: [640, 400],
  draw: ({ fill, stroke, oval, box, clip, text, shape, dots }) => {
    // 230 units for 1 cm³, so a tenth is 23 units and the surface sits 6.5 tenths below 23.
    const L = 214, R = 426, top = 20, bottom = 380, y = (cm) => 84 + (cm - 23) * 230, level = y(23.65), rim = oval(320, level - 26, 96, 26, 180, 0, 24);
    const liquid = [[L, level - 40], [L + 10, level - 28], ...rim, [R - 10, level - 28], [R, level - 40], [R, bottom], [L, bottom]];
    return [
      fill(liquid, "wash"), dots(liquid, { size: (px, py) => 0.7 + Math.max(0, (py - level) / 110), gap: 8 }), stroke(liquid.slice(0, -2), { c: "cyan", w: 3.4 }),
      stroke([[L, top], [L, bottom]], { w: 2.4 }), stroke([[R, top], [R, bottom]], { w: 2.4 }), stroke([[R - 14, top], [R - 14, bottom]], { w: 1 }),
      Array.from({ length: 15 }, (_, i) => { const n = i - 2, big = n === 0 || n === 10, mid = n === 5; return stroke([[L, y(23 + n / 10)], [L + (big ? 78 : mid ? 58 : 40), y(23 + n / 10)]], { w: big ? 2.4 : 1.5 }); }),
      text(L - 18, y(23) + 11, "23", { at: "end", size: 34, bold: true }), text(L - 18, y(24) + 11, "24", { at: "end", size: 34, bold: true }), text(R + 24, 52, "cm^3", { size: 28 }),
    ];
  },
});
