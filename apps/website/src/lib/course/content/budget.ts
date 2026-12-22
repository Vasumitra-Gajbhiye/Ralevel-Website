// What AI drafting may spend, and the record of what it has. Client-safe and pure.
//
// The site never calls an AI model. An agent outside it does the paid work and
// hands the result in, so the site cannot see the bill. What it can do, and
// does here: refuse to start paid work until the owner has set a limit and
// prices, count every step against that limit from the size of what it sent
// and what came back (or from the tokens the run reports), stop the job when
// the limit is reached, and show the record. The provider's invoice is the
// real figure: the owner compares it with this record.
//
// Two limits apply: one for each job, and one for all paid jobs together in
// any 24 hours (the owner's "day=", or else the same as one job's).
//
// This is the site's own count, and no more. It cannot stop a run from using
// more than it reports, or more than was set aside for a step, and it knows
// nothing of work done outside a job. The only ceiling on money actually
// spent is one set at the provider.

/** Millionths of a US dollar, so sums are whole numbers. */
export type Micros = number;

export type Rates = {
  /** The most one job may cost. */
  limitMicros: Micros;
  /** Price of a million tokens sent to the model, and of a million it writes. */
  inMicrosPerMTok: Micros;
  outMicrosPerMTok: Micros;
};

export type Usage = { inputTokens: number; outputTokens: number };

export type SpendEntry = {
  /** The job's step this pays for. One entry for each step. */
  step: number;
  at: Date;
  run: string;
  taskId: string;
  work: "draft" | "check";
  inputTokens: number;
  outputTokens: number;
  micros: Micros;
  /** True when the run said how many tokens it used. Otherwise worked out from sizes. */
  reported: boolean;
};

/**
 * Work that was handed out and never handed in: the lease ran out and another
 * run took the task, or the job was stopped while a run still held it. The
 * site cannot know what that run spent, so it counts the amount it had set
 * aside for the step. An assumption, and marked as one.
 */
export type LapsedEntry = {
  at: Date;
  run: string;
  taskId: string;
  work: "draft" | "check";
  micros: Micros;
  /** `retaken`: the run that held it asked for it again, so whatever it did the first time was never handed in. */
  why: "expired" | "stopped" | "cancelled" | "retaken";
};

export type Budget = Rates & {
  /** Everything counted so far: the steps handed in, and the amounts assumed for work never handed in. */
  spentMicros: Micros;
  entries: SpendEntry[];
  lapsed?: LapsedEntry[];
  /** A practice run: the prices are invented and nothing was spent. */
  madeUp: boolean;
};

const DOLLAR = 1_000_000;
/** No job may be given more than this, whatever is asked. */
export const MAX_LIMIT_MICROS = 50 * DOLLAR;
const MAX_RATE = 1000 * DOLLAR;
/** No day may be given more than this. */
export const MAX_DAY_MICROS = 500 * DOLLAR;

/** For practice runs only. Invented, so that the limit and the record can be seen working. */
export const PRACTICE_RATES: Rates = { limitMicros: 5 * DOLLAR, inMicrosPerMTok: 3 * DOLLAR, outMicrosPerMTok: 15 * DOLLAR };

/**
 * The owner's setting, COURSE_DRAFT_BUDGET, written as
 * "limit=2.00,in=3.00,out=15.00": dollars for one job, then dollars for a
 * million tokens in and out. A fourth part, "day=10.00", is the most all paid
 * jobs together may cost in any 24 hours. Null unless the first three are
 * there and everything given is sensible, and paid drafting stays off while
 * it is null.
 */
function readSetting(raw: string | undefined | null): (Rates & { dayMicros: Micros }) | null {
  if (!raw) return null;
  const parts = raw.split(",").map((part) => part.trim());
  if (parts.length !== 3 && parts.length !== 4) return null;
  const read: Record<string, number> = {};
  for (const part of parts) {
    const match = /^(limit|in|out|day)=(\d{1,4}(?:\.\d{1,4})?)$/.exec(part);
    if (!match || match[1] in read) return null;
    read[match[1]] = Math.round(Number(match[2]) * DOLLAR);
  }
  const { limit, in: input, out, day } = read;
  if (limit === undefined || input === undefined || out === undefined) return null;
  if (!(limit >= 10_000 && limit <= MAX_LIMIT_MICROS)) return null;
  if (!(input > 0 && input <= MAX_RATE && out > 0 && out <= MAX_RATE)) return null;
  // A day's limit below one job's would be a mistake in one of the two, so the whole setting is refused.
  if (day !== undefined && !(day >= limit && day <= MAX_DAY_MICROS)) return null;
  return { limitMicros: limit, inMicrosPerMTok: input, outMicrosPerMTok: out, dayMicros: day ?? limit };
}

export function parseBudget(raw: string | undefined | null): Rates | null {
  const read = readSetting(raw);
  if (!read) return null;
  const { dayMicros: _day, ...rates } = read;
  return rates;
}

/**
 * The most all paid jobs together may cost in any 24 hours, or null while paid
 * drafting is off. Unless the owner gives "day=", it is the limit for one job:
 * a second job the same day then waits, where it used to start with a full
 * limit of its own.
 */
export const parseDayLimit = (raw: string | undefined | null): Micros | null => readSetting(raw)?.dayMicros ?? null;

export const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * What a job's record counts since a moment: its steps and the amounts assumed
 * for work never handed in. A record that can't be read whole counts as its
 * full total, whenever that was: an unreadable record must never make room.
 */
export function spentSince(stored: unknown, since: Date): Micros {
  const budget = readBudget(stored);
  if (!budget) {
    if (!stored || typeof stored !== "object") return 0;
    const { spentMicros, entries, lapsed } = stored as Partial<Budget>;
    const micros = (list: unknown) => (Array.isArray(list) ? list.reduce((sum: number, e) => sum + (e && Number.isFinite(e.micros) && e.micros > 0 ? e.micros : 0), 0) : 0);
    return Math.max(Number.isFinite(spentMicros) && (spentMicros as number) > 0 ? (spentMicros as number) : 0, micros(entries) + micros(lapsed));
  }
  const recent = (e: { at: Date; micros: Micros }) => new Date(e.at).getTime() >= since.getTime();
  return [...budget.entries, ...(budget.lapsed ?? [])].filter(recent).reduce((sum, e) => sum + e.micros, 0);
}

/** A rough rule for English and JSON. Used only when a run doesn't say what it used. */
export const CHARS_PER_TOKEN = 4;
export const tokensOf = (chars: number) => Math.ceil(Math.max(0, chars) / CHARS_PER_TOKEN);

/** Rounded up, so a step never costs nothing. */
export const priceOf = ({ inputTokens, outputTokens }: Usage, rates: Pick<Rates, "inMicrosPerMTok" | "outMicrosPerMTok">): Micros =>
  Math.max(1, Math.ceil((inputTokens * rates.inMicrosPerMTok + outputTokens * rates.outMicrosPerMTok) / 1_000_000));

export const newBudget = (rates: Rates, { limitMicros, madeUp }: { limitMicros?: Micros; madeUp: boolean }): Budget => ({
  ...rates,
  // A person may ask for less than the owner allows, never more.
  limitMicros: Math.min(limitMicros ?? rates.limitMicros, rates.limitMicros),
  spentMicros: 0,
  entries: [],
  madeUp,
});

/* ------------------------------ Is it usable? ----------------------------- */

const whole = (value: unknown, min: number, max: number): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
const text = (value: unknown): value is string => typeof value === "string" && value.length > 0 && value.length <= 200;
const date = (value: unknown) => (value instanceof Date ? !Number.isNaN(value.getTime()) : typeof value === "string" && !Number.isNaN(Date.parse(value)));
const WORK = new Set(["draft", "check"]);
const WHY = new Set(["expired", "stopped", "cancelled", "retaken"]);
const MAX_TOKENS = 5_000_000;
/** More than any job's record could honestly hold. */
const MAX_ENTRIES = 5000;

/** A limit and two prices that can be counted against. */
export function validRates(value: unknown): boolean {
  const r = value as Partial<Rates> | null;
  return !!r && typeof r === "object" && whole(r.limitMicros, 1, MAX_LIMIT_MICROS) && whole(r.inMicrosPerMTok, 1, MAX_RATE) && whole(r.outMicrosPerMTok, 1, MAX_RATE);
}

/**
 * The budget as stored, if every part of it is there and makes sense, and
 * null otherwise. The database keeps it as a free-form value, so nothing
 * about its shape can be taken on trust: a missing or negative limit, a price
 * that is not a number, a record that does not add up to what it says was
 * spent. Anything that is not a whole, consistent budget is no budget, and a
 * job with no budget takes no work.
 */
export function readBudget(value: unknown): Budget | null {
  const b = value as Partial<Budget> | null;
  if (!b || typeof b !== "object" || Array.isArray(b)) return null;
  if (!validRates(b as unknown) || typeof b.madeUp !== "boolean") return null;
  if (!whole(b.spentMicros, 0, Number.MAX_SAFE_INTEGER)) return null;
  if (!Array.isArray(b.entries) || b.entries.length > MAX_ENTRIES) return null;
  const steps = new Set<number>();
  let total = 0;
  for (const e of b.entries as Partial<SpendEntry>[]) {
    if (!e || typeof e !== "object") return null;
    if (!whole(e.step, 1, 1_000_000) || steps.has(e.step)) return null;
    if (!whole(e.micros, 1, Number.MAX_SAFE_INTEGER) || !whole(e.inputTokens, 0, MAX_TOKENS) || !whole(e.outputTokens, 0, MAX_TOKENS)) return null;
    if (!text(e.run) || !text(e.taskId) || !WORK.has(String(e.work)) || typeof e.reported !== "boolean" || !date(e.at)) return null;
    steps.add(e.step);
    total += e.micros;
  }
  if (b.lapsed !== undefined) {
    if (!Array.isArray(b.lapsed) || b.lapsed.length > MAX_ENTRIES) return null;
    for (const l of b.lapsed as Partial<LapsedEntry>[]) {
      if (!l || typeof l !== "object") return null;
      if (!whole(l.micros, 1, Number.MAX_SAFE_INTEGER) || !text(l.run) || !text(l.taskId) || !WORK.has(String(l.work)) || !WHY.has(String(l.why)) || !date(l.at)) return null;
      total += l.micros;
    }
  }
  // What it says was spent must be what its record adds up to.
  if (total !== b.spentMicros) return null;
  return b as Budget;
}

/* -------------------------------- Counting -------------------------------- */

/** The budget after one more step. The same step is never charged twice. */
export function charge(budget: Budget, entry: Omit<SpendEntry, "micros" | "inputTokens" | "outputTokens" | "reported"> & { usage: Usage; reported: boolean }): Budget {
  if (budget.entries.some((e) => e.step === entry.step)) return budget;
  const { usage, ...rest } = entry;
  const micros = priceOf(usage, budget);
  return { ...budget, spentMicros: budget.spentMicros + micros, entries: [...budget.entries, { ...rest, inputTokens: usage.inputTokens, outputTokens: usage.outputTokens, micros }] };
}

/** Counts work that was handed out and never handed in, at the amount set aside for it. */
export function lapse(budget: Budget, entry: LapsedEntry): Budget {
  const micros = Math.max(1, Math.ceil(entry.micros));
  return { ...budget, spentMicros: budget.spentMicros + micros, lapsed: [...(budget.lapsed ?? []), { ...entry, micros }] };
}

/**
 * What one step is assumed to cost while it is out with a run. The site cannot
 * know before the work is done, so it sets this aside: a generous step at the
 * job's own prices, or the dearest step this job has recorded, if that is
 * more. A run may still use more than this. Only a limit at the provider can
 * stop that.
 */
export const RESERVE_USAGE: Usage = { inputTokens: 20_000, outputTokens: 4_000 };
export const reserveOf = (budget: Budget): Micros => Math.max(priceOf(RESERVE_USAGE, budget), ...budget.entries.map((e) => e.micros));

/** The limit that counts: the job's own, or the owner's present one if that is now lower. */
const limitOf = (budget: Budget, cap?: Micros | null) => (cap == null ? budget.limitMicros : Math.min(budget.limitMicros, cap));

/** Reached its limit. False for a budget that cannot be read: ask `isClosed` whether work may go on. */
export const isSpent = (budget: unknown, cap?: Micros | null) => {
  const valid = readBudget(budget);
  return !!valid && valid.spentMicros >= limitOf(valid, cap);
};

/**
 * Whether a job may be given no more work. A job with no budget recorded, or
 * one that is not whole (see `readBudget`), has no limit to count against, so
 * it is closed, never open: nothing runs unmetered.
 *
 * `reserved` is what is set aside for work already out with other runs. With
 * it, new work is refused once the spending so far and the work under way
 * together reach the limit, so several runs at once cannot each take "the last
 * step".
 */
export const isClosed = (budget: unknown, reserved: Micros = 0, cap?: Micros | null) => {
  const valid = readBudget(budget);
  if (!valid) return true;
  if (!(Number.isFinite(reserved) && reserved >= 0)) return true;
  if (cap != null && !whole(cap, 1, MAX_LIMIT_MICROS)) return true;
  return valid.spentMicros + reserved >= limitOf(valid, cap);
};

export type Reconciled = {
  steps: number;
  entries: number;
  /** Steps with no cost recorded. */
  missing: number;
  /** What the entries add up to, and what the job says it has spent. */
  total: Micros;
  recorded: Micros;
  /** Entries worked out from sizes because the run reported nothing. */
  estimated: number;
  /** Work handed out and never handed in, counted at the amount set aside. */
  assumed: number;
  matches: boolean;
  over: boolean;
};

/** Whether a job's cost record is whole: one entry for each step, adding up to what it says. */
export function reconcile(job: { steps: number; budget?: Budget | null }): Reconciled | null {
  const { budget } = job;
  if (!budget) return null;
  // A record that is not whole can still be shown, but it never "matches".
  const whole = !!readBudget(budget);
  const entries = Array.isArray(budget.entries) ? budget.entries.filter((e) => e && typeof e === "object") : [];
  const lapsed = Array.isArray(budget.lapsed) ? budget.lapsed.filter((e) => e && typeof e === "object") : [];
  const sum = (list: readonly { micros: Micros }[]) => list.reduce((total, e) => total + (Number.isFinite(e.micros) ? e.micros : 0), 0);
  const total = sum(entries) + sum(lapsed);
  const steps = new Set(entries.map((e) => e.step));
  const missing = Array.from({ length: job.steps }, (_, i) => i + 1).filter((step) => !steps.has(step)).length;
  return {
    steps: job.steps,
    entries: entries.length,
    missing,
    total,
    recorded: Number.isFinite(budget.spentMicros) ? budget.spentMicros : 0,
    estimated: entries.filter((e) => !e.reported).length,
    assumed: lapsed.length,
    matches: whole && missing === 0 && steps.size === entries.length && entries.length === job.steps && total === budget.spentMicros,
    over: isSpent(budget),
  };
}

/** "$0.04". Anything under a cent that isn't nothing reads "under $0.01". */
export function dollars(micros: Micros): string {
  if (micros > 0 && micros < 5_000) return "under $0.01";
  return `$${(micros / DOLLAR).toFixed(2)}`;
}

/** One line for the runs page. */
export function costLine(job: { steps: number; budget?: Budget | null }): string | null {
  const state = reconcile(job);
  if (!state || !job.budget) return null;
  const { budget } = job;
  if (!validRates(budget) || !Number.isFinite(budget.spentMicros)) return "cost record damaged: this job can take no more work";
  const spent = `${dollars(budget.spentMicros)} of ${dollars(budget.limitMicros)}`;
  const kind = budget.madeUp ? "at made-up prices, nothing was spent" : state.estimated ? "estimated from the size of each step" : "from the tokens each run reported";
  return [`${spent}, ${kind}`, state.assumed > 0 && `${state.assumed} ${state.assumed === 1 ? "step was" : "steps were"} never handed in and counted at the amount set aside`, state.over && "limit reached", !readBudget(budget) ? "cost record damaged: this job can take no more work" : !state.matches && `cost record incomplete: ${state.steps} steps, ${state.entries} with a cost`].filter(Boolean).join(" · ");
}
