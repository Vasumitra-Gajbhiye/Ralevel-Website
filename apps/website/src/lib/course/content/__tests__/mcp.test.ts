// Drives the course drafting route with the real MCP client. The engine
// (../drafts) is mocked: these tests are only about the thin layer on top.
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { resetFailuresForTests } from "@/lib/flashcards/agent/key";
import { ContentError } from "../errors";

const engine = vi.hoisted(() => ({
  newRunId: vi.fn(),
  takeWork: vi.fn(),
  handInDraft: vi.fn(),
  handInSolution: vi.fn(),
  draftControl: vi.fn(),
}));
const pilot = vi.hoisted(() => ({ localPilotTools: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/rateLimit", () => ({ enforceRateLimit: async () => null }));
vi.mock("@/lib/mongodb", () => ({ default: async () => {} }));
vi.mock("@/lib/data-cache", () => ({ expireDataTags: vi.fn(), revalidateDataTags: vi.fn() }));
vi.mock("@/lib/physics9702/pilot", async () => ({ ...(await vi.importActual<object>("@/lib/physics9702/pilot")), ...pilot }));
vi.mock("../drafts", async () => {
  // Keep the real schemas, which are what the tools take their fields from.
  const real = await vi.importActual<typeof import("../drafts")>("../drafts");
  return { ...real, ...engine };
});

const KEY = "course-key-".repeat(4);
const URL_ = "http://localhost/api/agent/v1/courses/mcp";
const RUN = "run_abcdefghijkm";

async function route() {
  return import("@/app/api/agent/v1/courses/mcp/route");
}

async function connect(key = KEY): Promise<Client> {
  const { Client } = await import("@modelcontextprotocol/sdk/client/index.js");
  const { StreamableHTTPClientTransport } = await import("@modelcontextprotocol/sdk/client/streamableHttp.js");
  const handlers = await route();
  const client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(URL_), {
      requestInit: { headers: { Authorization: `Bearer ${key}` } },
      fetch: async (url, init) => {
        const req = new Request(url, init);
        return handlers[req.method as "GET" | "POST" | "DELETE"](req);
      },
    }),
  );
  return client;
}

const call = async (client: Client, name: string, args: Record<string, unknown> = {}) => {
  const result = (await client.callTool({ name, arguments: args })) as CallToolResult;
  const first = result.content[0];
  return { text: first.type === "text" ? first.text : "", isError: result.isError ?? false };
};

const raw = (method: string, authorization?: string) =>
  new Request(URL_, { method, headers: authorization ? { authorization } : {} });

describe("course drafting MCP route", () => {
  let client: Client | undefined;

  // The first import is slow when every suite runs at once.
  beforeAll(async () => void (await route()), 30_000);
  beforeEach(() => {
    resetFailuresForTests();
    vi.stubEnv("FLASHCARDS_AGENT_KEY", KEY);
    pilot.localPilotTools.mockReset().mockReturnValue(true);
    Object.values(engine).forEach((fn) => fn.mockReset());
    engine.draftControl.mockResolvedValue({ paused: false, pausedBy: "", reason: "" });
  });
  afterEach(async () => {
    await client?.close();
    client = undefined;
    vi.unstubAllEnvs();
  });

  describe("pilot off", () => {
    it.each(["POST", "GET", "DELETE"])("answers 404 to %s, even with the right key", async (method) => {
      pilot.localPilotTools.mockReturnValue(false);
      const handlers = await route();
      const res = await handlers[method as "POST" | "GET" | "DELETE"](raw(method, `Bearer ${KEY}`));
      expect(res.status).toBe(404);
    });

    it("answers 404 before the key, so a missing or wrong key learns nothing", async () => {
      pilot.localPilotTools.mockReturnValue(false);
      const { POST } = await route();
      expect((await POST(raw("POST"))).status).toBe(404);
      expect((await POST(raw("POST", "Bearer nope"))).status).toBe(404);
    });
  });

  describe("key", () => {
    it("refuses a missing key with 401", async () => {
      const { POST } = await route();
      const res = await POST(raw("POST"));
      expect(res.status).toBe(401);
      expect((await res.json()).error).toMatch(/^No key sent/);
    });

    it("refuses a wrong key with 401", async () => {
      const { POST } = await route();
      const res = await POST(raw("POST", `Bearer ${"w".repeat(40)}`));
      expect(res.status).toBe(401);
      expect((await res.json()).error).toBe("Wrong key");
    });

    it("answers 503 when the server has no usable key", async () => {
      vi.stubEnv("FLASHCARDS_AGENT_KEY", "short");
      const { POST } = await route();
      expect((await POST(raw("POST", "Bearer short"))).status).toBe(503);
    });

    it("answers 405 to GET and DELETE with the right key, and still checks the key", async () => {
      const { GET, DELETE } = await route();
      for (const handler of [GET, DELETE]) {
        const res = await handler(raw("GET", `Bearer ${KEY}`));
        expect(res.status).toBe(405);
        expect(res.headers.get("allow")).toBe("POST");
        expect((await handler(raw("GET"))).status).toBe(401);
      }
    });
  });

  describe("tools", () => {
    it("offers exactly four, none of which can approve, publish or start anything", async () => {
      client = await connect();
      const { tools } = await client.listTools();
      expect(tools.map((t) => t.name).sort()).toEqual(["next_task", "save_draft", "save_solution", "start_run"]);
    });

    it("start_run gives a runId, the limits and whether drafting is paused", async () => {
      engine.newRunId.mockReturnValue(RUN);
      engine.draftControl.mockResolvedValue({ paused: true, pausedBy: "maeve", reason: "checking the notes" });
      client = await connect();
      const { text, isError } = await call(client, "start_run");
      expect(isError).toBe(false);
      expect(JSON.parse(text)).toMatchObject({
        runId: RUN,
        paused: true,
        reason: "checking the notes",
        limits: { tries: 3, questionsPerJob: 3 },
      });
      expect(text).not.toContain("maeve");
    });

    it("next_task passes the runId, with no options, so rehearsal jobs are never given out", async () => {
      engine.takeWork.mockResolvedValue({ work: "none", message: "Nothing to do." });
      client = await connect();
      const { text } = await call(client, "next_task", { runId: RUN });
      expect(JSON.parse(text)).toEqual({ work: "none", message: "Nothing to do." });
      expect(engine.takeWork).toHaveBeenCalledExactlyOnceWith(RUN);
    });

    it("save_draft maps runId to run", async () => {
      engine.handInDraft.mockResolvedValue({ result: "sent_for_check", message: "Saved." });
      client = await connect();
      const args = { jobId: "job_1", taskId: "1", body: { prompt: "p" }, note: "n", source: "s" };
      const { text, isError } = await call(client, "save_draft", { runId: RUN, ...args });
      expect(isError).toBe(false);
      expect(JSON.parse(text).result).toBe("sent_for_check");
      expect(engine.handInDraft).toHaveBeenCalledExactlyOnceWith({ run: RUN, ...args });
    });

    it("save_solution maps runId to run", async () => {
      engine.handInSolution.mockResolvedValue({ result: "waiting_for_reviewer", message: "It agrees." });
      client = await connect();
      const args = {
        jobId: "job_1",
        taskId: "1",
        answer: { choice: "b" },
        working: "v = u + at",
        defensible: ["b"],
        mistakes: [],
        concerns: ["Says 'about'"],
      };
      const { text } = await call(client, "save_solution", { runId: RUN, ...args });
      expect(JSON.parse(text).result).toBe("waiting_for_reviewer");
      expect(engine.handInSolution).toHaveBeenCalledExactlyOnceWith({ run: RUN, ...args });
    });

    it("sends a ContentError back as a readable tool error, with its problems listed", async () => {
      engine.handInDraft.mockRejectedValue(
        new ContentError(409, "This task isn’t yours any more.", "problems", ["Too long", "No units"]),
      );
      client = await connect();
      const { text, isError } = await call(client, "save_draft", {
        runId: RUN,
        jobId: "job_1",
        taskId: "1",
        body: {},
        note: "n",
        source: "s",
      });
      expect(isError).toBe(true);
      expect(text).toBe("This task isn’t yours any more.\n- Too long\n- No units");
    });

    it("sends a ContentError with no problems as just its message", async () => {
      engine.takeWork.mockRejectedValue(new ContentError(400, "That runId isn’t right."));
      client = await connect();
      const { text, isError } = await call(client, "next_task", { runId: "bad" });
      expect(isError).toBe(true);
      expect(text).toBe("That runId isn’t right.");
    });

    it("answers an unexpected error generically, and logs neither its message nor the key", async () => {
      const log = vi.spyOn(console, "error").mockImplementation(() => {});
      engine.takeWork.mockRejectedValue(new Error(`mongo exploded at mongodb://secret ${KEY}`));
      client = await connect();
      const { text, isError } = await call(client, "next_task", { runId: RUN });
      expect(isError).toBe(true);
      expect(text).toMatch(/unexpected error/);
      expect(text).not.toContain("mongo");
      expect(text).not.toContain(KEY);
      expect(JSON.stringify(log.mock.calls)).not.toContain(KEY);
      log.mockRestore();
    });
  });
});
