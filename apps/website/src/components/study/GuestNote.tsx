import Link from "next/link";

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

export default function GuestNote({ returnTo }: { /** Where signing in comes back to. */ returnTo: string }) {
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
