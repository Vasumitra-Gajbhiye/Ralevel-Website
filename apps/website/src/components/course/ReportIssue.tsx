"use client";

import { Busy } from "@/components/ui/spinner";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { dropReceipt, pageReportMode } from "@/lib/course/report-policy";
import { sendReport } from "@/lib/course/report-send";
import { reportCategories, REPORT_LABELS, REPORT_NOTE_MAX, type ReportCategory } from "@/lib/course/reports";
import { PiFlag } from "react-icons/pi";
import { useEffect, useRef, useState } from "react";

type Props = {
  course: string;
  topicId: string;
  section: string;
  sectionTitle: string;
  /** Set to report one question rather than the section. `revision` is then the question's. */
  question?: string;
  revision: number;
  view: "full" | "quick";
};

/** `kept` is whether this browser holds the receipt, so the report can still be withdrawn after this box closes. */
type Receipt = { id: string; withdrawn: boolean; kept: boolean };

/**
 * Why nothing was sent, or why it is not known whether it was.
 * "unsure" is a request with no answer: the receipt is kept, and a retry withdraws that report before sending a new one.
 */
type Failure = false | "error" | "limit" | "no-receipt" | "full" | "unsure" | "withdrawn";

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2";

/** Reports a problem in one section. The page details are filled in for the student. */
export default function ReportIssue({ course, topicId, section, sectionTitle, question, revision, view }: Props) {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<ReportCategory | null>(null);
  const [note, setNote] = useState("");
  const [missing, setMissing] = useState(false);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState<Failure>(false);
  // The ID of a report that was sent with no answer back. Its receipt is kept until a retry has withdrawn it.
  const pending = useRef<string | null>(null);
  // State is a render behind, so a quick second tap checks this instead.
  const busy = useRef(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  // Off for the session, by how the page was built or by the site's own refusal.
  const [off, setOff] = useState(() => pageReportMode() === "off");
  const firstRadio = useRef<HTMLInputElement>(null);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (receipt) title.current?.focus();
  }, [receipt]);

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next && receipt) {
      setCategory(null);
      setNote("");
      setReceipt(null);
    }
    setMissing(false);
    setFailed(false);
  }

  async function send() {
    if (busy.current) return;
    if (!category) {
      setMissing(true);
      firstRadio.current?.focus();
      return;
    }
    busy.current = true;
    setSending(true);
    setFailed(false);
    try {
      // In a rehearsal a guest has no account to find the report by, so the receipt is written before anything is sent.
      const result = await sendReport(
        { course, topicId, section, question, revision, view, category, note: note.trim() },
        { receipts: pageReportMode() === "receipts", pending: pending.current },
      );
      pending.current = result.kind === "unsure" ? result.id : null;
      if (result.kind === "sent") setReceipt({ id: result.id, withdrawn: false, kept: result.kept });
      else if (result.kind === "off") setOff(true);
      else setFailed(result.kind);
    } finally {
      busy.current = false;
      setSending(false);
    }
  }

  async function withdraw() {
    if (!receipt || busy.current) return;
    busy.current = true;
    setSending(true);
    setFailed(false);
    try {
      const res = await fetch("/api/learn/reports", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: receipt.id }),
      });
      if (!res.ok) throw new Error(String(res.status));
      // Gone only if the site read its database back and says so.
      if (((await res.json().catch(() => null)) as { gone?: unknown } | null)?.gone !== true) throw new Error("not confirmed");
      if (receipt.kept && !dropReceipt(receipt.id)) throw new Error("receipt not removed");
      setReceipt({ ...receipt, withdrawn: true });
    } catch {
      setFailed("error");
    } finally {
      busy.current = false;
      setSending(false);
    }
  }

  const button = `inline-flex min-h-12 items-center justify-center rounded-xl px-4 text-sm font-medium ${FOCUS}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger
        className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-sm text-slate-500 hover:text-sky-700 ${FOCUS}`}
      >
        <PiFlag className="h-3.5 w-3.5" aria-hidden />
        Report an issue
        <span className="sr-only">: {question ? "this question" : sectionTitle}</span>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl p-5 tracking-normal sm:rounded-2xl">
        {off && !receipt ? (
          <div className="space-y-4" data-report="off">
            <div className="space-y-1.5 pr-6">
              <DialogTitle className="text-base leading-snug tracking-normal">Tell the person running this session</DialogTitle>
              <DialogDescription>Reports aren’t being stored today, so nothing you type here would be kept. Say what’s wrong and they’ll note it.</DialogDescription>
            </div>
            <button type="button" onClick={() => onOpenChange(false)} className={`${button} w-full bg-sky-700 text-white hover:bg-sky-800`}>
              OK
            </button>
          </div>
        ) : receipt ? (
          <div className="space-y-4">
            <div className="space-y-1.5 pr-6">
              <DialogTitle ref={title} tabIndex={-1} className="text-base leading-snug tracking-normal outline-none">
                {receipt.withdrawn ? "Report withdrawn." : "Thanks. Your report was sent."}
              </DialogTitle>
              <DialogDescription>
                {receipt.withdrawn
                  ? "We deleted it."
                  : `Reference ${receipt.id.slice(0, 8)}.${receipt.kept ? " This browser kept a receipt, so you can withdraw it now, or later by asking the person running this session." : ""}`}
              </DialogDescription>
            </div>
            {failed && (
              <p role="alert" className="text-sm text-red-700">
                Couldn’t withdraw it. Please try again.
              </p>
            )}
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className={`${button} bg-sky-700 text-white hover:bg-sky-800`}
              >
                Done
              </button>
              {!receipt.withdrawn && (
                <button
                  type="button"
                  onClick={withdraw}
                  aria-disabled={sending}
                  className={`${button} text-slate-500 hover:text-sky-700 aria-disabled:opacity-60`}
                >
                  {sending ? <Busy>Withdrawing…</Busy> : "Withdraw report"}
                </button>
              )}
            </div>
          </div>
        ) : (
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              void send();
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5 pr-6">
              <DialogTitle className="text-base leading-snug tracking-normal">Report an issue</DialogTitle>
              <DialogDescription>{question ? "With this question. We’ll include which one it was." : `In “${sectionTitle}”. We’ll include the section for you.`}</DialogDescription>
            </div>

            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-medium text-slate-900">What’s wrong?</legend>
              {reportCategories(!!question).map((id, index) => (
                <label
                  key={id}
                  className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3 text-sm text-slate-900 focus-within:ring-2 focus-within:ring-sky-600 focus-within:ring-offset-2 ${
                    category === id ? "border-sky-700 bg-sky-50" : "border-slate-200 bg-white hover:bg-slate-50"
                  }`}
                >
                  <input
                    ref={index === 0 ? firstRadio : undefined}
                    type="radio"
                    name={`report-category-${section}`}
                    value={id}
                    checked={category === id}
                    onChange={() => {
                      setCategory(id);
                      setMissing(false);
                    }}
                    className="h-4 w-4 accent-sky-700"
                  />
                  {REPORT_LABELS[id]}
                </label>
              ))}
              {missing && (
                <p role="alert" className="text-sm text-red-700">
                  Choose what’s wrong first.
                </p>
              )}
            </fieldset>

            <div className="space-y-1">
              <label htmlFor={`report-note-${section}`} className="text-sm font-medium text-slate-900">
                Tell us more (optional)
              </label>
              <textarea
                id={`report-note-${section}`}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={REPORT_NOTE_MAX}
                rows={3}
                aria-describedby={`report-hint-${section}`}
                className="block w-full resize-none rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
              />
              <p id={`report-hint-${section}`} className="text-xs text-slate-500">
                Please don’t include personal details.
              </p>
            </div>

            {failed && (
              <p role="alert" className="text-sm text-red-700">
                {failed === "limit"
                  ? "Too many reports were sent from your network. Your report is still here, so try again in 10 minutes."
                  : failed === "no-receipt"
                    ? "Not sent. This browser couldn’t keep a receipt for it, and without one it could never be withdrawn. Tell the person running this session instead."
                    : failed === "full"
                      ? "Not sent. This browser already holds as many report receipts as it can. Tell the person running this session instead."
                      : failed === "unsure"
                        ? "The site didn’t answer, so we can’t tell whether your report arrived. This browser kept a receipt, so it can still be withdrawn. Try again to make sure."
                        : failed === "withdrawn"
                          ? "Not sent: that report was withdrawn before it arrived. Send it again if you still want to."
                          : "Couldn’t send. Your report is still here, so you can try again."}
              </p>
            )}

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className={`${button} border border-slate-200 text-slate-700 hover:bg-slate-50`}
              >
                Cancel
              </button>
              <button
                type="submit"
                aria-disabled={sending}
                className={`${button} bg-sky-700 text-white hover:bg-sky-800 aria-disabled:opacity-60`}
              >
                {sending ? <Busy>Sending…</Busy> : "Send report"}
              </button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
