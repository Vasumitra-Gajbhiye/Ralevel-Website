import { pageAccountsClosed } from "@/lib/physics9702/rehearsal/session";
import Link from "next/link";
import type { ReactNode } from "react";

/**
 * The one sentence for work done without an account, wherever it is shown.
 * It promises nothing about what is already here: that stays in this browser
 * unless the student adds it themselves after signing in.
 */
export const GUEST_NOTE = {
  stays: "These answers stay in this browser.",
  signIn: "Sign in",
  future: "to save future work across devices.",
};

/** Said in place of a sign-in invitation where there is no sign-in to offer. */
export const STAYS_HERE = "Your study work stays in this browser.";

/**
 * The dashboard's account line for a guest. In a guest-only rehearsal the
 * sign-in pages are closed, so it only says where the work is kept.
 */
export function SaveWorkPrompt({
  practice,
  className,
  closed = pageAccountsClosed(),
  children,
}: {
  practice: boolean;
  className?: string;
  closed?: boolean;
  children?: ReactNode;
}) {
  if (closed) return <p className="text-sm text-slate-600">{STAYS_HERE}</p>;
  return (
    <Link className={className} href="/sign-in?redirect_url=/dashboard">
      {practice ? "Sign in to save future work" : "Sign in to track flashcard progress"} {children}
    </Link>
  );
}

/** Under an empty flashcards list. It never promises a schedule that a closed rehearsal can't keep. */
export const deckHint = (account: boolean, closed = pageAccountsClosed()) =>
  account
    ? "See how many cards you’ve learned and when they’re due for review."
    : closed
      ? "Bookmark a deck to keep it here."
      : "Bookmark a deck to keep it here. Sign in to save your ratings and review schedule.";

export default function GuestNote({ returnTo }: { /** Where signing in comes back to. */ returnTo: string }) {
  // A guest-only rehearsal has no sign-in to offer.
  if (pageAccountsClosed()) return <>{GUEST_NOTE.stays}</>;
  return (
    <>
      {GUEST_NOTE.stays}{" "}
      <Link href={`/sign-in?redirect_url=${returnTo}`} className="font-medium text-sky-700 underline underline-offset-4">
        {GUEST_NOTE.signIn}
      </Link>{" "}
      {GUEST_NOTE.future}
    </>
  );
}
