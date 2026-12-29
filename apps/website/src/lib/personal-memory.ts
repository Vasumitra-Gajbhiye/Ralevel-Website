// What the browser knows about a student before the sign-in service has loaded. Client-safe.

/** Set by the sign-in service, readable here, and 0 or missing for a guest. It says when, never who. */
const COOKIE = /(?:^|; )__client_uat[^=;]*=[1-9][^;]*/g;

/** The same text for as long as the same sign-in lasts, or null for a guest. */
export const signInStamp = (cookies: string) => cookies.match(COOKIE)?.map((c) => c.replace(/^; /, "")).sort().join(";") ?? null;

const keyOf = (url: string) => "ralevel.personal." + url;

/** The last answer, only if it came from this same sign-in. */
export function recall<T>(url: string, stamp: string): T | null {
  try {
    const kept = JSON.parse(localStorage.getItem(keyOf(url)) ?? "null") as { stamp: string; data: T } | null;
    return kept?.stamp === stamp ? kept.data : null;
  } catch {
    return null;
  }
}

export function remember(url: string, stamp: string, data: unknown) {
  try {
    localStorage.setItem(keyOf(url), JSON.stringify({ stamp, data }));
  } catch {
    // The page asks again next time.
  }
}

export function forget(url: string) {
  try {
    localStorage.removeItem(keyOf(url));
  } catch {
    // Nothing was kept.
  }
}

/** Forgets every answer from addresses that start like this. */
export function forgetAll(start: string) {
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(keyOf(start))) localStorage.removeItem(key);
  } catch {
    // Nothing was kept.
  }
}

const CHANGED = "ralevel:personal";

/** Asks again for what the open page shows about the student, after something of theirs was saved. */
export const personalChanged = () => window.dispatchEvent(new Event(CHANGED));

export function onPersonalChange(then: () => void) {
  window.addEventListener(CHANGED, then);
  return () => window.removeEventListener(CHANGED, then);
}
