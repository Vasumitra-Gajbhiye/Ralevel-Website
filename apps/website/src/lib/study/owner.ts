// Whose study a page is showing. Client-safe.

/** The signed-in student's ID, or null for a guest. */
export type Owner = string | null;

/**
 * Where something is kept on the device. Each account has its own place, so
 * signing in never adds a guest's work to an account, and two students sharing
 * a computer never see each other's.
 */
export const keyFor = (base: string, owner: Owner) => (owner ? `${base}.${owner}` : base);

/** The browser's time zone, when it knows one. */
export function browserTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
}
