// The flashcard format. The editor, every importer, AI output and (later) the
// MCP server all produce this shape, so field descriptions here double as tool
// documentation. Client-safe.

import { hasBlank } from "@/lib/flashcards/cloze";
import { RATINGS } from "@/lib/flashcards/session";
import { RESOURCE_BOARDS } from "@/lib/validation/resource-cms";
import { z } from "zod";

export const MAX_CARDS_PER_DECK = 500;
/** Keeps a live deck well under Next's 2 MB limit for one cached entry. */
export const MAX_DECK_BYTES = 1_000_000;
export const DECK_NOTE_MAX = 3000;

export const FLASHCARD_BOARDS = RESOURCE_BOARDS;
export const FLASHCARD_LEVELS = ["AS", "A2"] as const;
export const DECK_SOURCES = ["manual", "import", "ai"] as const;
export type DeckSource = (typeof DECK_SOURCES)[number];

const required = (max: number, label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} is too long (${max} characters at most)`);
const optional = (max: number, label: string) =>
  z.string().trim().max(max, `${label} is too long (${max} characters at most)`).default("");

const shared = {
  id: z
    .string()
    .max(64)
    .optional()
    .describe("Existing card id. Keep it when editing a card; leave it out for a new one."),
  explanation: optional(4000, "Explanation").describe(
    "Optional. Why the answer is right, shown under the answer. Markdown and LaTeX.",
  ),
  tags: z
    .array(z.string().trim().min(1).max(40, "Tags can be 40 characters at most"))
    .max(10, "A card can have 10 tags at most")
    .default([])
    .describe("Optional short labels."),
};

export const basicCardSchema = z.object({
  type: z.literal("basic"),
  ...shared,
  question: required(2000, "Question").describe(
    "The prompt. Markdown, with LaTeX in $…$ or $$…$$. Write a literal dollar sign as \\$.",
  ),
  answer: required(4000, "Answer").describe("A short, exact answer. Markdown and LaTeX."),
  hint: optional(500, "Hint").describe("Optional nudge shown before the answer."),
});

export const clozeCardSchema = z.object({
  type: z.literal("cloze"),
  ...shared,
  text: required(4000, "Text")
    .refine(hasBlank, "Add at least one blank, like {{c1::answer}}")
    .describe(
      "A sentence with blanks written as {{c1::answer}} or {{c1::answer::hint}}. All blanks in one card are hidden together.",
    ),
});

export const cardInputSchema = z.discriminatedUnion("type", [basicCardSchema, clozeCardSchema]);
export const cardsInputSchema = z
  .array(cardInputSchema)
  .max(MAX_CARDS_PER_DECK, `A deck can have ${MAX_CARDS_PER_DECK} cards at most`);

const deckFields = {
  subject: z
    .string()
    .trim()
    .min(1, "Pick a subject")
    .max(200)
    .describe("Subject slug from /resources, for example physics."),
  title: required(120, "Title").describe("Short deck title, without the subject name."),
  description: optional(500, "Description").describe("Optional, one or two plain sentences."),
  board: z.enum(["", ...FLASHCARD_BOARDS]).default("").describe("Exam board, or empty for any."),
  level: z.enum(["", ...FLASHCARD_LEVELS]).default("").describe("AS, A2, or empty for both."),
  topic: optional(80, "Topic").describe("Syllabus topic. Decks are grouped by it."),
};

export const deckInputSchema = z.object({
  ...deckFields,
  source: z.enum(DECK_SOURCES).default("manual"),
  cards: cardsInputSchema.default([]),
});

export const deckUpdateSchema = z.object({
  /** The revision the edit started from; a stale one is refused. */
  revision: z.number().int().min(0),
  ...deckFields,
  cards: cardsInputSchema,
});

export const addCardsSchema = z.object({
  cards: cardsInputSchema.min(1, "Add at least one card"),
  source: z.enum(DECK_SOURCES).default("manual"),
});

export const DECK_ACTIONS = [
  "submit",
  "withdraw",
  "request_changes",
  "publish",
  "unpublish",
  "discard",
] as const;
export type DeckAction = (typeof DECK_ACTIONS)[number];

export const deckActionSchema = z
  .object({
    action: z.enum(DECK_ACTIONS),
    revision: z.number().int().min(0),
    note: z.string().trim().max(DECK_NOTE_MAX).default(""),
  })
  .refine((v) => v.action !== "request_changes" || v.note.length > 0, {
    message: "Add a note so the author knows what to fix",
    path: ["note"],
  });

/** Well under the 64 KB a browser will send from a closing page. */
export const MAX_REVIEWS_PER_REQUEST = 50;

export const reviewsInputSchema = z.object({
  reviews: z
    .array(
      z.object({
        deckId: z.string().regex(/^[0-9a-f]{24}$/),
        cardId: z.string().min(1).max(64),
        rating: z.enum(RATINGS),
        /** When the card was rated, in milliseconds. */
        at: z.number().int().positive(),
      }),
    )
    .min(1)
    .max(MAX_REVIEWS_PER_REQUEST),
  /** The browser's IANA time zone, for counting study days. */
  timeZone: z.string().max(64).optional(),
});
export type ReviewInput = z.infer<typeof reviewsInputSchema>["reviews"][number];

export type CardInput = z.infer<typeof cardInputSchema>;
export type DeckInput = z.infer<typeof deckInputSchema>;
export type DeckUpdate = z.infer<typeof deckUpdateSchema>;

/** First problem in plain words, naming the card it's on ("Card 4: …"). */
export function flashcardIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return "Invalid request";
  const at = issue.path.indexOf("cards");
  const index = at >= 0 ? issue.path[at + 1] : undefined;
  return typeof index === "number" ? `Card ${index + 1}: ${issue.message}` : issue.message;
}
