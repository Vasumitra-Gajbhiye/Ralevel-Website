import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

/** The parts most outlines are made of. Each pulses with the SkeletonArea around it. */

export const repeat = (count: number, block: (index: number) => ReactNode) =>
  Array.from({ length: count }, (_, index) => block(index));

/** Widths that vary a little, so a list doesn't look like a grid of bars. */
const WIDTHS = ["w-2/3", "w-1/2", "w-3/4", "w-3/5", "w-2/5"];
export const varied = (index: number) => WIDTHS[index % WIDTHS.length];

export const Title = ({ className, detail = true }: { className?: string; detail?: boolean }) => (
  <div className={className}>
    <Skeleton className="h-9 w-56 max-w-full rounded-lg" />
    {detail && <Skeleton className="mt-4 h-4 w-80 max-w-full" />}
  </div>
);

/** Lines of text. The last one stops short, like a paragraph. */
export const Lines = ({ count = 3, className }: { count?: number; className?: string }) => (
  <div className={cn("space-y-3", className)}>
    {repeat(count, (i) => (
      <Skeleton key={i} className={cn("h-4", i === count - 1 && count > 1 ? "w-3/5" : "w-full")} />
    ))}
  </div>
);

/** A search box with its choices. */
export const SearchBar = ({ choices = 0, className }: { choices?: number; className?: string }) => (
  <div className={cn("flex flex-col gap-3 sm:flex-row", className)}>
    <Skeleton className="h-12 flex-1 rounded-xl max-sm:flex-none" />
    {repeat(choices, (i) => (
      <Skeleton key={i} className="h-12 rounded-xl sm:w-36" />
    ))}
  </div>
);

/** A bordered list, as used for lessons, decks and links. */
export const Rows = ({ count = 5, icon = false, className }: { count?: number; icon?: boolean; className?: string }) => (
  <div className={cn("divide-y divide-slate-100 rounded-2xl border border-slate-200", className)}>
    {repeat(count, (i) => (
      <div key={i} className="flex items-center gap-4 px-5 py-4">
        {icon && <Skeleton className="size-11 shrink-0 rounded-xl" />}
        <div className="min-w-0 flex-1 space-y-2.5">
          <Skeleton className={cn("h-4", varied(i))} />
          <Skeleton className="h-3 w-1/3" />
        </div>
        <Skeleton className="size-4 shrink-0" />
      </div>
    ))}
  </div>
);

/** Tiles with a picture and a name. */
export const Tiles = ({ count = 9, className }: { count?: number; className?: string }) => (
  <div className={cn("grid gap-3 sm:grid-cols-2 lg:grid-cols-3", className)}>
    {repeat(count, (i) => (
      <div key={i} className="flex items-center gap-4 rounded-2xl border border-slate-200 p-4">
        <Skeleton className="size-11 shrink-0 rounded-xl" />
        <Skeleton className={cn("h-4", varied(i))} />
      </div>
    ))}
  </div>
);

/** Labelled boxes to fill in. */
export const Fields = ({ count = 5, className }: { count?: number; className?: string }) => (
  <div className={cn("space-y-6", className)}>
    {repeat(count, (i) => (
      <div key={i} className="space-y-2.5">
        <Skeleton className="h-3.5 w-32" />
        <Skeleton className="h-10 w-full" />
      </div>
    ))}
  </div>
);

/** The pale blue panel at the top of the dashboard and flashcard pages. */
export const Panel = ({ className, children }: { className?: string; children?: ReactNode }) => (
  <div className={cn("rounded-3xl bg-gradient-to-br from-sky-50 via-cyan-50 to-sky-100 p-6 sm:p-10", className)}>{children}</div>
);
