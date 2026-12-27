import { figure } from "../../kit/index.mjs";

export default figure({
  id: "wave-measurements",
  use: "notes",
  recipe: "graph with measurements",
  subject: "Physics 9702, waves",
  point: "Wavelength is measured along the wave, crest to crest; amplitude is measured from the middle line, not from crest to trough.",
  title: "Wavelength and amplitude",
  desc: "Two and a half cycles of a wave drawn about a dashed middle line. The wavelength is marked from one crest to the next. The amplitude is marked from the middle line up to a crest.",
  colours: { cyan: "the wave", indigo: "wavelength", coral: "amplitude" },
  size: [640, 340],
  draw: ({ plot, dim, guide, name }) => {
    const g = plot({ x: [0, 2.5], y: [-1.7, 1.7], at: [70, 56, 520, 230], crossAt: 0, xName: "distance", yName: "displacement" });
    const wave = (x) => Math.sin(2 * Math.PI * x);
    return [
      g.frame, g.curve(wave),
      guide(g.p(0.25, 1), [g.X(0.25), 78]), guide(g.p(1.25, 1), [g.X(1.25), 78]),
      dim([g.X(0.25), 78], [g.X(1.25), 78], "wavelength *λ*", { c: "indigo" }),
      dim(g.p(2.25, 0), g.p(2.25, 1), "", { c: "coral" }), name(g.X(1.98), 26, "amplitude", g.p(2.25, 0.62), { c: "coralTint", from: "bottom", curl: -0.1 }),
      name(g.X(0.42), g.Y(-1.45), "trough", g.p(0.72, -1), { curl: 0 }), name(g.X(1.72), g.Y(1.02), "crest", g.p(1.27, 1), { curl: 0 }),
    ];
  },
});
