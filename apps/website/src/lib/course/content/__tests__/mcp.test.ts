// Drives the course drafting route with the real MCP client. The engine
// Database operations are mocked. No network or database is needed.
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { ContentError } from "../errors";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/mongodb", () => ({ default: vi.fn() }));
const KEY = randomUUID();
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
    vi.stubEnv("COURSES_AGENT_KEY", KEY);
    vi.stubEnv("FLASHCARDS_AGENT_KEY", randomUUID());
  });
  afterEach(async () => {
    await client?.close();
    client = undefined;
    vi.unstubAllEnvs();
  });

  it.each(["POST", "GET", "DELETE"] as const)("refuses %s when unset, missing or using the flashcards key", async method => {
    const handler = (await route())[method];
    expect((await handler(raw(method))).status).toBe(401);
    expect((await handler(raw(method, "Bearer " + process.env.FLASHCARDS_AGENT_KEY))).status).toBe(401);
    vi.stubEnv("COURSES_AGENT_KEY", undefined);
    expect((await handler(raw(method, "Bearer " + KEY))).status).toBe(401);
  });

  it("answers 405 to authenticated GET and DELETE", async () => {
    const { GET, DELETE } = await route();
    for (const handler of [GET, DELETE]) {
      const res = await handler(raw("GET", "Bearer " + KEY));
      expect(res.status).toBe(405);
      expect(res.headers.get("allow")).toBe("POST");
    }
  });

  it("offers only the authoring tools, with no publication power", async () => {
    client = await connect();
    const { tools } = await client.listTools();
    const names = tools.map(t => t.name).sort();
    expect(names).toEqual([
      "start_run", "next_task", "run_status", "stop_run", "get_instructions", "get_examples", "get_topic",
      "calculate", "draw_figure", "preview_interactive", "check_plan", "check_section", "check_question",
      "submit_plan", "submit_section", "submit_question", "submit_figure", "submit_blind_answer", "record_check",
    ].sort());
    expect(names.some(name => /approve|publish|hide/.test(name))).toBe(false);
  });

  it("sends expected errors and problems back in plain language", async () => {
    const { tools } = await import("../authoring");
    const spy = vi.spyOn(tools.next_task, "call").mockRejectedValueOnce(new ContentError(409, "Check again.", "problems", ["Too long", "No units"]));
    client = await connect();
    const result = await call(client, "next_task", { runId: RUN });
    expect(result).toEqual({ isError: true, text: "Check again.\n- Too long\n- No units" });
    spy.mockRestore();
  });

  it("keeps unexpected errors and credentials out of replies and logs", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const { tools } = await import("../authoring");
    const spy = vi.spyOn(tools.next_task, "call").mockRejectedValueOnce(new Error(KEY));
    client = await connect();
    const { text, isError } = await call(client, "next_task", { runId: RUN });
    expect(isError).toBe(true);
    expect(text).toMatch(/unexpected error/);
    expect(text).not.toContain(KEY);
    expect(JSON.stringify(log.mock.calls)).not.toContain(KEY);
    spy.mockRestore();
    log.mockRestore();
  });
});
