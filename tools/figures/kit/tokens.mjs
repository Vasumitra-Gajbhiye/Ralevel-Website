// The only colours, sizes and limits a figure may use. Change a value here and every figure changes.

export const TOKENS = {
  desk: {
    light: {
      page: "#ffffff", paper: "#ffffff", ink: "#0b2b45", soft: "#6b93a8", grid: "#dcf1f6", desk: "#e6f6fa",
      sky: "#d5ecf2", teal: "#94cfde", yellow: "#ffe08a", green: "#8fd8b4", greenTint: "#e2f7ea",
      cyan: "#0891b2", cyanTint: "#a5e8f4", cyanText: "#0e7490",
      indigo: "#4f46e5", indigoTint: "#d3d4ff", indigoMid: "#a5a6f9", indigoText: "#4338ca",
      coral: "#e2571e", coralTint: "#ffd0b8", coralText: "#b9430f",
    },
    dark: {
      page: "#0a2233", paper: "#123347", ink: "#e6f7fb", soft: "#7aa5b8", grid: "#143a4e", desk: "#103044",
      sky: "#255468", teal: "#357a92", yellow: "#8a6a1a", green: "#23765a", greenTint: "#123f3b",
      cyan: "#06a5c4", cyanTint: "#0d5f75", cyanText: "#5fdcf2",
      indigo: "#7f7bf5", indigoTint: "#3b3a94", indigoMid: "#5a57cf", indigoText: "#b0aeff",
      coral: "#ee7340", coralTint: "#87421f", coralText: "#ffab86",
    },
  },
  plate: {
    light: { page: "#ffffff", ink: "#0d1b24", soft: "#566b77", hair: "#b9c7ce", cyan: "#0891b2", cyanText: "#0e7490", cyanTint: "#a5e8f4", wash: "#e6f8fc" },
    dark: { page: "#08161d", ink: "#e3eef2", soft: "#93a9b4", hair: "#3a505c", cyan: "#25b9d8", cyanText: "#6fe0f5", cyanTint: "#0f6277", wash: "#0d2b37" },
  },
};

/** What things are made of. Parts ask for a material, and each style answers with its own fill. */
export const MATERIALS = {
  desk: { plain: "sky", metal: "teal", glass: "none", liquid: "cyanTint", wood: "yellow", warm: "coralTint", second: "indigoTint", living: "green", dark: "ink", card: "paper" },
  plate: { plain: "page", metal: "page", glass: "none", liquid: "wash", wood: "page", warm: "wash", second: "wash", living: "cyanTint", dark: "ink", card: "page" },
};

/** Colours that carry a meaning in Desk ink. A figure must say in its brief what each one it uses stands for. */
export const MEANING = ["cyan", "indigo", "coral"];

/** One arrow shape and one colour per quantity, in every figure we make. */
export const QUANTITIES = {
  displacement: { c: "indigo", dot: true, heads: 1 },
  velocity: { c: "cyan", heads: 1 },
  acceleration: { c: "coral", heads: 2 },
  force: { c: "coral", heads: 1 },
  current: { c: "cyan", heads: 1 },
  flow: { c: "cyan", heads: 1 },
  field: { c: "indigo", heads: 1 },
  change: { c: "coral", heads: 1 },
  plain: { c: "ink", heads: 1 },
};

/** `use` decides the style, the canvas and the limits. Sizes are in viewBox units. */
export const USES = {
  notes: { style: "desk", width: 640, height: [260, 660], minText: 21, maxLabels: 12 },
  flashcard: { style: "desk", width: 640, height: [280, 480], minText: 25, maxLabels: 6, maxKB: 100, maxElements: 1000 },
  cover: { style: "desk", width: 1200, height: [420, 420], minText: 28, maxLabels: 4 },
  question: { style: "plate", width: 640, height: [200, 660], minText: 22, maxLabels: 12 },
  "question-cover": { style: "plate", width: 1200, height: [420, 420], minText: 28, maxLabels: 4 },
  sheet: { style: null, width: null, height: [100, 4000], minText: 16, maxLabels: 999 }, // reference sheets only
};

/** Plain text size, in viewBox units (640 wide). Flashcards are shown smaller, so their words start bigger. */
export const TEXT = { desk: { size: 23, tag: 23, big: 28 }, plate: { size: 25, tag: 25, big: 30 }, flashcard: { size: 26, tag: 26, big: 31 } };
