import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { tools } from "../authoring";
import { ContentError } from "../errors";
import { SERVER_INSTRUCTIONS } from "./instructions";

const text = (text: string) => ({ type: "text" as const, text });

export function buildCoursesMcpServer(): McpServer {
  const server = new McpServer({ name: "ralevel-courses", version: "2.0.0" }, { instructions: SERVER_INSTRUCTIONS });
  for (const [name, tool] of Object.entries(tools)) {
    server.registerTool(name, {
      description: tool.description, inputSchema: tool.shape,
      annotations: { destructiveHint: false, openWorldHint: false, readOnlyHint: name === "run_status" },
    }, async (args: Record<string, unknown>): Promise<CallToolResult> => {
      try {
        const reply: { next: string; png?: Uint8Array | null } = await tool.call(name, args);
        const { png, ...body } = reply;
        const content: CallToolResult["content"] = [text(JSON.stringify(body))];
        if (png) content.push({ type: "image", mimeType: "image/png", data: Buffer.from(png).toString("base64") });
        return { content };
      } catch (error) {
        if (error instanceof ContentError) {
          return { isError: true, content: [text([error.message, ...(error.problems ?? []).map(p => "- " + p)].join("\n"))] };
        }
        console.error("[courses-mcp] tool failed", name);
        return { isError: true, content: [text("The server hit an unexpected error. Try once more, then stop and tell the owner.")] };
      }
    });
  }
  return server;
}
