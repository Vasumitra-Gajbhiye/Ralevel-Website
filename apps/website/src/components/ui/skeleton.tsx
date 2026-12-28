import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

/** One grey block, standing in for something that hasn't arrived. Goes inside a SkeletonArea. */
export function Skeleton({ as: Tag = "div", className }: { as?: "div" | "span"; className?: string }) {
  return <Tag className={cn("rounded-md bg-slate-200/70", className)} />;
}

/**
 * Wraps a group of blocks: says once that something is loading, and pulses them together.
 * It waits a moment before it shows, so a page that opens at once never flickers.
 */
export function SkeletonArea({
  label = "Loading",
  className,
  children,
}: {
  label?: string;
  /** Layout for the blocks, usually the same as the page they stand in for. */
  className?: string;
  children: ReactNode;
}) {
  return (
    <div role="status" className="animate-in fade-in fill-mode-both delay-150 duration-200">
      <span className="sr-only">{label}</span>
      <div aria-hidden className={cn("motion-safe:animate-pulse", className)}>
        {children}
      </div>
    </div>
  );
}
