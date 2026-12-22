// Whether this rehearsal is guest-only: its sign-in pages closed, so that a
// participant can't put their own name and email into the sign-in service or
// the rehearsal database by accident. Pure, and safe to import anywhere.
//
// It closes pages. It does not sign anyone out, and it does not change what
// the sign-in service itself does: a browser that was already signed in stays
// signed in, which the rehearsal check reports as a reason to stop.

export type SessionEnv = { NODE_ENV?: string; VERCEL?: string; PHYSICS_9702_PILOT?: string; MONGODB_URI?: string; PILOT_ACCOUNTS?: string };

const REHEARSAL_DATABASE = /^mongodb:\/\/127\.0\.0\.1:27028\/ralevel_pilot(_[a-z0-9]{1,24})?$/;

/**
 * True only for a local pilot on a rehearsal database that was started
 * guest-only. Every other site, the live one included, gets false: nothing
 * here can close sign-in anywhere else.
 */
export function accountsClosed(env: SessionEnv = process.env as SessionEnv): boolean {
  return (
    env.NODE_ENV === "development" &&
    !env.VERCEL &&
    env.PHYSICS_9702_PILOT === "local" &&
    REHEARSAL_DATABASE.test(env.MONGODB_URI ?? "") &&
    env.PILOT_ACCOUNTS === "off"
  );
}

/** What the page was built with. It only chooses wording: the proxy decides for itself. */
export const pageAccountsClosed = (value: string | undefined = process.env.NEXT_PUBLIC_PILOT_ACCOUNTS): boolean => value === "off";

/** The pages a guest-only session closes. */
export const isSignInPath = (path: string): boolean => /^\/(sign-in|sign-up)(\/|$)/.test(path);

/**
 * For a guest-only session: hides everything the sign-in service draws over the page. With sign-in closed
 * that is only its developer panel, which otherwise covers part of a phone screen and intercepts taps.
 */
export const GUEST_ONLY_STYLE = "#clerk-components{display:none!important}";
