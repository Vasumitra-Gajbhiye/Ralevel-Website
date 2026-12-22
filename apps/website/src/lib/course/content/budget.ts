// What AI drafting may spend, and the record of what it has. Client-safe and pure.
//
// The site never calls an AI model. An agent outside it does the paid work and
// hands the result in, so the site cannot see the bill. What it can do, and
// does here: refuse to start paid work until the owner has set a limit and
// prices, count every step against that limit from the size of what it sent
// and what came back (or from the tokens the run reports), stop the job when
// the limit is reached, and show the record. The provider's invoice is the
// real figure: the owner compares it with this record.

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

export type Budget = Rates & {
  spentMicros: Micros;
  entries: SpendEntry[];
  /** A practice run: the prices are invented and nothing was spent. */
  madeUp: boolean;
};

const DOLLAR = 1_000_000;
/** No job may be given more than this, whatever is asked. */
export const MAX_LIMIT_MICROS = 50 * DOLLAR;
const MAX_RATE = 1000 * DOLLAR;

/** For practice runs only. Invented, so that the limit and the record can be seen working. */
export const PRACTICE_RATES: Rates = { limitMicros: 5 * DOLLAR, inMicrosPerMTok: 3 * DOLLAR, outMicrosPerMTok: 15 * DOLLAR };

/**
 * The owner's setting, COURSE_DRAFT_BUDGET, written as
 * "limit=2.00,in=3.00,out=15.00": dollars for one job, then dollars for a
 * million tokens in and out. Null unless all three are there and sensible,
 * and paid drafting stays off while it is null.
 */
export function parseBudget(raw: string | undefined | null): Rates | null {
  if (!raw) return null;
  const parts = raw.split(",").map((part) => part.trim());
  if (parts.length !== 3) return null;
  const read: Record<string, number> = {};
  for (const part of parts) {
    const match = /^(limit|in|out)=(\d{1,4}(?:\.\d{1,4})?)$/.exec(part);
    if (!match || match[1] in read) return null;
    read[match[1]] = Math.round(Number(match[2]) * DOLLAR);
  }
  const { limit, in: input, out } = read;
  if (!(limit >= 10_000 && limit <= MAX_LIMIT_MICROS)) return null;
  if (!(input > 0 && input <= MAX_RATE && out > 0 && out <= MAX_RATE)) return null;
  return { limitMicros: limit, inMicrosPerMTok: input, outMicrosPerMTok: out };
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

/** The budget after one more step. The same step is never charged twice. */
export function charge(budget: Budget, entry: Omit<SpendEntry, "micros" | "inputTokens" | "outputTokens" | "reported"> & { usage: Usage; reported: boolean }): Budget {
  if (budget.entries.some((e) => e.step === entry.step)) return budget;
  const { usage, ...rest } = entry;
  const micros = priceOf(usage, budget);
  return { ...budget, spentMicros: budget.spentMicros + micros, entries: [...budget.entries, { ...rest, inputTokens: usage.inputTokens, outputTokens: usage.outputTokens, micros }] };
}

export const isSpent = (budget: Budget | undefined | null) => !!budget && budget.spentMicros >= budget.limitMicros;

/**
 * Whether a job may be given no more work. A job with no budget recorded has
 * no limit to count against, so it is closed, never open: a job made before
 * limits were kept, or one whose record was damaged, must not run unmetered.
 */
export const isClosed = (budget: Budget | undefined | null) => !budget || isSpent(budget);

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
  matches: boolean;
  over: boolean;
};

/** Whether a job's cost record is whole: one entry for each step, adding up to what it says. */
export function reconcile(job: { steps: number; budget?: Budget | null }): Reconciled | null {
  const { budget } = job;
  if (!budget) return null;
  const total = budget.entries.reduce((sum, e) => sum + e.micros, 0);
  const steps = new Set(budget.entries.map((e) => e.step));
  const missing = Array.from({ length: job.steps }, (_, i) => i + 1).filter((step) => !steps.has(step)).length;
  return {
    steps: job.steps,
    entries: budget.entries.length,
    missing,
    total,
    recorded: budget.spentMicros,
    estimated: budget.entries.filter((e) => !e.reported).length,
    matches: missing === 0 && steps.size === budget.entries.length && budget.entries.length === job.steps && total === budget.spentMicros,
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
  const spent = `${dollars(budget.spentMicros)} of ${dollars(budget.limitMicros)}`;
  const kind = budget.madeUp ? "at made-up prices, nothing was spent" : state.estimated ? "estimated from the size of each step" : "from the tokens each run reported";
  return [`${spent}, ${kind}`, state.over && "limit reached", !state.matches && `cost record incomplete: ${state.steps} steps, ${state.entries} with a cost`].filter(Boolean).join(" · ");
}
