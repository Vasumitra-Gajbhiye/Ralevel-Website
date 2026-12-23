// Keeps a row where a button just sent it, for a moment, while the page is
// still settling. A panel above that finishes loading after the scroll pushes
// the row down the screen (seen in the first verification: the opened solution
// ended 310 px down a phone screen, not under the header). The row is put back
// a few times over two seconds, and never once the person has touched the page.

export type Pinned = {
  /** The row's distance from the top of the screen now. */
  top: () => number;
  /** Where it should sit: its own scroll margin. */
  want: () => number;
  scroll: () => void;
};

type Clock = { setTimeout: (run: () => void, ms: number) => unknown; clearTimeout: (id: never) => void };
type Listener = { addEventListener: (type: string, run: () => void, options?: AddEventListenerOptions) => void; removeEventListener: (type: string, run: () => void) => void };

export const SETTLE_AT_MS = [350, 900, 2000];
/** For a scroll that glides: the first look waits until the glide is over, so it is never cut short. */
export const SETTLE_AFTER_GLIDE_MS = [900, 1500, 2400];
/** Closer than this is where it was sent. */
const NEAR_PX = 8;
/** What counts as the person using the page themselves. */
export const TOUCHES = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

/** Returns a way to stop early. */
export function keepInView(row: Pinned, target: Listener, clock: Clock = globalThis as unknown as Clock, checks: readonly number[] = SETTLE_AT_MS): () => void {
  let done = false;
  const timers: unknown[] = [];
  const stop = () => {
    if (done) return;
    done = true;
    for (const id of timers) clock.clearTimeout(id as never);
    for (const type of TOUCHES) target.removeEventListener(type, stop);
  };
  // The person's own scrolling, tapping or typing always wins.
  for (const type of TOUCHES) target.addEventListener(type, stop, { passive: true });
  checks.forEach((ms, i) =>
    timers.push(
      clock.setTimeout(() => {
        if (done) return;
        if (Math.abs(row.top() - row.want()) > NEAR_PX) row.scroll();
        if (i === checks.length - 1) stop();
      }, ms),
    ),
  );
  return stop;
}

/* ------------------------------- Worked steps ------------------------------- */

/**
 * The worked steps of one answer, asked for by name. It names the set and the
 * exact revision that was marked, so it can never open another set's answer or
 * a later version of the question.
 */
export type StepsRequest = { session: string; id: string; revision: number };

export const isRequested = (request: StepsRequest | null, session: string, ref: { id: string; revision: number }) =>
  !!request && request.session === session && request.id === ref.id && request.revision === ref.revision;

/**
 * What to do once the steps are on the page. They always open, because they
 * were asked for. The page and the focus move there only if the person has
 * left the page alone since asking: someone who has scrolled on, tapped
 * another row or started typing is not pulled back.
 */
export const stepsArrival = (touchedSince: boolean): { open: true; move: boolean } => ({ open: true, move: !touchedSince });
