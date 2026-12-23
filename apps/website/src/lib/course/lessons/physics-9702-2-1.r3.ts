// 2.1 Equations of motion, revision 3. Written to answer the student
// experience audit of December 2026 (FLOW-01, FLOW-02, FLOW-06, EDU-03).
//
// A draft like the first two: not checked by a Physics reviewer, and shown
// only while the local pilot is on. Revisions 1 and 2 are kept as they were,
// so each section's history can be read and restored.
//
// What it changes is the order, not the physics. Each section is divided into
// parts a student can do and then stop. A part asks before it tells, and the
// question that checks an idea sits where the idea is taught. Every block that
// a question links to keeps its ID and still says what the link promises.
// Nothing here is new teaching except what `changes` lists.

import { EQUATIONS_OF_MOTION_2 as SECOND } from "./physics-9702-2-1.r2";
import type { LessonBlock, LessonRevision, LessonRevisionSection } from "./types";

const md = String.raw;

const second = (id: string): LessonRevisionSection => {
  const section = SECOND.sections.find((s) => s.id === id);
  if (!section) throw new Error(`Revision 2 of 2.1 has no section "${id}"`);
  return section;
};

/** One block of revision 2, unchanged. A block that isn't there is a mistake here, not a quiet gap. */
function kept(section: string, find: string | ((block: LessonBlock) => boolean)): LessonBlock {
  const block = second(section).blocks.find(typeof find === "string" ? (b) => b.id === find : find);
  if (!block) throw new Error(`Revision 2 of "${section}" has no such block: ${typeof find === "string" ? find : "by test"}`);
  return block;
}

const goal = (id: string, title: string, scope: string, done?: string): LessonBlock => ({ kind: "goal", id, title, scope, ...(done && { done }) });

/* ----------------------------- Describing motion ---------------------------- */

const QUANTITIES: LessonBlock[] = [
  goal(
    "path-and-finish",
    "The path and the finish",
    "One walk and one question",
    md`Distance and speed follow the whole path. Displacement and velocity compare the finish with the start, in a stated direction.`,
  ),
  {
    kind: "ask",
    id: "the-walk",
    prompt: md`You walk 12 m forwards, turn round and walk 4 m back. How far have you walked? How far are you from where you started?`,
    answer: md`You have walked $12 + 4 = 16\ \text{m}$. You are $12 - 4 = 8\ \text{m}$ from where you started, on the side you set out towards.

The first is your **distance**. The second is your **displacement**.`,
  },
  kept("quantities", "distance-and-displacement"),
  kept("quantities", (b) => b.kind === "figure" && b.figure === "journey"),
  {
    kind: "formula",
    id: "average-speed-and-velocity",
    tex: md`\begin{aligned} \text{average speed} &= \frac{d}{\Delta t} \\[8pt] \text{average velocity} &= \frac{\Delta s}{\Delta t} \end{aligned}`,
    condition: md`Each gives an average over the time $\Delta t$. Here $d$ is distance, $s$ is displacement and $\Delta$ means “change in”. Speed uses the whole path. Velocity uses only the change in position, so it has a direction.`,
  },
  kept("quantities", "average-velocity"),

  goal(
    "quantities-and-signs",
    "Quantities, units and signs",
    "One table to keep and one warning",
    md`Five quantities, each with a unit. Along a straight line a sign gives the direction of a vector, so choose which way is positive first.`,
  ),
  { ...kept("quantities", (b) => b.kind === "text" && b.md.includes("| Quantity | Definition | Unit |")), id: "quantities-and-units" },
  {
    kind: "formula",
    id: "acceleration-defined",
    tex: md`a = \frac{\Delta v}{\Delta t}`,
    condition: md`This gives the average acceleration over the time $\Delta t$, where $v$ is velocity. It is also the acceleration at every instant only if the acceleration stays constant.`,
  },
  kept("quantities", "negative-acceleration"),
];

/* ------------------------------- Motion graphs ------------------------------ */

const firstGraph = kept("motion-graphs", (b) => b.kind === "motion-graph");
if (firstGraph.kind !== "motion-graph") throw new Error("Revision 2 of motion graphs has no interactive graph");

const TURNING_GRAPH: LessonBlock = {
  ...firstGraph,
  id: "turning-graph",
  prediction: { ...firstGraph.prediction, working: "Where did 9 and 1 come from?" },
};

const AREA_UNDER_VELOCITY: LessonBlock = {
  kind: "text",
  id: "area-under-velocity",
  md: md`On a velocity–time graph, the **area between the line and the time axis** tells you how far the object has moved. Use that on the graph below, where the line ends up under the axis.`,
};

const READING_VELOCITY_GRAPHS: LessonBlock = {
  kind: "text",
  id: "reading-velocity-graphs",
  md: md`On a velocity–time graph, the line’s height tells you which way the object is moving, not where it is. Above the axis it moves forwards. Below the axis it moves backwards, so that area counts as **negative** displacement.

A velocity below zero doesn’t tell you which side of the start the object is on. A car that drives forwards and then reverses is, at first, travelling **back towards** where it started. If it keeps reversing it passes that point. From then on it gets further away again, on the other side.

So one velocity can go with two different positions. Take the car above, 8 m in front of its start when it begins to reverse at a steady $2\ \text{m s}^{-1}$.

| After reversing for | 1 s | 7 s |
|---|---|---|
| Velocity | $-2\ \text{m s}^{-1}$ | $-2\ \text{m s}^{-1}$ |
| Displacement | $+6\ \text{m}$ | $-6\ \text{m}$ |
| The car is | In front of the start, getting nearer | Behind the start, getting further away |

To know where an object is, find its displacement from the area.`,
};

const GRADIENT_AND_AREA: LessonBlock = {
  kind: "text",
  id: "gradient-and-area",
  md: md`Ask two things of any motion graph. What does its **[gradient](glossary:gradient)** tell me? What does the **area between the line and the time axis** tell me?

| Graph | Gradient gives | Area gives |
|---|---|---|
| Displacement–time | Velocity | – |
| Velocity–time | Acceleration | Displacement |
| Acceleration–time | – | Change in velocity |

You have used the area. Now use the gradient of the same line. Its velocity goes from $+6$ to $-2\ \text{m s}^{-1}$ in 4 s.

$$\begin{aligned} a &= \frac{-2 - 6}{4} \\[4pt] &= -2\ \text{m s}^{-2} \end{aligned}$$

The line is straight, so the acceleration is $-2\ \text{m s}^{-2}$ all the way along it. The object slows down, stops for an instant at 3 s and then speeds up backwards, and the gradient never changes.`,
};

const SHAPES_ON_GRAPHS: LessonBlock = {
  kind: "text",
  id: "shapes-on-graphs",
  md: md`The same shape means different things on different graphs.

| Shape | Displacement–time | Velocity–time |
|---|---|---|
| Flat | At rest | Steady velocity, or at rest on the axis |
| Slopes up | Moving forwards | Positive acceleration |
| Slopes down | Moving backwards | Negative acceleration |
| Curve | Velocity is changing | Acceleration is changing |

A steeper line has a bigger gradient. On a velocity–time graph, the steepest part is where the acceleration is greatest.`,
};

const MOTION_GRAPHS: LessonBlock[] = [
  goal(
    "area-and-direction",
    "Area when the direction changes",
    "One graph and one question",
    md`Area above the time axis is displacement forwards. Area below it is displacement backwards. Displacement adds the two with their signs. Distance adds their sizes.`,
  ),
  AREA_UNDER_VELOCITY,
  TURNING_GRAPH,
  kept("motion-graphs", "area-with-signs"),
  kept("motion-graphs", "starting-backwards"),

  goal(
    "velocity-and-position",
    "Moving backwards isn’t being behind",
    "One question and one short table",
    md`The sign of a velocity shows which way an object is moving. Where the object is comes from its displacement.`,
  ),
  {
    kind: "ask",
    id: "reversing-car",
    prompt: md`A car is 8 m in front of where it started. It begins to reverse at a steady $2\ \text{m s}^{-1}$. After 1 s, is it in front of its start or behind it? What about after 7 s?`,
    answer: md`After 1 s it has come back 2 m, so it is 6 m **in front** and getting nearer. After 7 s it has come back 14 m, so it is 6 m **behind** and getting further away.

Its velocity is $-2\ \text{m s}^{-1}$ both times.`,
  },
  READING_VELOCITY_GRAPHS,

  goal(
    "gradient-and-acceleration",
    "What the gradient tells you",
    "One table, one sum and one question",
    md`The gradient of a velocity–time graph is the acceleration. Its sign says which way the velocity is changing, not whether the object is slowing down.`,
  ),
  GRADIENT_AND_AREA,
  SHAPES_ON_GRAPHS,

  goal(
    "one-journey-three-graphs",
    "One journey, drawn three ways",
    "Three graphs, one question and one sketch on paper",
    md`Displacement–time, velocity–time and acceleration–time graphs can all show one journey. Distance–time and speed–time graphs never go below zero.`,
  ),
  kept("motion-graphs", "three-graphs"),
  kept("motion-graphs", "distance-and-speed-graphs"),
  kept("motion-graphs", "sketch-a-motion"),

  goal(
    "curves-and-tangents",
    "Curved lines and tangents",
    "Counting squares, one tangent and one question",
    md`On a curve, the gradient of a tangent gives the value at one instant, and counting squares gives the area.`,
  ),
  kept("motion-graphs", "curved-lines"),
  kept("motion-graphs", "secant-tangent"),
  kept("motion-graphs", "tangents"),
];

/* --------------------------------- Equations -------------------------------- */

const WHEN_THEY_APPLY: LessonBlock = {
  kind: "text",
  id: "when-they-apply",
  md: md`**Check this first.** The equations in this section work only when the acceleration is [constant](glossary:uniform-acceleration) and the motion is along a straight line. Choose which way is positive, and use it for every quantity.

Five quantities describe such a motion: displacement $s$, initial velocity $u$, final velocity $v$, acceleration $a$ and time $t$. Each equation links four of them.`,
};

const CHOOSING_AN_EQUATION: LessonBlock = {
  kind: "text",
  id: "choosing-an-equation",
  md: md`**Choosing one.** List $s$, $u$, $v$, $a$ and $t$. You need three known values to find a fourth. Use the equation that leaves out the quantity you don’t have and don’t want.

| Leaves out | Use |
|---|---|
| $s$ | $v = u + at$ |
| $a$ | $s = \tfrac{1}{2}(u + v)t$ |
| $v$ | $s = ut + \tfrac{1}{2}at^2$ |
| $t$ | $v^2 = u^2 + 2as$ |

All four need constant acceleration in a straight line, with one positive direction for $s$, $u$, $v$ and $a$.`,
};

const EQUATIONS: LessonBlock[] = [
  goal(
    "choose-and-solve",
    "Choose an equation and solve",
    "One braking car and one question",
    md`Constant acceleration, a straight line and one positive direction. Then the quantity you neither have nor want picks the equation.`,
  ),
  WHEN_THEY_APPLY,
  {
    kind: "ask",
    id: "which-is-missing",
    prompt: md`A car travelling at $72\ \text{km h}^{-1}$ brakes with constant acceleration and stops in 40 m. You want its acceleration. Which of $s$, $u$, $v$, $a$ and $t$ do you know? Which one is neither given nor wanted?`,
    answer: md`You know $u$ and $s$, and $v = 0$ because the car stops. You want $a$. The time $t$ is neither given nor wanted, so you need the equation with no $t$ in it.`,
  },
  CHOOSING_AN_EQUATION,
  kept("equations", "converting-units"),

  goal(
    "derive-the-equations",
    "Derive the equations",
    "Paper and pencil useful. One derivation and one question",
    md`All four equations come from the definitions of velocity and acceleration, with the acceleration constant.`,
  ),
  kept("equations", "deriving-the-equations"),
  kept("equations", "area-split"),
  kept("equations", "constant-acceleration"),
];

/* --------------------------------- Free fall -------------------------------- */

const secondFindingG = kept("free-fall", "finding-g");
if (secondFindingG.kind !== "steps" || !secondFindingG.write) throw new Error("Revision 2 of free fall has no method to write first");

const FINDING_G: LessonBlock = {
  ...secondFindingG,
  write: {
    ...secondFindingG.write,
    prompt: md`Describe how you would use this apparatus to find $g$. Take it in three parts.

1. **Timing and height.** Say what starts the timer and what stops it. Say exactly which distance $h$ is, and why.
2. **Readings and graph.** Say what you repeat, what graph you plot and how you get $g$ from it.
3. **An error that repeats.** Name one error that would be the same on every drop, and say whether it changes your value of $g$.`,
  },
};

const FREE_FALL: LessonBlock[] = [
  goal(
    "over-the-top",
    "Up, over the top and back",
    "One prediction, one worked throw and one question",
    md`At the top the velocity is zero for an instant. The acceleration is $9.81\ \text{m s}^{-2}$ downwards all the way up and all the way down.`,
  ),
  { ...kept("free-fall", (b) => b.kind === "text" && b.md.startsWith("In [free fall]")), id: "free-fall-and-g" },
  {
    kind: "ask",
    id: "at-the-top",
    prompt: md`You throw a ball straight up. At the very top it stops for an instant. What are its velocity and its acceleration at that instant? Ignore air resistance.`,
    answer: md`Its velocity is zero. Its acceleration is still $9.81\ \text{m s}^{-2}$ downwards.

Its weight acts on it the whole time, so its velocity keeps changing at the same rate: upwards, through zero, then downwards.`,
  },
  kept("free-fall", "top-of-the-flight"),
  kept("free-fall", "up-and-down"),

  goal(
    "measure-g",
    "Measure g",
    "Paper and pencil useful. One method to write and one question",
    md`Time a falling ball over several heights and plot $h$ against $t^2$. The gradient of the best-fit line is $\tfrac{1}{2}g$.`,
  ),
  kept("free-fall", "measuring-g"),
  kept("free-fall", "apparatus"),
  FINDING_G,
  kept("free-fall", "sample-readings"),
  kept("free-fall", "late-release"),
];

/* ------------------------------ Two directions ------------------------------ */

const PROJECTILES: LessonBlock[] = [
  goal(
    "same-time-to-fall",
    "Sideways speed and the time to fall",
    "One prediction, one worked example and one question",
    md`The vertical motion sets the time in the air. The horizontal velocity only decides how far the object travels in that time.`,
  ),
  {
    kind: "ask",
    id: "which-lands-first",
    prompt: md`Two balls leave the edge of a table at the same moment. One is nudged off and falls almost straight down. The other is rolling fast and flies off sideways. Which hits the floor first? Ignore air resistance.`,
    answer: md`They land together. Both leave with no vertical velocity, and both have the same acceleration downwards over the same height.

Rolling faster only carries the second ball further across the floor.`,
  },
  kept("projectiles", "separate-directions"),
  kept("projectiles", (b) => b.kind === "figure" && b.figure === "projectile"),
  kept("projectiles", "time-to-fall"),
  kept("projectiles", "off-the-table"),

  goal(
    "at-an-angle",
    "Launched at an angle",
    "One diagram, one worked example and one question",
    md`Split the launch velocity into $u\cos\theta$ across and $u\sin\theta$ up. Only the vertical part changes, and only it is zero at the top.`,
  ),
  kept("projectiles", "launched-at-an-angle"),
  kept("projectiles", (b) => b.kind === "figure" && b.figure === "launch"),
  kept("projectiles", "kicked-at-an-angle"),

  goal("before-you-go", "Before you go", "The question this lesson opened with"),
  {
    kind: "ask",
    id: "the-opening-question",
    prompt: md`A car is reversing. Is it necessarily behind where it started?`,
    answer: md`No. Its negative velocity says only that it is moving backwards.

Where it is depends on where it was when it began to reverse, and how far it has come back since. It is behind its start only once its displacement is negative.`,
  },
];

/* -------------------------------- Revision 3 -------------------------------- */

const SECTIONS: Record<string, LessonRevisionSection> = {
  quantities: { ...second("quantities"), blocks: QUANTITIES },
  "motion-graphs": {
    ...second("motion-graphs"),
    blocks: MOTION_GRAPHS,
    quick: {
      ...second("motion-graphs").quick,
      figure: {
        figure: "three-graphs",
        caption: md`One journey, drawn three ways. The gradient of each graph gives the value on the one below it. The shaded area, $16\ \text{m}$, is the final displacement.`,
      },
    },
  },
  equations: {
    ...second("equations"),
    blocks: EQUATIONS,
    quick: {
      ...second("equations").quick,
      // The condition comes first, so it is read before any equation is used.
      points: [
        md`**Condition first:** constant acceleration in a straight line, with one positive direction for everything.`,
        ...second("equations").quick.points.filter((point) => !point.startsWith("**Condition:**")),
      ],
      figure: {
        figure: "area-split",
        caption: md`$s = ut + \tfrac{1}{2}at^2$ as an area under a velocity–time graph: a rectangle, $ut$, and a triangle, $\tfrac{1}{2} \times t \times at$.`,
      },
    },
  },
  "free-fall": { ...second("free-fall"), blocks: FREE_FALL },
  projectiles: {
    ...second("projectiles"),
    blocks: PROJECTILES,
    quick: {
      ...second("projectiles").quick,
      // The condition comes first here too.
      points: [
        md`**Condition first:** air resistance can be ignored.`,
        ...second("projectiles").quick.points.filter((point) => !point.startsWith("This holds only")),
      ],
      figure: {
        figure: "launch",
        caption: md`A ball that lands at the height it was launched from. The sideways arrows are the same length, because that velocity never changes. Only the vertical velocity is zero at the top.`,
      },
    },
  },
};

export const EQUATIONS_OF_MOTION_3: LessonRevision = {
  ...SECOND,
  revision: 3,
  review: { status: "unverified", note: "Draft. Awaiting a Physics reviewer." },
  sections: SECOND.sections.map((section) => SECTIONS[section.id] ?? section),
  changes: {
    quantities:
      "Divided into two parts (FLOW-02). The walk is now asked as a question before the definitions answer it (EDU-03). The three averages are split: speed and velocity sit with the walk, acceleration with the table of quantities. The check on average velocity moves from the end of the section to straight after the worked walk. No definition, number or answer has changed.",
    "motion-graphs":
      "Divided into five parts (FLOW-02). The graph to predict comes first, after one sentence saying that area gives displacement, and offers the sums behind 9 m and 1 m, worked out from the graph (FLOW-01). The robot check moves from after “Starting backwards” to straight after the graph. The table of gradients and areas moves to the part on gradient and gains the gradient of the first graph, −2 m s⁻². The table of shapes is its own block, with one new sentence on steepness. The position example is first asked as a question. Quick revision gains one figure (FLOW-06).",
    equations:
      "Divided into two parts (FLOW-02). The condition comes first. The braking car is asked as a question before the table that chooses an equation, and the four equations are now shown once, in that table, instead of twice (EDU-03). The check “Derive one yourself” moves into the part on deriving. Quick revision puts the condition first and gains one figure (FLOW-06).",
    "free-fall":
      "Divided into two parts (FLOW-02). The highest point is asked as a question before it is explained, and the worked throw follows it (EDU-03). The task to describe the experiment is set out in three numbered parts: timing and height, readings and graph, an error that repeats. Its steps and checklist are unchanged. The check on the highest point follows the worked throw.",
    projectiles:
      "Divided into three parts (FLOW-02). Which ball lands first is asked as a question before the notes answer it, and the time to fall now comes before the worked example that uses components (EDU-03). A last part returns to the question the lesson opened with. Quick revision puts the condition first and gains one figure (FLOW-06).",
  },
};
