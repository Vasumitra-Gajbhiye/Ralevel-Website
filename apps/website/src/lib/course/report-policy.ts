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

/** Where this browser keeps the receipts of reports it sent. Removed with the rest of its study data. */
export const RECEIPTS_KEY = "ralevel.reportReceipts";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** More than one sitting sends. The oldest go first, and are listed as lost. */
export const MAX_RECEIPTS = 50;

/** One report this browser sent: the ID the server gave it, where it was about and when. Never the note. */
export type Receipt = { id: string; section: string; question?: string; at: number };

const isReceipt = (value: unknown): value is Receipt => {
  const r = value as Partial<Receipt> | null;
  return !!r && typeof r.id === "string" && UUID.test(r.id) && typeof r.section === "string" && r.section.length <= 60 && typeof r.at === "number";
};

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const store = (): Store | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};

export function readReceipts(from: Store | null = store()): Receipt[] {
  try {
    const value: unknown = JSON.parse(from?.getItem(RECEIPTS_KEY) ?? "[]");
    return Array.isArray(value) ? value.filter(isReceipt) : [];
  } catch {
    return [];
  }
}

function write(list: readonly Receipt[], to: Store | null): boolean {
  try {
    if (!to) return false;
    if (list.length) to.setItem(RECEIPTS_KEY, JSON.stringify(list));
    else to.removeItem(RECEIPTS_KEY);
    return true;
  } catch {
    return false;
  }
}

/** False when the browser would not keep it, so the page can say the report can only be withdrawn now. */
export function keepReceipt(receipt: Receipt, to: Store | null = store()): boolean {
  const list = readReceipts(to).filter((r) => r.id !== receipt.id);
  return write([...list, receipt].slice(-MAX_RECEIPTS), to) && readReceipts(to).some((r) => r.id === receipt.id);
}

export function dropReceipt(id: string, to: Store | null = store()): boolean {
  return write(readReceipts(to).filter((r) => r.id !== id), to);
}
