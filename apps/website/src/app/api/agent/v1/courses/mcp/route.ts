import { COURSE_ENTRIES } from "@/lib/course/registry";
import { pilotEntry } from "@/lib/course/pilot";
import { buildCoursesMcpServer } from "@/lib/course/content/mcp/server";
import { refuseWithoutKey } from "@/lib/flashcards/agent/key";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";

// The course drafting MCP server (Streamable HTTP, stateless, JSON responses),
// for Claude Duet. Same key as the flashcards server, checked here, not by
// Clerk. It doesn't exist at all unless the local Physics pilot is on.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const pilotIsOn = () =>
  COURSE_ENTRIES.some(({ edition }) => pilotEntry({ board: edition.board, subject: edition.subject, code: edition.code }));

/** Before the key, so a switched-off pilot tells a caller nothing at all. */
const notFound = () => Response.json({ error: "Not found" }, { status: 404, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request): Promise<Response> {
  if (!pilotIsOn()) return notFound();
  const refused = await refuseWithoutKey(req);
  if (refused) return refused;

  const server = buildCoursesMcpServer();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  try {
    await server.connect(transport);
    return await transport.handleRequest(req);
  } finally {
    void server.close();
  }
}

/** No sessions and no event stream, which the protocol answers with a 405. */
async function notAllowed(req: Request): Promise<Response> {
  if (!pilotIsOn()) return notFound();
  return (
    (await refuseWithoutKey(req)) ??
    Response.json({ error: "Method not allowed" }, { status: 405, headers: { Allow: "POST" } })
  );
}

export const GET = notAllowed;
export const DELETE = notAllowed;
