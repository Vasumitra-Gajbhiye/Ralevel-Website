import { cn } from "@/lib/utils";
import type { ReactNode } from "react";
import { PiCircleNotchBold } from "react-icons/pi";

/** For a button or a small wait. The words beside it say what is happening. */
export function Spinner({ className }: { className?: string }) {
  return <PiCircleNotchBold aria-hidden className={cn("h-4 w-4 shrink-0 animate-spin", className)} />;
}

/** For a wait with nothing to outline, such as a dialog that is still being fetched. */
export function CenteredSpinner({ label = "Loading", className }: { label?: string; className?: string }) {
  return (
    <div role="status" className={cn("flex items-center justify-center text-slate-400", className)}>
      <Spinner className="h-7 w-7" />
      <span className="sr-only">{label}</span>
    </div>
  );
}

/** A button's words while it works: `{saving ? <Busy>Saving…</Busy> : "Save"}`. */
export function Busy({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Spinner />
      {children}
    </span>
  );
}
