/** Runs once when the server starts. Old pages at Cloudflare point at scripts that only the last build had. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { clearEdgePages } = await import("@/lib/edge-cache");
  clearEdgePages();
}
