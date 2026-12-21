// Days on the student's own calendar. Pure and client-safe.

const DAY = 24 * 60 * 60 * 1000;

/** Whether the runtime knows this IANA time zone. */
export function isTimeZone(timeZone: unknown): timeZone is string {
  if (typeof timeZone !== "string" || !timeZone || timeZone.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone });
    return true;
  } catch {
    return false;
  }
}

/** The local day of `at` in `timeZone`, as YYYY-MM-DD. */
export const localDay = (at: Date, timeZone: string): string =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(at);

/** Whole days from one day key to another (positive when `to` is later). */
export const daysBetween = (from: string, to: string): number =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);

/** The day key `offset` days after `day`. */
export const addDays = (day: string, offset: number): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) + offset * DAY).toISOString().slice(0, 10);

/**
 * When something is next due, for "Next cards due …": "today at 6 pm",
 * "tomorrow" or "in 3 days".
 */
export function dueWording(due: Date, now: Date, timeZone: string): string {
  const days = daysBetween(localDay(now, timeZone), localDay(due, timeZone));
  if (days <= 0) {
    const time = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })
      .format(due)
      .replace(":00", "")
      .replace(/\s?([ap])\.?m\.?/i, " $1m")
      .toLowerCase();
    return `today at ${time}`;
  }
  return days === 1 ? "tomorrow" : `in ${days} days`;
}
