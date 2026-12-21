export type Question = {
  prompt: string;
  options: [string, string, string, string];
  answer: number;
  explanation: string;
};

// Original short questions. Prompts also stand alone for written recall.
export const sets: Record<string, Question[]> = {
  Mathematics: [
    {
      prompt: "Find the gradient of y = 2x³ − 5x at x = 2.",
      options: ["7", "14", "19", "24"],
      answer: 2,
      explanation:
        "Differentiate to get 6x² − 5. Substituting 2 gives 24 − 5 = 19.",
    },
    {
      prompt: "A geometric sequence begins 12, 6, 3. Find its sum to infinity.",
      options: ["24", "21", "18", "36"],
      answer: 0,
      explanation: "The common ratio is ½. The sum is 12 ÷ (1 − ½) = 24.",
    },
    {
      prompt: "Evaluate the integral of 3x² + 2 from x = 0 to x = 2.",
      options: ["6", "8", "10", "12"],
      answer: 3,
      explanation:
        "An antiderivative is x³ + 2x. Its value rises from 0 to 8 + 4 = 12.",
    },
    {
      prompt:
        "Independent events A and B have probabilities 0.4 and 0.5. Find the probability that exactly one occurs.",
      options: ["0.2", "0.5", "0.7", "0.9"],
      answer: 1,
      explanation:
        "A alone has probability 0.4 × 0.5. B alone has probability 0.6 × 0.5. Add these to get 0.5.",
    },
  ],
  Physics: [
    {
      prompt:
        "A 2 kg trolley starts from rest. A constant resultant force of 6 N acts for 4 s. What is its final speed?",
      options: ["3 m/s", "12 m/s", "24 m/s", "48 m/s"],
      answer: 1,
      explanation:
        "F = ma gives an acceleration of 3 m/s². Multiply by 4 s to get 12 m/s.",
    },
    {
      prompt:
        "A progressive wave travels at 240 m/s with a frequency of 80 Hz. Find its wavelength.",
      options: ["⅓ m", "160 m", "320 m", "3 m"],
      answer: 3,
      explanation: "Use v = fλ. Dividing 240 by 80 gives a wavelength of 3 m.",
    },
    {
      prompt:
        "Two resistors of 6 Ω and 3 Ω are connected in parallel. Find their combined resistance.",
      options: ["2 Ω", "3 Ω", "4.5 Ω", "9 Ω"],
      answer: 0,
      explanation: "The reciprocals add. 1/R = 1/6 + 1/3 = 1/2, so R = 2 Ω.",
    },
    {
      prompt:
        "What physical quantity is represented by the signed area under a velocity–time graph?",
      options: [
        "Distance travelled",
        "Acceleration",
        "Displacement",
        "Change in momentum",
      ],
      answer: 2,
      explanation:
        "Integrating velocity over time gives displacement. Negative velocity contributes negative area.",
    },
  ],
  Chemistry: [
    {
      prompt:
        "How many moles of solute are in 25 cm³ of a 0.20 mol/dm³ solution?",
      options: ["5 mol", "0.50 mol", "0.0050 mol", "0.050 mol"],
      answer: 2,
      explanation:
        "25 cm³ is 0.025 dm³. Multiply by 0.20 mol/dm³ to obtain 0.0050 mol.",
    },
    {
      prompt: "What is the oxidation number of sulfur in SO₄²⁻?",
      options: ["+6", "+4", "−2", "+8"],
      answer: 0,
      explanation:
        "The four oxygen atoms contribute −8. Sulfur must contribute +6 to give the ion its overall charge of −2.",
    },
    {
      prompt: "Predict the shape of a gaseous ammonia molecule.",
      options: [
        "Trigonal planar",
        "Linear",
        "Tetrahedral",
        "Trigonal pyramidal",
      ],
      answer: 3,
      explanation:
        "Nitrogen has three bonding pairs and one lone pair. The four pairs are arranged tetrahedrally, giving the molecule a pyramidal shape.",
    },
    {
      prompt:
        "For N₂(g) + 3H₂(g) ⇌ 2NH₃(g), how does decreasing the volume at constant temperature affect the equilibrium position?",
      options: [
        "Shifts left",
        "Shifts right",
        "No change",
        "Depends only on the catalyst",
      ],
      answer: 1,
      explanation:
        "Compression favours the side with fewer gas molecules. Four moles of gas on the left form two on the right.",
    },
  ],
  Biology: [
    {
      prompt: "Where in a eukaryotic cell does glycolysis occur?",
      options: [
        "Cytosol",
        "Mitochondrial matrix",
        "Nucleus",
        "Thylakoid space",
      ],
      answer: 0,
      explanation:
        "Glycolysis splits glucose into two pyruvate molecules in the cytosol.",
    },
    {
      prompt:
        "Which bonds between adjacent amino acids are broken when a protein is hydrolysed?",
      options: [
        "Ionic bonds",
        "Hydrogen bonds",
        "Peptide bonds",
        "Glycosidic bonds",
      ],
      answer: 2,
      explanation:
        "A peptide bond joins the carboxyl group of one amino acid to the amino group of the next.",
    },
    {
      prompt:
        "A double-stranded DNA sample contains 18% adenine. What percentage of its bases are guanine?",
      options: ["18%", "32%", "36%", "64%"],
      answer: 1,
      explanation:
        "Thymine also accounts for 18%. Guanine and cytosine share the remaining 64% equally.",
    },
    {
      prompt: "Which plant tissue transports sucrose from a source to a sink?",
      options: ["Epidermis", "Xylem", "Palisade mesophyll", "Phloem"],
      answer: 3,
      explanation: "Sucrose moves by translocation through phloem sieve tubes.",
    },
  ],
  "Computer Science": [
    {
      prompt:
        "How many distinct values can an unsigned 8-bit integer represent?",
      options: ["8", "128", "255", "256"],
      answer: 3,
      explanation:
        "Each bit has two possible values, so there are 2⁸ = 256 patterns, from 0 to 255.",
    },
    {
      prompt:
        "Which data structure removes the most recently added item first?",
      options: [
        "Queue",
        "Stack",
        "Set",
        "Priority queue ordered by smallest value",
      ],
      answer: 1,
      explanation:
        "A stack uses last in, first out. A pop removes the item most recently pushed.",
    },
    {
      prompt: "Write the two’s complement representation of −5 using 8 bits.",
      options: ["11111011", "10000101", "11111010", "00000101"],
      answer: 0,
      explanation:
        "Start with 00000101, invert the bits to obtain 11111010 and add one.",
    },
    {
      prompt:
        "What is the tight worst-case time complexity of binary search on a sorted array of n elements?",
      options: ["Θ(1)", "Θ(n)", "Θ(log n)", "Θ(n²)"],
      answer: 2,
      explanation:
        "Each comparison roughly halves the remaining search space, so the number of comparisons grows logarithmically.",
    },
  ],
  Economics: [
    {
      prompt:
        "Price rises by 5% and quantity demanded falls by 15%. Find the signed price elasticity of demand.",
      options: ["−⅓", "−3", "+3", "−10"],
      answer: 1,
      explanation:
        "Divide the percentage change in quantity demanded by the percentage change in price, giving −15 ÷ 5 = −3.",
    },
    {
      prompt:
        "A firm has fixed costs of £400 and variable costs of £6 per unit. Find average total cost at an output of 100 units.",
      options: ["£4", "£6", "£10", "£406"],
      answer: 2,
      explanation:
        "Total cost is £400 + 100 × £6 = £1,000. Divide by 100 units.",
    },
    {
      prompt:
        "What term describes a fall in the inflation rate from 7% to 3% while the general price level continues to rise?",
      options: ["Disinflation", "Deflation", "Depreciation", "Recession"],
      answer: 0,
      explanation:
        "Disinflation means that prices are rising more slowly. Deflation would mean a falling general price level.",
    },
    {
      prompt: "What is the opportunity cost of choosing an activity?",
      options: [
        "All cash expenditure",
        "Total revenue",
        "The cost of all alternatives combined",
        "The value of the next best alternative forgone",
      ],
      answer: 3,
      explanation:
        "Only the best alternative that is given up counts when measuring opportunity cost.",
    },
  ],
};

export function missedQuestions(questions: Question[], results: boolean[]) {
  return questions.filter((_, i) => results[i] === false);
}
