import { refuseWithoutKey } from "@/lib/flashcards/agent/key";
import { buildFlashcardsMcpServer } from "@/lib/flashcards/agent/mcp/server";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";

// The flashcards MCP server (Streamable HTTP, stateless, JSON responses), for
// Claude Duet. Not under /api/admin: the key is checked here, not by Clerk.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Rendering and uploading a diagram can take a few seconds. */
export const maxDuration = 120;

export async function POST(req: Request): Promise<Response> {
  const refused = await refuseWithoutKey(req);
  if (refused) return refused;

  const server = buildFlashcardsMcpServer();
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
  return (
    (await refuseWithoutKey(req)) ??
    Response.json({ error: "Method not allowed" }, { status: 405, headers: { Allow: "POST" } })
  );
}

export const GET = notAllowed;
export const DELETE = notAllowed;
