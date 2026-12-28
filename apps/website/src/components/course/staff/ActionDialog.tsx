"use client";

import { Busy } from "@/components/ui/spinner";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useRouter } from "next/navigation";
import { type ReactNode, useId, useState } from "react";
import { toast } from "sonner";
import { postStaff } from "./post";
import { input, primary, Problem, secondary } from "./ui";

type Failure = { error: string; problems?: string[]; code?: string };

/** A button that opens a short form, sends one action and refreshes the page. */
export default function ActionDialog({
  trigger,
  triggerClass = secondary,
  title,
  intro,
  confirm,
  done,
  next,
  path = "items",
  body,
  ready = true,
  children,
}: {
  trigger: ReactNode;
  triggerClass?: string;
  title: string;
  intro?: ReactNode;
  confirm: string;
  /** Said once it has worked. */
  done: string;
  /** Where to go after. Stays here when left out. */
  next?: string;
  path?: "items" | "reports" | "drafts";
  /** Read when the form is sent. */
  body: () => unknown;
  ready?: boolean;
  children?: ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);

  async function send() {
    if (busy) return;
    setBusy(true);
    setFailure(null);
    const reply = await postStaff(path, body());
    setBusy(false);
    if (!reply.ok) return setFailure(reply);
    setOpen(false);
    toast.success(done);
    if (next) router.push(next);
    router.refresh();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        setFailure(null);
      }}
    >
      <DialogTrigger className={triggerClass}>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-2xl border-slate-200 tracking-normal" {...(!intro && { "aria-describedby": undefined })}>
        <DialogTitle className="pr-8 text-lg font-semibold leading-snug text-slate-900">{title}</DialogTitle>
        {intro && (
          <DialogDescription asChild>
            <div className="text-sm leading-relaxed text-slate-600">{intro}</div>
          </DialogDescription>
        )}
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          {children}
          {failure && <Problem {...failure} />}
          <div className="flex flex-wrap justify-end gap-3 pt-1">
            {failure?.code === "stale" ? (
              <button type="button" className={primary} onClick={() => window.location.reload()}>
                Reload
              </button>
            ) : (
              <button className={primary} disabled={busy || !ready}>
                {busy ? <Busy>Saving…</Busy> : confirm}
              </button>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function NoteField({ label, hint, value, onChange, rows = 3 }: { label: string; hint?: string; value: string; onChange: (value: string) => void; rows?: number }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-900">
        {label}
      </label>
      <textarea id={id} rows={rows} maxLength={1000} value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={hint ? `${id}-hint` : undefined} className={input} />
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-slate-500">
          {hint}
        </p>
      )}
    </div>
  );
}
