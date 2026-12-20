// The one key that opens the flashcards MCP server. There are no accounts or
// OAuth: no key set means nobody gets in.

import { enforceRateLimit } from "@/lib/rateLimit";
import { createHash, timingSafeEqual } from "crypto";

const MIN_KEY_LENGTH = 32;
const MAX_FAILURES = 20;
const WINDOW_SEC = 10 * 60;
const MAX_TRACKED_IPS = 5000;

const sha256 = (value: string) => createHash("sha256").update(value).digest();

/** The server's key, or null when it's unset or too short to be safe. */
function serverKey(): string | null {
  const key = process.env.FLASHCARDS_AGENT_KEY?.trim() ?? "";
  return key.length >= MIN_KEY_LENGTH ? key : null;
}

const sentKey = (req: Request) =>
  /^Bearer +(\S+)$/i.exec(req.headers.get("authorization") ?? "")?.[1];

/** Hashing first gives both sides the same length, which the compare needs. */
const matches = (given: string, expected: string) =>
  timingSafeEqual(sha256(given), sha256(expected));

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
 * checked before the limit, so other people's failures never block it. Each
 * problem gets its own answer, so a setup mistake is easy to find.
 */
export async function refuseWithoutKey(req: Request): Promise<Response | null> {
  const expected = serverKey();
  if (!expected) {
    return refuse(
      `FLASHCARDS_AGENT_KEY isn't set on the server, or is under ${MIN_KEY_LENGTH} characters`,
      503,
    );
  }
  const given = sentKey(req);
  if (given !== undefined && matches(given, expected)) return null;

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
  if (limited) return refuse("Too many failed attempts", 429);
  return given === undefined
    ? refuse("No key sent. Send it as Authorization: Bearer <key>", 401)
    : refuse("Wrong key", 401);
}
