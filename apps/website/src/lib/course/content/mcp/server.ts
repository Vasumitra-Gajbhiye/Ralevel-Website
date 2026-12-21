// The tools the drafting agent uses. Kept thin: parse, call one function in
// ../drafts, format the result. ../drafts is the only place with rules.
//
// There is deliberately no tool to approve, publish, hide, restore, start,
// cancel or unpause anything. A person does all of that on the staff pages.
// Rehearsal jobs are never offered either: takeWork skips them by default.
//
// Bodies and the key are never logged.

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult, ToolAnnotations } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { MAX_QUESTIONS, MAX_TRIES } from "../draft-types";
import { draftControl, draftSchema, handInDraft, handInSolution, newRunId, solutionSchema, takeWork } from "../drafts";
import { ContentError } from "../errors";
import { SERVER_INSTRUCTIONS } from "./instructions";

const READ: ToolAnnotations = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
const WRITE: ToolAnnotations = { ...READ, readOnlyHint: false };

const runId = z.string().describe("The runId from start_run. Use the same one all session.");

const text = (value: string) => ({ type: "text" as const, text: value });
const json = (value: unknown): CallToolResult => ({ content: [text(JSON.stringify(value, null, 2))] });

/** Expected problems are told to the agent; anything else is only logged. */
async function run(fn: () => Promise<CallToolResult>): Promise<CallToolResult> {
  try {
    return await fn();
  } catch (error) {
    if (error instanceof ContentError) {
      const { problems = [] } = error;
      return {
        isError: true,
        content: [text([error.message, ...problems.map((p) => `- ${p}`)].join("\n"))],
      };
    }
    // The message only: an error can carry the request body.
    console.error("[courses-mcp] tool failed:", error instanceof Error ? error.name : "unknown");
    return {
      isError: true,
      content: [text("The server hit an unexpected error. Try once more. If it fails again, stop and tell the person.")],
    };
  }
}

// The same fields the engine checks, with `runId` where it says `run`.
const { run: _run, ...draftFields } = draftSchema.shape;
const { run: _solutionRun, ...solutionFields } = solutionSchema.shape;

export function buildCoursesMcpServer(): McpServer {
  const server = new McpServer({ name: "ralevel-courses", version: "1.0.0" }, { instructions: SERVER_INSTRUCTIONS });

  server.registerTool(
    "start_run",
    {
      title: "Start a run",
      description: "Call this first, once per chat. Returns your runId, your limits, and whether drafting is paused.",
      inputSchema: {},
      annotations: WRITE,
    },
    () =>
      run(async () => {
        const { paused, reason } = await draftControl();
        return json({
          runId: newRunId(),
          paused,
          ...(paused && reason && { reason }),
          limits: { tries: MAX_TRIES, questionsPerJob: MAX_QUESTIONS },
        });
      }),
  );

  server.registerTool(
    "next_task",
    {
      title: "Next task",
      description: "The next draft to write or check, held for you for half an hour. Or says there is nothing to do.",
      inputSchema: { runId },
      annotations: WRITE,
    },
    ({ runId }) => run(async () => json(await takeWork(runId))),
  );

  server.registerTool(
    "save_draft",
    {
      title: "Save a draft",
      description: "Hand in the draft for a `draft` task. Our checks run at once and may send it back with things to fix.",
      inputSchema: { runId, ...draftFields },
      annotations: WRITE,
    },
    ({ runId, ...rest }) => run(async () => json(await handInDraft({ run: runId, ...rest }))),
  );

  server.registerTool(
    "save_solution",
    {
      title: "Save a solution",
      description: "Hand in your own working for a `check` task. Disagreement or doubt goes back to the drafter or to a person.",
      inputSchema: { runId, ...solutionFields },
      annotations: WRITE,
    },
    ({ runId, ...rest }) => run(async () => json(await handInSolution({ run: runId, ...rest }))),
  );

  return server;
}
