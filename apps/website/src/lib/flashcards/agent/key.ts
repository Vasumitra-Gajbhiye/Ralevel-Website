// The one key that opens the flashcards MCP server. There are no accounts or
// OAuth: no key set means nobody gets in.

import { enforceRateLimit } from "@/lib/rateLimit";
import { createHash, timingSafeEqual } from "crypto";

const MIN_KEY_LENGTH = 32;
const MAX_FAILURES = 20;
const WINDOW_SEC = 10 * 60;
const MAX_TRACKED_IPS = 5000;

const sha256 = (value: string) => createHash("sha256").update(value).digest();

function hasValidKey(req: Request): boolean {
  const expected = process.env.FLASHCARDS_AGENT_KEY?.trim() ?? "";
  if (expected.length < MIN_KEY_LENGTH) return false;
  const given = /^Bearer +(\S+)$/i.exec(req.headers.get("authorization") ?? "")?.[1];
  // Hashing first gives both sides the same length, which the compare needs.
  return given !== undefined && timingSafeEqual(sha256(given), sha256(expected));
}

const failures = new Map<string, { count: number; resetAt: number }>();

/** Counts in memory, because the Redis limiter does nothing when Redis is off. */
function tooManyFailures(ip: string): boolean {
  const now = Date.now();
  let entry = failures.get(ip);
  if (!entry || entry.resetAt <= now) {
    failures.delete(ip);
    if (failures.size >= MAX_TRACKED_IPS) {
      // The oldest entry comes first, and is the closest to expiring.
      failures.delete(failures.keys().next().value!);
    }
    entry = { count: 0, resetAt: now + WINDOW_SEC * 1000 };
    failures.set(ip, entry);
  }
  return ++entry.count > MAX_FAILURES;
}

export function resetFailuresForTests() {
  failures.clear();
}

const refuse = (error: string, status: number) =>
  Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Null when the key is right, otherwise the response to send. The key is
 * checked before the limit, so other people's failures never block it.
 */
export async function refuseWithoutKey(req: Request): Promise<Response | null> {
  if (hasValidKey(req)) return null;

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";
  const limited =
    tooManyFailures(ip) ||
    (await enforceRateLimit(
      req,
      "flashcards-agent-key",
      { limit: MAX_FAILURES, windowSec: WINDOW_SEC },
      ip,
    )) !== null;

  // No WWW-Authenticate header: it would send Claude looking for OAuth.
  return limited ? refuse("Too many failed attempts", 429) : refuse("Unauthorized", 401);
}
