"use client";

import { isSectionId } from "@/lib/course/urls";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * Sends on a link to one explanation from when the lesson was a single page.
 * The part after `#` never reaches the server, so it is done here.
 */
export default function MovedLinks({ moved }: { moved: Record<string, string> }) {
  const router = useRouter();
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    const follow = () => {
      const anchor = window.location.hash.slice(1);
      // A section is a place on this page.
      const here = !anchor || !!document.getElementById(anchor);
      if (!here && Object.hasOwn(moved, anchor)) router.replace(moved[anchor]);
      setMissing(!here && isSectionId(anchor) && !Object.hasOwn(moved, anchor));
    };
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [moved, router]);
  // The status is always on the page, so a message added later is announced.
  return (
    <div role="status">
      {missing && <p className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-base text-slate-700">That part has moved or been removed. These are the pages in this topic.</p>}
    </div>
  );
}
