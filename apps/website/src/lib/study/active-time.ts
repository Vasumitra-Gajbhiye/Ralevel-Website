// How long a page was in use. Time counts only while the page is visible, has
// the keyboard's focus and has been touched in the last half minute. A page
// left open, hidden behind another or simply not touched counts nothing.
//
// The two numbers are operational choices, not findings: 30 seconds without a
// key, a tap, a scroll or a pointer move ends a stretch, and a page in use
// reports every 15 seconds. Reading a long derivation without scrolling for
// more than 30 seconds is therefore under-counted, which is the safer error.
// Pure and client-safe.

export const IDLE_MS = 30_000;
export const BEAT_MS = 15_000;

export type Meter = {
  visible: boolean;
  focused: boolean;
  /** The last sign of use. */
  touched: number | null;
  /** Counted up to here. Null while nothing is being counted. */
  from: number | null;
};

export const newMeter = (visible = true, focused = true): Meter => ({ visible, focused, touched: null, from: null });

export type MeterInput = { type: "use" | "show" | "hide" | "focus" | "blur" | "beat" | "leave"; at: number };

/**
 * The meter after one thing happened, and the milliseconds to count for the
 * time since the last one. Never more than the idle cutoff at once, so a
 * laptop that slept with the page open adds nothing for the night.
 */
export function step(meter: Meter, { type, at }: MeterInput): { meter: Meter; ms: number } {
  const live = meter.from !== null && meter.touched !== null;
  const until = live ? Math.min(at, meter.touched! + IDLE_MS) : 0;
  const ms = live ? Math.min(IDLE_MS, Math.max(0, until - meter.from!)) : 0;
  const stillInUse = live && at < meter.touched! + IDLE_MS;
  switch (type) {
    case "use":
      // A key or a tap on a page that is hidden or unfocused isn't the student's.
      if (!meter.visible || !meter.focused) return { meter, ms: 0 };
      return { meter: { ...meter, touched: at, from: at }, ms };
    case "beat":
      return { meter: { ...meter, from: stillInUse ? at : null }, ms };
    case "hide":
      return { meter: { ...meter, visible: false, from: null }, ms };
    case "blur":
      return { meter: { ...meter, focused: false, from: null }, ms };
    case "leave":
      return { meter: { ...meter, from: null }, ms };
    case "show":
      return { meter: { ...meter, visible: true }, ms: 0 };
    case "focus":
      return { meter: { ...meter, focused: true }, ms: 0 };
  }
}
