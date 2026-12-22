// Whether "Report an issue" may store anything, decided in one place for the
// route, the page and the rehearsal check. Pure and client-safe.
//
// A report holds free text, and a guest has no account to remove it by. So a
// rehearsal stores none unless whoever starts the site asks for them, and then
// the browser keeps a receipt for each one so that it can be withdrawn later.
// Outside a rehearsal nothing changes.

export type ReportMode =
  /** As it always was: a report is stored, and can be withdrawn while its receipt is on screen. */
  | "on"
  /** Stored, and this browser keeps each receipt so the report can be withdrawn at any time. */
  | "receipts"
  /** Nothing is stored. The route refuses, whatever the page shows. */
  | "off";

export type ReportEnv = { MONGODB_URI?: string; PILOT_REPORTS?: string };

/** The same pattern as `isRehearsalUri`, which this file can't import without its command-line code. */
const REHEARSAL_DATABASE = /^mongodb:\/\/127\.0\.0\.1:27028\/ralevel_pilot(_[a-z0-9]{1,24})?$/;

/**
 * The server's answer. A rehearsal database takes reports only when
 * `PILOT_REPORTS=receipts` was set on purpose: a missing or misspelt setting
 * is "off", never "on".
 */
export function reportMode(env: ReportEnv = process.env as ReportEnv): ReportMode {
  const asked = env.PILOT_REPORTS?.trim();
  if (REHEARSAL_DATABASE.test(env.MONGODB_URI ?? "")) return asked === "receipts" ? "receipts" : "off";
  if (asked === "off" || asked === "receipts") return asked;
  return "on";
}

/** What the page was built with. It only chooses what to show: the route decides for itself. */
export function pageReportMode(value: string | undefined = process.env.NEXT_PUBLIC_PILOT_REPORTS): ReportMode {
  return value === "off" || value === "receipts" ? value : "on";
}

/* ------------------------------- Receipts -------------------------------- */

// A receipt is the only way a guest's report can be found again, so it must
// exist before the report can. The browser makes the report's ID, writes the
// receipt, reads it back, and only then sends. Whatever happens to the request
// after that (no answer, a closed tab, a second tab, a full disk), this
// browser already holds what it needs to ask for the report to be deleted.
//
// Each receipt has its own entry, named by the ID. Two tabs never rewrite a
// shared list, a damaged entry still names its report, and nothing is ever
// dropped to make room: when the browser holds as many as it may, the next
// report is not sent.

/** One entry per receipt: this, then the report's ID. Removed only when the site confirms the report is gone. */
export const RECEIPT_PREFIX = "ralevel.reportReceipt.";
/** The single list an earlier version kept. Still read and withdrawn, never written. */
export const RECEIPTS_KEY = "ralevel.reportReceipts";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** How many this browser will hold. At the limit a new report is refused, and none is dropped. */
export const MAX_RECEIPTS = 50;

/**
 * One report this browser sent or tried to send: the ID it made, where it was
 * about and when. Never the note. `sent` is false until the site has answered,
 * and such a report may or may not be in the database: it is withdrawn like
 * any other.
 */
export type Receipt = { id: string; section: string; question?: string; at: number; sent: boolean };

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;
const store = (): Store | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};

export type Receipts = {
  /** False when the browser's storage could not be read at all, or the old list is damaged: there may be receipts this cannot see. */
  readable: boolean;
  list: Receipt[];
};

/** An entry whose details are damaged still names its report, which is all a withdrawal needs. */
function fromEntry(id: string, raw: string | null): Receipt {
  try {
    const v = JSON.parse(raw ?? "null") as Partial<Receipt> | null;
    if (v && typeof v === "object") {
      return {
        id,
        section: typeof v.section === "string" ? v.section.slice(0, 60) : "",
        ...(typeof v.question === "string" ? { question: v.question.slice(0, 60) } : {}),
        at: typeof v.at === "number" && Number.isFinite(v.at) ? v.at : 0,
        sent: v.sent !== false,
      };
    }
  } catch {
    /* Falls through: the ID is what matters. */
  }
  return { id, section: "", at: 0, sent: true };
}

export function loadReceipts(from: Store | null = store()): Receipts {
  if (!from) return { readable: false, list: [] };
  try {
    const byId = new Map<string, Receipt>();
    let readable = true;
    const old = from.getItem(RECEIPTS_KEY);
    if (old !== null) {
      let value: unknown = null;
      try {
        value = JSON.parse(old);
      } catch {
        readable = false;
      }
      if (Array.isArray(value)) {
        for (const entry of value) {
          const id = (entry as { id?: unknown } | null)?.id;
          if (typeof id === "string" && UUID.test(id)) byId.set(id.toLowerCase(), fromEntry(id.toLowerCase(), JSON.stringify(entry)));
          else readable = false;
        }
      } else if (readable) readable = false;
    }
    const keys: string[] = [];
    for (let i = 0; i < from.length; i++) {
      const key = from.key(i);
      if (key?.startsWith(RECEIPT_PREFIX)) keys.push(key);
    }
    for (const key of keys) {
      const id = key.slice(RECEIPT_PREFIX.length).toLowerCase();
      if (UUID.test(id)) byId.set(id, fromEntry(id, from.getItem(key)));
      else readable = false;
    }
    return { readable, list: [...byId.values()].sort((a, b) => a.at - b.at || a.id.localeCompare(b.id)) };
  } catch {
    return { readable: false, list: [] };
  }
}

export const readReceipts = (from: Store | null = store()): Receipt[] => loadReceipts(from).list;

/** A new report's ID, made here so that its receipt can be written before anything is sent. */
export function newReportId(): string | null {
  try {
    const id = crypto.randomUUID();
    return UUID.test(id) ? id : null;
  } catch {
    return null;
  }
}

export type Opened = "kept" | "full" | "refused";

/**
 * Writes the receipt of a report that is about to be sent, and reads it back.
 * Anything but "kept" means the report must not be sent: "full" when this
 * browser already holds as many as it may, "refused" when it would not store
 * or return the entry.
 */
export function openReceipt(receipt: Omit<Receipt, "sent">, to: Store | null = store()): Opened {
  if (!to || !UUID.test(receipt.id)) return "refused";
  const id = receipt.id.toLowerCase();
  try {
    const now = loadReceipts(to);
    if (!now.readable) return "refused";
    if (!now.list.some((r) => r.id === id) && now.list.length >= MAX_RECEIPTS) return "full";
    to.setItem(RECEIPT_PREFIX + id, JSON.stringify({ section: receipt.section, ...(receipt.question ? { question: receipt.question } : {}), at: receipt.at, sent: false }));
    return to.getItem(RECEIPT_PREFIX + id) !== null && loadReceipts(to).list.some((r) => r.id === id) ? "kept" : "refused";
  } catch {
    // A half-written entry would still be found by its name, which is the safe side.
    return "refused";
  }
}

/** Notes that the site answered. Only for what the check shows: a receipt that never gets this is withdrawn all the same. */
export function markSent(id: string, to: Store | null = store()): boolean {
  try {
    const key = RECEIPT_PREFIX + id.toLowerCase();
    const raw = to?.getItem(key);
    if (!to || raw == null) return false;
    const { id: _, ...rest } = fromEntry(id, raw);
    to.setItem(key, JSON.stringify({ ...rest, sent: true }));
    return true;
  } catch {
    return false;
  }
}

/** True only when the receipt is no longer in this browser, read back after removing it. */
export function dropReceipt(id: string, to: Store | null = store()): boolean {
  if (!to) return false;
  const wanted = id.toLowerCase();
  try {
    to.removeItem(RECEIPT_PREFIX + wanted);
    const old = to.getItem(RECEIPTS_KEY);
    if (old !== null) {
      const value: unknown = JSON.parse(old);
      if (!Array.isArray(value)) return false;
      const rest = value.filter((entry) => String((entry as { id?: unknown } | null)?.id ?? "").toLowerCase() !== wanted);
      if (rest.length) to.setItem(RECEIPTS_KEY, JSON.stringify(rest));
      else to.removeItem(RECEIPTS_KEY);
    }
    return !loadReceipts(to).list.some((r) => r.id === wanted);
  } catch {
    return false;
  }
}

/** Whether a stored entry is a receipt. "Remove this browser's study data" leaves these until the site confirms. */
export const isReceiptKey = (key: string) => key === RECEIPTS_KEY || key.startsWith(RECEIPT_PREFIX);
