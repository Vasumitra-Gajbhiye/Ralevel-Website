import type { EnabledWidgetKind, InteractiveBlock } from "./index";

// Exemplary widget blocks used by the staff gallery, unit tests, and the notes
// MCP's get_examples tool. Every entry must pass schema validation and checks
// with zero problems.

export type WidgetSample = {
  slug: string;
  label: string;
  topic: string;
  block: InteractiveBlock;
};

export const WIDGET_SAMPLES: readonly WidgetSample[] = [
  /* --------------------------- Formula explorer --------------------------- */
  {
    slug: "newtons-second-law",
    label: "Newton's second law",
    topic: "3.1 Momentum and Newton's laws",
    block: {
      id: "sample-f-ma",
      kind: "interactive",
      widget: "formula-explorer",
      caption: "Resultant force equals mass multiplied by acceleration when the mass stays constant.",
      predict: {
        prompt: "With mass 4 kg and acceleration 2.5 m s⁻², what is the resultant force?",
        choices: [
          { value: 6.5, reply: "That adds mass and acceleration. Force is the product, m × a." },
          { value: 10, reply: "Yes: 4 kg × 2.5 m s⁻² gives 10 N." },
          { value: 1.6, reply: "That divides mass by acceleration instead of multiplying." },
          { value: 20, reply: "There is no factor of 2 in F = ma." },
        ],
      },
      settings: {
        title: "Resultant force",
        tex: "F = m a",
        expression: "m * a",
        quantities: [
          { id: "m", symbol: "m", name: "Mass", unit: "kg", min: 0.5, max: 10, step: 0.5, start: 4 },
          { id: "a", symbol: "a", name: "Acceleration", unit: "m s⁻²", min: -5, max: 10, step: 0.5, start: 2.5 },
        ],
        result: { id: "F", symbol: "F", name: "Resultant force", unit: "N", sigFigs: 3 },
        holdable: ["m", "a"],
        condition: "Applies to a body of constant mass.",
        presets: [
          { label: "Double the mass", values: { m: 8, a: 2.5 } },
          { label: "Zero acceleration", values: { a: 0 } },
          { label: "Braking backwards", values: { m: 4, a: -3 } },
        ],
      },
    },
  },
  {
    slug: "kinetic-energy",
    label: "Kinetic energy",
    topic: "5.2 Gravitational and kinetic energy",
    block: {
      id: "sample-ke",
      kind: "interactive",
      widget: "formula-explorer",
      caption: "Notice how doubling the speed multiplies kinetic energy by four because speed is squared.",
      settings: {
        title: "Kinetic energy",
        tex: "E_k = \\tfrac{1}{2} m v^2",
        expression: "0.5 * m * v^2",
        quantities: [
          { id: "m", symbol: "m", name: "Mass", unit: "kg", min: 1, max: 20, step: 1, start: 2 },
          { id: "v", symbol: "v", name: "Speed", unit: "m s⁻¹", min: 0, max: 12, step: 1, start: 4 },
        ],
        result: { id: "E_k", symbol: "Eₖ", name: "Kinetic energy", unit: "J", sigFigs: 3 },
        holdable: ["m", "v"],
        condition: "Applies to non-relativistic speeds (much less than the speed of light).",
        presets: [
          { label: "Double the speed", values: { m: 2, v: 8 } },
          { label: "Double the mass", values: { m: 4, v: 4 } },
        ],
      },
    },
  },
  {
    slug: "gravitational-pe",
    label: "Gravitational potential energy",
    topic: "5.2 Gravitational and kinetic energy",
    block: {
      id: "sample-gpe",
      kind: "interactive",
      widget: "formula-explorer",
      caption: "Uses the Cambridge data-sheet value g = 9.81 m s⁻² automatically.",
      settings: {
        title: "Change in gravitational potential energy",
        tex: "\\Delta E_p = m g \\Delta h",
        expression: "m * g * dh",
        quantities: [
          { id: "m", symbol: "m", name: "Mass", unit: "kg", min: 0.5, max: 10, step: 0.5, start: 2 },
          { id: "dh", symbol: "Δh", name: "Height change", unit: "m", min: 0, max: 20, step: 0.5, start: 5 },
        ],
        result: { id: "Ep", symbol: "ΔEₚ", name: "Potential energy change", unit: "J", sigFigs: 3 },
        holdable: ["m"],
        condition: "Near the Earth's surface where g is uniform (9.81 m s⁻²).",
        presets: [
          { label: "Half the height", values: { dh: 2.5 } },
          { label: "10 m lift", values: { dh: 10 } },
        ],
      },
    },
  },

  /* ---------------------------- Graph explorer ---------------------------- */
  {
    slug: "velocity-time-line",
    label: "Velocity–time line",
    topic: "2.1 Equations of motion",
    block: {
      id: "sample-vt-graph",
      kind: "interactive",
      widget: "graph-explorer",
      caption: "A straight velocity–time line reproducing displacement (signed area), distance (total area), acceleration (gradient), and graph comparison.",
      predict: {
        prompt: "What is the displacement over the 4 s journey from 6 m s⁻¹ to −2 m s⁻¹?",
        choices: [
          { value: 8, reply: "Yes: 9 m forwards minus 1 m backwards gives 8 m displacement." },
          { value: 10, reply: "10 m is the total distance (9 + 1). Displacement subtracts the area below the axis." },
          { value: 9, reply: "9 m is only the forwards area in the first 3 s." },
          { value: -2, reply: "−2 m s⁻² is the gradient (acceleration), not the displacement." },
        ],
      },
      settings: {
        title: "Velocity–time graph",
        axes: {
          x: { label: "Time", unit: "s", min: 0, max: 6, tickStep: 1 },
          y: { label: "Velocity", unit: "m s⁻¹", min: -8, max: 8, tickStep: 4 },
        },
        curves: [
          {
            id: "vt",
            label: "Velocity",
            expression: "u + (v_end - u) * x / T",
            colorRole: "cyan",
            xMin: "0",
            xMax: "T",
          },
        ],
        parameters: [
          { id: "u", symbol: "u", name: "Start velocity", unit: "m s⁻¹", min: -8, max: 8, step: 1, start: 6 },
          { id: "v_end", symbol: "v", name: "End velocity", unit: "m s⁻¹", min: -8, max: 8, step: 1, start: -2 },
          { id: "T", symbol: "T", name: "Time taken", unit: "s", min: 1, max: 6, step: 1, start: 4 },
        ],
        readouts: {
          gradient: { at: "T / 2", label: "Acceleration", unit: "m s⁻²" },
          area: { from: "0", to: "T", label: "Displacement", unit: "m", showTotal: true, totalLabel: "Distance" },
          intercepts: true,
        },
        allowCompare: true,
        rescaleRule: "fixed",
        predictTarget: "area",
        presets: [
          { label: "At rest", values: { u: 0, v_end: 0, T: 4 } },
          { label: "Steady", values: { u: 4, v_end: 4, T: 4 } },
          { label: "From rest", values: { u: 0, v_end: 6, T: 4 } },
          { label: "Always backwards", values: { u: -2, v_end: -6, T: 4 } },
        ],
        tablePoints: 7,
      },
    },
  },
  {
    slug: "free-fall-displacement",
    label: "Constant acceleration parabola",
    topic: "2.1 Equations of motion",
    block: {
      id: "sample-st-curve",
      kind: "interactive",
      widget: "graph-explorer",
      caption: "Displacement grows with the square of time for constant acceleration from rest.",
      settings: {
        title: "Displacement–time curve",
        axes: {
          x: { label: "Time", unit: "s", min: 0, max: 4, tickStep: 1 },
          y: { label: "Displacement", unit: "m", min: 0, max: 40, tickStep: 10 },
        },
        curves: [
          { id: "disp", label: "Displacement", expression: "u * x + 0.5 * a * x^2", colorRole: "indigo" },
        ],
        parameters: [
          { id: "u", symbol: "u", name: "Initial velocity", unit: "m s⁻¹", min: 0, max: 4, step: 0.5, start: 0 },
          { id: "a", symbol: "a", name: "Acceleration", unit: "m s⁻²", min: 0, max: 3, step: 0.5, start: 2 },
        ],
        readouts: {
          gradient: { at: "2", label: "Velocity at 2 s", unit: "m s⁻¹" },
          intercepts: true,
        },
        allowCompare: true,
        rescaleRule: "fixed",
        presets: [
          { label: "From rest", values: { u: 0, a: 2 } },
          { label: "Constant speed", values: { u: 4, a: 0 } },
        ],
        tablePoints: 5,
      },
    },
  },
  {
    slug: "wave-phase-compare",
    label: "Two waves in phase",
    topic: "7.1 Progressive waves",
    block: {
      id: "sample-wave-graph",
      kind: "interactive",
      widget: "graph-explorer",
      caption: "Compare a reference wave with a second wave shifted in phase and amplitude.",
      settings: {
        title: "Two progressive waves",
        axes: {
          x: { label: "Position", unit: "m", min: 0, max: 4, tickStep: 1 },
          y: { label: "Displacement", unit: "cm", min: -5, max: 5, tickStep: 2 },
        },
        angleMode: "deg",
        curves: [
          { id: "w1", label: "Reference wave", expression: "2 * sin(180 * x)", colorRole: "cyan", style: "solid" },
          { id: "w2", label: "Shifted wave", expression: "A * sin(180 * x + phi)", colorRole: "indigo", style: "dashed" },
        ],
        parameters: [
          { id: "A", symbol: "A", name: "Amplitude", unit: "cm", min: 1, max: 4, step: 0.5, start: 2 },
          { id: "phi", symbol: "φ", name: "Phase shift", unit: "°", min: -180, max: 180, step: 30, start: 90 },
        ],
        rescaleRule: "fit",
        presets: [
          { label: "In phase", values: { A: 2, phi: 0 } },
          { label: "Antiphase", values: { A: 2, phi: 180 } },
        ],
        tablePoints: 9,
      },
    },
  },

  /* ----------------------------- Vector board ----------------------------- */
  {
    slug: "add-perpendicular-forces",
    label: "Add two perpendicular forces",
    topic: "4.1 Turning effects & vectors",
    block: {
      id: "sample-vec-add",
      kind: "interactive",
      widget: "vector-board",
      caption: "Drag either force arrow tip-to-tail to see how the resultant magnitude and direction update.",
      predict: {
        prompt: "What is the magnitude of the resultant of 6 N east and 8 N north?",
        choices: [
          { value: 14, reply: "14 N is the arithmetic sum. Because the forces are perpendicular, use Pythagoras." },
          { value: 10, reply: "Yes: √(6² + 8²) = √100 = 10 N." },
          { value: 2, reply: "2 N is the difference if they acted in opposite directions." },
          { value: 7, reply: "7 N is the average magnitude, not the resultant." },
        ],
      },
      settings: {
        title: "Tip-to-tail force addition",
        task: "add",
        scale: { maxMagnitude: 10, unit: "N", tickStep: 2 },
        vectors: [
          { id: "f1", label: "F₁", colorRole: "coral", x: 6, y: 0 },
          { id: "f2", label: "F₂", colorRole: "cyan", x: 0, y: 8 },
        ],
        predictTarget: "resultant-magnitude",
      },
    },
  },
  {
    slug: "resolve-pull-force",
    label: "Resolve a pulling force",
    topic: "4.2 Forces in equilibrium",
    block: {
      id: "sample-vec-resolve",
      kind: "interactive",
      widget: "vector-board",
      caption: "Split a force into perpendicular horizontal and vertical components.",
      predict: {
        prompt: "A 10 N force acts at 36.9° above the horizontal. What is its horizontal component?",
        choices: [
          { value: 6, reply: "6 N is the vertical component (10 sin 36.9°)." },
          { value: 8, reply: "Yes: 10 cos 36.9° ≈ 8.0 N." },
          { value: 10, reply: "10 N is the total magnitude along the line of action." },
          { value: 5, reply: "5 N would require an angle of 60°." },
        ],
      },
      settings: {
        title: "Resolve a force into components",
        task: "resolve",
        scale: { maxMagnitude: 12, unit: "N", tickStep: 2 },
        vectors: [
          { id: "pull", label: "T", colorRole: "coral", magnitude: 10, angleDeg: 36.87 },
        ],
        axisLabels: { x: "Horizontal", y: "Vertical" },
        predictTarget: "x-component",
      },
    },
  },
  {
    slug: "resolve-on-slope",
    label: "Resolve weight on a 30° slope",
    topic: "4.2 Forces in equilibrium",
    block: {
      id: "sample-vec-slope",
      kind: "interactive",
      widget: "vector-board",
      caption: "Rotate the axes to match a 30° ramp so one component lies parallel to the slope.",
      settings: {
        title: "Weight resolved along a 30° slope",
        task: "resolve",
        scale: { maxMagnitude: 12, unit: "N", tickStep: 2 },
        vectors: [
          { id: "weight", label: "W", colorRole: "coral", magnitude: 10, angleDeg: 270 },
        ],
        axisAngleDeg: 30,
        axisLabels: { x: "Parallel to slope", y: "Perpendicular to slope" },
      },
    },
  },

  /* ------------------------- Step-through figure -------------------------- */
  {
    slug: "free-fall-experiment",
    label: "Measuring g with a light gate",
    topic: "2.1 Equations of motion",
    block: {
      id: "sample-step-freefall",
      kind: "interactive",
      widget: "step-through-figure",
      caption: "Step through the apparatus setup, release, and graph analysis used to determine g.",
      settings: {
        title: "Measuring free fall",
        stages: [
          {
            id: "setup",
            title: "Set up the electromagnet and trapdoor",
            figure: { id: "free-fall-setup", revision: 1 },
            explanation: "Hold a steel ball beneath the electromagnet and place the light gate or trapdoor a measured distance s below it.",
          },
          {
            id: "drop",
            title: "Release the ball and start the timer",
            figure: { id: "free-fall-drop", revision: 1 },
            explanation: "Cutting the current releases the ball from rest (u = 0) and starts the timer simultaneously to remove reaction-time error.",
          },
          {
            id: "analyse",
            title: "Repeat and plot s against t²",
            figure: { id: "free-fall-graph", revision: 1 },
            explanation: "Since s = ½gt², a straight line through the origin has gradient ½g, so g = 2 × gradient.",
          },
        ],
      },
    },
  },
  {
    slug: "derive-suvat-area",
    label: "Deriving s = ut + ½at²",
    topic: "2.1 Equations of motion",
    block: {
      id: "sample-step-suvat",
      kind: "interactive",
      widget: "step-through-figure",
      caption: "Split the trapezium under a straight velocity–time line into a rectangle and a triangle.",
      settings: {
        title: "Area under a velocity–time graph",
        stages: [
          {
            id: "rect",
            title: "Rectangle for initial velocity",
            figure: { id: "vt-rectangle", revision: 1 },
            explanation: "The bottom rectangle has width t and height u, giving area u × t.",
          },
          {
            id: "tri",
            title: "Triangle for the speed gained",
            figure: { id: "vt-triangle", revision: 1 },
            explanation: "The top triangle has base t and height (v − u) = at, giving area ½at².",
          },
          {
            id: "sum",
            title: "Add both areas",
            figure: { id: "vt-combined", revision: 1 },
            explanation: "Total displacement is the sum: s = ut + ½at² (valid only for constant acceleration).",
          },
        ],
      },
    },
  },
];

export function samplesForWidget<K extends EnabledWidgetKind>(kind: K): WidgetSample[] {
  return WIDGET_SAMPLES.filter((s) => s.block.widget === kind);
}
