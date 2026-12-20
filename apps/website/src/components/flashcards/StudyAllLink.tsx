"use client";

import { SECONDARY } from "@/components/flashcards/EndScreen";
import { useUser } from "@clerk/nextjs";
import Link from "next/link";

/** Signed out, Study already shows every card. */
export default function StudyAllLink({ href }: { href: string }) {
  const { isSignedIn } = useUser();
  return isSignedIn ? (
    <Link href={href} className={SECONDARY}>
      Study all
    </Link>
  ) : null;
}
