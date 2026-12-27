import "server-only";
import type { FigureSource } from "../content/figure";

// The seven 2.1 candidates. Only these trusted seed definitions do arithmetic.
// Their results are JSON, parsed and drawn by the same adapter as an AI draft.
type Point = [number, number];
const notes = { use: "notes", subject: "Physics 9702, topic 2.1", numbers: {} } as const;
const motion = { cyan: "velocity", indigo: "displacement", coral: "acceleration" };
const sample = (end: number, y: (x: number) => number): Point[] =>
  Array.from({ length: 61 }, (_, i) => { const x = end * i / 60; return [x, y(x)]; });

const journey: FigureSource = {
  ...notes, id: "p21-journey", recipe: "motion with vectors", title: "Distance and displacement", height: 320,
  point: "Distance counts both legs but displacement runs straight from start to finish.",
  desc: "A walker goes 12 m to the right along a scale, then 4 m back. The two legs total 16 m. A single displacement arrow points from the start at zero to the finish at 8 m.",
  numbers: { "12 m": "Outward walk in 2.1", "4 m": "Return in 2.1", "16 m": "12 + 4", "8 m": "12 − 4" },
  colours: { indigo: "displacement" },
  parts: [
    { part: "ruler", at: [24, 150], width: 592, from: 0, to: 12, every: 1, number: 4 },
    { part: "arrow", from: [44, 60], to: [596, 60], quantity: "plain" },
    { part: "arrow", from: [596, 124], to: [412, 124], quantity: "plain" },
    { part: "guide", from: [44, 64], to: [44, 148] },
    { part: "guide", from: [596, 64], to: [596, 148] },
    { part: "guide", from: [412, 125], to: [412, 148] },
    { part: "tag", at: [320, 28], label: "12 m out" },
    { part: "tag", at: [500, 92], label: "4 m back" },
    { part: "text", at: [82, 114], label: "distance = 16 m", bold: true },
    { part: "arrow", from: [44, 232], to: [412, 232], quantity: "displacement" },
    { part: "tag", at: [228, 276], label: "displacement = 8 m", quantity: "displacement" },
  ],
};

const speed: Point[] = [[0, 0], [2, 4], [4, 4], [6, 0]];
const distance = (t: number) => t <= 2 ? t * t : t <= 4 ? 4 + 4 * (t - 2) : 16 - (6 - t) ** 2;
const three: FigureSource = {
  ...notes, id: "p21-three-graphs", recipe: "linked graphs", title: "One journey, three graphs", height: 660,
  point: "The gradient of each graph gives the quantity below it.",
  desc: "Three graphs share a six-second time axis. Displacement curves up to 4 m, rises steadily to 12 m and levels off at 16 m. Velocity rises to 4 metres per second, holds, then falls to zero. Its shaded area is 16 m. Acceleration is 2, zero then −2 metres per second squared for two seconds each.",
  colours: motion,
  parts: [
    { part: "plot", at: [94, 60, 500, 124], x: [0, 6], y: [0, 16], yTicks: [0, 4, 12, 16], grid: [0.5, 4], yName: "displacement / m", quantity: "displacement", lines: [sample(6, distance)] },
    { part: "plot", at: [94, 260, 500, 124], x: [0, 6], y: [0, 5], yTicks: [0, 4], grid: [0.5, 1.25], yName: "velocity / m s^−1", quantity: "velocity", lines: [speed], areas: [{ points: speed }] },
    { part: "plot", at: [94, 466, 500, 134], x: [0, 6], y: [-2.6, 2.6], yTicks: [-2, 0, 2], crossAt: 0, grid: [0.5, 1.3], yName: "*a* / m s^−2", quantity: "acceleration", lines: [[[0, 2], [2, 2]], [[2, 0], [4, 0]], [[4, -2], [6, -2]]] },
    ...[2, 4].map((t) => ({ part: "guide" as const, from: [94 + 500 * t / 6, 52] as Point, to: [94 + 500 * t / 6, 604] as Point })),
    { part: "tag", at: [344, 334], label: "area = 16 m", paper: true },
    ...[0, 2, 4, 6].map((t) => ({ part: "text" as const, at: [94 + 500 * t / 6, 632] as Point, align: "middle" as const, label: String(t) })),
    { part: "text", at: [518, 645], label: "time / s", align: "middle", bold: true },
  ],
  numbers: { "16 m": "4 + 8 + 4 under the velocity graph", "0 2 4 6": "Times in the 2.1 journey" },
};

const secant: FigureSource = {
  ...notes, id: "p21-secant-tangent", title: "Average and instantaneous velocity", recipe: "graph with measurements", height: 448,
  point: "The secant gives average velocity and the tangent gives velocity at an instant.",
  desc: "Displacement rises as half the square of time. The dashed secant from zero to 8 m at 4 s has gradient 2 metres per second. The solid tangent at 3 s touches at 4.5 m and has gradient 3 metres per second.",
  colours: { indigo: "displacement", cyan: "velocity" },
  numbers: { "2": "8 metres divided by 4 seconds", "3": "Gradient of half t squared at t = 3" },
  parts: [
    { part: "plot", at: [86, 70, 496, 300], x: [0, 4], y: [0, 8], xName: "time / s", yName: "displacement / m",
      xTicks: [0, 2, 3, 4], yTicks: [0, 4.5, 8], grid: [0.5, 1], quantity: "displacement",
      lines: [sample(4, (t) => t * t / 2)], guides: [[[0, 0], [4, 8]]], dots: [[3, 4.5]] },
    { part: "line", points: [[272, 370], [582, 88.75]], quantity: "velocity" },
    { part: "guide", from: [458, 201.25], to: [458, 370] },
    { part: "name", at: [203, 111], label: "secant\n2 m s^−1", to: [334, 220], from: "bottom" },
    { part: "name", at: [514, 306], label: "tangent\n3 m s^−1", to: [334, 313.75], from: "left", quantity: "velocity" },
  ],
};

const apparatus: FigureSource = {
  ...notes, id: "p21-free-fall-apparatus", recipe: "practical set-up", title: "Timing a falling ball", height: 472,
  point: "Measure the fall from the bottom of the ball to the top of the trapdoor.",
  desc: "A clamp stand supports an electromagnet holding a steel ball above a trapdoor. The magnet and trapdoor connect to a timer. A dashed vertical line marks the fall. The dimension h runs from the bottom of the ball to the top of the trapdoor.",
  colours: { indigo: "displacement", coral: "acceleration" },
  parts: [
    { part: "curve", points: [[260, 66], [400, 68], [482, 100], [500, 196]] },
    { part: "curve", points: [[286, 394], [410, 430], [500, 396], [506, 296]] },
    { part: "stand", at: [86, 452], top: 24, arm: [236, 74] },
    { part: "rod", at: [208, 46], width: 56, height: 64, material: "plain" },
    ...[60, 72, 84, 96].map((y) => ({ part: "line" as const, points: [[208, y + 3], [264, y - 3]] as Point[] })),
    { part: "ball", centre: [236, 127], radius: 17 },
    { part: "guide", from: [236, 147], to: [236, 384] },
    { part: "block", at: [182, 386], width: 108, height: 14, material: "second" },
    { part: "disc", centre: [188, 393], radius: 5, material: "dark" },
    { part: "shape", points: [[198, 404], [274, 404], [266, 452], [206, 452]] },
    { part: "guide", from: [140, 144], to: [236, 144] },
    { part: "guide", from: [140, 386], to: [182, 386] },
    { part: "dim", from: [152, 144], to: [152, 386], label: "*h*", quantity: "displacement" },
    { part: "arrow", from: [276, 196], to: [276, 292], quantity: "acceleration", label: "*g*", at: "mid", side: -1 },
    { part: "meterBox", at: [506, 300], reading: "*t* / s", width: 160, height: 104 },
    { part: "name", at: [408, 24], label: "electromagnet", to: [264, 58], from: "left" },
    { part: "name", at: [388, 136], label: "steel ball", to: [251, 124] },
    { part: "name", at: [392, 360], label: "trapdoor", to: [290, 392] },
    { part: "tag", at: [562, 330], label: "timer" },
  ],
};

// Original model: 4 m/s horizontally, height 5 m, g = 10 m/s². Scale 84 units/m.
const fall = (t: number): Point => [170 + 336 * t, 50 + 420 * t ** 2];
const instants = [0, 0.25, 0.5, 0.75, 1];
const projectile: FigureSource = {
  ...notes, id: "p21-projectile", title: "A horizontal launch", recipe: "motion with vectors", height: 530,
  point: "At equal time intervals the horizontal steps are equal but the vertical steps grow.",
  desc: "Five ball positions trace a parabola from a ledge to the floor. Dashed steps show equal distances across and increasing drops in equal times. At the middle position a velocity arrow points right and a slightly longer one points down.",
  colours: { cyan: "velocity" },
  parts: [
    { part: "ground", x: [0, 640], y: 482, to: 530 },
    { part: "block", at: [24, 62], width: 146, height: 420 },
    { part: "stroke", points: Array.from({ length: 61 }, (_, i) => fall(i / 60)) },
    ...instants.slice(1).flatMap((t) => {
      const a = fall(t - 0.25), b = fall(t), corner: Point = [b[0], a[1]];
      return [{ part: "guide" as const, from: a, to: corner }, { part: "guide" as const, from: corner, to: b }];
    }),
    ...instants.map((t) => ({ part: "ball" as const, centre: fall(t), radius: 12, ghost: t !== 0.5 })),
    { part: "arrow", from: fall(0.5), to: [418, 155], quantity: "velocity" },
    { part: "arrow", from: fall(0.5), to: [338, 255], quantity: "velocity" },
    { part: "tag", at: [450, 46], label: "equal time steps" },
    { part: "text", at: [444, 162], label: "*v*_x", bold: true, quantity: "velocity" },
    { part: "text", at: [297, 230], label: "*v*_y", bold: true, quantity: "velocity" },
    { part: "name", at: [275, 405], label: "larger drop", to: [506, 388], from: "right" },
  ],
};

const area: FigureSource = {
  ...notes, id: "p21-area-split", title: "Area under a velocity–time line", recipe: "graph with areas", height: 420,
  point: "Add the rectangle and triangle to get the displacement under constant acceleration.",
  desc: "Velocity increases linearly from u to v in time t. Below the line a rectangle of area ut lies under a triangle of height at and area half at squared.",
  colours: motion,
  parts: [
    { part: "plot", at: [92, 58, 468, 282], x: [0, 6], y: [0, 6], xName: "time", yName: "velocity", grid: [0.4, 0.66],
      xTicks: [[5, "*t*"]], yTicks: [0, [2, "*u*"], [5, "*v*"]], quantity: "velocity",
      areas: [{ points: [[0, 2], [5, 2]] }, { points: [[0, 2], [5, 5]], floor: 2, second: true }],
      lines: [[[0, 2], [5, 5]]], dots: [[0, 2], [5, 5]] },
    { part: "guide", from: [92, 246], to: [482, 246] },
    { part: "guide", from: [482, 105], to: [482, 340] },
    { part: "tag", at: [287, 293], label: "area = *ut*", paper: true },
    { part: "tag", at: [397, 205], label: "½*at*^2", paper: true },
    { part: "name", at: [222, 94], label: "gradient = *a*", to: [287, 175.5], quantity: "acceleration", from: "bottom" },
    { part: "dim", from: [510, 105], to: [510, 246], label: "*at*", side: -1, quantity: "acceleration" },
  ],
};

// Same launch angle as 2.1. The range fixes the height. One scale for all velocities.
const angle = 40 * Math.PI / 180, range = 492;
const flight = (t: number): Point => [74 + range * t, 220 - range * Math.tan(angle) * t * (1 - t)];
const dx = 150 * Math.cos(angle), dy = 150 * Math.sin(angle);
const top = flight(0.5);
const launch: FigureSource = {
  ...notes, id: "p21-launch", recipe: "motion with vectors", title: "Launching at an angle", height: 344,
  point: "At the top the vertical velocity is zero and the horizontal component is unchanged.",
  desc: "The ball follows a symmetrical parabola over level ground. At launch the velocity u makes angle theta with the ground and splits into u cos theta across and u sin theta up. The same horizontal arrow appears alone at the top. A dimension marks the range.",
  colours: { cyan: "velocity", indigo: "displacement" },
  parts: [
    { part: "ground", x: [0, 640], y: 234, to: 344 },
    { part: "stroke", points: Array.from({ length: 61 }, (_, i) => flight(i / 60)), dash: true },
    { part: "guide", from: top, to: [top[0], 234] },
    { part: "guide", from: [74 + dx, 220], to: [74 + dx, 220 - dy] },
    { part: "guide", from: [74, 220 - dy], to: [74 + dx, 220 - dy] },
    { part: "arrow", from: flight(0), to: [74, 220 - dy], quantity: "velocity", weight: "part" },
    { part: "arrow", from: flight(0), to: [74 + dx, 220], quantity: "velocity", weight: "part" },
    { part: "arrow", from: flight(0), to: [74 + dx, 220 - dy], quantity: "velocity", label: "*u*" },
    { part: "angle", at: flight(0), from: 0, to: 40, label: "*θ*" },
    { part: "arrow", from: top, to: [top[0] + dx, top[1]], quantity: "velocity", weight: "part" },
    ...[0, 0.5, 1].map((t) => ({ part: "ball" as const, centre: flight(t), radius: 14, material: "card" as const })),
    { part: "tag", at: [78, 82], label: "*u* sin *θ*", quantity: "velocity" },
    { part: "tag", at: [158, 262], label: "*u* cos *θ*", quantity: "velocity" },
    { part: "tag", at: [385, 64], label: "*u* cos *θ*", quantity: "velocity" },
    { part: "dim", from: [74, 311], to: [566, 311], label: "range", quantity: "displacement" },
  ],
};

export const kinematicsFigures = [journey, three, secant, apparatus, projectile, area, launch];
