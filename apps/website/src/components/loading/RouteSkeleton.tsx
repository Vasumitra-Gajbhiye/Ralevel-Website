"use client";

import { skeletonFor } from "@/components/skeletons/for-route";
import { onNavigation, pageOf } from "@/lib/navigation/pending";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";

/** A page that was fetched ahead of time opens sooner than this. */
const SHOW_AFTER = 200;
const GIVE_UP_AFTER = 10_000;

/**
 * Shows the outline of the next page while it loads, only when the student moves from page to page.
 *
 * Most pages use loading.tsx instead. That sends the outline first and swaps the page in with a script,
 * which is wrong for pages that are built ahead of time, that must read without JavaScript (the lessons),
 * or that must answer 404 when there is nothing there. Those are listed in for-route.ts and come through here,
 * so what the server sends is always the page itself.
 */
export default function RouteSkeleton({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [move, setMove] = useState<{ from: string; to: string } | null>(null);

  useEffect(() => {
    let show: number | undefined;
    let giveUp: number | undefined;
    const clear = () => {
      window.clearTimeout(show);
      window.clearTimeout(giveUp);
    };
    const stop = onNavigation(({ href, type }) => {
      clear();
      const to = pageOf(href, window.location.href)?.split("?")[0];
      // Going back usually finds the page still in memory, at the place it was left.
      const next = to && type !== "traverse" ? { from: pathname, to } : null;
      // In a timer to stay out of the router's own transition, which would hold this back until the page arrived.
      show = window.setTimeout(() => setMove(next), next ? SHOW_AFTER : 0);
      giveUp = window.setTimeout(() => setMove(null), GIVE_UP_AFTER);
    });
    return () => {
      stop();
      clear();
      setMove(null);
    };
  }, [pathname]);

  // Checked against the address, so the outline goes in the same paint as the page arrives.
  const Outline = move?.from === pathname ? skeletonFor(move.to, pathname) : null;
  const shown = Outline !== null;
  useLayoutEffect(() => {
    if (shown) window.scrollTo({ top: 0, behavior: "instant" });
  }, [shown]);

  return (
    <>
      <div className={shown ? "hidden" : "contents"}>{children}</div>
      {Outline && <Outline />}
    </>
  );
}
