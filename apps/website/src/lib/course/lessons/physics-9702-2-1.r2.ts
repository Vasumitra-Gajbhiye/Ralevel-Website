// 2.1 Equations of motion, revision 2. Written in Phase 7.5.3 to answer the
// Phase 7 audit (A09, A18) and the gaps the coverage controls found.
//
// A draft like the first: not checked by a Physics reviewer, and shown only
// while the local pilot is on. Revision 1 is kept as it was, in
// physics-9702-2-1.ts, so each section's history can be read and restored.
// Only what is listed in `changes` differs from it.

import { EQUATIONS_OF_MOTION as FIRST } from "./physics-9702-2-1";
import type { LessonBlock, LessonRevision, LessonRevisionSection } from "./types";

const md = String.raw;

const first = (id: string): LessonRevisionSection => {
  const section = FIRST.sections.find((s) => s.id === id);
  if (!section) throw new Error(`Revision 1 of 2.1 has no section "${id}"`);
  return section;
};

type Change = { when: (block: LessonBlock) => boolean; to: (block: LessonBlock) => readonly LessonBlock[] };
const withId = (id: string) => (block: LessonBlock) => block.id === id;

/** Revision 1's blocks with each change made exactly once. A change that finds nothing is a mistake here, not a quiet no-op. */
function revise(id: string, changes: readonly Change[]): LessonBlock[] {
  const made = new Set<Change>();
  const blocks = first(id).blocks.flatMap((block) => {
    const change = changes.find((c) => !made.has(c) && c.when(block));
    if (!change) return [block];
    made.add(change);
    return change.to(block);
  });
  if (made.size !== changes.length) throw new Error(`A change to "${id}" matched no block of revision 1`);
  return blocks;
}

/* ------------------------------ Motion graphs ------------------------------ */

const READING_VELOCITY_GRAPHS: LessonBlock = {
  kind: "text",
  id: "reading-velocity-graphs",
  md: md`On a velocity–time graph, the line’s height tells you which way the object is moving, not where it is. Above the axis it moves forwards. Below the axis it moves backwards, so that area counts as **negative** displacement.

A velocity below zero doesn’t tell you which side of the start the object is on. A car that drives forwards and then reverses is, at first, travelling **back towards** where it started. If it keeps reversing it passes that point. From then on it gets further away again, on the other side.

So one velocity can go with two different positions. Suppose a car is 8 m in front of its start when it begins to reverse at a steady $2\ \text{m s}^{-1}$.

| Time spent reversing | Velocity | Displacement | Where the car is |
|---|---|---|---|
| 1 s | $-2\ \text{m s}^{-1}$ | $+6\ \text{m}$ | In front of the start, getting nearer |
| 7 s | $-2\ \text{m s}^{-1}$ | $-6\ \text{m}$ | Behind the start, getting further away |

To know where an object is, find its displacement from the area.

The same shape means different things on different graphs.

| Shape | Displacement–time | Velocity–time |
|---|---|---|
| Flat | At rest | Steady velocity, or at rest on the axis |
| Slopes up | Moving forwards | Positive acceleration |
| Slopes down | Moving backwards | Negative acceleration |
| Curve | Velocity is changing | Acceleration is changing |`,
};

const SKETCH_A_MOTION: LessonBlock = {
  kind: "steps",
  id: "sketch-a-motion",
  title: "Sketch a motion yourself",
  md: md`You may be asked to draw a graph, not only to read one.`,
  write: {
    prompt: md`A ball is rolled up a ramp. It leaves your hand at $+3\ \text{m s}^{-1}$, slows steadily and stops for an instant after 2 s. It rolls back, speeding up at the same rate, and reaches your hand again at 4 s. You catch it and hold it still until 6 s.

Sketch its velocity–time graph. Below it, on the same time axis, sketch its displacement–time graph. Label each axis with its quantity and unit. Mark where the ball is **at rest** and where it **reverses**.`,
    check: [
      md`Every axis has a quantity and a unit, with time along the bottom.`,
      md`The velocity–time graph is one straight line from $+3$ to $-3\ \text{m s}^{-1}$ that crosses the axis at 2 s. From 4 s to 6 s it lies on the axis.`,
      md`The displacement–time graph is a curve that peaks at 3 m at 2 s and is back at zero at 4 s. From 4 s to 6 s it is flat.`,
      md`“Reverses” is marked at 2 s, where the ball is at rest only for an instant.`,
      md`“At rest” is marked from 4 s to 6 s.`,
    ],
  },
  steps: [
    {
      title: "Velocity–time: one straight line",
      md: md`The velocity changes steadily from $+3$ to $-3\ \text{m s}^{-1}$ in 4 s, so draw a straight line sloping down. It crosses the time axis at 2 s. Its gradient is $-6 \div 4 = -1.5\ \text{m s}^{-2}$ all the way, up the ramp and back down.

From 4 s to 6 s the ball is held still, so the line lies on the axis.`,
    },
    {
      title: "Displacement–time: use the areas",
      md: md`Up to 2 s the area is $\tfrac{1}{2} \times 2 \times 3 = +3\ \text{m}$. From 2 s to 4 s it is $-3\ \text{m}$. So the curve rises to 3 m at 2 s and is back at zero at 4 s.

It is steepest at 0 s and at 4 s, where the ball is fastest, and level for an instant at the top. From 4 s to 6 s it is a flat line at zero.`,
    },
    {
      title: "Mark the reversal and the rest",
      md: md`The ball **reverses** at 2 s. There the velocity–time line crosses the axis and the displacement–time curve is at its peak. The ball is at rest only for that instant.

The ball is **at rest** from 4 s to 6 s. There the velocity–time line stays on the axis and the displacement–time line is flat.`,
    },
    {
      title: "Distance and speed look different",
      md: md`Neither goes below zero. The speed–time graph falls from $3\ \text{m s}^{-1}$ to zero at 2 s, then rises back to $3\ \text{m s}^{-1}$ at 4 s. The distance–time graph keeps rising, to 3 m at 2 s and 6 m at 4 s, then stays flat.`,
    },
  ],
};

/* -------------------------------- Equations -------------------------------- */

const DERIVING_THE_EQUATIONS: LessonBlock = {
  kind: "steps",
  id: "deriving-the-equations",
  title: "Where the equations come from",
  md: md`You may be asked to derive these. Start from the definitions of velocity and acceleration, and assume the acceleration is constant.`,
  write: {
    prompt: md`Start from the definition of acceleration and the definition of average velocity. Derive $v = u + at$ and $s = \tfrac{1}{2}(u + v)t$.

Then remove $t$ from those two, to reach an equation that has only $v$, $u$, $a$ and $s$ in it. Say where your working uses the fact that the acceleration is constant, and what happens when $a = 0$.`,
    check: [
      md`You started from $a = \dfrac{v - u}{t}$ and from average velocity $= \dfrac{s}{t}$, not from one of the four equations.`,
      md`You said the acceleration is constant, and used it: only then is the average velocity halfway between $u$ and $v$.`,
      md`Your last line has no $t$ in it: $v^2 = u^2 + 2as$.`,
      md`You noticed that dividing by $a$ needs $a \neq 0$, and that $a = 0$ gives $v = u$ and $s = ut$.`,
    ],
  },
  steps: [
    {
      title: "Use the definition of acceleration",
      md: md`The velocity goes from $u$ to $v$ in time $t$. The acceleration $a$ is constant, so it equals the average.

$$\begin{aligned} a &= \frac{v - u}{t} \\[4pt] v &= u + at \end{aligned}$$`,
    },
    {
      title: "Use the definition of velocity",
      md: md`Average velocity is $\dfrac{s}{t}$, so $s$ is average velocity times $t$. The velocity changes steadily, so its average is halfway between $u$ and $v$.

$$s = \tfrac{1}{2}(u + v)t$$

This is also the area of the trapezium under a velocity–time graph.`,
    },
    {
      title: "Replace v",
      md: md`Put $v = u + at$ into the second equation.

$$\begin{aligned} s &= \tfrac{1}{2}(u + u + at)t \\ &= ut + \tfrac{1}{2}at^2 \end{aligned}$$`,
    },
    {
      title: "Remove t",
      md: md`Rearrange the first equation to $t = \dfrac{v - u}{a}$ and put it into the second.

$$\begin{aligned} s &= \frac{(u + v)(v - u)}{2a} \\[4pt] v^2 &= u^2 + 2as \end{aligned}$$

Rearranging divides by $a$, so this working needs $a \neq 0$.`,
    },
    {
      title: "When the acceleration is zero",
      md: md`If $a = 0$ the velocity never changes, so $v = u$ and $s = ut$. The fourth equation still holds: it says $v^2 = u^2$.

You can reach it without dividing by $a$. Multiply $v - u = at$ by $v + u = \dfrac{2s}{t}$.

$$\begin{aligned} (v - u)(v + u) &= at \times \frac{2s}{t} \\[4pt] v^2 - u^2 &= 2as \end{aligned}$$`,
    },
  ],
};

/* -------------------------------- Free fall -------------------------------- */

const TOP_OF_THE_FLIGHT: LessonBlock = {
  kind: "trap",
  id: "top-of-the-flight",
  title: "The acceleration isn’t zero at the top",
  md: md`At its highest point the ball’s **velocity** is zero for an instant. Its **acceleration** is still $9.81\ \text{m s}^{-2}$ downwards, because its weight still acts on it.

Just before the top the ball is moving up and slowing down. Just after, it is moving down and speeding up. Both are the same steady change in velocity, and that change doesn’t pause at the top.

A velocity of zero at one instant tells you nothing about the acceleration at that instant. The ball would stay at the top only if its acceleration were zero and stayed zero.`,
};

const MEASURING_G: LessonBlock = {
  kind: "text",
  id: "measuring-g",
  md: md`**Measuring $g$ with a falling ball.** A steel ball is held by an electromagnet above a trapdoor. An electronic timer is wired to both. A fall this short is over too quickly to time well by hand.`,
};

const APPARATUS: LessonBlock = {
  kind: "figure",
  id: "apparatus",
  figure: "free-fall-apparatus",
  caption: md`The apparatus. The dashed line is the path the ball falls along, and $h$ is the height it falls.`,
};

const FINDING_G: LessonBlock = {
  kind: "steps",
  id: "finding-g",
  title: "Method and analysis",
  md: md`You may be asked to describe this experiment in full.`,
  write: {
    prompt: md`Describe how you would use this apparatus to find $g$.

Say what starts the timer and what stops it. Say exactly which distance $h$ is, and why. Say what you repeat, what graph you plot and how you get $g$ from it. Then name one error that would be the same on every drop, and say whether it changes your value of $g$.`,
    check: [
      md`You said what starts the timer and what stops it.`,
      md`$h$ runs from the bottom of the ball to the trapdoor, measured with a vertical rule.`,
      md`You repeated each drop and used the mean time, for at least six heights.`,
      md`You plotted $h$ against $t^2$ and used $g = 2 \times \text{gradient}$.`,
      md`You named an error that repeats on every drop, and said which way it moves $g$, or that it doesn’t.`,
    ],
  },
  steps: [
    {
      title: "Time the fall",
      md: md`Switching off the electromagnet releases the ball and starts the timer. The ball opens the trapdoor, which stops the timer.`,
    },
    {
      title: "Measure",
      md: md`Measure the height $h$ from the bottom of the ball to the trapdoor, because that is how far the ball falls. Use a vertical rule and read it at eye level. Drop the ball several times from the same height and find the mean time $t$.`,
    },
    { title: "Repeat", md: md`Do this for at least six heights, spread as widely as you can.` },
    {
      title: "Plot a straight line",
      md: md`The ball starts from rest, so $h = \tfrac{1}{2}gt^2$. Plot $h$ against $t^2$. The points should lie close to a straight line through the origin. Draw the line of best fit.`,
    },
    { title: "Use the gradient", md: md`The gradient is $\tfrac{1}{2}g$, so $g = 2 \times \text{gradient}$.` },
    {
      title: "Judge an error that repeats",
      md: md`If every height is wrong by the same amount, the whole line moves up or down but its gradient stays the same, so $g$ is unchanged.

An error in every **time** does change $g$. If the magnet lets go late, each time is too long and $g$ comes out too small.`,
    },
  ],
};

/* -------------------------------- Revision 2 ------------------------------- */

const SECTIONS: Record<string, LessonRevisionSection> = {
  "motion-graphs": {
    ...first("motion-graphs"),
    blocks: revise("motion-graphs", [
      { when: withId("reading-velocity-graphs"), to: () => [READING_VELOCITY_GRAPHS] },
      { when: withId("distance-and-speed-graphs"), to: (block) => [block, SKETCH_A_MOTION] },
    ]),
    quick: {
      ...first("motion-graphs").quick,
      points: [
        ...first("motion-graphs").quick.points,
        md`A negative velocity shows which way the object is moving, not which side of the start it is on. Find that from the displacement.`,
        md`**To sketch a motion:** label each axis with its quantity and unit, then mark where the object is at rest and where it reverses.`,
      ],
    },
  },
  equations: {
    ...first("equations"),
    blocks: revise("equations", [{ when: withId("deriving-the-equations"), to: () => [DERIVING_THE_EQUATIONS] }]),
  },
  "free-fall": {
    ...first("free-fall"),
    blocks: revise("free-fall", [
      { when: withId("top-of-the-flight"), to: () => [TOP_OF_THE_FLIGHT] },
      { when: (b) => b.kind === "text" && b.md.startsWith("**Measuring"), to: () => [MEASURING_G] },
      { when: (b) => b.kind === "figure" && b.figure === "free-fall-apparatus", to: () => [APPARATUS] },
      { when: withId("finding-g"), to: () => [FINDING_G] },
    ]),
    quick: {
      ...first("free-fall").quick,
      trap: md`At the top of the flight the velocity is zero for an instant. The acceleration is still $9.81\ \text{m s}^{-2}$ downwards, because the ball’s weight still acts on it.`,
    },
  },
};

export const EQUATIONS_OF_MOTION_2: LessonRevision = {
  ...FIRST,
  revision: 2,
  review: { status: "unverified", note: "Draft. Awaiting a Physics reviewer." },
  opening:
    "A car drives forwards, stops, then starts to reverse. Its velocity–time graph dips below zero. Is the car now getting nearer to where it started, or further from it? Could it end up behind that point?",
  sections: FIRST.sections.map((section) => SECTIONS[section.id] ?? section),
  changes: {
    quantities:
      "The opening question only. A negative velocity can’t say whether the car is getting further from its start, so the question now asks whether it is getting nearer, and whether it could end up behind (audit A18). The blocks and quick revision are unchanged.",
    "motion-graphs":
      "Reading velocity–time graphs now says what a negative velocity does and doesn’t tell you about position, with two positions that share one velocity (A18). New: a motion to sketch on paper, with worked steps and a self-check (A09, point 2.1.2). Two new quick revision statements, on velocity against position and on sketching.",
    equations:
      "The derivation now asks the student to write it before the steps are shown (A09, point 2.1.6). The step that removes t says it divides by a, and a new last step covers a = 0.",
    "free-fall":
      "The highest point: says why the acceleration is still g, and no longer says the ball would hang there (A18). Measuring g: the method is hidden until the student has described it on paper (A09, point 2.1.8). What starts and stops the timer, and where h is measured from, moved out of the text and the caption into the steps.",
  },
};
