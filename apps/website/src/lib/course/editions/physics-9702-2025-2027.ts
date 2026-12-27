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
const aiTranscribed = (page: string, note?: string): Review => ({
  status: "unverified",
  note: [
    `Transcribed by AI from 2025–2027 syllabus Version 2 (October 2026), printed ${page}; not yet checked by a person. Summaries are paraphrased.`,
    note,
  ]
    .filter(Boolean)
    .join(" "),
});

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
        {
          id: "1.1",
          title: "Physical quantities",
          pointsReview: aiTranscribed("page 16"),
          points: [
            { id: "1.1.1", summary: "Recognise that every physical quantity combines a number and a unit" },
            { id: "1.1.2", summary: "Estimate sensible values for physical quantities covered in this course" },
          ],
        },
        {
          id: "1.2",
          title: "SI units",
          pointsReview: aiTranscribed("page 16"),
          points: [
            { id: "1.2.1", summary: "Recall five SI base quantities and units: mass (kg), length (m), time (s), current (A) and temperature (K)" },
            { id: "1.2.2", summary: "Write derived units in terms of SI base units and apply them to quantities in this course" },
            { id: "1.2.3", summary: "Check whether physical equations are homogeneous using SI base units" },
            { id: "1.2.4", summary: "Recall and apply SI prefixes and symbols for base and derived units: p, n, μ, m, c, d, k, M, G and T" },
          ],
        },
        {
          id: "1.3",
          title: "Errors and uncertainties",
          pointsReview: aiTranscribed("page 16"),
          points: [
            { id: "1.3.1", summary: "Explain how random errors and systematic errors (including zero errors) affect readings" },
            { id: "1.3.2", summary: "Distinguish precision from accuracy" },
            { id: "1.3.3", summary: "Find the uncertainty of a derived quantity by adding absolute or percentage uncertainties" },
          ],
        },
        {
          id: "1.4",
          title: "Scalars and vectors",
          pointsReview: aiTranscribed("page 16"),
          points: [
            { id: "1.4.1", summary: "Distinguish scalar and vector quantities and name examples of each from this course" },
            { id: "1.4.2", summary: "Add and subtract vectors that lie in the same plane" },
            { id: "1.4.3", summary: "Resolve a vector into two components at right angles" },
          ],
        },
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
        {
          id: "3.1",
          title: "Momentum and Newton’s laws of motion",
          pointsReview: aiTranscribed("page 17"),
          points: [
            { id: "3.1.1", summary: "Explain mass as the property of a body that resists changes to its motion" },
            { id: "3.1.2", summary: "Recall and apply F = ma, recognising that resultant force and acceleration share the same direction" },
            { id: "3.1.3", summary: "Define and calculate linear momentum as mass multiplied by velocity" },
            { id: "3.1.4", summary: "Define and apply force as the rate of change of momentum" },
            { id: "3.1.5", summary: "State and apply Newton’s three laws of motion" },
            { id: "3.1.6", summary: "Explain weight as the gravitational force on a mass and recall that it equals mass times free-fall acceleration" },
          ],
        },
        {
          id: "3.2",
          title: "Non-uniform motion",
          pointsReview: aiTranscribed("page 18"),
          points: [
            { id: "3.2.1", summary: "Describe friction, viscous drag and air resistance qualitatively, assuming drag grows with speed (no coefficients needed)" },
            { id: "3.2.2", summary: "Explain qualitatively how objects move under gravity when air resistance acts" },
            { id: "3.2.3", summary: "Recognise that a resistive force can cause an object to reach a constant terminal velocity" },
          ],
        },
        {
          id: "3.3",
          title: "Linear momentum and its conservation",
          pointsReview: aiTranscribed("page 18", "Outcome 3.3.3 has Version 1 update bars in the PDF."),
          points: [
            { id: "3.3.1", summary: "State the principle of conservation of momentum" },
            { id: "3.3.2", summary: "Apply momentum conservation to 1D and 2D elastic and inelastic collisions (no coefficient of restitution needed)" },
            { id: "3.3.3", summary: "Recall that elastic collisions conserve total kinetic energy and have equal relative approach and separation speeds" },
            { id: "3.3.4", summary: "Recognise that total momentum stays constant during interactions even when kinetic energy changes" },
          ],
        },
      ],
    },
    {
      id: "4",
      stage: "as",
      title: "Forces, density and pressure",
      topics: [
        {
          id: "4.1",
          title: "Turning effects of forces",
          pointsReview: aiTranscribed("page 18"),
          points: [
            { id: "4.1.1", summary: "Treat an object’s weight as acting through a single point, its centre of gravity" },
            { id: "4.1.2", summary: "Define and calculate the moment of a force" },
            { id: "4.1.3", summary: "Recognise a couple as two forces that cause turning without net translation" },
            { id: "4.1.4", summary: "Define and calculate the torque of a couple" },
          ],
        },
        {
          id: "4.2",
          title: "Equilibrium of forces",
          pointsReview: aiTranscribed("page 18"),
          points: [
            { id: "4.2.1", summary: "State and apply the principle of moments" },
            { id: "4.2.2", summary: "Recognise that a system is in equilibrium when resultant force and resultant torque are both zero" },
            { id: "4.2.3", summary: "Represent coplanar forces in equilibrium with a closed vector triangle" },
          ],
        },
        {
          id: "4.3",
          title: "Density and pressure",
          pointsReview: aiTranscribed("page 19"),
          points: [
            { id: "4.3.1", summary: "Define and use density" },
            { id: "4.3.2", summary: "Define and use pressure" },
            { id: "4.3.3", summary: "Derive the hydrostatic pressure formula Δp = ρgΔh from density and pressure" },
            { id: "4.3.4", summary: "Apply Δp = ρgΔh to solve problems" },
            { id: "4.3.5", summary: "Explain upthrust in a fluid as arising from hydrostatic pressure differences" },
            { id: "4.3.6", summary: "Calculate upthrust using F = ρgV (Archimedes’ principle)" },
          ],
        },
      ],
    },
    {
      id: "5",
      stage: "as",
      title: "Work, energy and power",
      topics: [
        {
          id: "5.1",
          title: "Energy conservation",
          pointsReview: aiTranscribed("page 19"),
          points: [
            { id: "5.1.1", summary: "Explain work, and recall and apply work done = force × displacement along the force’s line of action" },
            { id: "5.1.2", summary: "Recall and apply conservation of energy" },
            { id: "5.1.3", summary: "Recall efficiency as useful output energy divided by total input energy" },
            { id: "5.1.4", summary: "Solve problems using efficiency" },
            { id: "5.1.5", summary: "Define power as rate of doing work" },
            { id: "5.1.6", summary: "Solve problems using P = W / t" },
            { id: "5.1.7", summary: "Derive and apply P = Fv" },
          ],
        },
        {
          id: "5.2",
          title: "Gravitational potential energy and kinetic energy",
          pointsReview: aiTranscribed("page 19"),
          points: [
            { id: "5.2.1", summary: "Derive ΔEₚ = mgΔh for a uniform gravitational field using W = Fs" },
            { id: "5.2.2", summary: "Recall and apply ΔEₚ = mgΔh in a uniform gravitational field" },
            { id: "5.2.3", summary: "Derive Eₖ = ½mv² from the constant-acceleration motion equations" },
            { id: "5.2.4", summary: "Recall and apply Eₖ = ½mv²" },
          ],
        },
      ],
    },
    {
      id: "6",
      stage: "as",
      title: "Deformation of solids",
      topics: [
        {
          id: "6.1",
          title: "Stress and strain",
          pointsReview: aiTranscribed("page 20"),
          points: [
            { id: "6.1.1", summary: "Recognise that tensile and compressive forces deform bodies (treated in 1D only)" },
            { id: "6.1.2", summary: "Use the terms load, extension, compression and limit of proportionality correctly" },
            { id: "6.1.3", summary: "Recall and apply Hooke’s law" },
            { id: "6.1.4", summary: "Recall and apply spring constant k = F / x" },
            { id: "6.1.5", summary: "Define and use stress, strain and the Young modulus" },
            { id: "6.1.6", summary: "Describe a practical method to find the Young modulus of a metal wire" },
          ],
        },
        {
          id: "6.2",
          title: "Elastic and plastic behaviour",
          pointsReview: aiTranscribed("page 20"),
          points: [
            { id: "6.2.1", summary: "Use the terms elastic deformation, plastic deformation and elastic limit correctly" },
            { id: "6.2.2", summary: "Recognise that work done equals the area beneath a force–extension graph" },
            { id: "6.2.3", summary: "Below the limit of proportionality, find elastic potential energy from the force–extension graph’s area" },
            { id: "6.2.4", summary: "Recall and apply Eₚ = ½Fx = ½kx² within the limit of proportionality" },
          ],
        },
      ],
    },
    {
      id: "7",
      stage: "as",
      title: "Waves",
      topics: [
        {
          id: "7.1",
          title: "Progressive waves",
          pointsReview: aiTranscribed("page 20"),
          points: [
            { id: "7.1.1", summary: "Describe wave motion using examples such as ropes, springs and ripple tanks" },
            { id: "7.1.2", summary: "Use the terms displacement, amplitude, phase difference, period, frequency, wavelength and speed" },
            { id: "7.1.3", summary: "Explain how to read amplitude and frequency from a cathode-ray oscilloscope using y-gain and time-base" },
            { id: "7.1.4", summary: "Derive v = fλ from speed, frequency and wavelength definitions" },
            { id: "7.1.5", summary: "Recall and apply v = fλ" },
            { id: "7.1.6", summary: "Recognise that progressive waves carry energy" },
            { id: "7.1.7", summary: "Recall and apply intensity = power / area and intensity ∝ (amplitude)² for progressive waves" },
          ],
        },
        {
          id: "7.2",
          title: "Transverse and longitudinal waves",
          pointsReview: aiTranscribed("page 21"),
          points: [
            { id: "7.2.1", summary: "Compare the features of transverse and longitudinal waves" },
            { id: "7.2.2", summary: "Interpret graphs representing transverse and longitudinal waves" },
          ],
        },
        {
          id: "7.3",
          title: "Doppler effect for sound waves",
          pointsReview: aiTranscribed("page 21"),
          points: [
            { id: "7.3.1", summary: "Recognise that a sound source moving relative to a stationary observer shifts the observed frequency (moving observer not required)" },
            { id: "7.3.2", summary: "Apply fₒ = fₛv / (v ± vₛ) for a sound source moving relative to a stationary observer" },
          ],
        },
        {
          id: "7.4",
          title: "Electromagnetic spectrum",
          pointsReview: aiTranscribed("page 21"),
          points: [
            { id: "7.4.1", summary: "State that every electromagnetic wave is transverse and travels at speed c in free space" },
            { id: "7.4.2", summary: "Recall approximate free-space wavelength ranges for the main spectrum regions, from radio waves to γ-rays" },
            { id: "7.4.3", summary: "Recall that visible light spans roughly 400–700 nm in free space" },
          ],
        },
        {
          id: "7.5",
          title: "Polarisation",
          pointsReview: aiTranscribed("page 21", "Outcome 7.5.2 has Version 1 update bars in the PDF."),
          points: [
            { id: "7.5.1", summary: "Recognise that only transverse waves can be polarised" },
            { id: "7.5.2", summary: "Recall and apply Malus’s law (I = I₀ cos²θ) for plane-polarised EM waves through one or more filters (unpolarised wave calculations not required)" },
          ],
        },
      ],
    },
    {
      id: "8",
      stage: "as",
      title: "Superposition",
      topics: [
        {
          id: "8.1",
          title: "Stationary waves",
          pointsReview: aiTranscribed("page 22"),
          points: [
            { id: "8.1.1", summary: "Explain and apply the principle of superposition" },
            { id: "8.1.2", summary: "Describe stationary-wave experiments with microwaves, stretched strings and air columns (no end corrections needed)" },
            { id: "8.1.3", summary: "Show graphically how stationary waves form and mark nodes and antinodes" },
            { id: "8.1.4", summary: "Explain how to find wavelength from node or antinode spacing in a stationary wave" },
          ],
        },
        {
          id: "8.2",
          title: "Diffraction",
          pointsReview: aiTranscribed("page 22"),
          points: [
            { id: "8.2.1", summary: "Explain what diffraction is" },
            { id: "8.2.2", summary: "Describe diffraction experiments and how gap width relative to wavelength affects spreading (e.g. ripple tank)" },
          ],
        },
        {
          id: "8.3",
          title: "Interference",
          pointsReview: aiTranscribed("page 22"),
          points: [
            { id: "8.3.1", summary: "Explain what interference and coherence mean" },
            { id: "8.3.2", summary: "Describe two-source interference experiments with water waves, sound, light and microwaves" },
            { id: "8.3.3", summary: "State and explain the conditions needed to observe two-source interference fringes" },
            { id: "8.3.4", summary: "Recall and apply λ = ax / D for double-slit light interference" },
          ],
        },
        {
          id: "8.4",
          title: "The diffraction grating",
          pointsReview: aiTranscribed("page 22"),
          points: [
            { id: "8.4.1", summary: "Recall and apply d sin θ = nλ" },
            { id: "8.4.2", summary: "Describe how to measure light’s wavelength with a diffraction grating (no spectrometer needed)" },
          ],
        },
      ],
    },
    {
      id: "9",
      stage: "as",
      title: "Electricity",
      topics: [
        {
          id: "9.1",
          title: "Electric current",
          pointsReview: aiTranscribed("page 23"),
          points: [
            { id: "9.1.1", summary: "Explain electric current as moving charge carriers" },
            { id: "9.1.2", summary: "Recognise that charge carriers carry quantised charge" },
            { id: "9.1.3", summary: "Recall and apply Q = It" },
            { id: "9.1.4", summary: "Apply I = Anvq for a conductor, where n is charge-carrier number density" },
          ],
        },
        {
          id: "9.2",
          title: "Potential difference and power",
          pointsReview: aiTranscribed("page 23"),
          points: [
            { id: "9.2.1", summary: "Define potential difference as energy transferred per unit charge across a component" },
            { id: "9.2.2", summary: "Recall and apply V = W / Q" },
            { id: "9.2.3", summary: "Recall and apply P = VI, P = I²R and P = V² / R" },
          ],
        },
        {
          id: "9.3",
          title: "Resistance and resistivity",
          pointsReview: aiTranscribed("page 23"),
          points: [
            { id: "9.3.1", summary: "Define resistance" },
            { id: "9.3.2", summary: "Recall and apply V = IR" },
            { id: "9.3.3", summary: "Sketch I–V graphs for a constant-temperature metal, a semiconductor diode and a filament lamp" },
            { id: "9.3.4", summary: "Explain why higher current heats a filament lamp and raises its resistance" },
            { id: "9.3.5", summary: "State Ohm’s law" },
            { id: "9.3.6", summary: "Recall and apply R = ρL / A" },
            { id: "9.3.7", summary: "Recognise that an LDR’s resistance falls as light intensity rises" },
            { id: "9.3.8", summary: "Recognise that a thermistor’s resistance falls as temperature rises (negative temperature coefficient assumed)" },
          ],
        },
      ],
    },
    {
      id: "10",
      stage: "as",
      title: "D.C. circuits",
      topics: [
        {
          id: "10.1",
          title: "Practical circuits",
          pointsReview: aiTranscribed("page 24"),
          points: [
            { id: "10.1.1", summary: "Recall and apply the standard circuit symbols listed in section 6 of the syllabus" },
            { id: "10.1.2", summary: "Draw and read circuit diagrams using the standard symbols from section 6 of the syllabus" },
            { id: "10.1.3", summary: "Define and apply e.m.f. as energy transferred per unit charge around a full circuit" },
            { id: "10.1.4", summary: "Compare e.m.f. and p.d. using energy transfer ideas" },
            { id: "10.1.5", summary: "Explain how internal resistance affects the terminal potential difference of a source" },
          ],
        },
        {
          id: "10.2",
          title: "Kirchhoff’s laws",
          pointsReview: aiTranscribed("page 24"),
          points: [
            { id: "10.2.1", summary: "Recall Kirchhoff’s first law and link it to conservation of charge" },
            { id: "10.2.2", summary: "Recall Kirchhoff’s second law and link it to conservation of energy" },
            { id: "10.2.3", summary: "Derive the combined resistance formula for resistors in series using Kirchhoff’s laws" },
            { id: "10.2.4", summary: "Apply the series resistors formula" },
            { id: "10.2.5", summary: "Derive the combined resistance formula for resistors in parallel using Kirchhoff’s laws" },
            { id: "10.2.6", summary: "Apply the parallel resistors formula" },
            { id: "10.2.7", summary: "Apply Kirchhoff’s laws to analyse simple circuits" },
          ],
        },
        {
          id: "10.3",
          title: "Potential dividers",
          pointsReview: aiTranscribed("page 24"),
          points: [
            { id: "10.3.1", summary: "Explain how a potential divider circuit operates" },
            { id: "10.3.2", summary: "Recall and apply the potentiometer method for comparing potential differences" },
            { id: "10.3.3", summary: "Explain how a galvanometer detects zero current in null methods" },
            { id: "10.3.4", summary: "Explain how LDRs and thermistors in potential dividers produce light- or temperature-dependent voltages" },
          ],
        },
      ],
    },
    {
      id: "11",
      stage: "as",
      title: "Particle physics",
      topics: [
        {
          id: "11.1",
          title: "Atoms, nuclei and radiation",
          pointsReview: aiTranscribed("page 25"),
          points: [
            { id: "11.1.1", summary: "Deduce that atoms have a tiny nucleus from α-particle scattering observations" },
            { id: "11.1.2", summary: "Describe the nuclear model of the atom with protons, neutrons and orbiting electrons" },
            { id: "11.1.3", summary: "Distinguish nucleon number from proton number" },
            { id: "11.1.4", summary: "Recognise isotopes as atoms of the same element differing only in neutron count" },
            { id: "11.1.5", summary: "Use nuclide notation (nucleon number A superscript, proton number Z subscript before symbol X)" },
            { id: "11.1.6", summary: "Recognise that charge and nucleon number are conserved in nuclear reactions" },
            { id: "11.1.7", summary: "Describe the makeup, mass and charge of α, β⁻ (electrons), β⁺ (positrons) and γ radiation" },
            { id: "11.1.8", summary: "Recognise antiparticles as matching mass with opposite charge, with the positron as the electron’s antiparticle" },
            { id: "11.1.9", summary: "State that β⁻ decay emits electron antineutrinos and β⁺ decay emits electron neutrinos" },
            { id: "11.1.10", summary: "Explain why α-particles have discrete energies while β-particles span a continuous range due to (anti)neutrino emission" },
            { id: "11.1.11", summary: "Write balanced α- and β-decay equations (e.g. ²³⁸₉₂U → ²³⁴₉₀Th + ⁴₂α)" },
            { id: "11.1.12", summary: "Use the unified atomic mass unit (u) for measuring mass" },
          ],
        },
        {
          id: "11.2",
          title: "Fundamental particles",
          pointsReview: aiTranscribed("page 25"),
          points: [
            { id: "11.2.1", summary: "Recognise quarks as fundamental particles in six flavours: up, down, strange, charm, top and bottom" },
            { id: "11.2.2", summary: "Recall and use each quark’s charge, knowing antiquarks carry the opposite charge (no other quark properties needed)" },
            { id: "11.2.3", summary: "Recall that protons and neutrons are composite particles and give their quark makeup" },
            { id: "11.2.4", summary: "Classify hadrons as baryons (three quarks) or mesons (one quark and one antiquark)" },
            { id: "11.2.5", summary: "Describe how quark composition changes in β⁻ and β⁺ decay" },
            { id: "11.2.6", summary: "Recall that electrons and neutrinos are leptons, which are fundamental particles" },
          ],
        },
      ],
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
