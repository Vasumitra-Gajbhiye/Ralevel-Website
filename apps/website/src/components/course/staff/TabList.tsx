"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** A row of page links that starts with the current one in view, however narrow the screen. */
export default function TabList({ label, children }: { label: string; children: ReactNode }) {
  const row = useRef<HTMLElement>(null);
  useEffect(() => {
    const current = row.current?.querySelector<HTMLElement>("[aria-current]");
    if (row.current && current) row.current.scrollLeft = current.offsetLeft + current.offsetWidth - row.current.offsetLeft - row.current.clientWidth;
  }, []);
  return (
    <nav ref={row} aria-label={label} className="mt-5 flex overflow-x-auto border-b border-slate-200 sm:gap-x-1">
      {children}
    </nav>
  );
}
