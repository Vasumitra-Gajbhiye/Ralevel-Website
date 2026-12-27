import { buildCoursesMcpServer } from "@/lib/course/content/mcp/server";
import { createHash, timingSafeEqual } from "node:crypto";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const digest = (key: string) => createHash("sha256").update(key).digest();

function refuseWithoutKey(req: Request) {
  const expected = process.env.COURSES_AGENT_KEY?.trim();
  const given = /^Bearer +(\S+)$/i.exec(req.headers.get("authorization") ?? "")?.[1];
  if (expected && given && timingSafeEqual(digest(given), digest(expected))) return null;
  return Response.json({ error: "Send the courses bearer key." }, { status: 401, headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request): Promise<Response> {
  const refused = refuseWithoutKey(req);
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
  return (
    (refuseWithoutKey(req)) ??
    Response.json({ error: "Method not allowed" }, { status: 405, headers: { Allow: "POST" } })
  );
}

export const GET = notAllowed;
export const DELETE = notAllowed;
