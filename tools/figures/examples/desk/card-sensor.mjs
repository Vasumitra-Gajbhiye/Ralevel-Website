import { figure } from "../../kit/index.mjs";

export default figure({
  id: "card-sensor",
  use: "flashcard",
  recipe: "flashcard front and back",
  subject: "Physics 9702, d.c. circuits",
  point: "Front of a card: name the component whose resistance falls in bright light.",
  title: "A circuit with one unnamed component",
  desc: "A cell, an ammeter and a resistor symbol with two arrows pointing at it, all in one loop. The component with the arrows is marked with a question mark.",
  answer: ["LDR", "light-dependent resistor"],
  size: [640, 296],
  draw: ({ wire, comp, tag }) => [
    wire([[80, 104], [560, 104], [560, 270], [80, 270], [80, 104]]),
    comp("cell", 80, 187, { dir: "v" }), comp("ldr", 320, 104, { c: "yellow" }), comp("ammeter", 560, 187), tag(396, 48, "?", { c: "yellow", size: 40 }),
  ],
});
