/**
 * pnpm db:seed-flashcards
 *
 * Adds a few example decks to YOUR local dev database: one live, one waiting
 * for review and one draft. Safe to re-run: existing decks are left alone.
 * Refuses to run against anything but the local database.
 */
import { resolveLocalMongoUri } from "../../../scripts/db/guard";

const ACTOR = { userId: "seed", name: "Seed script", canPublish: true, via: "web" as const };

const DECKS = [
  {
    title: "Waves: key definitions",
    topic: "Waves",
    board: "CAIE",
    level: "AS",
    description: "The definitions examiners ask for most.",
    finish: "publish",
    cards: [
      {
        type: "basic",
        question: "Define **frequency**.",
        answer: "The number of oscillations per unit time, $f = \\frac{1}{T}$.",
        hint: "Think about its unit, Hz.",
      },
      {
        type: "cloze",
        text: "Light travels at {{c1::$3.0 \\times 10^8$ m s⁻¹::speed}} in a vacuum.",
      },
      {
        type: "basic",
        question: "What is the wave equation?",
        answer: "$$v = f\\lambda$$",
        explanation: "In one period the wave moves one wavelength, so $v = \\frac{\\lambda}{T}$.",
      },
    ],
  },
  {
    title: "Forces and motion",
    topic: "Dynamics",
    board: "CAIE",
    level: "AS",
    finish: "submit",
    cards: [
      { type: "basic", question: "State Newton's second law.", answer: "$F = \\frac{\\Delta p}{\\Delta t}$" },
      { type: "cloze", text: "Momentum is $p = {{c1::mv}}$." },
    ],
  },
  {
    title: "Electricity (draft)",
    topic: "Electricity",
    finish: null,
    cards: [{ type: "basic", question: "Define the **volt**.", answer: "One joule per coulomb." }],
  },
];

async function main() {
  resolveLocalMongoUri();

  // Imported after the check, because lib/mongodb connects to MONGODB_URI.
  const { createDeck, getDeck, listSubjects, runDeckAction } = await import(
    "../src/lib/flashcards/service"
  );
  const { deckInputSchema } = await import("../src/lib/validation/flashcards");
  const { default: FlashcardDeck } = await import("../src/models/flashcardDeck");

  const subjects = await listSubjects();
  const subject = subjects.find((s) => s.name.toLowerCase() === "physics") ?? subjects[0];
  if (!subject) throw new Error("No subjects yet. Run `pnpm db:restore` first.");

  for (const { finish, ...deck } of DECKS) {
    if (await FlashcardDeck.exists({ subject: subject.slug, title: deck.title })) {
      console.log(`  exists   ${deck.title}`);
      continue;
    }
    const input = deckInputSchema.parse({ ...deck, subject: subject.slug });
    const { id } = await createDeck(input, ACTOR);
    if (finish) {
      const { revision } = await getDeck(id);
      const actor = { ...ACTOR, canPublish: finish === "publish" };
      await runDeckAction(id, { action: finish as "publish" | "submit", revision, note: "" }, actor);
    }
    console.log(`  added    ${deck.title}`);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
