// Sending one report from the page, in the order that keeps it withdrawable.
// Pure but for the storage and the request it is given, so every failure can
// be tested: storage that refuses, a request with no answer, a second try.

import { dropReceipt, markSent, newReportId, openReceipt } from "./report-policy";

type Store = Parameters<typeof openReceipt>[1];

export type SendResult =
  /** Stored. `kept` says whether this browser holds its receipt. */
  | { kind: "sent"; id: string; kept: boolean }
  /** The site stores no reports in this session. */
  | { kind: "off" }
  | { kind: "limit" }
  /** Nothing was sent: this browser could not keep a receipt, or holds as many as it may. */
  | { kind: "no-receipt" }
  | { kind: "full" }
  /** Sent with no answer back. The report may be stored. Its receipt is kept, under `id`. */
  | { kind: "unsure"; id: string }
  /** The site refused it because that ID had been withdrawn. Nothing is stored. */
  | { kind: "withdrawn" }
  /** Refused or failed with nothing stored. */
  | { kind: "error" };

export type SendOptions = {
  /** Whether this session keeps receipts (a rehearsal with reports switched on). */
  receipts: boolean;
  /** The ID of an earlier try that had no answer. It is withdrawn before anything new is sent. */
  pending: string | null;
  request?: typeof fetch;
  store?: Store;
  newId?: () => string | null;
  now?: () => number;
};

const URL = "/api/learn/reports";
/** The statuses the report route itself answers with when it stored nothing. */
const REFUSED = new Set([400, 403, 404, 409, 429]);
const JSON_HEADERS = { "Content-Type": "application/json" };
const read = async (res: Response) => (await res.json().catch(() => null)) as { id?: unknown; code?: unknown; gone?: unknown } | null;

export async function sendReport(report: { section: string; question?: string } & Record<string, unknown>, options: SendOptions): Promise<SendResult> {
  const request = options.request ?? fetch;
  const drop = (id: string) => (options.store === undefined ? dropReceipt(id) : dropReceipt(id, options.store));
  let id: string | null = null;

  if (options.receipts) {
    // An earlier try had no answer. It is withdrawn first, so the report in the database is never an
    // older wording than the one on screen. Until the site confirms, nothing more is sent.
    if (options.pending) {
      const old = options.pending;
      try {
        const res = await request(URL, { method: "DELETE", headers: JSON_HEADERS, body: JSON.stringify({ id: old }) });
        if (!res.ok || (await read(res))?.gone !== true || !drop(old)) return { kind: "unsure", id: old };
      } catch {
        return { kind: "unsure", id: old };
      }
    }
    // The receipt is written, and read back, before the report exists anywhere else.
    id = (options.newId ?? newReportId)();
    const receipt = id ? { id, section: report.section, question: report.question, at: (options.now ?? Date.now)() } : null;
    const opened = !receipt ? "refused" : options.store === undefined ? openReceipt(receipt) : openReceipt(receipt, options.store);
    if (!id || opened !== "kept") return { kind: opened === "full" ? "full" : "no-receipt" };
  }

  try {
    const res = await request(URL, { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ ...report, ...(id ? { id } : {}) }) });
    if (REFUSED.has(res.status)) {
      // The site's own refusals, each given before anything is stored, so the receipt has nothing to point at.
      // Any other status (a timeout, something in between answering for the site) says nothing about what was stored.
      const code = (await read(res))?.code;
      if (id) drop(id);
      if (res.status === 429) return { kind: "limit" };
      if (res.status === 403 && code === "reports-off") return { kind: "off" };
      if (res.status === 409 && code === "withdrawn") return { kind: "withdrawn" };
      return { kind: "error" };
    }
    if (res.status !== 201 && res.status !== 200) throw new Error(String(res.status));
    const sent = (await read(res))?.id;
    if (typeof sent !== "string") throw new Error("not confirmed");
    if (!id) return { kind: "sent", id: sent, kept: false };
    if (sent.toLowerCase() !== id.toLowerCase()) throw new Error("not confirmed");
    if (options.store === undefined) markSent(id);
    else markSent(id, options.store);
    return { kind: "sent", id, kept: true };
  } catch {
    // No answer, or one that can't be trusted. With a receipt the report may be stored, and the receipt stays.
    return id ? { kind: "unsure", id } : { kind: "error" };
  }
}
