// Which build is answering. The deploy workflow waits for its own release here before it clears
// Cloudflare's copies of the old pages (tools/edge-cache/purge-after-deploy.mjs).
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json(
    { release: process.env.RELEASE_ID || null },
    { headers: { "Cache-Control": "no-store" } },
  );
}
