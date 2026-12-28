import { createHash, timingSafeEqual } from "crypto";

const sha256 = (value: string) => createHash("sha256").update(value).digest();

/** Whether a request comes from our bot (shared INTERNAL_BOT_SECRET). */
export function isBotRequest(req: Request): boolean {
  const expected = process.env.INTERNAL_BOT_SECRET?.trim();
  const sent = req.headers.get("x-internal-bot-secret")?.trim();
  if (!expected || !sent) return false;
  return timingSafeEqual(sha256(sent), sha256(expected));
}
