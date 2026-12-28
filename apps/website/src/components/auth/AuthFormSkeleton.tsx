import { Skeleton, SkeletonArea } from "@/components/ui/skeleton";

/** Clerk's sign-in card, which is only drawn once its script has loaded. */
export const AuthFormSkeleton = ({ label }: { label: string }) => (
  <div className="w-full max-w-[25rem]">
    <SkeletonArea label={label} className="flex flex-col items-center rounded-xl border border-slate-200 bg-white px-10 py-8 shadow-sm">
      <Skeleton className="h-6 w-40" />
      <Skeleton className="mt-3 h-4 w-56 max-w-full" />
      <Skeleton className="mt-8 h-9 w-full" />
      <Skeleton className="mb-6 mt-7 h-px w-full" />
      <Skeleton className="h-3.5 w-28 self-start" />
      <Skeleton className="mt-2.5 h-9 w-full" />
      <Skeleton className="mt-6 h-9 w-full" />
    </SkeletonArea>
  </div>
);
