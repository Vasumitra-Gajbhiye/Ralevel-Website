// Practice questions for 2.1 Equations of motion, Cambridge 9702, exam years
// 2025–2027. Original questions, not taken from any paper.
//
// Not yet checked by a Physics reviewer, so they are shown only while the
// local pilot is on. Raise a question's `revision` with every change.

import type { MotionChart } from "../chart";
import type { Review } from "../types";
import type { ChoiceQuestion, NumberQuestion, Question, QuestionBank } from "./types";

const md = String.raw;
const COURSE = "cambridge/physics/9702/2025-2027";
const review: Review = { status: "unverified", note: "Draft. Awaiting a Physics reviewer." };

type Shared = "course" | "topicId" | "review" | "marks" | "revision";
const base = { course: COURSE, topicId: "2.1", review, marks: 1, revision: 1 } as const;
const choice = (q: Omit<ChoiceQuestion, "format" | Shared>): ChoiceQuestion => ({ ...base, format: "choice", ...q });
/** A graph on the axes that a question's other graphs share. */
const chartOn = (axes: Omit<MotionChart, "points">) => (...points: [t: number, y: number, gradient?: number][]): MotionChart => ({
  ...axes,
  points: points.map(([t, y, gradient]) => ({ t, y, ...(gradient !== undefined && { gradient }) })),
});
const number = (q: Omit<NumberQuestion, "format" | Shared>): NumberQuestion => ({ ...base, format: "number", ...q });

/* ----------------------------- Describing motion ---------------------------- */

const quantities: Question[] = [
  choice({
    id: "p21-swimmer",
    skill: "distance-displacement",
    points: ["2.1.1"],
    difficulty: 1,
    prompt: md`A swimmer swims one 50 m length of a pool, turns, and swims 20 m back. This takes 50 s altogether.

What is the magnitude of the swimmer’s average velocity?`,
    ordered: true,
    choices: [
      {
        id: "a",
        md: md`$0.40\ \text{m s}^{-1}$`,
        reply: md`This uses only the 20 m swum on the way back. Displacement runs from the start of the whole swim to the end of it: $50 - 20 = 30\ \text{m}$.`,
      },
      { id: "b", md: md`$0.60\ \text{m s}^{-1}$` },
      {
        id: "c",
        md: md`$1.0\ \text{m s}^{-1}$`,
        reply: md`This uses the 50 m length and leaves out the swim back. The swimmer finishes only $50 - 20 = 30\ \text{m}$ from the start.`,
      },
      {
        id: "d",
        md: md`$1.4\ \text{m s}^{-1}$`,
        reply: md`$70 \div 50 = 1.4$ is the average **speed**. It uses the whole distance swum. Velocity uses displacement, which is only 30 m.`,
        misconception: "distance-as-displacement",
      },
    ],
    answer: "b",
    hint: "How far from the starting end is the swimmer when the time stops?",
    right: md`The swimmer finishes $50 - 20 = 30\ \text{m}$ from the start, and $30 \div 50 = 0.60\ \text{m s}^{-1}$.`,
    solution: [
      { title: "Find the displacement", md: md`$50 - 20 = 30\ \text{m}$ from the start.` },
      { title: "Divide by the whole time", md: md`$$\frac{30}{50} = 0.60\ \text{m s}^{-1}$$` },
    ],
    explain: { section: "quantities", block: "average-velocity", title: "A walk that turns back" },
  }),
  number({
    id: "p21-cyclist",
    skill: "distance-displacement",
    points: ["2.1.1"],
    difficulty: 1,
    prompt: md`A cyclist rides 600 m east, then 200 m west. The whole ride takes 80 s. Take east as positive.

What is the cyclist’s average velocity?`,
    answer: { value: 5, unit: "m/s", tolerance: 0.05, md: md`$+5.0\ \text{m s}^{-1}$` },
    units: ["m", "m/s", "m/s2"],
    slips: [
      {
        value: 10,
        reply: md`$800 \div 80 = 10$ is the average **speed**, because 800 m is the whole distance. Riding west takes the cyclist back towards the start, so the displacement is $600 - 200 = 400\ \text{m}$.`,
        misconception: "distance-as-displacement",
      },
      {
        value: 7.5,
        reply: md`This leaves out the 200 m ridden west. The displacement is $600 - 200 = 400\ \text{m}$.`,
      },
      {
        value: -5,
        reply: md`The size is right. The cyclist finishes east of the start, and east is positive, so the velocity is positive.`,
        misconception: "sign-of-direction",
      },
    ],
    otherwise: md`Average velocity is displacement divided by time. The displacement is $600 - 200 = 400\ \text{m}$ east.`,
    hint: "West counts as negative. Where does the cyclist finish, compared with the start?",
    right: md`The displacement is $600 - 200 = +400\ \text{m}$, and $400 \div 80 = +5.0\ \text{m s}^{-1}$.`,
    solution: [
      { title: "Find the displacement", md: md`$600 - 200 = +400\ \text{m}$` },
      { title: "Divide by the time", md: md`$$\frac{+400}{80} = +5.0\ \text{m s}^{-1}$$` },
    ],
    explain: { section: "quantities", block: "average-velocity", title: "A walk that turns back" },
  }),
  number({
    id: "p21-lift",
    skill: "distance-displacement",
    points: ["2.1.1"],
    difficulty: 2,
    prompt: md`A lift goes up 12 m from the ground floor, then straight down 20 m to the basement. This takes 16 s altogether. Take up as positive.

What is the lift’s average velocity?`,
    answer: { value: -0.5, unit: "m/s", tolerance: 0.005, md: md`$-0.50\ \text{m s}^{-1}$` },
    units: ["m", "m/s", "m/s2"],
    slips: [
      {
        value: 0.5,
        reply: md`The size is right, but the lift finishes 8 m **below** where it started. Up is positive, so the velocity is negative.`,
        misconception: "sign-of-direction",
      },
      {
        value: 2,
        reply: md`$32 \div 16 = 2.0$ is the average **speed**, because 32 m is the whole distance. The displacement is $12 - 20 = -8\ \text{m}$.`,
        misconception: "distance-as-displacement",
      },
      {
        value: -1.25,
        reply: md`This uses only the 20 m down. The lift went up 12 m first, so the displacement is $12 - 20 = -8\ \text{m}$.`,
      },
    ],
    otherwise: md`Average velocity is displacement divided by time. With up as positive, the displacement is $12 - 20 = -8\ \text{m}$.`,
    hint: "Is the basement above or below the ground floor? What does that make the sign of the displacement?",
    right: md`The lift finishes 8 m below its start. With up as positive, that is $-8 \div 16 = -0.50\ \text{m s}^{-1}$.`,
    solution: [
      { title: "Find the displacement", md: md`$12 - 20 = -8\ \text{m}$. The lift ends below where it started.` },
      { title: "Divide by the time", md: md`$$\frac{-8}{16} = -0.50\ \text{m s}^{-1}$$` },
    ],
    explain: { section: "quantities", block: "average-velocity", title: "A walk that turns back" },
  }),
  choice({
    id: "p21-fetch",
    skill: "distance-displacement",
    points: ["2.1.1"],
    difficulty: 1,
    prompt: "A dog runs 90 m to fetch a ball, then brings it straight back to where it started. This takes 36 s altogether.\n\nWhat are the dog’s average speed and the size of its average velocity?",
    choices: [
      {
        id: "a",
        md: md`Speed $5.0\ \text{m s}^{-1}$, velocity $5.0\ \text{m s}^{-1}$`,
        reply: "The speed is right. Average velocity uses **displacement**, from start to finish. The dog ends where it started, so that is zero.",
        misconception: "distance-as-displacement",
      },
      {
        id: "b",
        md: md`Speed $0$, velocity $0$`,
        reply: md`The velocity is right. But the dog did run 180 m, and average speed uses that whole **distance**: $180 \div 36 = 5.0\ \text{m s}^{-1}$.`,
        misconception: "distance-as-displacement",
      },
      { id: "c", md: md`Speed $5.0\ \text{m s}^{-1}$, velocity $0$` },
      {
        id: "d",
        md: md`Speed $0$, velocity $5.0\ \text{m s}^{-1}$`,
        reply: "These are the wrong way round. Speed uses the distance run, 180 m. Velocity uses the displacement, which is zero when the dog is back.",
        misconception: "distance-as-displacement",
      },
    ],
    answer: "c",
    hint: "One of these uses the distance run. The other uses how far the dog finishes from its start.",
    right: md`The distance is $90 + 90 = 180\ \text{m}$, so the speed is $180 \div 36 = 5.0\ \text{m s}^{-1}$. The displacement is zero, so the average velocity is zero.`,
    solution: [
      { title: "Average speed", md: md`Total distance ÷ time: $180 \div 36 = 5.0\ \text{m s}^{-1}$` },
      { title: "Average velocity", md: "The dog finishes where it started, so the displacement is 0. Dividing 0 by the time still gives 0." },
    ],
    explain: { section: "quantities", block: "average-velocity", title: "A walk that turns back" },
  }),
  choice({
    id: "p21-train-sign",
    skill: "acceleration-sign",
    points: ["2.1.1"],
    difficulty: 2,
    prompt: md`Forwards is positive. At one moment a train has a velocity of $-12\ \text{m s}^{-1}$ and an acceleration of $-0.5\ \text{m s}^{-2}$.

What is the train doing?`,
    choices: [
      {
        id: "a",
        md: "Moving backwards and slowing down",
        reply: md`The direction is right. But a negative acceleration slows a train only when its velocity is **positive**. Here both are negative, so the velocity goes to $-12.5$, then $-13$: faster backwards.`,
        misconception: "negative-means-slowing",
      },
      {
        id: "b",
        md: "Moving forwards and slowing down",
        reply: md`Forwards is positive, so a velocity of $-12\ \text{m s}^{-1}$ means the train is moving **backwards**. The acceleration points the same way, so it speeds up.`,
      },
      {
        id: "c",
        md: "Moving forwards and speeding up",
        reply: md`The train is speeding up, but forwards is positive, so a velocity of $-12\ \text{m s}^{-1}$ means it is moving **backwards**.`,
      },
      { id: "d", md: "Moving backwards and speeding up" },
    ],
    answer: "d",
    hint: md`Work out the velocity one second later.`,
    right: "Velocity and acceleration are both negative. They point the same way, so the train gets faster while moving backwards.",
    solution: [
      { title: "Read the direction from the velocity", md: "Forwards is positive and the velocity is negative, so the train is moving backwards." },
      {
        title: "Compare the two signs",
        md: md`Each second the velocity changes by $-0.5\ \text{m s}^{-1}$. It goes from $-12$ to $-12.5$ to $-13$, so the speed increases. Matching signs mean speeding up.`,
      },
    ],
    explain: { section: "quantities", block: "negative-acceleration", title: "A negative acceleration isn’t always slowing down" },
  }),
  choice({
    id: "p21-trolley-sign",
    skill: "acceleration-sign",
    points: ["2.1.1"],
    difficulty: 2,
    prompt: "Right is positive. A trolley is moving to the left and slowing down.\n\nWhat are the signs of its velocity and its acceleration?",
    choices: [
      {
        id: "a",
        md: "Velocity negative, acceleration negative",
        reply: "Slowing down doesn’t make an acceleration negative. If both were negative, the trolley would speed up to the left. To slow it, the acceleration must point the other way: right, which is positive.",
        misconception: "negative-means-slowing",
      },
      { id: "b", md: "Velocity negative, acceleration positive" },
      {
        id: "c",
        md: "Velocity positive, acceleration negative",
        reply: "This describes a trolley moving to the **right** and slowing down. This one moves left, so its velocity is negative.",
      },
      {
        id: "d",
        md: "Velocity positive, acceleration positive",
        reply: "This describes a trolley moving to the **right** and speeding up. This one moves left, so its velocity is negative.",
      },
    ],
    answer: "b",
    hint: "Which way must the acceleration point to slow something that is moving left?",
    right: "It moves left, so its velocity is negative. It slows down, so its acceleration points the opposite way, which is positive.",
    solution: [
      { title: "Velocity", md: "The trolley moves left. Right is positive, so the velocity is negative." },
      { title: "Acceleration", md: "It is slowing down, so the acceleration is opposite to the velocity. That is to the right, so it’s positive." },
    ],
    explain: { section: "quantities", block: "negative-acceleration", title: "A negative acceleration isn’t always slowing down" },
  }),
  number({
    id: "p21-skateboarder",
    skill: "acceleration-sign",
    points: ["2.1.1"],
    difficulty: 2,
    prompt: md`A skateboarder rolls up a ramp at $6.0\ \text{m s}^{-1}$. After $4.0\ \text{s}$ they are rolling back down it at $2.0\ \text{m s}^{-1}$. Their acceleration is constant. Take up the ramp as positive.

What is their acceleration?`,
    answer: { value: -2, unit: "m/s2", tolerance: 0.02, md: md`$-2.0\ \text{m s}^{-2}$` },
    units: ["m/s", "m/s2", "m"],
    slips: [
      {
        value: -1,
        reply: md`This uses $+2.0$ for the final velocity. They are rolling back **down**, so it’s $-2.0\ \text{m s}^{-1}$ and the change is $-2.0 - 6.0 = -8.0\ \text{m s}^{-1}$.`,
        misconception: "sign-of-direction",
      },
      {
        value: 2,
        reply: md`The size is right. The velocity goes from $+6.0$ to $-2.0$, so it falls the whole time. That makes the acceleration negative: it points down the ramp.`,
        misconception: "sign-of-direction",
      },
      {
        value: 1,
        reply: md`$(6.0 - 2.0) \div 4.0$ leaves out the directions. Rolling back down is negative, so the change is $-2.0 - 6.0 = -8.0\ \text{m s}^{-1}$.`,
        misconception: "sign-of-direction",
      },
      {
        value: -8,
        reply: md`$-8.0\ \text{m s}^{-1}$ is the change in velocity. Divide it by the 4.0 s it took.`,
      },
    ],
    otherwise: md`Acceleration is the change in velocity divided by the time. Down the ramp is negative, so the change is $-2.0 - 6.0$.`,
    hint: "Give each velocity a sign first. Which one is down the ramp?",
    right: md`The velocity changes by $-2.0 - 6.0 = -8.0\ \text{m s}^{-1}$ in 4.0 s, so $a = -2.0\ \text{m s}^{-2}$. It is negative on the way up and on the way down.`,
    solution: [
      { title: "Give each velocity a sign", md: md`Up the ramp is positive: $u = +6.0\ \text{m s}^{-1}$ and $v = -2.0\ \text{m s}^{-1}$.` },
      { title: "Divide the change by the time", md: md`$$a = \frac{-2.0 - 6.0}{4.0} = -2.0\ \text{m s}^{-2}$$` },
    ],
    explain: { section: "quantities", block: "negative-acceleration", title: "A negative acceleration isn’t always slowing down" },
  }),
  choice({
    id: "p21-cart-readings",
    skill: "acceleration-sign",
    points: ["2.1.1"],
    difficulty: 2,
    prompt: md`Right is positive. A cart’s velocity changes steadily. At 0 s, 1 s, 2 s, 3 s and 4 s it is $+2$, $+1$, $0$, $-1$ and $-2\ \text{m s}^{-1}$.

Which statement about its acceleration is correct?`,
    choices: [
      { id: "a", md: md`It stays at $-1\ \text{m s}^{-2}$ the whole time` },
      {
        id: "b",
        md: "It is negative while the cart slows down, then positive while it speeds up",
        reply: md`The sign of the acceleration doesn’t follow slowing down and speeding up. The velocity falls by $1\ \text{m s}^{-1}$ every second, all the way through, so the acceleration is $-1\ \text{m s}^{-2}$ throughout. After 2 s the cart is going backwards and speeding up, with both signs negative.`,
        misconception: "negative-means-slowing",
      },
      {
        id: "c",
        md: md`It is zero at 2 s, because the cart is at rest then`,
        reply: md`The cart is at rest for only an instant. Its velocity is still changing by $-1\ \text{m s}^{-1}$ every second, so its acceleration is still $-1\ \text{m s}^{-2}$ at 2 s.`,
      },
      {
        id: "d",
        md: "It is positive for the first 2 s, because the velocity is positive",
        reply: "The sign of the velocity shows which way the cart moves. It doesn’t give the sign of the acceleration. The velocity is falling, so the acceleration is negative.",
      },
    ],
    answer: "a",
    hint: "Work out how much the velocity changes in each second. Does that change ever alter?",
    right: md`The velocity falls by $1\ \text{m s}^{-1}$ every second, so $a = -1\ \text{m s}^{-2}$ all the time. It slows down at first, then speeds up backwards, and the acceleration doesn’t change.`,
    solution: [
      { title: "Find the change each second", md: md`$+2 \to +1 \to 0 \to -1 \to -2$ is a change of $-1\ \text{m s}^{-1}$ every second.` },
      {
        title: "Read the acceleration",
        md: md`$a = \Delta v \div \Delta t = -1\ \text{m s}^{-2}$ throughout. Up to 2 s, velocity and acceleration have opposite signs, so the cart slows down. After 2 s they match, so it speeds up backwards.`,
      },
    ],
    explain: { section: "quantities", block: "negative-acceleration", title: "A negative acceleration isn’t always slowing down" },
  }),
];

/* ------------------------------- Motion graphs ------------------------------ */

const signs = { section: "motion-graphs", block: "area-with-signs", title: "Distance or displacement?" } as const;
const gradients = { section: "motion-graphs", block: "gradient-and-area", title: "What the gradient and the area tell you" } as const;
const tangents = { section: "motion-graphs", block: "tangents", title: "Finding the velocity at one instant" } as const;
const reading = { section: "motion-graphs", block: "reading-velocity-graphs", title: "What the line’s height tells you" } as const;

const route = chartOn({ shows: "displacement", time: { max: 10, step: 1 }, values: { min: -8, max: 16, step: 8 } });
const liftAcceleration = chartOn({ shows: "acceleration", time: { max: 10, step: 1 }, values: { min: -4, max: 4, step: 2 } });

const graphs: Question[] = [
  choice({
    id: "p21-robot-route",
    skill: "reading-graphs",
    points: ["2.1.2"],
    difficulty: 2,
    prompt: "A delivery robot drives 8 m forwards in 2 s, waits for 3 s, then drives back to its starting point in 4 s. Each time it moves, its velocity is steady.\n\nWhich displacement–time graph shows this?",
    choices: [
      {
        id: "a",
        md: "Up from 0 to 8 m at 2 s, level at 8 m until 5 s, then up again to 16 m at 9 s",
        chart: route([0, 0], [2, 8], [5, 8], [9, 16]),
        reply: "This line shows the **distance** the robot travels, 16 m in all. Driving back brings it closer to its start, so its displacement must fall from 8 m to 0.",
        misconception: "distance-as-displacement",
      },
      {
        id: "b",
        md: "Up from 0 to 8 m at 2 s, level at 8 m until 5 s, then down to 0 at 9 s",
        chart: route([0, 0], [2, 8], [5, 8], [9, 0]),
      },
      {
        id: "c",
        md: "Up from 0 to 8 m at 2 s, level at 8 m until 5 s, then down past 0 to −8 m at 9 s",
        chart: route([0, 0], [2, 8], [5, 8], [9, -8]),
        reply: "The robot does drive backwards, so the line should slope down. But this line ends at −8 m, which is 8 m **behind** the start. The robot stops when it gets back, at 0.",
      },
      {
        id: "d",
        md: "Up from 0 to 8 m at 2 s, level at 8 m until 5 s, then down to 0 at 7 s and level until 9 s",
        chart: route([0, 0], [2, 8], [5, 8], [7, 0], [9, 0]),
        reply: "This robot gets back in 2 s, from 5 s to 7 s. The question says it takes 4 s, so the line should reach 0 at 9 s. Driving back more slowly makes the slope less steep.",
      },
    ],
    answer: "b",
    hint: "Where is the robot, compared with its start, at 2 s, at 5 s and at 9 s?",
    right: "The line rises to 8 m, stays level while the robot waits, then falls to 0 at 9 s. The way back takes twice as long, so that slope is half as steep.",
    solution: [
      { title: "Moving forwards", md: "In 2 s the displacement rises steadily from 0 to 8 m." },
      { title: "Waiting", md: "The robot stays 8 m from its start, so the line is level from 2 s to 5 s." },
      { title: "Coming back", md: "At 9 s the robot is at its start, so its displacement is 0. The velocity is steady, so the line is straight." },
    ],
    explain: reading,
  }),
  choice({
    id: "p21-lift-acceleration",
    skill: "reading-graphs",
    points: ["2.1.2", "2.1.5"],
    difficulty: 2,
    prompt: "The graph shows the velocity of a lift. Up is positive.\n\nWhich acceleration–time graph matches it?",
    chart: chartOn({ shows: "velocity", time: { max: 10, step: 1 }, values: { min: 0, max: 8, step: 2 } })([0, 0], [2, 6], [6, 6], [9, 0]),
    choices: [
      {
        id: "a",
        md: "Up from 0 to 3 at 2 s, level at 3 until 6 s, then down to 0 at 9 s",
        chart: liftAcceleration([0, 0], [2, 3], [6, 3], [9, 0]),
        reply: "This copies the shape of the velocity graph. The acceleration is that graph’s **gradient**. From 0 s to 2 s the gradient is the same all the way, so the acceleration stays at one value.",
        misconception: "height-for-gradient",
      },
      {
        id: "b",
        md: "Level at 3 until 2 s, 0 until 6 s, then level at 2 until 9 s",
        chart: liftAcceleration([0, 3], [2, 3], [2, 0], [6, 0], [6, 2], [9, 2]),
        reply: md`The first two parts are right. From 6 s to 9 s the velocity falls, so the gradient is negative: $(0 - 6) \div 3 = -2\ \text{m s}^{-2}$.`,
        misconception: "gradient-sign",
      },
      {
        id: "c",
        md: "Level at 3 until 6 s, then level at −2 until 9 s",
        chart: liftAcceleration([0, 3], [6, 3], [6, -2], [9, -2]),
        reply: "From 2 s to 6 s the lift moves at a steady velocity. The velocity isn’t changing, so the acceleration is zero there, not 3.",
      },
      {
        id: "d",
        md: "Level at 3 until 2 s, 0 until 6 s, then level at −2 until 9 s",
        chart: liftAcceleration([0, 3], [2, 3], [2, 0], [6, 0], [6, -2], [9, -2]),
      },
    ],
    answer: "d",
    hint: "Find the gradient of each straight part of the velocity graph. Can a straight line have more than one gradient?",
    right: md`The three gradients are $+3$, $0$ and $-2\ \text{m s}^{-2}$, and each stays the same while its line is straight.`,
    solution: [
      { title: "0 s to 2 s", md: md`$(6 - 0) \div 2 = +3\ \text{m s}^{-2}$` },
      { title: "2 s to 6 s", md: "The line is level, so the acceleration is 0." },
      { title: "6 s to 9 s", md: md`$(0 - 6) \div 3 = -2\ \text{m s}^{-2}$. The velocity is falling, so the acceleration is negative.` },
    ],
    explain: gradients,
  }),
  choice({
    id: "p21-scooter-parts",
    skill: "gradient-acceleration",
    points: ["2.1.5", "2.1.2"],
    difficulty: 1,
    prompt: "The graph shows the velocity of a scooter.\n\nIn which part of the journey is its acceleration greatest?",
    chart: chartOn({ shows: "velocity", time: { max: 10, step: 1 }, values: { min: 0, max: 8, step: 2 } })([0, 0], [3, 3], [4, 6], [7, 6], [10, 0]),
    ordered: true,
    choices: [
      {
        id: "a",
        md: "0 s to 3 s",
        reply: md`The velocity does rise here, but slowly: $3\ \text{m s}^{-1}$ in 3 s is $1\ \text{m s}^{-2}$. Look for the steepest slope up.`,
      },
      { id: "b", md: "3 s to 4 s" },
      {
        id: "c",
        md: "4 s to 7 s",
        reply: "This is where the **velocity** is greatest. The line is level, so the velocity isn’t changing and the acceleration is zero.",
        misconception: "height-for-gradient",
      },
      {
        id: "d",
        md: "7 s to 10 s",
        reply: md`The scooter is slowing down here. The line slopes down, so the acceleration is negative: $-6 \div 3 = -2\ \text{m s}^{-2}$.`,
      },
    ],
    answer: "b",
    hint: "Acceleration is the gradient. Which part climbs most steeply?",
    right: md`The line is steepest from 3 s to 4 s. The velocity rises by $3\ \text{m s}^{-1}$ in 1 s, so the acceleration is $3\ \text{m s}^{-2}$.`,
    solution: [
      { title: "Use the gradient", md: "On a velocity–time graph the gradient is the acceleration." },
      { title: "Compare the four parts", md: md`$1$, $3$, $0$ and $-2\ \text{m s}^{-2}$. The greatest is from 3 s to 4 s, even though it’s the shortest part.` },
    ],
    explain: gradients,
  }),
  number({
    id: "p21-cable-car",
    skill: "signed-area",
    points: ["2.1.3", "2.1.2"],
    difficulty: 3,
    prompt: "The graph shows the velocity of a cable car along a straight cable.\n\nWhat is its displacement after 9 s?",
    chart: chartOn({ shows: "velocity", time: { max: 10, step: 1 }, values: { min: -4, max: 6, step: 2 } })([0, 0], [2, 4], [6, 4], [9, -2]),
    reveal: "area",
    answer: { value: 23, unit: "m", tolerance: 0.05, md: md`$+23\ \text{m}$` },
    units: ["m", "m/s", "m/s2"],
    slips: [
      {
        value: 25,
        reply: md`25 m is the **distance**. In the last second the line is below the axis, so the car moves back 1 m. That area counts as $-1\ \text{m}$.`,
        misconception: "area-below-axis",
      },
      {
        value: 24,
        reply: "24 m is right for the first 8 s. In the last second the line is below the axis, so the car comes back 1 m.",
        misconception: "area-below-axis",
      },
      {
        value: -2,
        reply: md`$-2$ is the **velocity** at 9 s, the height of the line there. Displacement is the area between the line and the time axis.`,
        misconception: "height-as-position",
      },
      {
        value: 36,
        reply: md`$4 \times 9$ treats the car as moving at $4\ \text{m s}^{-1}$ all the way. It does that only from 2 s to 6 s.`,
      },
    ],
    otherwise: "Split the area into a triangle, a rectangle and a triangle above the axis, then a small triangle below it.",
    hint: "Split the shape at 2 s, at 6 s and where the line crosses the axis.",
    right: md`It moves 24 m forwards by 8 s, then 1 m back: $24 - 1 = 23\ \text{m}$.`,
    solution: [
      {
        title: "Above the axis",
        md: md`$\tfrac{1}{2} \times 2 \times 4 = 4\ \text{m}$, then $4 \times 4 = 16\ \text{m}$, then $\tfrac{1}{2} \times 2 \times 4 = 4\ \text{m}$. Together that is $24\ \text{m}$.`,
      },
      { title: "Below the axis", md: md`From 8 s to 9 s: $\tfrac{1}{2} \times 1 \times (-2) = -1\ \text{m}$` },
      { title: "Add them with their signs", md: md`$24 - 1 = 23\ \text{m}$` },
    ],
    explain: signs,
  }),
  choice({
    id: "p21-tangent-cyclist",
    skill: "tangent",
    points: ["2.1.4"],
    difficulty: 2,
    prompt: "The graph shows the displacement of a cyclist. The dashed line is the tangent to the curve at 2 s.\n\nWhat is the cyclist’s velocity at 2 s?",
    chart: {
      ...chartOn({ shows: "displacement", time: { max: 5, step: 1 }, values: { min: 0, max: 12, step: 2 } })([0, 0, 1], [4, 12, 5]),
      tangent: { at: 2, from: 1, to: 4 },
    },
    reveal: "gradient",
    ordered: true,
    choices: [
      {
        id: "a",
        md: md`$2.0\ \text{m s}^{-1}$`,
        reply: md`$4 \div 2$ is the **average** velocity over the first 2 s. The cyclist is speeding up, so at 2 s they are moving faster than that. Use the gradient of the tangent.`,
        misconception: "average-for-instant",
      },
      {
        id: "b",
        md: md`$2.5\ \text{m s}^{-1}$`,
        reply: md`$10 \div 4$ uses only one end of the tangent. It doesn’t pass through the origin, so use the **change** between two points: $(10 - 1) \div (4 - 1)$.`,
        misconception: "one-point-gradient",
      },
      { id: "c", md: md`$3.0\ \text{m s}^{-1}$` },
      {
        id: "d",
        md: md`$4.0\ \text{m s}^{-1}$`,
        reply: "4 m is the height of the curve at 2 s, which is the cyclist’s displacement. The velocity is how steep the curve is there: the tangent’s gradient.",
        misconception: "height-for-gradient",
      },
    ],
    answer: "c",
    hint: "Read the two marked points on the dashed line. How far up and how far across is it from one to the other?",
    right: md`The tangent passes through $(1, 1)$ and $(4, 10)$. Its gradient is $(10 - 1) \div (4 - 1) = 3.0\ \text{m s}^{-1}$.`,
    solution: [
      { title: "Read two points on the tangent", md: md`$(1\ \text{s}, 1\ \text{m})$ and $(4\ \text{s}, 10\ \text{m})$. They are far apart, which keeps reading errors small.` },
      { title: "Find its gradient", md: md`$$\frac{10 - 1}{4 - 1} = 3.0\ \text{m s}^{-1}$$` },
    ],
    explain: tangents,
  }),
  choice({
    id: "p21-robot",
    skill: "signed-area",
    points: ["2.1.3", "2.1.2"],
    difficulty: 2,
    prompt: "The graph shows the velocity of a robot moving along a straight track.\n\nWhat is its displacement after 6 s?",
    graph: { start: 4, end: -2, duration: 6 },
    reveal: "area",
    ordered: true,
    choices: [
      {
        id: "a",
        md: md`$-1\ \text{m}$`,
        reply: md`$-1$ is the **gradient**, $(-2 - 4) \div 6$. That is the acceleration in $\text{m s}^{-2}$. Displacement is the area between the line and the time axis.`,
        misconception: "gradient-for-area",
      },
      { id: "b", md: md`$6\ \text{m}$` },
      {
        id: "c",
        md: md`$8\ \text{m}$`,
        reply: md`8 m is right for the first 4 s. In the last 2 s the line is below the axis, so the robot comes back 2 m.`,
        misconception: "area-below-axis",
      },
      {
        id: "d",
        md: md`$10\ \text{m}$`,
        reply: md`10 m is the **distance**. It adds the two areas as if both were forwards. In the last 2 s the robot moves backwards, so that area counts as $-2\ \text{m}$.`,
        misconception: "area-below-axis",
      },
    ],
    answer: "b",
    hint: "Split the area where the line crosses the time axis. Which way is the robot moving in each part?",
    right: "The robot goes 8 m forwards in 4 s, then 2 m back.",
    solution: [
      { title: "Find where it turns round", md: md`The line crosses the time axis at 4 s.` },
      {
        title: "Find each area",
        md: md`Above the axis: $\tfrac{1}{2} \times 4 \times 4 = +8\ \text{m}$

Below the axis: $\tfrac{1}{2} \times 2 \times (-2) = -2\ \text{m}$`,
      },
      { title: "Add them with their signs", md: md`$8 - 2 = 6\ \text{m}$` },
    ],
    explain: signs,
  }),
  number({
    id: "p21-drone",
    skill: "signed-area",
    points: ["2.1.3", "2.1.2"],
    difficulty: 2,
    prompt: "The graph shows the velocity of a drone flying along a straight line.\n\nWhat is its displacement after 6 s?",
    graph: { start: -4, end: 2, duration: 6 },
    reveal: "area",
    answer: { value: -6, unit: "m", tolerance: 0.05, md: md`$-6\ \text{m}$` },
    units: ["m", "m/s", "m/s2"],
    slips: [
      {
        value: 6,
        reply: md`The size is right. The drone goes back 8 m and returns only 2 m, so it ends **behind** its start. The displacement is negative.`,
        misconception: "area-below-axis",
      },
      {
        value: 10,
        reply: md`10 m is the **distance**. It adds both areas as if they were in the same direction. The area below the axis counts as $-8\ \text{m}$.`,
        misconception: "area-below-axis",
      },
      {
        value: -8,
        reply: md`That is right for the first 4 s. In the last 2 s the line is above the axis, so the drone moves 2 m forwards.`,
      },
      {
        value: 1,
        reply: md`1 is the **gradient**, $(2 - (-4)) \div 6$. That is the acceleration in $\text{m s}^{-2}$. Displacement is the area between the line and the time axis.`,
        misconception: "gradient-for-area",
      },
    ],
    otherwise: md`Displacement is the area above the axis minus the area below it. The line is below the axis for 4 s, which gives $-8\ \text{m}$, and above it for 2 s, which gives $+2\ \text{m}$.`,
    hint: "The line crosses the time axis at 4 s. Find the area on each side, with its sign.",
    right: md`It flies 8 m backwards, then 2 m forwards: $-8 + 2 = -6\ \text{m}$.`,
    solution: [
      {
        title: "Find each area",
        md: md`Below the axis: $\tfrac{1}{2} \times 4 \times (-4) = -8\ \text{m}$

Above the axis: $\tfrac{1}{2} \times 2 \times 2 = +2\ \text{m}$`,
      },
      { title: "Add them with their signs", md: md`$-8 + 2 = -6\ \text{m}$. The drone ends 6 m behind its start.` },
    ],
    explain: signs,
  }),
  // Kept back for a later day (Phase 7.5.3). It replaced p21-drone there, which is the lesson's own
  // question mirrored. This one needs the areas, then reasoning about a flat part below the axis.
  choice({
    id: "p21-shuttle",
    skill: "signed-area",
    points: ["2.1.3", "2.1.2"],
    difficulty: 3,
    prompt: "The graph shows the velocity of a shuttle on a straight track.\n\nWhich statement about the shuttle from 6 s to 9 s is correct?",
    chart: chartOn({ shows: "velocity", time: { max: 10, step: 1 }, values: { min: -6, max: 6, step: 2 } })([0, 4], [2, 4], [6, -4], [9, -4]),
    choices: [
      {
        id: "a",
        md: "It is at rest, because the line is flat",
        reply: md`A flat line means at rest on a displacement–time graph. On this graph it means at rest only if it lies on the axis. Here it is flat at $-4\ \text{m s}^{-1}$, so the shuttle moves backwards at a steady $4\ \text{m s}^{-1}$.`,
        misconception: "height-as-position",
      },
      {
        id: "b",
        md: "It moves backwards at a steady speed, and gets further from its start the whole time",
        reply: md`It does move backwards at a steady speed. But at 6 s it is still 8 m **in front of** its start, so at first it is getting nearer. A negative velocity shows which way it moves, not which side of the start it is on.`,
        misconception: "height-as-position",
      },
      { id: "c", md: "It moves backwards at a steady speed, and passes its starting point at 8 s" },
      {
        id: "d",
        md: "It slows down, because its velocity is negative",
        reply: md`A negative velocity shows direction. It doesn’t mean slowing down. The line is flat, so the velocity isn’t changing at all.`,
        misconception: "sign-of-direction",
      },
    ],
    answer: "c",
    hint: "Use the areas to find where the shuttle is at 6 s. Then ask what a steady velocity below the axis does to that each second.",
    right: md`At 6 s the shuttle is 8 m in front of its start. Moving back at $4\ \text{m s}^{-1}$, it reaches its start 2 s later and carries on past it.`,
    solution: [
      {
        title: "Find where it is at 6 s",
        md: md`Above the axis: $2 \times 4 = 8\ \text{m}$, then $\tfrac{1}{2} \times 2 \times 4 = 4\ \text{m}$

Below the axis, from 4 s to 6 s: $\tfrac{1}{2} \times 2 \times (-4) = -4\ \text{m}$

Displacement at 6 s: $8 + 4 - 4 = +8\ \text{m}$`,
      },
      {
        title: "Read the flat part",
        md: md`From 6 s the line is flat at $-4\ \text{m s}^{-1}$, below the axis. The shuttle moves backwards at a steady speed. It isn’t at rest, and it isn’t slowing down.`,
      },
      {
        title: "Follow the displacement",
        md: md`It changes by $-4\ \text{m}$ each second: $+8\ \text{m}$ at 6 s, $+4\ \text{m}$ at 7 s, zero at 8 s and $-4\ \text{m}$ at 9 s. So it passes its start at 8 s and ends behind it.`,
      },
    ],
    explain: signs,
  }),
  number({
    id: "p21-ball-slope",
    skill: "signed-area",
    points: ["2.1.3", "2.1.2"],
    difficulty: 2,
    prompt: "A ball rolls up a slope and back down. The graph shows its velocity along the slope.\n\nWhat total **distance** does it roll in 6 s?",
    graph: { start: 6, end: -3, duration: 6 },
    reveal: "area",
    answer: { value: 15, unit: "m", tolerance: 0.05, md: md`$15\ \text{m}$` },
    units: ["m", "m/s", "m/s2"],
    slips: [
      {
        value: 9,
        reply: md`$12 - 3 = 9\ \text{m}$ is the **displacement**. Distance counts every metre, whichever way the ball rolls, so add the sizes: $12 + 3$.`,
        misconception: "distance-as-displacement",
      },
      {
        value: 12,
        reply: "12 m is the distance up the slope. The ball also rolls 3 m back down in the last 2 s, and that counts towards the distance.",
      },
      {
        value: -1.5,
        reply: md`$-1.5$ is the **gradient**, which is the acceleration in $\text{m s}^{-2}$. Distance comes from the area between the line and the time axis.`,
        misconception: "gradient-for-area",
      },
    ],
    otherwise: "Distance is the total size of the areas. There is 12 m above the axis and 3 m below it.",
    hint: "The question asks for distance, not displacement. Does rolling back down take any distance away?",
    right: "It rolls 12 m up and 3 m back down. Distance adds the sizes of both areas.",
    solution: [
      {
        title: "Find each area",
        md: md`Up the slope: $\tfrac{1}{2} \times 4 \times 6 = 12\ \text{m}$

Back down: $\tfrac{1}{2} \times 2 \times 3 = 3\ \text{m}$`,
      },
      { title: "Add the sizes", md: md`$12 + 3 = 15\ \text{m}$` },
    ],
    explain: signs,
  }),
  choice({
    id: "p21-furthest",
    skill: "reading-graphs",
    points: ["2.1.2", "2.1.3"],
    difficulty: 2,
    prompt: "The graph shows the velocity of a toy car on a straight track.\n\nAt what time is the car furthest from where it started?",
    graph: { start: 6, end: -6, duration: 6 },
    reveal: "area",
    ordered: true,
    choices: [
      {
        id: "a",
        md: "0 s",
        reply: "The line is highest at 0 s, so that is when the car is **fastest** forwards. The height of this graph is velocity, not position. At 0 s the car hasn’t moved yet.",
        misconception: "height-as-position",
      },
      {
        id: "b",
        md: "1.5 s",
        reply: "At 1.5 s the line is still above the axis, so the car is still moving away from the start.",
      },
      { id: "c", md: "3 s" },
      {
        id: "d",
        md: "6 s",
        reply: "From 3 s the line is below the axis, so the car is on its way back. By 6 s the two areas cancel and it is back where it started.",
        misconception: "area-below-axis",
      },
    ],
    answer: "c",
    hint: "When does the car stop moving away and start coming back?",
    right: "The car moves away until its velocity reaches zero at 3 s. After that its velocity is negative, so it is coming back.",
    solution: [
      { title: "Read the direction", md: "From 0 s to 3 s the velocity is positive, so the car moves away. From 3 s to 6 s it is negative, so the car comes back." },
      { title: "Find the turning point", md: "It is furthest away at the moment it turns round, when its velocity is zero. That is at 3 s." },
    ],
    explain: reading,
  }),
  choice({
    id: "p21-flat-line",
    skill: "reading-graphs",
    points: ["2.1.2"],
    difficulty: 1,
    prompt: md`On a velocity–time graph, a cyclist’s motion is a horizontal line at $+5\ \text{m s}^{-1}$.

What does the cyclist’s displacement–time graph look like?`,
    choices: [
      { id: "a", md: "A straight line sloping up" },
      {
        id: "b",
        md: "A horizontal line",
        reply: md`On a displacement–time graph a horizontal line means the cyclist is **at rest**. This cyclist gains 5 m every second, so the line must slope up.`,
        misconception: "height-as-position",
      },
      {
        id: "c",
        md: "A curve that gets steeper",
        reply: "A steeper and steeper curve means the velocity is increasing. Here the velocity stays the same, so the gradient of the displacement–time graph stays the same.",
      },
      {
        id: "d",
        md: "A straight line sloping down",
        reply: "Sloping down means the displacement is falling, so the velocity would be negative. This velocity is positive.",
      },
    ],
    answer: "a",
    hint: "How much further does the cyclist get in each second?",
    right: "The cyclist gains the same 5 m every second. That is a steady upward gradient.",
    solution: [
      { title: "Use the gradient", md: "The gradient of a displacement–time graph is the velocity." },
      { title: "Compare", md: md`The velocity is constant and positive, so the gradient is too: a straight line sloping up at 5 m for each second.` },
    ],
    explain: reading,
  }),
  number({
    id: "p21-sledge",
    skill: "gradient-acceleration",
    points: ["2.1.5", "2.1.2"],
    difficulty: 1,
    prompt: "The graph shows the velocity of a sledge.\n\nWhat is its acceleration?",
    graph: { start: 5, end: -1, duration: 4 },
    reveal: "gradient",
    answer: { value: -1.5, unit: "m/s2", tolerance: 0.02, md: md`$-1.5\ \text{m s}^{-2}$` },
    units: ["m", "m/s", "m/s2"],
    slips: [
      {
        value: 1.5,
        reply: "The size is right. The line slopes down, so the velocity is decreasing and the acceleration is negative.",
        misconception: "gradient-sign",
      },
      {
        value: 8,
        reply: md`8 is the signed **area**, which is the displacement in metres. Acceleration is the gradient: change in velocity divided by time.`,
        misconception: "area-for-gradient",
      },
      {
        value: -1,
        reply: md`From $5$ to $-1$ is a change of $-6\ \text{m s}^{-1}$, not $-4$. Going past zero adds to the change.`,
        misconception: "change-across-zero",
      },
      {
        value: -6,
        reply: md`$-6\ \text{m s}^{-1}$ is the change in velocity. Divide it by the 4 s it takes.`,
      },
    ],
    otherwise: md`Acceleration is the gradient. The velocity changes by $-1 - 5 = -6\ \text{m s}^{-1}$ in 4 s.`,
    hint: "Work out the final velocity minus the starting velocity, and keep the signs.",
    right: md`The gradient is $(-1 - 5) \div 4 = -1.5\ \text{m s}^{-2}$.`,
    solution: [
      { title: "Find the change in velocity", md: md`$-1 - 5 = -6\ \text{m s}^{-1}$` },
      { title: "Divide by the time", md: md`$$\frac{-6}{4} = -1.5\ \text{m s}^{-2}$$` },
    ],
    explain: gradients,
  }),
  choice({
    id: "p21-boat",
    skill: "gradient-acceleration",
    points: ["2.1.5", "2.1.2"],
    difficulty: 2,
    prompt: "The graph shows the velocity of a boat.\n\nWhat is its acceleration?",
    graph: { start: -6, end: 2, duration: 4 },
    reveal: "gradient",
    ordered: true,
    choices: [
      {
        id: "a",
        md: md`$-8.0\ \text{m s}^{-2}$`,
        reply: md`$-8$ is the signed **area**, which is the displacement in metres. Acceleration is the gradient: change in velocity divided by time.`,
        misconception: "area-for-gradient",
      },
      {
        id: "b",
        md: md`$-2.0\ \text{m s}^{-2}$`,
        reply: "The size is right. The line slopes **up**, so the acceleration is positive, even while the velocity is negative.",
        misconception: "gradient-sign",
      },
      {
        id: "c",
        md: md`$+1.0\ \text{m s}^{-2}$`,
        reply: md`From $-6$ to $2$ is a change of $+8\ \text{m s}^{-1}$, not 4. Subtracting a negative number adds: $2 - (-6) = 8$.`,
        misconception: "change-across-zero",
      },
      { id: "d", md: md`$+2.0\ \text{m s}^{-2}$` },
    ],
    answer: "d",
    hint: "The gradient is the final velocity minus the starting velocity, divided by the time. Keep the minus signs.",
    right: md`The gradient is $(2 - (-6)) \div 4 = +2.0\ \text{m s}^{-2}$.`,
    solution: [
      { title: "Find the change in velocity", md: md`$2 - (-6) = +8\ \text{m s}^{-1}$` },
      { title: "Divide by the time", md: md`$$\frac{+8}{4} = +2.0\ \text{m s}^{-2}$$` },
    ],
    explain: gradients,
  }),
  number({
    id: "p21-tangent-car",
    skill: "tangent",
    points: ["2.1.4"],
    difficulty: 2,
    prompt: "A car pulls away from rest. The graph shows its displacement. The dashed line is the tangent to the curve at 4.0 s.\n\nWhat is the car’s velocity at 4.0 s?",
    chart: {
      ...chartOn({ shows: "displacement", time: { max: 6, step: 1 }, values: { min: 0, max: 40, step: 8 } })([0, 0, 0], [6, 36, 12]),
      tangent: { at: 4, from: 2, to: 6 },
    },
    reveal: "gradient",
    answer: { value: 8, unit: "m/s", tolerance: 0.05, md: md`$8.0\ \text{m s}^{-1}$` },
    units: ["m", "m/s", "m/s2"],
    slips: [
      {
        value: 4,
        reply: md`$16 \div 4.0 = 4.0$ is the **average** velocity over the first 4 s. The car is speeding up, so at 4.0 s it is moving faster than that. Use the gradient of the tangent.`,
        misconception: "average-for-instant",
      },
      {
        value: 32 / 6,
        tolerance: 0.05,
        reply: md`$32 \div 6.0$ would be right only if the tangent passed through the origin. It starts at $(2.0\ \text{s}, 0)$, so use the **change** in each value: $32 \div (6.0 - 2.0)$.`,
        misconception: "one-point-gradient",
      },
    ],
    otherwise: md`The velocity at one instant is the gradient of the tangent there: $(32 - 0) \div (6.0 - 2.0)$.`,
    hint: "The curve gets steeper all the time. Which line has the same steepness as the curve at 4.0 s?",
    right: md`The tangent’s gradient is $(32 - 0) \div (6.0 - 2.0) = 8.0\ \text{m s}^{-1}$.`,
    solution: [
      { title: "Choose the tangent", md: "Its gradient gives the velocity at 4.0 s. A line from the origin to the curve would give the average instead." },
      { title: "Use two points on the tangent", md: md`$$\frac{32 - 0}{6.0 - 2.0} = 8.0\ \text{m s}^{-1}$$` },
    ],
    explain: tangents,
  }),
  choice({
    id: "p21-tangent-skater",
    skill: "tangent",
    points: ["2.1.4"],
    difficulty: 2,
    prompt: "A skater is slowing down. The graph shows their displacement. The dashed line is the tangent to the curve at 2.0 s.\n\nWhat is the skater’s velocity at 2.0 s?",
    chart: {
      ...chartOn({ shows: "displacement", time: { max: 5, step: 1 }, values: { min: 0, max: 32, step: 8 } })([0, 0, 10], [4, 24, 2]),
      tangent: { at: 2, from: 0, to: 4 },
    },
    reveal: "gradient",
    ordered: true,
    choices: [
      {
        id: "a",
        md: md`$4.0\ \text{m s}^{-1}$`,
        reply: "4 is where the tangent meets the displacement axis, in metres. The velocity is the tangent’s **gradient**.",
      },
      { id: "b", md: md`$6.0\ \text{m s}^{-1}$` },
      {
        id: "c",
        md: md`$7.0\ \text{m s}^{-1}$`,
        reply: md`$28 \div 4.0$ would be right only if the tangent passed through the origin. It starts at $(0, 4\ \text{m})$, so use the **change** in displacement: $28 - 4$.`,
        misconception: "one-point-gradient",
      },
      {
        id: "d",
        md: md`$8.0\ \text{m s}^{-1}$`,
        reply: md`$16 \div 2.0$ is the **average** velocity over the first 2 s. The skater is slowing down, so at 2.0 s they are moving slower than that.`,
        misconception: "average-for-instant",
      },
    ],
    answer: "b",
    hint: "Use two points on the tangent, not on the curve.",
    right: md`The tangent’s gradient is $(28 - 4) \div (4.0 - 0) = 6.0\ \text{m s}^{-1}$.`,
    solution: [
      { title: "Choose the tangent", md: "The velocity at one instant is the gradient of the tangent at that time." },
      { title: "Use two points on it", md: md`$$\frac{28 - 4}{4.0 - 0} = 6.0\ \text{m s}^{-1}$$` },
    ],
    explain: tangents,
  }),
  choice({
    id: "p21-model-train",
    skill: "reading-graphs",
    points: ["2.1.2", "2.1.3"],
    difficulty: 2,
    prompt: "The graph shows the velocity of a tram on a straight track.\n\nWhich statement about the tram at 10 s is correct?",
    chart: chartOn({ shows: "velocity", time: { max: 10, step: 1 }, values: { min: -2, max: 8, step: 2 } })([0, 0], [3, 6], [7, 6], [10, 0]),
    choices: [
      {
        id: "a",
        md: "It has stopped, and it is back at its starting point",
        reply: "The line is back on the time axis, so the **velocity** is zero. That doesn’t put the tram back at its start. The line never went below the axis, so the tram never moved backwards.",
        misconception: "height-as-position",
      },
      {
        id: "b",
        md: "It is moving backwards, because the line has been falling",
        reply: "A falling line means the tram is slowing down. It would be moving backwards only if the line went below the time axis, and here the velocity is never negative.",
      },
      { id: "c", md: "It has stopped, and it is further from its start than at any earlier time" },
      {
        id: "d",
        md: "It has stopped, but it is nearer its start than it was at 7 s",
        reply: "This reads the falling line as the tram coming back. The height of the line is velocity, not position. From 7 s to 10 s the velocity is still positive, so the tram is still moving away from the start, only more slowly.",
        misconception: "height-as-position",
      },
    ],
    answer: "c",
    hint: "Is the line ever below the time axis? What does that say about the direction the tram moves?",
    right: "The velocity is positive until 10 s, so the tram keeps moving away from its start. It stops at 10 s, which is the furthest it has been.",
    solution: [
      { title: "Read the direction", md: "The line is above the axis from 0 s to 10 s, so the tram never moves backwards." },
      {
        title: "Read the end of the graph",
        md: md`At 10 s the line reaches zero, so the tram has stopped. Its displacement is the area, $\tfrac{1}{2}(10 + 4) \times 6 = 42\ \text{m}$. That is more than at any earlier time, because the area only ever grew.`,
      },
    ],
    explain: reading,
  }),
  number({
    id: "p21-lorry",
    skill: "gradient-acceleration",
    points: ["2.1.5", "2.1.2"],
    difficulty: 2,
    prompt: md`A lorry’s velocity is plotted against time. One straight part of the graph passes through $(2.0\ \text{s}, +3.0\ \text{m s}^{-1})$ and $(6.0\ \text{s}, -5.0\ \text{m s}^{-1})$.

What is the lorry’s acceleration during this part?`,
    answer: { value: -2, unit: "m/s2", tolerance: 0.02, md: md`$-2.0\ \text{m s}^{-2}$` },
    units: ["m", "m/s", "m/s2"],
    slips: [
      {
        value: 2,
        reply: "The size is right. The velocity falls from $+3.0$ to $-5.0$, so the line slopes down and the acceleration is negative.",
        misconception: "gradient-sign",
      },
      {
        value: -0.5,
        reply: md`From $+3.0$ to $-5.0$ is a change of $-8.0\ \text{m s}^{-1}$, not $-2.0$. Going past zero adds to the change: $-5.0 - 3.0 = -8.0$.`,
        misconception: "change-across-zero",
      },
      {
        value: -4,
        reply: md`$-4$ is the signed **area** under the line between 2.0 s and 6.0 s, which is a displacement in metres. Acceleration is the gradient: change in velocity divided by time.`,
        misconception: "area-for-gradient",
      },
      {
        value: -8 / 6,
        reply: md`This divides by 6.0 s, the time at the end. The change in velocity happens between 2.0 s and 6.0 s, which is $6.0 - 2.0 = 4.0\ \text{s}$.`,
        misconception: "one-point-gradient",
      },
      {
        value: -8,
        reply: md`$-8.0\ \text{m s}^{-1}$ is the change in velocity. Divide it by the time it takes, 4.0 s.`,
      },
    ],
    otherwise: md`Acceleration is the gradient. The velocity changes by $-5.0 - 3.0 = -8.0\ \text{m s}^{-1}$ in $6.0 - 2.0 = 4.0\ \text{s}$.`,
    hint: "Subtract the first velocity from the second, keeping the signs. Then divide by the time between the two points.",
    right: md`The gradient is $(-5.0 - 3.0) \div (6.0 - 2.0) = -2.0\ \text{m s}^{-2}$.`,
    solution: [
      { title: "Find the change in velocity", md: md`$-5.0 - 3.0 = -8.0\ \text{m s}^{-1}$` },
      { title: "Find the time it takes", md: md`$6.0 - 2.0 = 4.0\ \text{s}$` },
      { title: "Divide", md: md`$$\frac{-8.0}{4.0} = -2.0\ \text{m s}^{-2}$$` },
    ],
    explain: gradients,
  }),
  number({
    id: "p21-ramp-trolley",
    skill: "tangent",
    points: ["2.1.4"],
    difficulty: 3,
    prompt: "A trolley rolls backwards along a straight track. Forwards is positive. The graph shows its displacement, and the dashed line is the tangent to the curve at 2.0 s.\n\nWhat is the trolley’s velocity at 2.0 s?",
    chart: {
      ...chartOn({ shows: "displacement", time: { max: 4, step: 1 }, values: { min: -16, max: 4, step: 4 } })([0, 0, -2], [3, -15, -8]),
      tangent: { at: 2, from: 0, to: 3 },
    },
    reveal: "gradient",
    answer: { value: -6, unit: "m/s", tolerance: 0.05, md: md`$-6.0\ \text{m s}^{-1}$` },
    units: ["m", "m/s", "m/s2"],
    slips: [
      {
        value: -4,
        reply: md`$-8.0 \div 2.0 = -4.0$ is the **average** velocity over the first 2.0 s. The trolley is speeding up backwards, so at 2.0 s it is moving faster than that. Use the gradient of the tangent.`,
        misconception: "average-for-instant",
      },
      {
        value: -14 / 3,
        tolerance: 0.05,
        reply: md`$-14 \div 3.0$ would be right only if the tangent passed through the origin. It starts at $(0, +4\ \text{m})$, so use the **change** in each value: $(-14 - 4) \div (3.0 - 0)$.`,
        misconception: "one-point-gradient",
      },
      {
        value: 6,
        reply: "The size is right. The tangent slopes down, so the displacement is falling and the trolley is moving backwards. Forwards is positive, so the velocity is negative.",
        misconception: "gradient-sign",
      },
      {
        value: 4,
        reply: "$+4$ is where the tangent meets the displacement axis, in metres. The velocity is the tangent’s **gradient**.",
      },
    ],
    otherwise: md`The velocity at one instant is the gradient of the tangent there: $(-14 - 4) \div (3.0 - 0)$.`,
    hint: "Use the two points on the tangent, and keep their signs. Which way does the tangent slope?",
    right: md`The tangent’s gradient is $(-14 - 4) \div (3.0 - 0) = -6.0\ \text{m s}^{-1}$. The minus sign shows it is moving backwards.`,
    solution: [
      { title: "Choose the tangent", md: "Its gradient gives the velocity at 2.0 s. The line from the origin to the curve would give the average instead." },
      { title: "Use two points on the tangent", md: md`$$\frac{-14 - 4}{3.0 - 0} = -6.0\ \text{m s}^{-1}$$` },
    ],
    explain: tangents,
  }),
];

/* --------------------------------- Equations -------------------------------- */

const choosing = { section: "equations", block: "choosing-an-equation", title: "Choosing an equation" } as const;
const deriving = { section: "equations", block: "deriving-the-equations", title: "Where the equations come from" } as const;
const converting = { section: "equations", block: "converting-units", title: "Braking to a stop" } as const;

const equations: Question[] = [
  number({
    id: "p21-overtake",
    skill: "choose-equation",
    points: ["2.1.7"],
    difficulty: 2,
    prompt: md`A car on a straight road speeds up uniformly from $10\ \text{m s}^{-1}$ to $30\ \text{m s}^{-1}$ while it travels 200 m.

What is its acceleration?`,
    answer: { value: 2, unit: "m/s2", tolerance: 0.02, md: md`$2.0\ \text{m s}^{-2}$` },
    units: ["m", "s", "m/s", "m/s2"],
    slips: [
      {
        value: 4,
        reply: md`You’ve used the right equation but missed the 2. In $v^2 = u^2 + 2as$, dividing by $s$ leaves $2a$.`,
        misconception: "missing-factor-two",
      },
      {
        value: 1,
        reply: md`This squares the difference, $(30 - 10)^2$. The equation needs the difference of the squares: $30^2 - 10^2 = 800$.`,
        misconception: "square-of-difference",
      },
      {
        value: 0.1,
        tolerance: 0.001,
        reply: md`This divides the change in velocity by the **distance**. Acceleration is the change in velocity divided by **time**, and the time isn’t given. Use the equation without $t$.`,
        misconception: "distance-for-time",
      },
    ],
    otherwise: md`You know $u$, $v$ and $s$, and you want $a$. The equation without $t$ is $v^2 = u^2 + 2as$.`,
    hint: md`List $u$, $v$ and $s$. Which quantity do you not have and not want?`,
    right: md`Time is neither given nor wanted, so $v^2 = u^2 + 2as$ gives $a = (900 - 100) \div 400 = 2.0\ \text{m s}^{-2}$.`,
    solution: [
      { title: "List what you know", md: md`$u = 10\ \text{m s}^{-1}$, $v = 30\ \text{m s}^{-1}$, $s = 200\ \text{m}$. Leave out $t$.` },
      {
        title: "Use the equation without t",
        md: md`$$\begin{aligned} v^2 &= u^2 + 2as \\ 30^2 &= 10^2 + 2a(200) \\ a &= \frac{900 - 100}{400} \\[4pt] &= 2.0\ \text{m s}^{-2} \end{aligned}$$`,
      },
    ],
    explain: choosing,
  }),
  number({
    id: "p21-cyclist-brakes",
    skill: "choose-equation",
    points: ["2.1.7"],
    difficulty: 2,
    prompt: md`A cyclist moving at $9.0\ \text{m s}^{-1}$ brakes with a constant deceleration of $2.0\ \text{m s}^{-2}$.

How far does the cyclist travel before stopping? Give at least 2 significant figures.`,
    answer: { value: 20.25, unit: "m", tolerance: 0.3, figures: 2, md: md`$20\ \text{m}$` },
    units: ["m", "s", "m/s", "m/s2"],
    slips: [
      {
        value: 40.5,
        tolerance: 0.6,
        reply: md`This is twice the right distance. In $v^2 = u^2 + 2as$ the 2 stays with $as$, so $s = u^2 \div 2a$ in size.`,
        misconception: "missing-factor-two",
      },
      {
        value: 4.5,
        reply: md`4.5 is the **time** to stop in seconds, $9.0 \div 2.0$. The question asks how far.`,
      },
      {
        value: -20.25,
        tolerance: 0.3,
        reply: md`The size is right. The cyclist keeps moving forwards while braking, so the distance is positive. With forwards as positive, $a = -2.0\ \text{m s}^{-2}$.`,
        misconception: "sign-of-direction",
      },
    ],
    otherwise: md`You know $u = 9.0$, $v = 0$ and $a = -2.0$, and you want $s$. The equation without $t$ is $v^2 = u^2 + 2as$.`,
    hint: md`What is the final velocity? Which sign does $a$ need if forwards is positive?`,
    right: md`$0 = 9.0^2 - 2(2.0)s$, so $s = 81 \div 4.0 = 20\ \text{m}$ to 2 significant figures.`,
    solution: [
      { title: "List what you know", md: md`Forwards is positive: $u = 9.0\ \text{m s}^{-1}$, $v = 0$, $a = -2.0\ \text{m s}^{-2}$.` },
      {
        title: "Use the equation without t",
        md: md`$$\begin{aligned} 0 &= 9.0^2 + 2(-2.0)s \\ s &= \frac{81}{4.0} \\[4pt] &= 20\ \text{m (2 s.f.)} \end{aligned}$$`,
      },
    ],
    explain: choosing,
  }),
  choice({
    id: "p21-landing",
    skill: "choose-equation",
    points: ["2.1.7"],
    difficulty: 1,
    prompt: md`An aircraft lands at $70\ \text{m s}^{-1}$ and stops after 1400 m. Its acceleration is constant.

Which equation gives the time taken in one step?`,
    choices: [
      {
        id: "a",
        md: md`$v = u + at$`,
        reply: md`This needs the acceleration, which isn’t given. You know $u$, $v$ and $s$, so use the equation that leaves out $a$.`,
        misconception: "unknown-in-equation",
      },
      {
        id: "b",
        md: md`$v^2 = u^2 + 2as$`,
        reply: md`This would find the acceleration, but it has no $t$ in it, so you would need a second step.`,
        misconception: "unknown-in-equation",
      },
      { id: "c", md: md`$s = \tfrac{1}{2}(u + v)t$` },
      {
        id: "d",
        md: md`$s = ut + \tfrac{1}{2}at^2$`,
        reply: md`This needs the acceleration, which isn’t given. You know $u$, $v$ and $s$, so use the equation that leaves out $a$.`,
        misconception: "unknown-in-equation",
      },
    ],
    answer: "c",
    hint: md`Which of $s$, $u$, $v$, $a$ and $t$ is neither given nor wanted?`,
    right: md`Acceleration is neither given nor wanted. This is the equation without it, and it gives $t = 40\ \text{s}$.`,
    solution: [
      { title: "List what you know", md: md`$u = 70\ \text{m s}^{-1}$, $v = 0$, $s = 1400\ \text{m}$. You want $t$, so leave out $a$.` },
      {
        title: "Use the equation without a",
        md: md`$$\begin{aligned} 1400 &= \tfrac{1}{2}(70 + 0)t \\ t &= 40\ \text{s} \end{aligned}$$`,
      },
    ],
    explain: choosing,
  }),
  number({
    id: "p21-bus-stop",
    skill: "convert-units",
    points: ["2.1.7"],
    difficulty: 2,
    prompt: md`A bus travelling at $90\ \text{km h}^{-1}$ brakes uniformly and stops in 5.0 s. Take its direction of travel as positive.

What is its acceleration in $\text{m s}^{-2}$?`,
    answer: { value: -5, unit: "m/s2", tolerance: 0.05, md: md`$-5.0\ \text{m s}^{-2}$` },
    units: ["m", "m/s", "m/s2"],
    slips: [
      {
        value: 5,
        reply: "The size is right. The bus is slowing down while moving in the positive direction, so its acceleration is negative.",
        misconception: "sign-of-direction",
      },
      {
        value: -18,
        reply: md`This divides $90$ by $5.0$ without converting. First, $90\ \text{km h}^{-1} = 90 \div 3.6 = 25\ \text{m s}^{-1}$.`,
        misconception: "unconverted-units",
      },
      {
        value: 18,
        reply: md`This divides $90$ by $5.0$ without converting. First, $90\ \text{km h}^{-1} = 25\ \text{m s}^{-1}$. The bus is slowing down, so the acceleration is also negative.`,
        misconception: "unconverted-units",
      },
      {
        value: -64.8,
        tolerance: 0.1,
        reply: md`This multiplies by 3.6. Going from $\text{km h}^{-1}$ to $\text{m s}^{-1}$ you **divide** by 3.6, so $90\ \text{km h}^{-1} = 25\ \text{m s}^{-1}$.`,
        misconception: "unconverted-units",
      },
    ],
    otherwise: md`Convert first: $90\ \text{km h}^{-1} = 25\ \text{m s}^{-1}$. The velocity then changes from $25$ to $0$ in 5.0 s.`,
    hint: md`Change $\text{km h}^{-1}$ to $\text{m s}^{-1}$ before anything else.`,
    right: md`$90\ \text{km h}^{-1}$ is $25\ \text{m s}^{-1}$, and $(0 - 25) \div 5.0 = -5.0\ \text{m s}^{-2}$.`,
    solution: [
      { title: "Convert the speed", md: md`$$\frac{90 \times 1000}{3600} = 25\ \text{m s}^{-1}$$` },
      {
        title: "Use the definition of acceleration",
        md: md`$$\begin{aligned} a &= \frac{0 - 25}{5.0} \\[4pt] &= -5.0\ \text{m s}^{-2} \end{aligned}$$`,
      },
    ],
    explain: converting,
  }),
  number({
    id: "p21-train-distance",
    skill: "convert-units",
    points: ["2.1.7"],
    difficulty: 3,
    prompt: md`A train starts from rest. Its velocity increases uniformly to $108\ \text{km h}^{-1}$ in 60 s.

How far does it travel in this time?`,
    answer: { value: 900, unit: "m", tolerance: 5, md: md`$900\ \text{m}$` },
    units: ["m", "km", "m/s"],
    slips: [
      {
        value: 3240,
        tolerance: 5,
        reply: md`This uses 108 as if it were in $\text{m s}^{-1}$. First, $108\ \text{km h}^{-1} = 108 \div 3.6 = 30\ \text{m s}^{-1}$.`,
        misconception: "unconverted-units",
      },
      {
        value: 1800,
        reply: md`$30 \times 60$ treats the train as moving at its top speed all the time. It starts from rest, so its average velocity is half of that, $15\ \text{m s}^{-1}$.`,
        misconception: "final-for-average",
      },
      {
        value: 6480,
        tolerance: 5,
        reply: md`Two things to fix. First convert: $108\ \text{km h}^{-1} = 30\ \text{m s}^{-1}$. Then use the average velocity, $15\ \text{m s}^{-1}$, because the train starts from rest.`,
        misconception: "unconverted-units",
      },
    ],
    otherwise: md`Convert first: $108\ \text{km h}^{-1} = 30\ \text{m s}^{-1}$. Then use $s = \tfrac{1}{2}(u + v)t$ with $u = 0$.`,
    hint: "Convert the velocity first. Then ask what the train’s average velocity is.",
    right: md`The top speed is $30\ \text{m s}^{-1}$, so the average is $15\ \text{m s}^{-1}$, and $15 \times 60 = 900\ \text{m}$.`,
    solution: [
      { title: "Convert the velocity", md: md`$108 \div 3.6 = 30\ \text{m s}^{-1}$` },
      {
        title: "Use the equation without a",
        md: md`$$\begin{aligned} s &= \tfrac{1}{2}(u + v)t \\ &= \tfrac{1}{2}(0 + 30)(60) \\ &= 900\ \text{m} \end{aligned}$$`,
      },
    ],
    explain: converting,
  }),
  number({
    id: "p21-van-slows",
    skill: "convert-units",
    points: ["2.1.7"],
    difficulty: 3,
    prompt: md`On a straight road, a van slows down uniformly from $54\ \text{km h}^{-1}$ to $18\ \text{km h}^{-1}$ while it travels 40 m.

What is the size of its acceleration?`,
    answer: { value: 2.5, unit: "m/s2", tolerance: 0.03, md: md`$2.5\ \text{m s}^{-2}$` },
    units: ["m", "m/s", "m/s2"],
    slips: [
      {
        value: 32.4,
        tolerance: 0.1,
        reply: md`This uses 54 and 18 as if they were in $\text{m s}^{-1}$. First, $54\ \text{km h}^{-1} = 54 \div 3.6 = 15\ \text{m s}^{-1}$ and $18\ \text{km h}^{-1} = 5\ \text{m s}^{-1}$.`,
        misconception: "unconverted-units",
      },
      {
        value: 419.904,
        tolerance: 1,
        reply: md`This multiplies by 3.6. Going from $\text{km h}^{-1}$ to $\text{m s}^{-1}$ you **divide** by 3.6, so $54\ \text{km h}^{-1} = 15\ \text{m s}^{-1}$.`,
        misconception: "unconverted-units",
      },
      {
        value: 5,
        reply: md`You’ve converted the speeds correctly but missed the 2. In $v^2 = u^2 + 2as$, the term is $2as$, so $a = (15^2 - 5^2) \div (2 \times 40)$.`,
        misconception: "missing-factor-two",
      },
      {
        value: 1.25,
        reply: md`This squares the difference, $(15 - 5)^2$. The equation needs the difference of the squares: $15^2 - 5^2 = 200$.`,
        misconception: "square-of-difference",
      },
    ],
    otherwise: md`Convert first: $54\ \text{km h}^{-1} = 15\ \text{m s}^{-1}$ and $18\ \text{km h}^{-1} = 5\ \text{m s}^{-1}$. Time isn’t given, so use $v^2 = u^2 + 2as$.`,
    hint: md`Change both speeds to $\text{m s}^{-1}$ before using any equation. Which equation has no time in it?`,
    right: md`The speeds are $15\ \text{m s}^{-1}$ and $5\ \text{m s}^{-1}$, and $v^2 = u^2 + 2as$ gives $a = (15^2 - 5^2) \div 80$, a size of $2.5\ \text{m s}^{-2}$.`,
    solution: [
      { title: "Convert the speeds", md: md`$54 \div 3.6 = 15\ \text{m s}^{-1}$ and $18 \div 3.6 = 5\ \text{m s}^{-1}$` },
      {
        title: "Use the equation without t",
        md: md`$$\begin{aligned} 5^2 &= 15^2 + 2a(40) \\ a &= \frac{25 - 225}{80} \\[4pt] &= -2.5\ \text{m s}^{-2} \end{aligned}$$

The size is $2.5\ \text{m s}^{-2}$. The minus sign shows the van is slowing down.`,
      },
    ],
    explain: converting,
  }),
  choice({
    id: "p21-average-assumption",
    skill: "derivation",
    points: ["2.1.6"],
    difficulty: 2,
    prompt: md`To derive $s = \tfrac{1}{2}(u + v)t$, the average velocity is taken as $\tfrac{1}{2}(u + v)$.

What makes this true?`,
    choices: [
      {
        id: "a",
        md: "The object starts from rest",
        reply: md`The object can start at any velocity $u$. Starting from rest only makes $u = 0$. It doesn’t make the velocity change steadily.`,
      },
      { id: "b", md: "The velocity changes at a steady rate" },
      {
        id: "c",
        md: "The object never changes direction",
        reply: md`$u$ and $v$ can have opposite signs, and the equation still gives the right displacement. What matters is that the acceleration is constant.`,
      },
      {
        id: "d",
        md: "The object is at rest at the end",
        reply: md`The object can finish at any velocity $v$. Stopping at the end only makes $v = 0$. It doesn’t make the velocity change steadily.`,
      },
    ],
    answer: "b",
    hint: "Picture the velocity–time graph. What shape must the line be for its average height to be halfway between the ends?",
    right: md`When velocity changes steadily, its graph is a straight line, so the average is halfway between $u$ and $v$.`,
    solution: [
      { title: "Picture the graph", md: "Constant acceleration gives a straight line on a velocity–time graph." },
      { title: "Find its average height", md: md`The average height of a straight line is halfway between its ends, $\tfrac{1}{2}(u + v)$. A curve would have a different average.` },
    ],
    explain: { section: "equations", block: "deriving-the-equations", title: "Where the equations come from" },
  }),
  choice({
    id: "p21-does-not-apply",
    skill: "derivation",
    points: ["2.1.6", "2.1.7"],
    difficulty: 2,
    prompt: md`Which motion can **not** be described from start to finish by one use of $v^2 = u^2 + 2as$?`,
    choices: [
      {
        id: "a",
        md: "A block slides up a smooth slope, stops and slides back down",
        reply: "On a smooth slope the acceleration is the same going up, at the top and coming down. The block changes direction, but its acceleration doesn’t change.",
        misconception: "turning-changes-acceleration",
      },
      {
        id: "b",
        md: "A car brakes to rest with a constant deceleration",
        reply: "Constant deceleration is constant acceleration in the opposite direction, so the equation applies.",
      },
      {
        id: "c",
        md: "A stone falls in a vacuum near the Earth’s surface",
        reply: md`With no air, the stone falls with the same acceleration all the way, $9.81\ \text{m s}^{-2}$, so the equation applies.`,
      },
      { id: "d", md: "A skydiver falls through air until reaching a steady speed" },
    ],
    answer: "d",
    hint: "The equation needs constant acceleration. In which motion does the acceleration change?",
    right: "Air resistance grows as the skydiver gets faster, so the acceleration falls from $g$ to zero. It isn’t constant.",
    solution: [
      { title: "Check the condition", md: "The equations of motion need constant acceleration." },
      {
        title: "Apply it to each motion",
        md: "The slope, the braking car and the stone in a vacuum all have constant acceleration. For the skydiver, air resistance increases with speed, so the acceleration keeps decreasing until it reaches zero.",
      },
    ],
    explain: { section: "equations", block: "constant-acceleration", title: "Check the acceleration is constant" },
  }),
  choice({
    id: "p21-bouncing-ball",
    skill: "derivation",
    points: ["2.1.6", "2.1.7"],
    difficulty: 2,
    prompt: md`A ball is dropped from rest. It hits the floor, bounces, and rises to a lower height, where it is caught at the top of its path. Ignore air resistance.

A student wants to use $v^2 = u^2 + 2as$ once, from the moment of release to the moment of the catch. Why can’t they?`,
    choices: [
      { id: "a", md: "The floor pushes on the ball while they touch, so the acceleration isn’t the same all the way" },
      {
        id: "b",
        md: "The ball’s acceleration is downwards while it falls and upwards while it rises",
        reply: md`Once the ball is in the air, only its weight acts. That gives $9.81\ \text{m s}^{-2}$ downwards while it falls **and** while it rises. The acceleration is different only during the bounce, when the floor pushes on it.`,
        misconception: "turning-changes-acceleration",
      },
      {
        id: "c",
        md: "The ball’s acceleration is zero at the top of its path, so it isn’t constant",
        reply: md`Gravity still acts at the top, so the acceleration there is still $9.81\ \text{m s}^{-2}$ downwards. While the ball is in the air its acceleration doesn’t change.`,
        misconception: "zero-acceleration-at-top",
      },
      {
        id: "d",
        md: "The ball is slower after the bounce than it was before",
        reply: "The equation works for any velocities. It needs only the acceleration to stay constant. Being slower after the bounce doesn’t break that. The push from the floor during the bounce does.",
      },
    ],
    answer: "a",
    hint: "The equation needs the same acceleration all the way. Is there a moment when something other than gravity acts on the ball?",
    right: md`While the ball touches the floor, the floor pushes it up, so its acceleration is not the $9.81\ \text{m s}^{-2}$ of the rest of the motion. One constant acceleration doesn’t fit the whole journey.`,
    solution: [
      { title: "Check the condition", md: "The equation needs one constant acceleration from start to finish." },
      {
        title: "Look for a change",
        md: md`In the air only the ball’s weight acts, so the acceleration is $9.81\ \text{m s}^{-2}$ downwards while it falls, at the top, and while it rises. During the bounce the floor pushes on the ball as well, so the acceleration is different. The student can use the equation on the fall alone, and again on the rise alone.`,
      },
    ],
    explain: { section: "equations", block: "constant-acceleration", title: "Check the acceleration is constant" },
  }),
  choice({
    id: "p21-derive-final",
    skill: "derive-equation",
    points: ["2.1.6"],
    difficulty: 2,
    prompt: md`You want an equation for $s$ that uses $v$, $a$ and $t$, but not $u$. You start from $s = \tfrac{1}{2}(u + v)t$.

What should you put in place of $u$?`,
    choices: [
      {
        id: "a",
        md: md`$v + at$`,
        reply: md`Rearranging $v = u + at$ takes $at$ to the other side, so it changes sign: $u = v - at$. An object that is speeding up started **slower** than it finished.`,
        misconception: "rearranging-sign",
      },
      { id: "b", md: md`$v - at$` },
      {
        id: "c",
        md: md`$at$`,
        reply: md`$at$ is the **change** in velocity. It equals $v$ when the object starts from rest, but it is never $u$ in general. Rearrange $v = u + at$.`,
      },
      {
        id: "d",
        md: md`$v^2 - 2as$`,
        reply: md`This equals $u^2$, not $u$, and it brings $s$ in again. Use the equation that links $u$ with only $v$, $a$ and $t$.`,
      },
    ],
    answer: "b",
    hint: md`Which equation links $u$ to $v$, $a$ and $t$, with no $s$ in it?`,
    right: md`$v = u + at$ gives $u = v - at$. Putting that in gives $s = vt - \tfrac{1}{2}at^2$.`,
    solution: [
      { title: "Use the definition of acceleration", md: md`$v = u + at$, so $u = v - at$.` },
      {
        title: "Put it in",
        md: md`$$\begin{aligned} s &= \tfrac{1}{2}(v - at + v)t \\ &= vt - \tfrac{1}{2}at^2 \end{aligned}$$

You don’t need to remember this one. It comes from the same two steps as the others.`,
      },
    ],
    explain: deriving,
  }),
  choice({
    id: "p21-derive-no-time",
    skill: "derive-equation",
    points: ["2.1.6"],
    difficulty: 2,
    prompt: md`To derive $v^2 = u^2 + 2as$, you put $t = \dfrac{v - u}{a}$ into $s = \tfrac{1}{2}(u + v)t$.

What do you get?`,
    choices: [
      {
        id: "a",
        md: md`$s = \dfrac{(v - u)^2}{2a}$`,
        reply: md`This multiplies $(v - u)$ by itself. The two brackets are different: $(u + v)(v - u) = v^2 - u^2$.`,
        misconception: "square-of-difference",
      },
      {
        id: "b",
        md: md`$s = \dfrac{v^2 - u^2}{a}$`,
        reply: md`This has lost the $\tfrac{1}{2}$ from the average velocity. It belongs on the bottom as a 2: $2a$.`,
        misconception: "missing-factor-two",
      },
      {
        id: "c",
        md: md`$s = \dfrac{v^2 + u^2}{2a}$`,
        reply: md`Multiply out the brackets: $(u + v)(v - u) = uv - u^2 + v^2 - uv$. The $u^2$ is negative.`,
        misconception: "rearranging-sign",
      },
      { id: "d", md: md`$s = \dfrac{v^2 - u^2}{2a}$` },
    ],
    answer: "d",
    hint: md`Multiply out $(u + v)(v - u)$ first. What happens to the two $uv$ terms?`,
    right: md`$(u + v)(v - u) = v^2 - u^2$, and the $\tfrac{1}{2}$ and the $a$ make $2a$ on the bottom. Multiplying by $2a$ gives $v^2 = u^2 + 2as$.`,
    solution: [
      { title: "Put t in", md: md`$$s = \frac{(u + v)(v - u)}{2a}$$` },
      { title: "Multiply out the brackets", md: md`$$s = \frac{v^2 - u^2}{2a}$$` },
      { title: "Rearrange", md: md`$2as = v^2 - u^2$, so $v^2 = u^2 + 2as$.` },
    ],
    explain: deriving,
  }),
  choice({
    id: "p21-derive-triangle",
    skill: "derive-equation",
    points: ["2.1.6", "2.1.3"],
    difficulty: 2,
    prompt: md`An object already moving at velocity $u$ has a constant acceleration $a$ for a time $t$. The area under its velocity–time graph is a rectangle with a triangle on top.

What is the area of the triangle?`,
    choices: [
      { id: "a", md: md`$\tfrac{1}{2}at^2$` },
      {
        id: "b",
        md: md`$at^2$`,
        reply: md`The triangle is $t$ wide and $at$ high, but its area is **half** of the width times the height.`,
        misconception: "missing-factor-two",
      },
      {
        id: "c",
        md: md`$\tfrac{1}{2}vt$`,
        reply: md`This uses the full height $v$. The triangle starts at $u$, on top of the rectangle, so its height is only $v - u$, which is $at$.`,
      },
      {
        id: "d",
        md: md`$ut$`,
        reply: md`$ut$ is the **rectangle**: the displacement if the velocity had stayed at $u$. The triangle is the extra displacement from speeding up.`,
      },
    ],
    answer: "a",
    hint: "How much does the velocity go up in this time? That is the height of the triangle.",
    right: md`The triangle is $t$ wide and $v - u = at$ high, so its area is $\tfrac{1}{2} \times t \times at = \tfrac{1}{2}at^2$.`,
    solution: [
      { title: "Find its height", md: md`The velocity rises from $u$ to $v$, so the height is $v - u = at$.` },
      { title: "Find its area", md: md`$\tfrac{1}{2} \times t \times at = \tfrac{1}{2}at^2$` },
      { title: "Add the rectangle", md: md`The rectangle is $ut$, so $s = ut + \tfrac{1}{2}at^2$.` },
    ],
    explain: { section: "equations", block: "area-split", title: "The area as a rectangle and a triangle" },
  }),
];

/* --------------------------------- Free fall -------------------------------- */

const upAndDown = { section: "free-fall", block: "up-and-down", title: "Straight up and back" } as const;
const findingG = { section: "free-fall", block: "finding-g", title: "Method and analysis" } as const;

const freeFall: Question[] = [
  choice({
    id: "p21-highest-point",
    skill: "vertical-throw",
    points: ["2.1.7"],
    difficulty: 1,
    prompt: "A ball is thrown straight up. Ignore air resistance.\n\nWhat are its velocity and acceleration at its highest point?",
    choices: [
      {
        id: "a",
        md: "Velocity zero, acceleration zero",
        reply: md`If the acceleration were zero too, the ball would stay there. Gravity still acts at the top, so the acceleration is still $9.81\ \text{m s}^{-2}$ downwards.`,
        misconception: "zero-acceleration-at-top",
      },
      {
        id: "b",
        md: md`Velocity zero, acceleration $9.81\ \text{m s}^{-2}$ upwards`,
        reply: "The velocity is right. But gravity pulls the ball **down** for the whole flight, so the acceleration never points up.",
      },
      { id: "c", md: md`Velocity zero, acceleration $9.81\ \text{m s}^{-2}$ downwards` },
      {
        id: "d",
        md: md`Velocity upwards, acceleration $9.81\ \text{m s}^{-2}$ downwards`,
        reply: "The acceleration is right. But if the ball still had an upward velocity it would keep rising, so this couldn’t be its highest point.",
      },
    ],
    answer: "c",
    hint: "Gravity is the only force. Does it switch off at the top?",
    right: md`The ball stops for an instant, but gravity still acts, so its acceleration stays $9.81\ \text{m s}^{-2}$ downwards.`,
    solution: [
      { title: "Velocity", md: "The ball is changing from moving up to moving down, so its velocity is zero for an instant." },
      { title: "Acceleration", md: md`Its weight is the only force and never changes. The acceleration is $9.81\ \text{m s}^{-2}$ downwards throughout.` },
    ],
    explain: { section: "free-fall", block: "top-of-the-flight", title: "The acceleration isn’t zero at the top" },
  }),
  number({
    id: "p21-stone-later",
    skill: "vertical-throw",
    points: ["2.1.7"],
    difficulty: 2,
    prompt: md`A stone is thrown vertically upwards at $15\ \text{m s}^{-1}$. Ignore air resistance and take up as positive. $g = 9.81\ \text{m s}^{-2}$

What is its velocity 2.0 s later? Give at least 2 significant figures.`,
    answer: { value: 15 - 9.81 * 2, unit: "m/s", tolerance: 0.05, figures: 2, md: md`$-4.6\ \text{m s}^{-1}$` },
    units: ["m", "m/s", "m/s2"],
    slips: [
      {
        value: 4.62,
        tolerance: 0.05,
        reply: md`The size is right. After 2.0 s the stone is on its way **down**. Up is positive, so its velocity is negative.`,
        misconception: "sign-of-direction",
      },
      {
        value: 34.62,
        tolerance: 0.4,
        reply: md`This adds $9.81 \times 2.0$, so the stone would get faster as it rises. Up is positive and gravity acts down, so use $a = -9.81\ \text{m s}^{-2}$.`,
        misconception: "sign-of-g",
      },
      {
        value: -5,
        tolerance: 0.01,
        reply: md`Your method is right, but this uses $g = 10\ \text{m s}^{-2}$. Use $9.81\ \text{m s}^{-2}$, as the question says.`,
      },
      {
        value: 10.38,
        tolerance: 0.4,
        reply: md`This is the **displacement** after 2.0 s, in metres. For the velocity, use $v = u + at$.`,
      },
    ],
    otherwise: md`Use $v = u + at$ with $u = +15$, $a = -9.81$ and $t = 2.0$.`,
    hint: md`Which sign does $g$ need when up is positive?`,
    right: md`$15 - 9.81 \times 2.0 = -4.6\ \text{m s}^{-1}$. The minus sign shows it is already falling.`,
    solution: [
      { title: "Set the signs", md: md`Up is positive: $u = +15\ \text{m s}^{-1}$, $a = -9.81\ \text{m s}^{-2}$.` },
      {
        title: "Use the equation without s",
        md: md`$$\begin{aligned} v &= u + at \\ &= 15 - 9.81 \times 2.0 \\ &= -4.6\ \text{m s}^{-1} \end{aligned}$$`,
      },
    ],
    explain: upAndDown,
  }),
  number({
    id: "p21-return-time",
    skill: "vertical-throw",
    points: ["2.1.7"],
    difficulty: 3,
    prompt: md`A ball is thrown vertically upwards and caught at the same height 3.00 s later. Ignore air resistance. $g = 9.81\ \text{m s}^{-2}$

At what speed was it thrown? Give at least 3 significant figures.`,
    answer: { value: 14.715, unit: "m/s", tolerance: 0.05, figures: 3, md: md`$14.7\ \text{m s}^{-1}$` },
    units: ["m", "m/s", "m/s2"],
    slips: [
      {
        value: 29.43,
        tolerance: 0.6,
        reply: md`This uses the whole 3.0 s to reach the top. The ball rises for only half of that, 1.5 s, and falls for the other half.`,
        misconception: "whole-flight-for-rise",
      },
      {
        value: 44.145,
        tolerance: 0.5,
        reply: md`This is how far a ball would fall from rest in 3.0 s, in metres. Here the ball goes up and comes back, so use the 1.5 s it takes to rise.`,
      },
      {
        value: 15,
        tolerance: 0.01,
        reply: md`Your method is right, but this uses $g = 10\ \text{m s}^{-2}$. Use $9.81\ \text{m s}^{-2}$, as the question says.`,
      },
      {
        value: -14.715,
        tolerance: 0.05,
        reply: "The size is right, but a speed has no direction, so it is never negative.",
      },
    ],
    otherwise: md`Rising and falling take equal times, 1.5 s each. At the top the velocity is zero, so $0 = u - 9.81 \times 1.5$.`,
    hint: "How long does the ball take to reach its highest point?",
    right: md`It rises for 1.5 s until its velocity is zero, so $u = 9.81 \times 1.5 = 14.7\ \text{m s}^{-1}$.`,
    solution: [
      { title: "Find the time to rise", md: "It returns to the same height, so rising takes half the flight: 1.5 s." },
      {
        title: "At the top, the velocity is zero",
        md: md`$$\begin{aligned} 0 &= u - 9.81 \times 1.5 \\ u &= 14.7\ \text{m s}^{-1} \end{aligned}$$`,
      },
    ],
    explain: upAndDown,
  }),
  number({
    id: "p21-g-gradient",
    skill: "measure-g",
    points: ["2.1.8"],
    difficulty: 1,
    prompt: md`A student drops a ball from rest from different heights $h$ and times each fall, $t$. A graph of $h$ against $t^2$ is a straight line through the origin with gradient $4.85\ \text{m s}^{-2}$.

What value does this give for $g$?`,
    answer: { value: 9.7, unit: "m/s2", tolerance: 0.02, md: md`$9.70\ \text{m s}^{-2}$` },
    units: ["m", "m/s", "m/s2"],
    slips: [
      {
        value: 4.85,
        tolerance: 0.02,
        reply: md`This takes the gradient as $g$. From $h = \tfrac{1}{2}gt^2$, the gradient is $\tfrac{1}{2}g$, so double it.`,
        misconception: "gradient-is-g",
      },
      {
        value: 2.425,
        tolerance: 0.03,
        reply: md`This halves the gradient. The gradient is already $\tfrac{1}{2}g$, so **double** it to get $g$.`,
        misconception: "gradient-is-g",
      },
      {
        value: 9.81,
        tolerance: 0.005,
        reply: md`$9.81$ is the accepted value. The question asks what this experiment gives: $2 \times 4.85$.`,
      },
    ],
    otherwise: md`Compare $h = \tfrac{1}{2}gt^2$ with $y = mx$. The gradient is $\tfrac{1}{2}g$, so $g = 2 \times 4.85$.`,
    hint: md`Compare $h = \tfrac{1}{2}gt^2$ with the equation of a straight line. What is the gradient?`,
    right: md`$h = \tfrac{1}{2}gt^2$, so the gradient is $\tfrac{1}{2}g$ and $g = 2 \times 4.85$.`,
    solution: [
      { title: "Compare with a straight line", md: md`$h = \tfrac{1}{2}g \times t^2$, so the gradient is $\tfrac{1}{2}g$.` },
      { title: "Double the gradient", md: md`$g = 2 \times 4.85 = 9.70\ \text{m s}^{-2}$` },
    ],
    explain: findingG,
  }),
  choice({
    id: "p21-late-timer",
    skill: "measure-g",
    points: ["2.1.8"],
    difficulty: 2,
    prompt: md`A ball is dropped from a height $h$. The timer is started by hand, slightly **after** the ball leaves. It stops automatically when the ball lands.

The student uses $g = \dfrac{2h}{t^2}$. How does the late start affect the result?`,
    choices: [
      {
        id: "a",
        md: md`$t$ is too long, so $g$ is too small`,
        reply: "The timer misses the start of the fall, so the measured time is **shorter** than the real one, not longer.",
      },
      {
        id: "b",
        md: md`$t$ is too short, so $g$ is too small`,
        reply: md`The time is too short, that’s right. But $t^2$ is on the bottom of the fraction, so a smaller $t$ makes $g$ **larger**.`,
        misconception: "inverse-effect",
      },
      {
        id: "c",
        md: md`$t$ is too long, so $g$ is too large`,
        reply: md`The timer misses the start of the fall, so the measured time is too **short**. That does make $g$ too large.`,
      },
      { id: "d", md: md`$t$ is too short, so $g$ is too large` },
    ],
    answer: "d",
    hint: "First decide whether the timer reads more or less than the real time.",
    right: md`The timer misses the start of the fall, so $t$ is too short. Dividing by a smaller $t^2$ gives a larger $g$.`,
    solution: [
      { title: "What happens to the time?", md: md`The timer starts after the ball does, so it records less than the real time.` },
      { title: "What does that do to g?", md: md`In $g = 2h \div t^2$, a smaller $t$ gives a larger answer, so $g$ comes out too large.` },
    ],
    explain: { section: "free-fall", block: "late-release", title: "What if the magnet lets go late?" },
  }),
  choice({
    id: "p21-height-error",
    skill: "measure-g",
    points: ["2.1.8"],
    difficulty: 3,
    prompt: md`A student measures every height $h$ to the **top** of the ball instead of the bottom, so each one is too large by the same amount. The times $t$ are correct.

The student plots $h$ against $t^2$ and uses the gradient to find $g$. What happens?`,
    choices: [
      { id: "a", md: md`The line moves up, and the value of $g$ isn’t affected` },
      {
        id: "b",
        md: md`The line gets steeper, so $g$ is too large`,
        reply: md`Every height is too large by the **same** amount, so every point moves up equally. That doesn’t change the gradient. A single drop with $g = 2h/t^2$ would give a value that is too large.`,
        misconception: "offset-changes-gradient",
      },
      {
        id: "c",
        md: md`The line gets less steep, so $g$ is too small`,
        reply: "Every point moves up by the same amount, so the line keeps the same gradient.",
        misconception: "offset-changes-gradient",
      },
      {
        id: "d",
        md: md`The points no longer lie on a straight line`,
        reply: "Adding the same amount to every height moves the whole line up. The points still lie on a straight line.",
      },
    ],
    answer: "a",
    hint: "Imagine adding 2 cm to every point on the graph. What happens to the line?",
    right: "The same extra height moves every point up equally. The gradient stays the same, so $g$ does too.",
    solution: [
      { title: "Write the error into the equation", md: md`Each measured height is $h = \tfrac{1}{2}gt^2 + d$, where $d$ is the ball’s diameter.` },
      { title: "Compare with a straight line", md: md`The gradient is still $\tfrac{1}{2}g$. Only the intercept changes, from zero to $d$. This is why plotting a graph is better than using one drop.` },
    ],
    explain: findingG,
  }),
  choice({
    id: "p21-g-axes",
    skill: "measure-g",
    points: ["2.1.8"],
    difficulty: 2,
    prompt: md`A student drops a ball from rest from several heights $h$ and times each fall, $t$. Ignore air resistance. They want a straight line through the origin with a gradient of $\tfrac{1}{2}g$.

What should they plot?`,
    choices: [
      {
        id: "a",
        md: md`$h$ up the side and $t$ along the bottom`,
        reply: md`This gives a **curve**, because $h$ depends on $t^2$: twice the time means four times the height. A curve has no single gradient to use.`,
      },
      { id: "b", md: md`$h$ up the side and $t^2$ along the bottom` },
      {
        id: "c",
        md: md`$t^2$ up the side and $h$ along the bottom`,
        reply: md`This is a straight line, but the axes are the other way round. Its gradient is $t^2 \div h = 2/g$, not $\tfrac{1}{2}g$.`,
        misconception: "gradient-is-g",
      },
      {
        id: "d",
        md: md`$h$ up the side and $2t$ along the bottom`,
        reply: md`$2t$ is twice the time, not the time squared, so this is still a curve. The equation has $t^2$ in it.`,
      },
    ],
    answer: "b",
    hint: "Which equation links the height, the time and g for a fall from rest? Compare it with y = mx.",
    right: md`$h = \tfrac{1}{2}g \times t^2$ has the form $y = mx$, with $h$ as $y$, $t^2$ as $x$ and $\tfrac{1}{2}g$ as the gradient.`,
    solution: [
      { title: "Write the equation", md: md`The ball starts from rest, so $h = \tfrac{1}{2}gt^2$.` },
      { title: "Match it to a straight line", md: md`In $y = mx$, $y$ is $h$, $x$ is $t^2$ and $m$ is $\tfrac{1}{2}g$. Doubling the gradient gives $g$.` },
    ],
    explain: findingG,
  }),
];

/* -------------------------------- Projectiles ------------------------------- */

const separate = { section: "projectiles", block: "separate-directions", title: "Two motions that share the same time" } as const;
const angled = { section: "projectiles", block: "launched-at-an-angle", title: "Launched at an angle" } as const;

const projectiles: Question[] = [
  choice({
    id: "p21-two-marbles",
    skill: "independent-motion",
    points: ["2.1.9"],
    difficulty: 1,
    prompt: md`Two marbles roll off the same table at the same moment. Marble P leaves at $1\ \text{m s}^{-1}$ and marble Q at $3\ \text{m s}^{-1}$, both horizontally. Ignore air resistance.

Which statement is correct?`,
    choices: [
      {
        id: "a",
        md: "Q lands first, because it is moving faster",
        reply: "Q’s extra speed is **sideways**. It doesn’t help Q fall. Both start with zero vertical velocity and fall the same height, so they land together.",
        misconception: "sideways-speed-changes-fall",
      },
      { id: "b", md: "They land together, and Q lands three times as far from the table" },
      {
        id: "c",
        md: "P lands first, because it travels a shorter path",
        reply: "Q’s path is longer, but Q also moves faster along it. The time depends only on the vertical motion, which is the same for both.",
        misconception: "sideways-speed-changes-fall",
      },
      {
        id: "d",
        md: "They land together, at the same distance from the table",
        reply: md`They do land together. In that time Q travels three times as far sideways, because $x = u_x t$.`,
      },
    ],
    answer: "b",
    hint: "Compare only the vertical motions first. What is different about them?",
    right: "Their vertical motions are identical, so they land together. In the same time, Q goes three times as far sideways.",
    solution: [
      { title: "Vertical motion", md: "Both start with zero vertical velocity and fall the same height with the same acceleration, so they take the same time." },
      { title: "Horizontal motion", md: md`$x = u_x t$ with the same $t$, so three times the speed gives three times the distance.` },
    ],
    explain: { section: "projectiles", block: "time-to-fall", title: "Faster sideways doesn’t mean longer in the air" },
  }),
  number({
    id: "p21-bench",
    skill: "independent-motion",
    points: ["2.1.9", "2.1.7"],
    difficulty: 2,
    prompt: md`A ball rolls horizontally off a bench 1.25 m high at $2.00\ \text{m s}^{-1}$. Ignore air resistance. $g = 9.81\ \text{m s}^{-2}$

How far from the bench does it land, measured horizontally? Give at least 3 significant figures.`,
    answer: { value: 2 * Math.sqrt(2.5 / 9.81), unit: "m", tolerance: 0.005, figures: 3, md: md`$1.01\ \text{m}$` },
    units: ["m", "s", "m/s"],
    slips: [
      {
        value: Math.sqrt(2.5 / 9.81),
        tolerance: 0.01,
        reply: md`That is the **time** to fall, 0.505 s. The ball moves sideways at $2.00\ \text{m s}^{-1}$ for that long, so multiply them.`,
      },
      {
        value: 1,
        tolerance: 0.002,
        reply: md`Your method is right, but this uses $g = 10\ \text{m s}^{-2}$. Use $9.81\ \text{m s}^{-2}$, as the question says.`,
      },
      {
        value: (2 * (Math.sqrt(4 + 2 * 9.81 * 1.25) - 2)) / 9.81,
        tolerance: 0.01,
        reply: md`This uses $2.00\ \text{m s}^{-1}$ as the starting velocity **downwards**. The ball leaves horizontally, so its vertical velocity starts at zero.`,
        misconception: "mixed-components",
      },
    ],
    otherwise: md`Find the time from the vertical motion, $1.25 = \tfrac{1}{2}(9.81)t^2$. Then multiply it by the horizontal velocity.`,
    hint: "How long does the ball take to fall 1.25 m? Its sideways speed doesn’t matter for that.",
    right: md`It falls for 0.505 s, and $2.00 \times 0.505 = 1.01\ \text{m}$.`,
    solution: [
      {
        title: "Vertical motion gives the time",
        md: md`$$\begin{aligned} 1.25 &= \tfrac{1}{2}(9.81)t^2 \\ t &= 0.505\ \text{s} \end{aligned}$$`,
      },
      { title: "Horizontal motion gives the distance", md: md`$$x = 2.00 \times 0.505 = 1.01\ \text{m}$$` },
    ],
    explain: separate,
  }),
  number({
    id: "p21-cliff",
    skill: "independent-motion",
    points: ["2.1.9", "2.1.7"],
    difficulty: 2,
    prompt: md`A stone is thrown horizontally at $12\ \text{m s}^{-1}$ from the top of a cliff. It lands in the sea 36 m from the foot of the cliff. Ignore air resistance. $g = 9.81\ \text{m s}^{-2}$

How high is the cliff? Give at least 2 significant figures.`,
    answer: { value: 44.145, unit: "m", tolerance: 0.3, figures: 2, md: md`$44\ \text{m}$` },
    units: ["m", "s", "m/s"],
    slips: [
      {
        value: 80.145,
        tolerance: 0.4,
        reply: md`This adds $12 \times 3.0$ to the fall. The $12\ \text{m s}^{-1}$ is horizontal, so it plays no part in the vertical motion. The stone’s vertical velocity starts at zero.`,
        misconception: "mixed-components",
      },
      {
        value: 29.43,
        tolerance: 0.5,
        reply: md`$9.81 \times 3.0$ is the vertical **velocity** as it lands, in $\text{m s}^{-1}$. For the height, use $s = ut + \tfrac{1}{2}at^2$.`,
      },
      {
        value: 88.29,
        tolerance: 0.3,
        reply: md`This leaves out the $\tfrac{1}{2}$ in $s = ut + \tfrac{1}{2}at^2$.`,
        misconception: "missing-factor-two",
      },
      {
        value: 45,
        reply: md`Your method is right, but this uses $g = 10\ \text{m s}^{-2}$. Use $9.81\ \text{m s}^{-2}$, as the question says.`,
      },
      {
        value: 36,
        reply: "36 m is how far the stone travels horizontally. Use it to find the time, then use the time to find the height.",
      },
    ],
    otherwise: md`The horizontal motion gives the time, $36 \div 12 = 3.0\ \text{s}$. Then the fall is $\tfrac{1}{2}(9.81)(3.0)^2$.`,
    hint: "The horizontal motion tells you how long the stone is in the air.",
    right: md`It is in the air for $36 \div 12 = 3.0\ \text{s}$ and falls $\tfrac{1}{2}(9.81)(3.0)^2 = 44\ \text{m}$.`,
    solution: [
      { title: "Horizontal motion gives the time", md: md`$t = 36 \div 12 = 3.0\ \text{s}$` },
      {
        title: "Vertical motion gives the height",
        md: md`Its vertical velocity starts at zero.

$$\begin{aligned} s &= \tfrac{1}{2}(9.81)(3.0)^2 \\ &= 44\ \text{m} \end{aligned}$$`,
      },
    ],
    explain: separate,
  }),
  number({
    id: "p21-kicked-ball",
    skill: "components",
    points: ["2.1.9"],
    difficulty: 3,
    prompt: md`A ball is kicked at $20\ \text{m s}^{-1}$, at $30^\circ$ above the horizontal. Ignore air resistance.

What is its speed at the highest point? Give at least 2 significant figures.`,
    answer: { value: 20 * Math.cos(Math.PI / 6), unit: "m/s", tolerance: 0.35, figures: 2, md: md`$17\ \text{m s}^{-1}$` },
    units: ["m", "m/s", "m/s2"],
    slips: [
      {
        value: 0,
        tolerance: 0.001,
        reply: "Only the **vertical** velocity is zero at the top. The ball is still moving sideways as fast as it was at the start.",
        misconception: "stops-at-top",
      },
      {
        value: 10,
        tolerance: 0.1,
        reply: md`$20 \sin 30^\circ = 10$ is the starting **vertical** velocity, and that has dropped to zero at the top. The horizontal velocity is $20 \cos 30^\circ$.`,
        misconception: "wrong-component",
      },
      {
        value: 20,
        tolerance: 0.1,
        reply: md`The ball has lost its vertical velocity by the top, so it is slower than when it was kicked. Only the horizontal part, $20 \cos 30^\circ$, is left.`,
      },
    ],
    otherwise: md`At the top the vertical velocity is zero, so only the horizontal velocity is left: $20 \cos 30^\circ$.`,
    hint: "Which part of the velocity is zero at the top? Which part never changes?",
    right: md`At the top only the horizontal velocity is left, and it never changes: $20 \cos 30^\circ = 17\ \text{m s}^{-1}$.`,
    solution: [
      { title: "What is zero at the top?", md: "Only the vertical velocity." },
      { title: "What is left?", md: md`The horizontal velocity, which stays the same for the whole flight.

$$20 \cos 30^\circ = 17\ \text{m s}^{-1}$$` },
    ],
    explain: angled,
  }),
  choice({
    id: "p21-zero-at-top",
    skill: "components",
    points: ["2.1.9"],
    difficulty: 1,
    prompt: "A javelin is thrown at an angle above the horizontal. Ignore air resistance.\n\nWhich quantity is zero at its highest point?",
    choices: [
      {
        id: "a",
        md: "Its velocity",
        reply: "Only the vertical part of the velocity is zero. The javelin is still moving sideways, so its velocity isn’t zero.",
        misconception: "stops-at-top",
      },
      {
        id: "b",
        md: "Its acceleration",
        reply: md`Gravity still acts at the top. The acceleration is $9.81\ \text{m s}^{-2}$ downwards for the whole flight.`,
        misconception: "zero-acceleration-at-top",
      },
      {
        id: "c",
        md: "The horizontal component of its velocity",
        reply: "No horizontal force acts, so the horizontal component stays the same for the whole flight. It is the **vertical** component that falls to zero.",
        misconception: "wrong-component",
      },
      { id: "d", md: "The vertical component of its velocity" },
    ],
    answer: "d",
    hint: "At the top the javelin stops rising. Does it stop moving?",
    right: "The javelin stops rising, so its vertical velocity is zero for an instant. It keeps moving sideways, and gravity still acts.",
    solution: [
      { title: "Vertical motion", md: "It changes from rising to falling, so the vertical component is zero for an instant." },
      { title: "Everything else", md: md`The horizontal component is constant and not zero. The acceleration is still $9.81\ \text{m s}^{-2}$ downwards.` },
    ],
    explain: angled,
  }),
  number({
    id: "p21-football",
    skill: "components",
    points: ["2.1.9"],
    difficulty: 3,
    prompt: md`A football is kicked at $37^\circ$ above the horizontal. Ignore air resistance. At its highest point its speed is $12\ \text{m s}^{-1}$.

What was its speed just after it was kicked? Give at least 2 significant figures.`,
    answer: { value: 12 / Math.cos((37 * Math.PI) / 180), unit: "m/s", tolerance: 0.2, figures: 2, md: md`$15\ \text{m s}^{-1}$` },
    units: ["m", "m/s", "m/s2"],
    slips: [
      {
        value: 12 / Math.sin((37 * Math.PI) / 180),
        tolerance: 0.2,
        reply: md`$12 \div \sin 37^\circ$ treats the $12\ \text{m s}^{-1}$ as a vertical velocity. At the top the vertical velocity is zero, so the $12\ \text{m s}^{-1}$ is the horizontal part, $u \cos 37^\circ$.`,
        misconception: "wrong-component",
      },
      {
        value: 12 * Math.cos((37 * Math.PI) / 180),
        tolerance: 0.2,
        reply: md`This multiplies by $\cos 37^\circ$. The $12\ \text{m s}^{-1}$ is already the horizontal part, $u \cos 37^\circ$, so it is the smaller one. The speed at the kick is bigger, so divide.`,
      },
      {
        value: 12,
        tolerance: 0.2,
        reply: "12 is only the horizontal part of the velocity, and it stays the same for the whole flight. Just after the kick the ball also has a vertical part, so its speed is more than that.",
      },
    ],
    otherwise: md`At the top only the horizontal velocity is left, and it never changes. So $u \cos 37^\circ = 12$.`,
    hint: "Which part of the velocity is left at the top? How is that part linked to the speed at the kick and the angle?",
    right: md`The horizontal velocity never changes, so $u \cos 37^\circ = 12$ and $u = 12 \div \cos 37^\circ = 15\ \text{m s}^{-1}$.`,
    solution: [
      { title: "What is left at the top?", md: md`Only the horizontal velocity, which has stayed the same since the kick. It is $12\ \text{m s}^{-1}$.` },
      {
        title: "Link it to the launch speed",
        md: md`$$\begin{aligned} u \cos 37^\circ &= 12 \\ u &= \frac{12}{\cos 37^\circ} \\[4pt] &= 15\ \text{m s}^{-1} \end{aligned}$$`,
      },
    ],
    explain: angled,
  }),
];

const first: Question[] = [...quantities, ...graphs, ...equations, ...freeFall, ...projectiles];

/**
 * Revision 2 of every number question: the same question, marked by the
 * marking contract in place of a ± range (Phase 7.5.2, audit A01). Revision 1
 * stays, so an answer already given is still marked as it was.
 *
 * All 22 are calculations from stated values or from points on grid lines, so
 * each is `exact`. Whether any should be `measured`, and which roundings to
 * accept, is for the Physics reviewer.
 */
function remarked(q: Question): Question[] {
  if (q.format !== "number") return [];
  const { tolerance: _, ...answer } = q.answer;
  return [{ ...q, revision: 2, answer: { ...answer, marking: { rule: "exact" } } }];
}

/* ------------------------- Later revisions, one by one ------------------------- */

const firstOf = <F extends Question["format"]>(id: string, format: F) => {
  const question = first.find((q) => q.id === id);
  if (question?.format !== format) throw new Error(`No ${format} question "${id}" to revise`);
  return question as Extract<Question, { format: F }>;
};

/**
 * p21-train-sign, revision 2 (student experience audit, EDU-02). Revision 1
 * gave the velocity and the acceleration “at one moment” and then reasoned
 * about the velocity one and two seconds later, which only follows if the
 * acceleration stays the same. The prompt now says it does, for two seconds,
 * and every reply and step names that. The right answer, the choices and the
 * marking are unchanged. A draft like the rest: for the Physics reviewer.
 */
const TRAIN_SIGN_2: ChoiceQuestion = (() => {
  const q = firstOf("p21-train-sign", "choice");
  const [a, b, c, d] = q.choices;
  return {
    ...q,
    revision: 2,
    prompt: md`Forwards is positive. A train has a velocity of $-12\ \text{m s}^{-1}$. For the next 2 s its acceleration is constant at $-0.5\ \text{m s}^{-2}$.

What is the train doing during those 2 s?`,
    choices: [
      {
        ...a,
        reply: md`The direction is right. But a negative acceleration slows a train only when its velocity is **positive**. Here both are negative and the acceleration is constant, so the velocity is $-12.5\ \text{m s}^{-1}$ after 1 s and $-13\ \text{m s}^{-1}$ after 2 s: faster backwards.`,
      },
      {
        ...b,
        reply: md`Forwards is positive, so a velocity of $-12\ \text{m s}^{-1}$ means the train is moving **backwards**. The acceleration points the same way for the whole 2 s, so it speeds up.`,
      },
      c,
      d,
    ],
    hint: md`The acceleration is constant for these 2 s. Work out the velocity after 1 s.`,
    right: "Velocity and acceleration are both negative for the whole 2 s. They point the same way, so the train gets faster while moving backwards.",
    solution: [
      q.solution[0],
      {
        title: "Compare the two signs",
        md: md`The acceleration stays at $-0.5\ \text{m s}^{-2}$ for these 2 s, so each second the velocity changes by $-0.5\ \text{m s}^{-1}$. It goes from $-12$ to $-12.5$ to $-13\ \text{m s}^{-1}$, so the speed increases. Matching signs mean speeding up.`,
      },
    ],
  };
})();

const revised: Question[] = [TRAIN_SIGN_2];

export const EQUATIONS_OF_MOTION_QUESTIONS: QuestionBank = {
  course: COURSE,
  topicId: "2.1",
  skills: [
    { id: "distance-displacement", section: "quantities", title: "average velocity" },
    { id: "acceleration-sign", section: "quantities", title: "the sign of an acceleration" },
    { id: "signed-area", section: "motion-graphs", title: "areas on velocity–time graphs" },
    { id: "reading-graphs", section: "motion-graphs", title: "reading motion graphs" },
    { id: "gradient-acceleration", section: "motion-graphs", title: "gradients of velocity–time graphs" },
    { id: "tangent", section: "motion-graphs", title: "tangents" },
    { id: "choose-equation", section: "equations", title: "choosing an equation" },
    { id: "convert-units", section: "equations", title: "converting units" },
    { id: "derivation", section: "equations", title: "when the equations apply" },
    { id: "derive-equation", section: "equations", title: "deriving the equations" },
    { id: "vertical-throw", section: "free-fall", title: "objects thrown straight up" },
    { id: "measure-g", section: "free-fall", title: "measuring g" },
    { id: "independent-motion", section: "projectiles", title: "motion in two directions" },
    { id: "components", section: "projectiles", title: "the top of a projectile’s path" },
  ],
  misconceptions: [
    { id: "distance-as-displacement", label: "distance and displacement", said: "mixed up distance and displacement" },
    { id: "sign-of-direction", label: "the sign that shows direction", said: "mixed up the sign that shows direction" },
    { id: "negative-means-slowing", label: "taking a negative acceleration to mean slowing down", said: "took a negative acceleration to mean slowing down" },
    { id: "gradient-for-area", label: "using the gradient where the area was needed", said: "used the gradient where the area was needed" },
    { id: "area-for-gradient", label: "using the area where the gradient was needed", said: "used the area where the gradient was needed" },
    { id: "area-below-axis", label: "the area below the time axis", said: "slipped on the area below the time axis" },
    { id: "height-as-position", label: "reading a velocity–time graph as if it showed position", said: "read a velocity–time graph as if it showed position" },
    { id: "height-for-gradient", label: "reading the height of a line where its gradient was needed", said: "read the height of a line where its gradient was needed" },
    { id: "gradient-sign", label: "the sign of a gradient", said: "mixed up the sign of a gradient" },
    { id: "change-across-zero", label: "finding a change that goes past zero", said: "slipped on a change that goes past zero" },
    { id: "average-for-instant", label: "using an average for the velocity at one instant", said: "used an average for the velocity at one instant" },
    { id: "one-point-gradient", label: "finding a gradient from one point instead of two", said: "found a gradient from one point instead of two" },
    { id: "missing-factor-two", label: "losing the 2 or the ½ in an equation", said: "lost the 2 or the ½ in an equation" },
    { id: "rearranging-sign", label: "a sign when rearranging an equation", said: "slipped on a sign when rearranging an equation" },
    { id: "square-of-difference", label: "squaring a difference", said: "squared a difference instead of taking one square from the other" },
    { id: "distance-for-time", label: "dividing by distance instead of time", said: "divided by distance instead of time" },
    { id: "unknown-in-equation", label: "choosing an equation with a quantity you don’t have", said: "chose an equation with a quantity you didn’t have" },
    { id: "unconverted-units", label: "converting km h⁻¹ to m s⁻¹", said: "slipped on converting km h⁻¹ to m s⁻¹" },
    { id: "final-for-average", label: "using the final velocity as the average", said: "used the final velocity as the average" },
    { id: "turning-changes-acceleration", label: "thinking the acceleration changes when an object turns round", said: "thought the acceleration changes when an object turns round" },
    { id: "zero-acceleration-at-top", label: "taking the acceleration as zero at the highest point", said: "took the acceleration as zero at the highest point" },
    { id: "sign-of-g", label: "the sign of g", said: "mixed up the sign of g" },
    { id: "whole-flight-for-rise", label: "using the whole flight time for the way up", said: "used the whole flight time for the way up" },
    { id: "gradient-is-g", label: "how the gradient gives g", said: "mixed up how the gradient gives g" },
    { id: "inverse-effect", label: "how an error in time changes g", said: "mixed up how an error in time changes g" },
    { id: "offset-changes-gradient", label: "how a constant error affects a gradient", said: "mixed up how a constant error affects a gradient" },
    { id: "sideways-speed-changes-fall", label: "thinking sideways speed changes the time to fall", said: "thought sideways speed changes the time to fall" },
    { id: "mixed-components", label: "mixing horizontal and vertical motion", said: "mixed horizontal and vertical motion" },
    { id: "stops-at-top", label: "taking the whole velocity as zero at the highest point", said: "took the whole velocity as zero at the highest point" },
    { id: "wrong-component", label: "mixing up the horizontal and vertical parts of a velocity", said: "mixed up the horizontal and vertical parts of a velocity" },
  ],
  // One for each syllabus point, straight after the part it checks.
  checks: {
    // `from` moves a check once its section reaches that revision. Older revisions keep `after`. The number is
    // the section's own: the last section was unchanged in lesson revision 2, so its third draft is its revision 2.
    quantities: [{ question: "p21-swimmer", from: { revision: 3, after: "average-velocity" }, title: "Average velocity" }],
    "motion-graphs": [
      {
        question: "p21-scooter-parts",
        after: "reading-velocity-graphs",
        from: { revision: 3, after: "shapes-on-graphs" },
        title: "Which part has the greatest acceleration?",
      },
      { question: "p21-robot-route", after: "distance-and-speed-graphs", title: "Match a journey to its graph" },
      {
        question: "p21-robot",
        after: "starting-backwards",
        // Straight after the graph it transfers from (FLOW-01).
        from: { revision: 3, after: "turning-graph" },
        title: "Displacement when a robot turns back",
        invite: "Try the robot graph",
      },
      { question: "p21-tangent-cyclist", after: "tangents", title: "Velocity at one instant" },
    ],
    equations: [
      { question: "p21-overtake", after: "converting-units", title: "Choose an equation" },
      { question: "p21-derive-final", from: { revision: 3, after: "constant-acceleration" }, title: "Derive one yourself" },
    ],
    "free-fall": [
      { question: "p21-highest-point", after: "top-of-the-flight", from: { revision: 3, after: "up-and-down" }, title: "The highest point" },
      { question: "p21-g-axes", from: { revision: 3, after: "late-release" }, title: "Plot a graph to find g" },
    ],
    projectiles: [
      { question: "p21-two-marbles", after: "time-to-fall", title: "Two marbles, one table" },
      { question: "p21-kicked-ball", from: { revision: 2, after: "kicked-at-an-angle" }, title: "Speed at the highest point" },
    ],
  },
  // Kept out of ordinary sets, so each is new when a later check needs it.
  reserves: {
    "distance-displacement": "p21-lift",
    "acceleration-sign": "p21-cart-readings",
    "signed-area": "p21-shuttle",
    "reading-graphs": "p21-model-train",
    "gradient-acceleration": "p21-lorry",
    tangent: "p21-ramp-trolley",
    "choose-equation": "p21-cyclist-brakes",
    "convert-units": "p21-van-slows",
    derivation: "p21-bouncing-ball",
    "derive-equation": "p21-derive-triangle",
    "vertical-throw": "p21-return-time",
    "measure-g": "p21-height-error",
    "independent-motion": "p21-cliff",
    components: "p21-football",
  },
  // Offered, never set, after two misses on the skill. A trial: see TRY-01 in the student experience audit.
  smaller: {
    "acceleration-sign": {
      revision: 1,
      review,
      prompt: "Leave the signs out for now and picture two arrows. A bike is moving to the left (←). Its acceleration points to the right (→).\n\nWhat happens to its speed?",
      choices: [
        { md: "It slows down", reply: "Yes. The arrows point opposite ways, so it slows down. That is true whichever direction you call positive. Now give each arrow its own sign.", right: true },
        { md: "It speeds up", reply: "That would need both arrows to point the same way. Here the acceleration points against the motion, so it slows down." },
        { md: "It depends which way is positive", reply: "The signs depend on that, but what the bike does can’t. The arrows point opposite ways, so it slows down." },
      ],
    },
    "signed-area": {
      revision: 1,
      review,
      prompt: "Leave the numbers out for now. For part of a journey, a velocity–time graph is **below** the time axis.\n\nWhich way is the object moving during that part?",
      choices: [
        { md: "Backwards", reply: "Yes. The velocity is negative there, so it is moving in the negative direction. That area takes away from the displacement, but still adds to the distance.", right: true },
        { md: "Forwards, but more slowly", reply: "Moving forwards slowly is a small **positive** velocity, just above the axis. Below the axis the velocity is negative, so it is moving backwards." },
        { md: "It is standing still", reply: "Standing still is a velocity of zero, on the axis itself. Below the axis the velocity is negative, so it is moving backwards." },
      ],
    },
  },
  questions: [...first, ...first.flatMap(remarked), ...revised],
  notes: {
    "p21-train-sign@2":
      "The prompt gave the velocity and acceleration at one moment, and the replies then reasoned about the velocity one and two seconds later (student experience audit, EDU-02). It now states that the acceleration is constant for 2 s, and replies a and b, the hint, the reason and the second step say so. The right answer, the four choices and the marking are unchanged.",
  },
};
