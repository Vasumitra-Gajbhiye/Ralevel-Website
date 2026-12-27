import { figure } from "../../kit/index.mjs";

export default figure({
  id: "q-thermistor-divider",
  use: "question",
  recipe: "circuit",
  subject: "Physics 9702, d.c. circuits",
  point: "Explain what happens to the voltmeter reading when the thermistor gets hotter.",
  title: "A thermistor and a fixed resistor in series",
  desc: "A 9.0 volt battery is connected in one loop with a thermistor and a 1.2 kilohm fixed resistor, in series. A voltmeter is connected across the fixed resistor only.",
  focus: "the voltmeter",
  answer: ["rises", "increases", "goes up", "greater", "larger", "falls", "decreases"],
  numbers: { "9.0 V": "given in the question", "1.2 kΩ": "given in the question" },
  size: [640, 400],
  draw: ({ wire, joint, comp, ring }) => {
    const left = 64, mid = 340, right = 568, top = 34, tap = 200, low = 366, V = [right, (tap + low) / 2];
    return [
      // One closed loop, then the voltmeter's own wire across the fixed resistor, then the parts on top.
      wire([[left, top], [mid, top], [mid, low], [left, low], [left, top]]), wire([[mid, tap], [right, tap], [right, low], [mid, low]]),
      comp("battery", left, tap, { dir: "v", label: "9.0 V", side: "right", flip: true }),
      comp("thermistor", mid, (top + tap) / 2, { dir: "v", label: "thermistor", side: "left" }),
      comp("resistor", mid, (tap + low) / 2, { dir: "v", label: "1.2 kΩ", side: "left" }),
      joint(mid, tap), joint(mid, low),
      comp("voltmeter", ...V), ring(...V, 21),
    ];
  },
});
