// The tools Claude Duet uses. Kept thin: parse, call one function, format the
// result. A new server is built for each request, after the route has checked
// the key.

import { deckInputSchema, FLASHCARD_BOARDS, FLASHCARD_LEVELS } from "@/lib/validation/flashcards";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult, ToolAnnotations } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { FlashcardError } from "../../errors";
import { listSubjects } from "../../service";
import { DECK_STATUSES } from "../../types";
import {
  addCardsForAgent,
  cardEditsInput,
  createDeckForAgent,
  newCardsInput,
  updateCardsForAgent,
} from "../cards";
import {
  blindAnswersInput,
  blindChecksInput,
  recordBlindChecks,
  submitBlindAnswers,
  type Picture,
} from "../checks";
import { getDeckForAgent, listDecksForAgent } from "../decks";
import { previewDiagram } from "../diagrams";
import { getOutlineForAgent, outlineFields, outlineInput } from "../outlines";
import { addCardsForRevision, updateCardsForTask } from "../revise";
import { requireRun, setPaused, startRun, stopRun } from "../runs";
import { submitForReview } from "../submit";
import {
  addCardsForTask,
  finishInput,
  finishTask,
  nextTask,
  queueStatus,
  runStatus,
  submitOutlineForAgent,
} from "../tasks";
import { RUN_INSTRUCTIONS, SERVER_INSTRUCTIONS } from "./instructions";

const READ: ToolAnnotations = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
const WRITE: ToolAnnotations = { ...READ, readOnlyHint: false };

const runId = z.string().describe("The runId from start_run. Use the same one all session.");
const deckId = z.string().describe("deckId from list_decks or create_deck.");
const taskId = z.string().describe("taskId from next_task.");
const reason = z
  .string()
  .trim()
  .max(500)
  .default("")
  .describe("Why, in a few words. Shown on the site.");
const outlineId = z.string().describe("outlineId of an approved outline, from get_outline.");
const page = z.number().int().min(1).default(1);

const text = (value: string) => ({ type: "text" as const, text: value });
const json = (value: unknown): CallToolResult => ({
  content: [text(JSON.stringify(value, null, 2))],
});

/** Pictures follow the JSON as images, each after a line saying what it is. */
function withPictures<T extends object>(value: T): CallToolResult {
  const { pictures = [], ...rest } = value as T & { pictures?: Picture[] };
  return {
    content: [
      text(JSON.stringify(rest, null, 2)),
      ...pictures.flatMap(({ label, png }) => [
        text(label),
        { type: "image" as const, data: png.toString("base64"), mimeType: "image/png" },
      ]),
    ],
  };
}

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
          "The server hit an unexpected error. Try once more. If it fails again, call next_task on a routine, or tell the person in a chat.",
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
          status: await queueStatus(),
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
      inputSchema: { runId, deckId, page },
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
        // Only saving keeps anything, so looking is fine while paused.
        await requireRun(input.runId, { writes: input.save });
        const { preview, markdown } = await previewDiagram(input);
        return {
          content: [
            text(markdown ? `Saved. Use this in a card:\n${markdown}` : "Not saved. Look closely."),
            { type: "image", data: preview.toString("base64"), mimeType: "image/png" },
          ],
        };
      }),
  );

  server.registerTool(
    "submit_outline",
    {
      title: "Submit a syllabus outline",
      description:
        "Send a syllabus's topics and points for a person to approve. Cards can only be written once it's approved. Replaces an earlier one for the same syllabus that is waiting or was sent back.",
      inputSchema: { runId, ...outlineInput },
      annotations: WRITE,
    },
    ({ runId, ...outline }) =>
      run(async () => {
        await requireRun(runId, { writes: true });
        return json(await submitOutlineForAgent(runId, outline));
      }),
  );

  server.registerTool(
    "get_outline",
    {
      title: "Read a syllabus outline",
      description:
        "An outline with its status, any note from the reviewer, and its topics and points. Send outlineId, or the subject with any of board, level and code. Lists the outlines when several match.",
      inputSchema: {
        runId,
        outlineId: z.string().optional(),
        subject: outlineFields.subject.optional(),
        board: outlineFields.board.optional(),
        level: z.enum(FLASHCARD_LEVELS).optional(),
        code: outlineFields.code.optional(),
        topicId: z.string().optional().describe("Show only this topic."),
      },
      annotations: READ,
    },
    ({ runId, ...query }) =>
      run(async () => {
        await requireRun(runId);
        return json(await getOutlineForAgent(query));
      }),
  );

  server.registerTool(
    "create_deck",
    {
      title: "Create a deck",
      description:
        "An empty draft deck for one topic of an approved outline. Subject, board, level and topic come from the outline. Students can't see it.",
      inputSchema: {
        runId,
        outlineId,
        topicId: z.string().describe("The topic's id in the outline."),
        title: deckInputSchema.shape.title,
        description: deckInputSchema.shape.description,
      },
      annotations: WRITE,
    },
    ({ runId, ...input }) =>
      run(async () => {
        await requireRun(runId, { writes: true });
        return json(await createDeckForAgent(input));
      }),
  );

  server.registerTool(
    "add_cards",
    {
      title: "Add cards",
      description:
        "Add 1 to 10 cards to the end of a deck. All are saved or none: if any has a problem, you get the list of what to fix. For a write task, send its taskId and no deckId or outlineId: the server makes the deck. For a revise task, or when a person asks in a chat, send deckId and outlineId; for a revise task add its taskId.",
      inputSchema: {
        runId,
        taskId: taskId.optional(),
        deckId: deckId.optional(),
        outlineId: outlineId.optional(),
        cards: newCardsInput,
      },
      annotations: WRITE,
    },
    ({ runId, taskId, deckId, outlineId, cards }) =>
      run(async () => {
        await requireRun(runId, { writes: true });
        if (taskId && !deckId && !outlineId) {
          return json(await addCardsForTask({ runId, taskId, cards }));
        }
        if (!taskId && deckId && outlineId) {
          return json(await addCardsForAgent({ runId, deckId, outlineId, cards }));
        }
        if (taskId && deckId && outlineId) {
          return json(await addCardsForRevision({ runId, taskId, deckId, outlineId, cards }));
        }
        throw new FlashcardError(
          400,
          "Nothing was saved. Send either a taskId on its own, or both deckId and outlineId.",
        );
      }),
  );

  server.registerTool(
    "update_cards",
    {
      title: "Edit cards",
      description:
        "Replace 1 to 10 cards with new content. Send each card in full, with the version get_deck gave you. All are saved or none. For a revise task, send its taskId too. Students keep seeing the approved copy of a live deck.",
      inputSchema: { runId, taskId: taskId.optional(), deckId, outlineId, cards: cardEditsInput },
      annotations: WRITE,
    },
    ({ taskId, ...input }) =>
      run(async () => {
        await requireRun(input.runId, { writes: true });
        return json(
          taskId ? await updateCardsForTask({ ...input, taskId }) : await updateCardsForAgent(input),
        );
      }),
  );

  server.registerTool(
    "next_task",
    {
      title: "Get the next task",
      description:
        "For the routine: what this run should do next. Fix cards, check cards blind, write cards for a topic, submit an outline, or done. A task you haven't finished comes back first.",
      inputSchema: { runId },
      annotations: WRITE,
    },
    ({ runId }) =>
      run(async () => {
        await requireRun(runId);
        return withPictures(await nextTask(runId));
      }),
  );

  server.registerTool(
    "finish_task",
    {
      title: "Finish a task",
      description:
        "Say which points of a write task an existing card already covers, and which have nothing more worth asking. The topic closes when every point has a card or is covered or skipped, and the target is met. For a revise task, says it's finished, with notes for the reviewer and any cards to drop. For an outline task, says you couldn't make it.",
      inputSchema: { runId, taskId, ...finishInput },
      annotations: WRITE,
    },
    (input) =>
      run(async () => {
        await requireRun(input.runId, { writes: true });
        return json(await finishTask(input));
      }),
  );

  server.registerTool(
    "submit_blind_answers",
    {
      title: "Answer cards blind",
      description:
        "For a blind_check task: lock in your own answers, up to 10. They can't be changed. Returns the stored answers and syllabus points to judge.",
      inputSchema: { runId, deckId, answers: blindAnswersInput },
      annotations: WRITE,
    },
    (input) =>
      run(async () => {
        await requireRun(input.runId, { writes: true });
        return withPictures(await submitBlindAnswers(input));
      }),
  );

  server.registerTool(
    "record_blind_checks",
    {
      title: "Record blind checks",
      description:
        "For cards you've answered blind: pass or fail each check, with a note when it fails. A deck whose cards have all passed is sent for review by itself.",
      inputSchema: { runId, deckId, checks: blindChecksInput },
      annotations: WRITE,
    },
    (input) =>
      run(async () => {
        await requireRun(input.runId, { writes: true });
        return json(await recordBlindChecks(input));
      }),
  );

  server.registerTool(
    "submit_for_review",
    {
      title: "Send a deck for review",
      description:
        "Only when the person asks this chat to. Sends the whole deck, with any unfinished edits by staff, to a person to review, and locks it. If cards you or another run wrote still need a blind check, it's sent once they pass. Plan decks are sent without this.",
      inputSchema: { runId, deckId },
      annotations: WRITE,
    },
    ({ runId, deckId }) =>
      run(async () => {
        await requireRun(runId, { writes: true });
        return json(await submitForReview(deckId));
      }),
  );

  server.registerTool(
    "run_status",
    {
      title: "Status",
      description:
        "Whether runs are paused, what this run has written and checked and has left, decks waiting for a person, and how far each plan is.",
      inputSchema: { runId },
      annotations: READ,
    },
    ({ runId }) =>
      run(async () => {
        await requireRun(runId);
        return json(await runStatus(runId));
      }),
  );

  server.registerTool(
    "stop_run",
    {
      title: "Stop this run",
      description:
        "Ends this run for good and frees its work for others. Only when the person asks this chat to stop.",
      inputSchema: { runId, reason },
      annotations: { ...WRITE, idempotentHint: true },
    },
    ({ runId, reason }) =>
      run(async () => {
        await stopRun(runId, reason);
        return json({ stopped: true, next: "Write a short report and end." });
      }),
  );

  server.registerTool(
    "pause_runs",
    {
      title: "Pause all runs",
      description:
        "Stops every run from writing, until resumed. Only when the person asks for it.",
      inputSchema: { reason },
      annotations: { ...WRITE, idempotentHint: true },
    },
    ({ reason }) =>
      run(async () => {
        await setPaused(true, "Duet chat", reason);
        return json({ paused: true });
      }),
  );

  server.registerTool(
    "resume_runs",
    {
      title: "Resume runs",
      description: "Lets runs work again after a pause. Only when the person asks for it.",
      inputSchema: {},
      annotations: { ...WRITE, idempotentHint: true },
    },
    () =>
      run(async () => {
        await setPaused(false, "Duet chat");
        return json({ paused: false });
      }),
  );

  return server;
}
