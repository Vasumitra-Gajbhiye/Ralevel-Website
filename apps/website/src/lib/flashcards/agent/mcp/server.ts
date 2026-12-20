// The tools Claude Duet uses. Kept thin: parse, call one function, format the
// result. A new server is built for each request, after the route has checked
// the key.

import { FLASHCARD_BOARDS, FLASHCARD_LEVELS } from "@/lib/validation/flashcards";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult, ToolAnnotations } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { FlashcardError } from "../../errors";
import { countDecksInReview, listSubjects } from "../../service";
import { DECK_STATUSES } from "../../types";
import { getDeckForAgent, listDecksForAgent } from "../decks";
import { previewDiagram } from "../diagrams";
import { requireRun, startRun } from "../runs";
import { RUN_INSTRUCTIONS, SERVER_INSTRUCTIONS } from "./instructions";

const READ: ToolAnnotations = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
const WRITE: ToolAnnotations = { ...READ, readOnlyHint: false };

const runId = z.string().describe("The runId from start_run. Use the same one all session.");
const page = z.number().int().min(1).default(1);

const text = (value: string) => ({ type: "text" as const, text: value });
const json = (value: unknown): CallToolResult => ({
  content: [text(JSON.stringify(value, null, 2))],
});

/** Expected problems are told to Claude; anything else is only logged. */
async function run(fn: () => Promise<CallToolResult>): Promise<CallToolResult> {
  try {
    return await fn();
  } catch (error) {
    if (error instanceof FlashcardError) {
      return { isError: true, content: [text(error.message)] };
    }
    console.error("[flashcards-mcp] tool failed:", error);
    return {
      isError: true,
      content: [
        text(
          "The server hit an unexpected error. Try once more; if it fails again, stop and tell the person.",
        ),
      ],
    };
  }
}

export function buildFlashcardsMcpServer(): McpServer {
  const server = new McpServer(
    { name: "ralevel-flashcards", version: "1.0.0" },
    { instructions: SERVER_INSTRUCTIONS },
  );

  server.registerTool(
    "start_run",
    {
      title: "Start a run",
      description:
        "Call this first, once per chat. Returns your runId, the status and the full instructions.",
      inputSchema: {},
      annotations: WRITE,
    },
    () =>
      run(async () => {
        const started = {
          runId: await startRun(),
          status: { writingAvailable: false, decksInReview: await countDecksInReview() },
        };
        return { content: [text(JSON.stringify(started, null, 2)), text(RUN_INSTRUCTIONS)] };
      }),
  );

  server.registerTool(
    "get_instructions",
    {
      title: "Instructions",
      description: "The full instructions from start_run again.",
      inputSchema: {},
      annotations: READ,
    },
    () => run(async () => ({ content: [text(RUN_INSTRUCTIONS)] })),
  );

  server.registerTool(
    "list_subjects",
    {
      title: "List subjects",
      description: "Every subject a deck can belong to, with the slug other tools need.",
      inputSchema: { runId },
      annotations: READ,
    },
    (input) =>
      run(async () => {
        await requireRun(input.runId);
        return json({ subjects: await listSubjects() });
      }),
  );

  server.registerTool(
    "list_decks",
    {
      title: "List decks",
      description:
        "Find decks, newest change first, 50 per page. Shows details and card counts, not the cards. Every filter is optional.",
      inputSchema: {
        runId,
        subject: z.string().max(200).optional().describe("Subject slug from list_subjects."),
        board: z
          .enum(FLASHCARD_BOARDS)
          .optional()
          .describe("Only decks set to this board. Leaves out decks with no board."),
        level: z
          .enum(FLASHCARD_LEVELS)
          .optional()
          .describe("Only decks set to this level. Leaves out decks with no level."),
        status: z.enum(DECK_STATUSES).optional().describe("Status of the copy staff edit."),
        search: z
          .string()
          .trim()
          .max(100)
          .optional()
          .describe("Text in the title, topic or subject name."),
        page,
      },
      annotations: READ,
    },
    ({ runId, search, ...filters }) =>
      run(async () => {
        await requireRun(runId);
        return json(await listDecksForAgent({ ...filters, q: search }));
      }),
  );

  server.registerTool(
    "get_deck",
    {
      title: "Read a deck",
      description:
        "One deck with its cards and answers, 100 cards per page. Each card has a version that changes when its content does. The server notes that this run has seen the deck's answers.",
      inputSchema: { runId, deckId: z.string().describe("deckId from list_decks."), page },
      annotations: READ,
    },
    ({ runId, deckId, page }) =>
      run(async () => {
        await requireRun(runId);
        return json(await getDeckForAgent(runId, deckId, page));
      }),
  );

  server.registerTool(
    "preview_diagram",
    {
      title: "Preview a diagram",
      description:
        "Draw an SVG and get it back as an image to look at. With save: true it also stores the image for good and returns the Markdown to put in a card.",
      inputSchema: {
        runId,
        svg: z.string().describe("A complete <svg> with a viewBox. The instructions list the rules."),
        alt: z
          .string()
          .optional()
          .describe("Needed when saving. Says what the diagram shows without giving the answer."),
        save: z.boolean().default(false).describe("Only once you've looked and it's right."),
      },
      annotations: WRITE,
    },
    (input) =>
      run(async () => {
        await requireRun(input.runId);
        const { preview, markdown } = await previewDiagram(input);
        return {
          content: [
            text(markdown ? `Saved. Use this in a card:\n${markdown}` : "Not saved. Look closely."),
            { type: "image", data: preview.toString("base64"), mimeType: "image/png" },
          ],
        };
      }),
  );

  return server;
}
