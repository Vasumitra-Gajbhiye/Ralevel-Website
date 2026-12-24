import { figure } from "../../kit/index.mjs";

const s = (t) => 1.5 + 0.7 * t;

export default figure({
  id: "card-gradient-st-front",
  use: "flashcard",
  recipe: "flashcard front and back",
  subject: "Physics 9702, kinematics",
  point: "Front of a card: what does the gradient of a displacement–time graph give you?",
  title: "Gradient of a displacement–time graph",
  desc: "A displacement–time graph with a straight line rising from a point above zero. A right-angled triangle under part of the line marks its gradient, with a question mark below.",
  answer: ["velocity", "speed"],
  colours: { indigo: "displacement" },
  size: [640, 400],
  draw: ({ plot, line, text, tag }) => {
    const g = plot({ x: [0, 6], y: [0, 6], at: [80, 62, 500, 272], xName: "time", yName: "displacement", size: 27 });
    const a = 1.5, b = 4, mid = g.X((a + b) / 2);
    return [
      g.frame, line([g.p(a, s(a)), g.p(b, s(a)), g.p(b, s(b))]), g.curve(s, { to: 5, c: "indigo" }),
      text(mid, g.Y(s(a)) + 36, "gradient", { at: "middle", size: 27, bold: true }),
      tag(mid, g.Y(s(a)) + 80, "?", { c: "yellow", size: 44 }),
    ];
  },
});
