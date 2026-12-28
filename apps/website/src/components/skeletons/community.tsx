import { Skeleton, SkeletonArea } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { Fields, Lines, repeat, SearchBar, varied } from "./blocks";

/** Outlines of the blog, scholarship, application and other community pages. */

const CentredTitle = ({ className }: { className?: string }) => (
  <div className={cn("flex flex-col items-center", className)}>
    <Skeleton className="h-11 w-72 max-w-full rounded-lg" />
    <Skeleton className="mt-5 h-4 w-96 max-w-full" />
  </div>
);

export const BlogsSkeleton = () => (
  <SkeletonArea label="Loading articles" className="px-6 pb-20 md:px-10">
    <CentredTitle className="py-16" />
    <Skeleton className="mx-auto aspect-[2/1] max-w-4xl rounded-2xl" />
    <div className="mx-auto mt-16 grid max-w-6xl gap-8 sm:grid-cols-2 lg:grid-cols-3">
      {repeat(6, (i) => (
        <div key={i}>
          <Skeleton className="aspect-[16/9] rounded-xl" />
          <Skeleton className={cn("mt-4 h-5", varied(i))} />
          <Lines count={2} className="mt-4" />
        </div>
      ))}
    </div>
  </SkeletonArea>
);

export const ArticleSkeleton = () => (
  <SkeletonArea label="Loading the article" className="mx-auto my-16 max-w-3xl px-5 md:my-20">
    <Skeleton className="h-10 w-full rounded-lg" />
    <Skeleton className="mt-3 h-10 w-2/3 rounded-lg" />
    <div className="mt-8 flex items-center gap-3">
      <Skeleton className="size-10 rounded-full" />
      <Skeleton className="h-4 w-48" />
    </div>
    <Skeleton className="mt-10 aspect-[2/1] rounded-2xl" />
    <Lines count={5} className="mt-10" />
    <Lines count={4} className="mt-8" />
  </SkeletonArea>
);

/** The body of an article or legal page, while the reader for it is fetched. */
export const DocumentSkeleton = () => (
  <SkeletonArea label="Loading the text" className="space-y-8 py-2">
    <Lines count={4} />
    <Lines count={5} />
    <Lines count={3} />
  </SkeletonArea>
);

export const AuthorsSkeleton = () => (
  <SkeletonArea label="Loading authors" className="mx-auto max-w-4xl px-6 pb-20 md:px-10">
    <CentredTitle className="py-16" />
    <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
      {repeat(6, (i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-5">
          <Skeleton className="size-12 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2.5">
            <Skeleton className="h-4 w-40" />
            <Skeleton className={cn("h-3", varied(i))} />
          </div>
        </div>
      ))}
    </div>
  </SkeletonArea>
);

export const AuthorSkeleton = () => (
  <SkeletonArea label="Loading the author" className="mx-auto max-w-6xl px-6 py-12 md:px-10 md:py-16">
    <Skeleton className="mb-8 h-4 w-28" />
    <div className="flex flex-col-reverse gap-10 lg:flex-row lg:items-start">
      <div className="min-w-0 flex-1">
        <Skeleton className="h-9 w-80 max-w-full rounded-lg" />
        <div className="mt-10 space-y-10">
          {repeat(3, (i) => (
            <div key={i} className="flex gap-6">
              <div className="flex-1">
                <Skeleton className={cn("h-6", varied(i))} />
                <Lines count={2} className="mt-4" />
              </div>
              <Skeleton className="h-24 w-32 shrink-0 rounded-lg" />
            </div>
          ))}
        </div>
      </div>
      <div className="w-full shrink-0 lg:w-80">
        <Skeleton className="size-20 rounded-full" />
        <Skeleton className="mt-5 h-5 w-40" />
        <Lines count={3} className="mt-5" />
      </div>
    </div>
  </SkeletonArea>
);

export const LegalSkeleton = () => (
  <SkeletonArea className="mx-auto max-w-4xl px-6 py-20">
    <Skeleton className="h-11 w-80 max-w-full rounded-lg" />
    <Skeleton className="mb-10 mt-5 h-4 w-48" />
    <div className="space-y-8 rounded-2xl border border-slate-100 p-8">
      <Lines count={4} />
      <Lines count={5} />
      <Lines count={4} />
    </div>
  </SkeletonArea>
);

/** Scholarships, universities and saved scholarships share one header and one kind of row. */
export const ScholarshipsSkeleton = () => (
  <SkeletonArea label="Loading scholarships" className="mx-auto max-w-3xl px-5 pb-24 pt-16 sm:px-8 sm:pt-20">
    <CentredTitle />
    <Skeleton className="mx-auto mt-8 h-10 w-72 max-w-full rounded-full" />
    <SearchBar className="mt-10" />
    <div className="mt-8 divide-y divide-slate-100 border-t border-slate-200">
      {repeat(6, (i) => (
        <div key={i} className="space-y-3 py-6">
          <Skeleton className={cn("h-5", varied(i))} />
          <Skeleton className="h-3.5 w-40" />
          <Skeleton className="h-3.5 w-1/2" />
        </div>
      ))}
    </div>
  </SkeletonArea>
);

/** One scholarship or university. */
export const ScholarshipSkeleton = () => (
  <SkeletonArea className="mx-auto max-w-3xl px-5 pb-40 pt-12 sm:px-8">
    <Skeleton className="h-4 w-36" />
    <div className="mt-6 flex items-start gap-4">
      <Skeleton className="size-14 shrink-0 rounded-xl" />
      <div className="flex-1">
        <Skeleton className="h-10 w-4/5 rounded-lg" />
        <Skeleton className="mt-3 h-4 w-48" />
      </div>
    </div>
    <Skeleton className="mt-6 h-4 w-3/5" />
    <div className="mt-8 divide-y divide-slate-200 border-t border-slate-200">
      {repeat(3, (i) => (
        <div key={i} className="py-8">
          <Skeleton className="mb-5 h-5 w-32" />
          <Lines count={4} />
        </div>
      ))}
    </div>
  </SkeletonArea>
);

export const ApplySkeleton = () => (
  <SkeletonArea label="Loading applications" className="mx-auto max-w-6xl px-4 py-20">
    <Skeleton className="h-10 w-[30rem] max-w-full rounded-lg" />
    <Skeleton className="mb-12 mt-5 h-4 w-[36rem] max-w-full" />
    <div className="space-y-12">
      {repeat(3, (i) => (
        <Skeleton key={i} className="h-60 rounded-2xl" />
      ))}
    </div>
  </SkeletonArea>
);

export const FormSkeleton = () => (
  <SkeletonArea label="Loading the form" className="mx-auto max-w-5xl px-4 py-20">
    <Skeleton className="h-9 w-72 max-w-full rounded-lg" />
    <Lines count={2} className="mb-10 mt-5" />
    <Fields count={6} />
    <Skeleton className="mt-8 h-11 w-40" />
  </SkeletonArea>
);

export const TeamSkeleton = () => (
  <SkeletonArea label="Loading the team" className="my-24 px-6 sm:px-10 md:px-16">
    <Skeleton className="mx-auto mb-14 h-12 w-64 max-w-full rounded-lg" />
    <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] justify-items-center gap-x-8 gap-y-12">
      {repeat(8, (i) => (
        <div key={i} className="flex flex-col items-center gap-4">
          <Skeleton className="size-40 rounded-full" />
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-3.5 w-24" />
        </div>
      ))}
    </div>
  </SkeletonArea>
);

export const AboutSkeleton = () => (
  <SkeletonArea className="study-wrap py-16">
    <div className="grid items-center gap-10 md:grid-cols-2">
      <div>
        <Skeleton className="h-10 w-64 max-w-full rounded-lg" />
        <Lines count={6} className="mt-6" />
      </div>
      <Skeleton className="aspect-[4/3] rounded-3xl" />
    </div>
    <div className="mt-16 grid gap-6 sm:grid-cols-3">
      {repeat(3, (i) => (
        <Skeleton key={i} className="h-32 rounded-2xl" />
      ))}
    </div>
  </SkeletonArea>
);

/** The certificate is a wide A4 sheet, with its details below. */
export const CertificateSkeleton = () => (
  <SkeletonArea label="Loading the certificate" className="mx-auto my-8 max-w-[70rem] px-8">
    <Skeleton className="aspect-[297/210] w-full rounded-xl" />
    <Skeleton className="mb-6 mt-10 h-9 w-2/3 rounded-lg" />
    <Lines count={4} className="max-w-2xl" />
  </SkeletonArea>
);

/** Responses under a post, and other short entries by someone. */
export const EntriesSkeleton = ({ label, count = 3 }: { label: string; count?: number }) => (
  <SkeletonArea label={label} className="divide-y divide-slate-100">
    {repeat(count, (i) => (
      <div key={i} className="flex gap-3 py-5">
        <Skeleton className="size-8 shrink-0 rounded-full" />
        <div className="flex-1 space-y-2.5">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-20" />
          <Skeleton className={cn("h-4", varied(i))} />
        </div>
      </div>
    ))}
  </SkeletonArea>
);
