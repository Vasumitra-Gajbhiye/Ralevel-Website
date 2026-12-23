// Cambridge International AS & A Level Physics 9702, exam years 2025–2027.
//
// Nothing in this file is approved by a Physics reviewer yet. Statuses say
// exactly how far each part has been checked. Only change a status to
// "approved" with the reviewer's name and a reference to their decision.

import type { Edition, EditionAssociations, Review } from "../types";

const SYLLABUS = "https://www.cambridgeinternational.org/Images/664565-2025-2027-syllabus.pdf";
const UPDATE = "https://www.cambridgeinternational.org/Images/766563-2025-2027-syllabus-update.pdf";

const notTranscribed: Review = { status: "unverified", note: "Points not transcribed yet." };
const sourceChecked = (note?: string): Review => ({ status: "source-checked", source: SYLLABUS, note });

const topic = (id: string, title: string) => ({
  id,
  title,
  points: [],
  pointsReview: notTranscribed,
});

export const PHYSICS_9702_2025_2027: Edition = {
  key: "cambridge/physics/9702/2025-2027",
  board: "cambridge",
  subject: "physics",
  code: "9702",
  years: "2025-2027",
  title: "Cambridge International AS & A Level Physics 9702",
  source: {
    syllabusUrl: SYLLABUS,
    updateUrl: UPDATE,
    version: "2025–2027 syllabus Version 2 (October 2026) and its update notice, which changes only a weblink on page 63",
  },
  stages: [
    { id: "as", label: "AS Level", papers: ["1", "2", "3"] },
    { id: "a2", label: "A Level additional content", papers: ["4", "5"] },
  ],
  structureReview: sourceChecked(
    "All 25 chapter and 76 topic titles and their order compared with printed pages 16–39 on 21 Dec 2026. Awaiting Physics reviewer approval.",
  ),
  // Exam year 2027 is the pilot cohort. Kept staff-only until a reviewer
  // approves the structure and the 2.1 points.
  selectable: false,
  chapters: [
    {
      id: "1",
      stage: "as",
      title: "Physical quantities and units",
      topics: [
        topic("1.1", "Physical quantities"),
        topic("1.2", "SI units"),
        topic("1.3", "Errors and uncertainties"),
        topic("1.4", "Scalars and vectors"),
      ],
    },
    {
      id: "2",
      stage: "as",
      title: "Kinematics",
      topics: [
        {
          id: "2.1",
          title: "Equations of motion",
          pointsReview: sourceChecked(
            "Nine outcomes and numbers compared with printed page 17. Unchanged in 2028–2030. Summaries are paraphrased.",
          ),
          points: [
            { id: "2.1.1", summary: "Define and use distance, displacement, speed, velocity and acceleration" },
            { id: "2.1.2", summary: "Represent distance, displacement, speed, velocity and acceleration with graphs" },
            { id: "2.1.3", summary: "Find displacement from the area under a velocity–time graph" },
            { id: "2.1.4", summary: "Find velocity from the gradient of a displacement–time graph" },
            { id: "2.1.5", summary: "Find acceleration from the gradient of a velocity–time graph" },
            { id: "2.1.6", summary: "Derive the equations of uniformly accelerated motion in a straight line" },
            { id: "2.1.7", summary: "Solve problems with those equations, including free fall without air resistance" },
            { id: "2.1.8", summary: "Describe an experiment to measure the acceleration of free fall" },
            { id: "2.1.9", summary: "Explain motion with uniform velocity in one direction and uniform acceleration at right angles" },
          ],
        },
      ],
    },
    {
      id: "3",
      stage: "as",
      title: "Dynamics",
      topics: [
        topic("3.1", "Momentum and Newton’s laws of motion"),
        topic("3.2", "Non-uniform motion"),
        topic("3.3", "Linear momentum and its conservation"),
      ],
    },
    {
      id: "4",
      stage: "as",
      title: "Forces, density and pressure",
      topics: [
        topic("4.1", "Turning effects of forces"),
        topic("4.2", "Equilibrium of forces"),
        topic("4.3", "Density and pressure"),
      ],
    },
    {
      id: "5",
      stage: "as",
      title: "Work, energy and power",
      topics: [
        topic("5.1", "Energy conservation"),
        topic("5.2", "Gravitational potential energy and kinetic energy"),
      ],
    },
    {
      id: "6",
      stage: "as",
      title: "Deformation of solids",
      topics: [topic("6.1", "Stress and strain"), topic("6.2", "Elastic and plastic behaviour")],
    },
    {
      id: "7",
      stage: "as",
      title: "Waves",
      topics: [
        topic("7.1", "Progressive waves"),
        topic("7.2", "Transverse and longitudinal waves"),
        topic("7.3", "Doppler effect for sound waves"),
        topic("7.4", "Electromagnetic spectrum"),
        topic("7.5", "Polarisation"),
      ],
    },
    {
      id: "8",
      stage: "as",
      title: "Superposition",
      topics: [
        topic("8.1", "Stationary waves"),
        topic("8.2", "Diffraction"),
        topic("8.3", "Interference"),
        topic("8.4", "The diffraction grating"),
      ],
    },
    {
      id: "9",
      stage: "as",
      title: "Electricity",
      topics: [
        topic("9.1", "Electric current"),
        topic("9.2", "Potential difference and power"),
        topic("9.3", "Resistance and resistivity"),
      ],
    },
    {
      id: "10",
      stage: "as",
      title: "D.C. circuits",
      topics: [
        topic("10.1", "Practical circuits"),
        topic("10.2", "Kirchhoff’s laws"),
        topic("10.3", "Potential dividers"),
      ],
    },
    {
      id: "11",
      stage: "as",
      title: "Particle physics",
      topics: [topic("11.1", "Atoms, nuclei and radiation"), topic("11.2", "Fundamental particles")],
    },
    {
      id: "12",
      stage: "a2",
      title: "Motion in a circle",
      topics: [
        topic("12.1", "Kinematics of uniform circular motion"),
        topic("12.2", "Centripetal acceleration"),
      ],
    },
    {
      id: "13",
      stage: "a2",
      title: "Gravitational fields",
      topics: [
        topic("13.1", "Gravitational field"),
        topic("13.2", "Gravitational force between point masses"),
        topic("13.3", "Gravitational field of a point mass"),
        topic("13.4", "Gravitational potential"),
      ],
    },
    {
      id: "14",
      stage: "a2",
      title: "Temperature",
      topics: [
        topic("14.1", "Thermal equilibrium"),
        topic("14.2", "Temperature scales"),
        topic("14.3", "Specific heat capacity and specific latent heat"),
      ],
    },
    {
      id: "15",
      stage: "a2",
      title: "Ideal gases",
      topics: [
        topic("15.1", "The mole"),
        topic("15.2", "Equation of state"),
        topic("15.3", "Kinetic theory of gases"),
      ],
    },
    {
      id: "16",
      stage: "a2",
      title: "Thermodynamics",
      topics: [topic("16.1", "Internal energy"), topic("16.2", "The first law of thermodynamics")],
    },
    {
      id: "17",
      stage: "a2",
      title: "Oscillations",
      topics: [
        topic("17.1", "Simple harmonic oscillations"),
        topic("17.2", "Energy in simple harmonic motion"),
        topic("17.3", "Damped and forced oscillations, resonance"),
      ],
    },
    {
      id: "18",
      stage: "a2",
      title: "Electric fields",
      topics: [
        topic("18.1", "Electric fields and field lines"),
        topic("18.2", "Uniform electric fields"),
        topic("18.3", "Electric force between point charges"),
        topic("18.4", "Electric field of a point charge"),
        topic("18.5", "Electric potential"),
      ],
    },
    {
      id: "19",
      stage: "a2",
      title: "Capacitance",
      topics: [
        topic("19.1", "Capacitors and capacitance"),
        topic("19.2", "Energy stored in a capacitor"),
        topic("19.3", "Discharging a capacitor"),
      ],
    },
    {
      id: "20",
      stage: "a2",
      title: "Magnetic fields",
      topics: [
        topic("20.1", "Concept of a magnetic field"),
        topic("20.2", "Force on a current-carrying conductor"),
        topic("20.3", "Force on a moving charge"),
        topic("20.4", "Magnetic fields due to currents"),
        topic("20.5", "Electromagnetic induction"),
      ],
    },
    {
      id: "21",
      stage: "a2",
      title: "Alternating currents",
      topics: [
        topic("21.1", "Characteristics of alternating currents"),
        topic("21.2", "Rectification and smoothing"),
      ],
    },
    {
      id: "22",
      stage: "a2",
      title: "Quantum physics",
      topics: [
        topic("22.1", "Energy and momentum of a photon"),
        topic("22.2", "Photoelectric effect"),
        topic("22.3", "Wave-particle duality"),
        topic("22.4", "Energy levels in atoms and line spectra"),
      ],
    },
    {
      id: "23",
      stage: "a2",
      title: "Nuclear physics",
      topics: [
        topic("23.1", "Mass defect and nuclear binding energy"),
        topic("23.2", "Radioactive decay"),
      ],
    },
    {
      id: "24",
      stage: "a2",
      title: "Medical physics",
      topics: [
        topic("24.1", "Production and use of ultrasound"),
        topic("24.2", "Production and use of X-rays"),
        topic("24.3", "PET scanning"),
      ],
    },
    {
      id: "25",
      stage: "a2",
      title: "Astronomy and cosmology",
      topics: [
        topic("25.1", "Standard candles"),
        topic("25.2", "Stellar radii"),
        topic("25.3", "Hubble’s law and the Big Bang theory"),
      ],
    },
  ],
};

const legacy: Review = {
  status: "unverified",
  note: "Matched to the published Topic record by code and topic number. Content not reviewed.",
};
const route = (topicId: string, chapterSlug: string, slug: string) => ({
  topicId,
  level: "as-level",
  chapterSlug,
  slug,
  review: legacy,
});
const proposed: Review = { status: "unverified", note: "Proposed in Phase 1. Needs a Physics reviewer." };

export const PHYSICS_9702_2025_2027_ASSOCIATIONS: EditionAssociations = {
  // URL slugs are frozen here. Changing a title never changes these.
  routes: [
    route("1.1", "physical-quantities-and-units", "physical-quantities"),
    route("1.2", "physical-quantities-and-units", "si-units"),
    route("1.3", "physical-quantities-and-units", "errors-and-uncertainties"),
    route("1.4", "physical-quantities-and-units", "scalars-and-vectors"),
    route("2.1", "kinematics", "equations-of-motion"),
    route("3.1", "dynamics", "momentum-and-newton-s-laws-of-motion"),
    route("3.2", "dynamics", "non-uniform-motion"),
    route("3.3", "dynamics", "linear-momentum-and-its-conservation"),
    route("4.1", "forces-density-and-pressure", "turning-effects-of-forces"),
    route("4.2", "forces-density-and-pressure", "equilibrium-of-forces"),
    route("4.3", "forces-density-and-pressure", "density-and-pressure"),
    route("5.1", "work-energy-and-power", "energy-conservation"),
    route("5.2", "work-energy-and-power", "gravitational-potential-energy-and-kinetic-energy"),
    route("6.1", "deformation-of-solids", "stress-and-strain"),
    route("6.2", "deformation-of-solids", "elastic-and-plastic-behaviour"),
    route("7.1", "waves", "progressive-waves"),
    route("7.2", "waves", "transverse-and-longitudinal-waves"),
    route("7.3", "waves", "doppler-effect-for-sound-waves"),
    route("7.4", "waves", "electromagnetic-spectrum"),
    route("7.5", "waves", "polarisation"),
    route("8.1", "superposition", "stationary-waves"),
    route("8.2", "superposition", "diffraction"),
    route("8.3", "superposition", "interference"),
    route("8.4", "superposition", "the-diffraction-grating"),
    route("9.1", "electricity", "electric-current"),
    route("9.2", "electricity", "potential-difference-and-power"),
    route("9.3", "electricity", "resistance-and-resistivity"),
    route("10.1", "d-c-circuits", "practical-circuits"),
    route("10.2", "d-c-circuits", "kirchhoff-s-laws"),
    route("10.3", "d-c-circuits", "potential-dividers"),
    route("11.1", "particle-physics", "atoms-nuclei-and-radiation"),
    route("11.2", "particle-physics", "fundamental-particles"),
  ],
  // The legacy chapter guide spells this chapter differently from its route,
  // so /learn/.../d-c-circuits cannot find its guide today.
  chapterGuideSlugs: { "10": "dc-circuits" },
  lessons: [
    {
      topicId: "2.1",
      review: proposed,
      sections: [
        { id: "quantities", title: "Describing motion", points: ["2.1.1"], searchTerms: ["scalar vector"], purpose: "What distance, displacement, velocity and acceleration mean" },
        {
          id: "motion-graphs",
          title: "Motion graphs",
          points: ["2.1.2", "2.1.3", "2.1.4", "2.1.5"],
          searchTerms: ["speed–time distance–time v-t s-t slope", "changing direction change of direction reversal reversing turning point turns around going backwards"],
          purpose: "Read areas, gradients and changes of direction from a graph",
        },
        {
          id: "equations",
          title: "Equations for uniform acceleration",
          points: ["2.1.6", "2.1.7"],
          searchTerms: ["suvat constant acceleration formula"],
          purpose: "Choose the equation that fits, and derive all four",
        },
        {
          id: "free-fall",
          title: "Free fall and measuring g",
          points: ["2.1.8", "2.1.7"],
          searchTerms: ["gravity practical", "thrown upwards highest point top of the flight dropped"],
          purpose: "Objects thrown up or dropped, and the experiment for g",
        },
        {
          id: "projectiles",
          title: "Motion in two directions",
          points: ["2.1.9"],
          searchTerms: ["projectile projectiles perpendicular horizontal vertical"],
          purpose: "Split a launch into sideways and vertical motion",
        },
      ],
      // Proposed. A reviewer confirms that each block really covers its point.
      evidence: {
        "2.1.1": { section: "quantities", explain: "distance-and-displacement", example: "average-velocity", quick: ["displacement", "change in position"] },
        // No quick statement says how to draw a motion as a graph yet, so this one is reported as missing.
        "2.1.2": { section: "motion-graphs", explain: "reading-velocity-graphs", example: "three-graphs", quick: ["sketch"], write: "sketch-a-motion" },
        "2.1.3": { section: "motion-graphs", explain: "area-with-signs", example: "starting-backwards", quick: ["area below", "negative displacement"] },
        "2.1.4": { section: "motion-graphs", explain: "tangents", example: "secant-tangent", quick: ["displacement–time", "gradient is velocity"] },
        "2.1.5": { section: "motion-graphs", explain: "gradient-and-area", example: "starting-backwards", quick: ["velocity–time", "gradient is acceleration"] },
        "2.1.6": { section: "equations", explain: "deriving-the-equations", example: "area-split", quick: ["to derive them"], write: "deriving-the-equations" },
        "2.1.7": { section: "equations", explain: "choosing-an-equation", example: "converting-units", quick: ["condition", "constant acceleration"] },
        "2.1.8": { section: "free-fall", explain: "finding-g", example: "sample-readings", quick: ["measuring", "plot"], write: "finding-g" },
        "2.1.9": { section: "projectiles", explain: "separate-directions", example: "off-the-table", quick: ["horizontal and vertical", "share only the time"] },
      },
    },
  ],
  headings: [
    // The legacy body repeats the lesson title as its first heading.
    { topicId: "2.1", heading: "equations of motion", section: null, review: proposed },
    { topicId: "2.1", heading: "key quantities", section: "quantities", review: proposed },
    { topicId: "2.1", heading: "definitions and relationships", section: "quantities", review: proposed },
    { topicId: "2.1", heading: "graphical representation", section: "motion-graphs", review: proposed },
    { topicId: "2.1", heading: "determining quantities from graphs", section: "motion-graphs", review: proposed },
    { topicId: "2.1", heading: "equations of uniformly accelerated motion", section: "equations", review: proposed },
    { topicId: "2.1", heading: "derivation of equations", section: "equations", review: proposed },
    { topicId: "2.1", heading: "free fall", section: "free-fall", review: proposed },
    { topicId: "2.1", heading: "experimental determination of g", section: "free-fall", review: proposed },
    { topicId: "2.1", heading: "motion in perpendicular directions", section: "projectiles", review: proposed },
  ],
  // None approved. The local CAIE AS outline covers only 7.1 and 8.1 points,
  // and nobody has frozen a revision for this edition.
  outlineSnapshots: [],
};
