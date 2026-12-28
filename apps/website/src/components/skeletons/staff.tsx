import { Skeleton, SkeletonArea } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { Fields, Lines, repeat, varied } from "./blocks";

/** Outlines of the staff pages. They sit on grey, so lists and forms are white cards as on the pages themselves. */

const card = "rounded-xl border border-slate-200 bg-white";

const Heading = ({ action = false, className }: { action?: boolean; className?: string }) => (
  <div className={cn("flex items-start justify-between gap-4", className)}>
    <div className="min-w-0 flex-1">
      <Skeleton className="h-7 w-48 max-w-full" />
      <Skeleton className="mt-3 h-4 w-80 max-w-full" />
    </div>
    {action && <Skeleton className="h-9 w-28 shrink-0" />}
  </div>
);

const Toolbar = () => (
  <div className="flex flex-wrap items-center gap-3">
    <Skeleton className="h-9 w-64 max-w-full" />
    <Skeleton className="h-9 w-28" />
    <Skeleton className="ml-auto h-9 w-24" />
  </div>
);

const StaffRows = ({ count = 6 }: { count?: number }) => (
  <div className={cn(card, "divide-y divide-slate-100")}>
    {repeat(count, (i) => (
      <div key={i} className="flex items-center gap-4 px-4 py-4">
        <div className="min-w-0 flex-1 space-y-2.5">
          <Skeleton className={cn("h-4", varied(i))} />
          <Skeleton className="h-3 w-1/3" />
        </div>
        <Skeleton className="h-6 w-16 shrink-0 rounded-full" />
      </div>
    ))}
  </div>
);

/** A table's rows, for a table that is already on the page. */
export const TableRows = ({ rows = 8, columns = 5 }: { rows?: number; columns?: number }) =>
  repeat(rows, (row) => (
    <div key={row} className="grid items-center gap-6 border-t border-slate-100 px-4 py-4" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {repeat(columns, (column) => (
        <Skeleton key={column} className={cn("h-4", varied(row + column))} />
      ))}
    </div>
  ));

/** Most staff pages: a title over a list. */
export const StaffListSkeleton = () => (
  <SkeletonArea className="mx-auto max-w-4xl space-y-6">
    <Heading action />
    <StaffRows />
  </SkeletonArea>
);

/** The same with a search box and filters above the list. */
export const StaffSearchSkeleton = () => (
  <SkeletonArea className="mx-auto max-w-5xl space-y-5">
    <Heading />
    <Toolbar />
    <StaffRows count={8} />
  </SkeletonArea>
);

export const StaffTableSkeleton = () => (
  <SkeletonArea className="mx-auto max-w-6xl space-y-6 md:p-8">
    <Heading action />
    <div className={cn(card, "overflow-hidden")}>
      <div className="h-11 bg-slate-50" />
      <TableRows />
    </div>
  </SkeletonArea>
);

/** Who may use a page: a box to add someone, then everyone who can. */
export const StaffAccessSkeleton = () => (
  <SkeletonArea className="mx-auto max-w-6xl space-y-8 md:p-8">
    <Heading />
    <div className={cn(card, "flex flex-wrap items-end gap-3 p-4")}>
      <Skeleton className="h-10 min-w-48 flex-1" />
      <Skeleton className="h-10 w-40" />
      <Skeleton className="h-10 w-20" />
    </div>
    <StaffRows count={8} />
  </SkeletonArea>
);

/** Blogs as cards. */
export const StaffCardsSkeleton = () => (
  <SkeletonArea className="mx-auto max-w-6xl md:p-8">
    <Heading action className="mb-8" />
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {repeat(6, (i) => (
        <div key={i} className={cn(card, "overflow-hidden")}>
          <Skeleton className="aspect-[2/1] rounded-none" />
          <div className="space-y-3 p-4">
            <Skeleton className={cn("h-5", varied(i))} />
            <Skeleton className="h-3.5 w-2/5" />
          </div>
        </div>
      ))}
    </div>
  </SkeletonArea>
);

/** Editing one thing: its name, then boxes to fill in. */
export const StaffFormSkeleton = () => (
  <SkeletonArea label="Loading the editor" className="mx-auto max-w-4xl space-y-6">
    <Skeleton className="h-4 w-28" />
    <Heading action />
    <div className={cn(card, "p-6")}>
      <Fields count={6} />
    </div>
  </SkeletonArea>
);

/** Reading one thing before deciding on it. */
export const StaffDetailSkeleton = () => (
  <SkeletonArea className="mx-auto max-w-4xl space-y-6">
    <Skeleton className="h-4 w-28" />
    <Heading action />
    {repeat(3, (i) => (
      <div key={i} className={cn(card, "p-6")}>
        <Skeleton className="mb-5 h-5 w-40" />
        <Lines count={3} />
      </div>
    ))}
  </SkeletonArea>
);

/** An editor that fills the page, with its bar across the top. */
export const StaffDocumentSkeleton = () => (
  <SkeletonArea label="Loading the editor" className="min-h-screen bg-white">
    <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-4 py-3 md:px-6">
      <Skeleton className="h-6 w-32" />
      <div className="flex gap-2">
        <Skeleton className="h-8 w-20" />
        <Skeleton className="h-8 w-24" />
      </div>
    </div>
    <div className="mx-auto max-w-3xl px-5 py-12">
      <Skeleton className="h-10 w-3/4 rounded-lg" />
      <Lines count={5} className="mt-10" />
      <Lines count={4} className="mt-8" />
    </div>
  </SkeletonArea>
);

/** The whole staff area, while it checks who is asking. */
export const AdminShellSkeleton = () => (
  <SkeletonArea label="Loading the staff area" className="flex min-h-screen flex-col bg-gray-50 md:flex-row">
    <div className="border-b bg-white px-4 py-4 md:hidden">
      <Skeleton className="h-6 w-24" />
    </div>
    <div className="hidden w-64 shrink-0 space-y-5 border-r bg-white px-4 py-6 md:block">
      <Skeleton className="mb-8 h-6 w-24" />
      {repeat(10, (i) => (
        <Skeleton key={i} className={cn("mx-3 h-4", varied(i))} />
      ))}
    </div>
    <div className="flex-1 p-4 md:p-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <Heading action />
        <StaffRows />
      </div>
    </div>
  </SkeletonArea>
);

const TaskRows = ({ count }: { count: number }) =>
  repeat(count, (i) => (
    <div key={i} className="flex items-start gap-3 border-b border-gray-100 py-3">
      <Skeleton className="mt-0.5 size-[18px] shrink-0 rounded-full" />
      <div className="flex-1 space-y-2.5">
        <Skeleton className={cn("h-4", varied(i))} />
        <Skeleton className="h-3 w-24" />
      </div>
    </div>
  ));

const TaskList = () => (
  <div className="mx-auto max-w-3xl px-4 py-6 md:px-8">
    <Skeleton className="mb-7 h-7 w-40" />
    <Skeleton className="mb-3 h-4 w-24" />
    <TaskRows count={4} />
    <Skeleton className="mb-3 mt-9 h-4 w-28" />
    <TaskRows count={3} />
  </div>
);

export const TasksSkeleton = () => (
  <SkeletonArea label="Loading tasks">
    <TaskList />
  </SkeletonArea>
);

/** The tasks workspace, while it finds out which lists this person has. */
export const TasksShellSkeleton = () => (
  <SkeletonArea label="Loading tasks" className="flex h-dvh bg-white">
    <div className="hidden w-64 shrink-0 space-y-5 border-r border-gray-200 bg-gray-50/80 px-5 py-6 md:block">
      <Skeleton className="mb-8 h-6 w-28" />
      {repeat(9, (i) => (
        <Skeleton key={i} className={cn("h-4", varied(i))} />
      ))}
    </div>
    <div className="min-w-0 flex-1">
      <TaskList />
    </div>
  </SkeletonArea>
);
