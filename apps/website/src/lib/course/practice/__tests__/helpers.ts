// Shared by the practice tests. Not a test file.

/** A repeatable stand-in for Math.random. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Keys that only a marked answer may carry. */
export const SECRET_KEYS = ["answer", "answerChoice", "reply", "right", "slip", "slips", "solution", "tolerance", "misconception", "misconceptions", "otherwise", "figures", "withdrawn_reason", "review"];

/** Every key in a JSON value, however deep. */
export function keysOf(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(keysOf);
  if (value && typeof value === "object") return Object.entries(value).flatMap(([k, v]) => [k, ...keysOf(v)]);
  return [];
}

/** The secret keys found anywhere in a response. */
export const secretKeys = (value: unknown) => keysOf(value).filter((key) => SECRET_KEYS.includes(key));
