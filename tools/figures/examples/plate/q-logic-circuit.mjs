import { figure } from "../../kit/index.mjs";

export default figure({
  id: "q-logic-circuit",
  use: "question",
  recipe: "logic circuit",
  subject: "Computer Science 9618, logic gates",
  point: "Complete the truth table for output X.",
  title: "A logic circuit with three inputs",
  desc: "Inputs A and B go into an AND gate. Input C goes into a NOT gate. The outputs of these two gates go into an OR gate, whose output is X.",
  focus: "the output to find",
  answer: ["1 0 1"],
  size: [640, 250],
  draw: ({ gate, wire, text }) => {
    const and = gate("AND", 250, 60), not = gate("NOT", 250, 190), or = gate("OR", 450, 124);
    const step = (a, b, x) => wire([a, [x, a[1]], [x, b[1]], b]);
    return [
      wire([[70, and.a[1]], and.a]), wire([[70, and.b[1] + 32], [150, and.b[1] + 32], [150, and.b[1]], and.b]), wire([[70, not.in[1]], not.in]),
      step(and.out, or.a, 360), step(not.out, or.b, 360), wire([or.out, [560, or.out[1]]], { c: "cyan", w: 2.6 }),
      and.body, not.body, or.body,
      [["A", and.a[1]], ["B", and.b[1] + 32], ["C", not.in[1]]].map(([s, y]) => text(46, y + 9, s, { at: "middle", bold: true, size: 28 })), text(584, or.out[1] + 10, "X", { at: "middle", bold: true, size: 28, c: "cyanText" }),
    ];
  },
});
