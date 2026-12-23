// The time that practice and Dashboard go by. Normally the real one. While the
// local pilot is on it can be moved forward in whole days, to see what a
// student finds tomorrow without waiting. Client-safe.

export const CLOCK_COOKIE = "ralevel_test_days";
const DAY = 24 * 60 * 60 * 1000;
const MAX_DAYS = 60;

export function parseDays(value: string | null | undefined): number {
  const days = Number(value);
  return Number.isInteger(days) && days > 0 && days <= MAX_DAYS ? days : 0;
}

export const shifted = (days: number, now = Date.now()) => now + days * DAY;

let days = 0;

/** Called once by StudyAccount, which only the pilot renders. */
export function readTestClock(): number {
  // The live site has only the real time, whatever a cookie says.
  if (process.env.NODE_ENV === "production") return (days = 0);
  const found = document.cookie.split("; ").find((c) => c.startsWith(`${CLOCK_COOKIE}=`));
  days = parseDays(found?.split("=")[1]);
  return days;
}

/** Now, in the browser. */
export const clientNow = () => shifted(days);
