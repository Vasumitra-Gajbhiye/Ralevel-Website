import "server-only";

// Recorded drafts and solutions for rehearsing an AI drafting job. Some are
// wrong on purpose, to show where each kind of mistake is caught.

import type { AnswerInput } from "../practice/types";
import type { QuestionBody, SectionBody } from "./types";

const md = String.raw;

export type Solved = { answer?: AnswerInput; working: string; defensible?: string[]; concerns?: string[] };
export type Recording = { note: string; drafts: QuestionBody[]; solved: Solved };

export const RECORDED_SOURCE = "Syllabus 2025–2027, page 17, and the approved notes on motion graphs";
const explain = { section: "motion-graphs", block: "gradient-and-area", title: "Gradient and area" };

const tram = (value: number, sum: string): QuestionBody => ({
  format: "number",
  skill: "signed-area",
  points: ["2.1.3", "2.1.2"],
  difficulty: 2,
  marks: 1,
  prompt: "The graph shows the velocity of a model tram along a straight track for 5 s.\n\nWhat distance does the tram travel in these 5 s?",
  graph: { start: 6, end: -4, duration: 5 },
  reveal: "area",
  answer: { value, unit: "m", marking: { rule: "exact" }, md: md`$${value}\ \text{m}$` },
  sum,
  units: ["m", "m/s", "m/s2"],
  slips: [
    {
      value: value === 13 ? 5 : 13,
      reply: "This takes the area below the axis away. Distance adds the size of every area, because moving back still covers ground.",
      misconception: "distance-as-displacement",
    },
    {
      value: 9,
      reply: "This stops at 3 s. The tram then moves back for 2 s, and that counts towards the distance too.",
      misconception: "area-below-axis",
    },
  ],
  otherwise: "Find when the velocity is zero. Then work out the size of each triangle and add them.",
  hint: "The tram turns round when the line crosses the time axis. What does it do after that?",
  right: md`The areas are $9\ \text{m}$ forwards and $4\ \text{m}$ back, and distance adds both.`,
  solution: [
    {
      title: "Find when it turns round",
      md: md`The velocity falls by $10\ \text{m s}^{-1}$ in 5 s, which is $2\ \text{m s}^{-1}$ each second. It reaches zero after $6 \div 2 = 3\ \text{s}$.`,
    },
    {
      title: "Find the size of each area",
      md: md`Forwards: $\tfrac{1}{2} \times 3 \times 6 = 9\ \text{m}$

Back: $\tfrac{1}{2} \times 2 \times 4 = 4\ \text{m}$`,
    },
    { title: "Add them", md: md`$9 + 4 = 13\ \text{m}$` },
  ],
  explain,
});

const lift = (last: string): QuestionBody => ({
  format: "choice",
  skill: "reading-graphs",
  points: ["2.1.2"],
  difficulty: 1,
  marks: 1,
  prompt: "The velocity–time graph for a lift is a horizontal line above the time axis.\n\nWhat does this show?",
  answer: "a",
  choices: [
    { id: "a", md: "The lift moves with a steady velocity" },
    { id: "b", md: "The lift has zero acceleration", reply: "Think about what the height of the line tells you." },
    { id: "c", md: "The lift is at rest", reply: "At rest, the line would lie on the time axis.", misconception: "height-as-position" },
    { id: "d", md: last, reply: "The line would slope upwards." },
  ],
  hint: "What does the height of the line tell you?",
  right: "The height of the line is the velocity, and it doesn’t change.",
  solution: [{ title: "Read the height", md: "The line stays at one height above the axis, so the velocity stays the same." }],
  explain,
});

const puck = (value: number, shown: string, sum: string, working: string): QuestionBody => ({
  format: "number",
  skill: "gradient-acceleration",
  points: ["2.1.5"],
  difficulty: 2,
  marks: 1,
  prompt: md`An ice hockey puck slides at $+5.0\ \text{m s}^{-1}$, hits a soft barrier and leaves at $-3.0\ \text{m s}^{-1}$. It touches the barrier for 0.40 s, and its velocity–time graph is a straight line for this time.

What is its acceleration?`,
  answer: { value, unit: "m/s2", marking: { rule: "exact" }, md: md`$${shown}\ \text{m s}^{-2}$` },
  sum,
  units: ["m", "m/s", "m/s2"],
  slips: [
    {
      value: value === -20 ? -5 : -20,
      reply: md`The velocity goes from $+5.0$ to $-3.0\ \text{m s}^{-1}$, past zero. Take the starting velocity from the final one and keep both signs.`,
      misconception: "change-across-zero",
    },
    { value: 20, reply: "The size is right. The velocity falls, so the gradient is negative.", misconception: "gradient-sign" },
  ],
  otherwise: "Acceleration is the change in velocity divided by the time it takes. Keep the sign of each velocity.",
  hint: "The puck changes direction. How far does the line drop altogether?",
  right: `The gradient is the change in velocity over the time: ${working}.`,
  solution: [
    { title: "Find the change in velocity", md: "Take the starting velocity from the final velocity, and keep both signs." },
    { title: "Divide by the time", md: working },
  ],
  explain,
});

/** By skill. */
export const QUESTION_RECORDINGS: Readonly<Record<string, Recording>> = {
  "signed-area": {
    note: "A new distance question where the motion turns back",
    // Gives the displacement first. The site works out the areas from the graph and refuses it.
    drafts: [tram(5, "(6*3)/2-(4*2)/2"), tram(13, "(6*3)/2+(4*2)/2")],
    solved: { answer: { text: "13", unit: "m" }, working: "It stops at 3 s. Areas of 9 m and 4 m, so 13 m in total." },
  },
  "reading-graphs": {
    note: "What a flat line on a velocity–time graph means",
    // Two choices are true. The checker says so each time, and a person has to take over.
    drafts: [lift("The lift is speeding up"), lift("The lift is getting faster"), lift("The lift is gaining speed")],
    solved: {
      answer: { choice: "a" },
      working: "A flat line above the axis is a steady velocity. That also means zero acceleration.",
      defensible: ["a", "b"],
    },
  },
  "gradient-acceleration": {
    note: "Acceleration when the velocity changes direction",
    // Loses a sign, and its own sum repeats the mistake. Only solving it blind finds this.
    drafts: [
      puck(-5, "-5.0", "(3-5)/0.4", md`$(3.0 - 5.0) \div 0.40 = -5.0\ \text{m s}^{-2}$`),
      puck(-20, "-20", "(-3-5)/0.4", md`$(-3.0 - 5.0) \div 0.40 = -20\ \text{m s}^{-2}$`),
    ],
    solved: {
      answer: { text: "-20", unit: "m/s2" },
      working: "Change in velocity is −3.0 − 5.0 = −8.0 m/s. Over 0.40 s that is −20 m/s².",
      concerns: ["The puck is treated as slowing evenly while it touches the barrier. The question says so."],
    },
  },
};

export const NOTES_RECORDING = {
  note: "Adds the journey that ends where it began to quick revision",
  solved: { working: "Read the full notes and the quick revision side by side. They agree." } as Solved,
  draft(notes: SectionBody): SectionBody {
    const point = "End where you started and your displacement is zero, however far you travelled.";
    const [first, ...rest] = notes.quick.points.filter((p) => p !== point);
    return { ...notes, quick: { ...notes.quick, points: [first, point, ...rest] } };
  },
};

/** What can be rehearsed. */
export const RECORDED = {
  questions: { section: "motion-graphs", skills: Object.keys(QUESTION_RECORDINGS) },
  notes: { section: "quantities", skills: [] as string[] },
};
