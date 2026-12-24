import { figure } from "../../kit/index.mjs";

export default figure({
  id: "q-stationary-wave",
  use: "question",
  recipe: "graph with measurements",
  subject: "Physics 9702, superposition",
  point: "Work out the wavelength of the stationary wave from the length of the string.",
  title: "A stationary wave on a string",
  desc: "A string is stretched between a vibrator and a pulley with a mass hanging from it. The string vibrates in three equal loops. The distance from the vibrator to the pulley is 1.20 metres. One loop is shaded.",
  focus: "one loop",
  answer: ["0.80 m", "0.80", "0.8", "0.40"],
  numbers: { "1.20 m": "given in the question" },
  size: [640, 330],
  draw: ({ stroke, sample, fill, hatch, block, pulley, mass, dim, guide, text, ground }) => {
    const x0 = 116, x1 = 536, y = 104, wave = (s) => sample((x) => y + s * 38 * Math.sin((3 * Math.PI * (x - x0)) / (x1 - x0)), x0, x1, 120), third = (x1 - x0) / 3;
    const loop = [...wave(1).filter(([x]) => x >= x0 + third && x <= x0 + 2 * third), ...wave(-1).filter(([x]) => x >= x0 + third && x <= x0 + 2 * third).reverse()];
    return [
      ground(20, 474, 194), block(34, 84, 70, 110, "page"), stroke([[104, y], [x0, y]], { w: 4 }),
      fill(loop, "wash"), hatch(loop, { gap: 8, angle: -45, c: "cyan", w: 1.2 }), stroke(wave(1), { w: 2.6 }), stroke(wave(-1), { w: 1.6, dash: "7 6" }),
      pulley(x1, y + 24, 24), stroke([[474, 194], [x1, y + 24]], { w: 2.4 }), stroke([[x1 + 24, y + 24], [x1 + 24, 210]], { w: 1.7 }), mass(x1 + 24, 210),
      text(69, 42, "vibrator", { at: "middle" }), guide([x0, y + 8], [x0, 308]), guide([x1, y + 52], [x1, 308]), dim([x0, 298], [x1, 298], "1.20 m"),
    ];
  },
});
