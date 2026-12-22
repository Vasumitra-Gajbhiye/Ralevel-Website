"use client";

import BackLink from "@/components/flashcards/BackLink";
import { returnPath } from "@/lib/course/return";
import { useEffect, useState } from "react";

/**
 * Back to the notes a student left for the library. Shown only when the link
 * that brought them here names a course address on this site.
 */
export default function ReturnLink({ className = "" }: { className?: string }) {
  const [href, setHref] = useState<string | null>(null);
  useEffect(() => {
    // Read after loading, so pages that use this stay static.
    setHref(returnPath(new URLSearchParams(window.location.search).get("from")));
  }, []);
  if (!href) return null;
  return (
    <p className={className}>
      <BackLink href={href}>Back to your notes</BackLink>
    </p>
  );
}
