import { Skeleton, SkeletonArea } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { Fields, Lines, Panel, repeat, Rows, SearchBar, Tiles, Title, varied } from "./blocks";

/** Outlines of the study pages. Each has the same frame and columns as the page it stands in for. */

export const HomeSkeleton = () => (
  <SkeletonArea label="Loading the home page" className="study-wrap pb-20 pt-6 sm:pt-8">
    <Skeleton className="h-[340px] rounded-3xl md:h-[400px]" />
    <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
      {repeat(4, (i) => (
        <Skeleton key={i} className="h-24 rounded-2xl sm:h-[76px]" />
      ))}
    </div>
    <Skeleton className="mb-6 mt-12 h-7 w-32" />
    <Tiles />
  </SkeletonArea>
);

/** Resources and past papers: a title, one search and every subject. */
export const SubjectsSkeleton = () => (
  <SkeletonArea label="Loading subjects" className="study-wrap py-12">
    <Title className="mb-7" />
    <SearchBar className="mb-6" />
    <Tiles count={12} />
  </SkeletonArea>
);

export const SubjectSkeleton = () => (
  <SkeletonArea label="Loading resources" className="study-wrap pb-20 pt-9">
    <Skeleton className="h-4 w-28" />
    <div className="mb-6 mt-7 flex items-center gap-3">
      <Skeleton className="size-11 rounded-xl" />
      <Skeleton className="h-9 w-56 max-w-full rounded-lg" />
    </div>
    <SearchBar />
    <div className="mt-8 grid items-start gap-7 md:grid-cols-[220px_minmax(0,1fr)] lg:gap-14">
      <div className="flex flex-wrap gap-2 md:flex-col">
        {repeat(5, (i) => (
          <Skeleton key={i} className="h-10 w-28 rounded-lg md:w-full" />
        ))}
      </div>
      <div className="space-y-8">
        {repeat(2, (i) => (
          <div key={i}>
            <Skeleton className="mb-4 h-7 w-36" />
            <Rows count={4} />
          </div>
        ))}
      </div>
    </div>
  </SkeletonArea>
);

export const NotesSkeleton = () => (
  <SkeletonArea label="Loading notes" className="study-wrap pb-20 pt-10 sm:pt-12">
    <Title className="mb-8" />
    <Skeleton className="mb-4 h-7 w-40" />
    <div className="mb-10 grid gap-3 md:grid-cols-2">
      {repeat(4, (i) => (
        <Skeleton key={i} className="h-[88px] rounded-2xl" />
      ))}
    </div>
    <SearchBar className="mb-6" />
    <Tiles />
  </SkeletonArea>
);

export const RevisionNotesSkeleton = () => (
  <SkeletonArea label="Loading revision notes" className="study-wrap pb-20 pt-10 sm:pt-12">
    <Title className="mb-10" />
    <Skeleton className="h-7 w-48" />
    <Skeleton className="mb-8 mt-3 h-4 w-64 max-w-full" />
    <div className="grid gap-3 md:grid-cols-2">
      {repeat(6, (i) => (
        <Skeleton key={i} className="h-[104px] rounded-2xl" />
      ))}
    </div>
  </SkeletonArea>
);

/** A board, a level or a chapter's flashcards: a title over one list of links. */
export const LinksSkeleton = () => (
  <SkeletonArea className="study-wrap py-10">
    <Skeleton className="h-4 w-24" />
    <Title className="mt-6" />
    <Rows className="mt-7 max-w-3xl" />
  </SkeletonArea>
);

export const CourseSkeleton = () => (
  <SkeletonArea label="Loading the course" className="study-wrap pb-20 pt-6 sm:pt-8">
    <Skeleton className="h-4 w-64 max-w-full" />
    <Title className="mb-7 mt-7" />
    <div className="grid gap-x-10 gap-y-12 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0">
        <Panel className="h-40" />
        <div className="mt-8 space-y-3">
          {repeat(6, (i) => (
            <Skeleton key={i} className="h-14 rounded-2xl" />
          ))}
        </div>
      </div>
      <div>
        <Skeleton className="mb-5 h-6 w-40" />
        <Rows count={4} />
      </div>
    </div>
  </SkeletonArea>
);

export const ChapterSkeleton = () => (
  <SkeletonArea label="Loading the chapter" className="study-wrap pb-20 pt-6 sm:pt-8">
    <Skeleton className="h-4 w-72 max-w-full" />
    <div className="max-w-3xl">
      <Skeleton className="mt-7 h-4 w-20" />
      <Skeleton className="mt-3 h-9 w-72 max-w-full rounded-lg" />
      <Lines count={2} className="mt-5" />
      <Panel className="mt-7 h-36" />
      <Skeleton className="mb-4 mt-9 h-7 w-28" />
      <Rows count={6} />
    </div>
  </SkeletonArea>
);

/** The list of the chapter beside the notes, as in LessonFrame. */
export const LessonSkeleton = () => (
  <SkeletonArea
    label="Loading the lesson"
    className="mx-auto grid w-full max-w-[1200px] px-4 pb-20 pt-10 sm:px-6 lg:grid-cols-[272px_minmax(0,1fr)] lg:gap-x-9 lg:px-8 xl:grid-cols-[296px_minmax(0,1fr)] xl:gap-x-12"
  >
    <div className="-mb-20 -mt-10 hidden space-y-4 border-r border-slate-200 pb-20 pr-6 pt-10 lg:block">
      <Skeleton className="mb-6 h-5 w-32" />
      {repeat(10, (i) => (
        <Skeleton key={i} className={cn("h-4", varied(i))} />
      ))}
    </div>
    <div className="min-w-0">
      <Skeleton className="h-4 w-56 max-w-full" />
      <Skeleton className="mt-6 h-9 w-80 max-w-full rounded-lg" />
      <div className="max-w-[42rem]">
        <Lines count={4} className="mt-8" />
        <Skeleton className="mt-8 h-56 rounded-2xl" />
        <Lines count={5} className="mt-8" />
      </div>
    </div>
  </SkeletonArea>
);

/** One question and its answers. */
export const QuestionSkeleton = () => (
  <SkeletonArea label="Loading questions" className="mx-auto w-full max-w-[46rem] space-y-4 px-5 pb-20 pt-8 sm:px-6">
    <Skeleton className="h-5 w-40" />
    <Skeleton className="h-1.5 rounded-full" />
    <Lines count={2} className="py-4" />
    {repeat(4, (i) => (
      <Skeleton key={i} className="h-[52px] rounded-xl" />
    ))}
  </SkeletonArea>
);

/** Choosing what to practise. */
export const PracticeSkeleton = () => (
  <SkeletonArea label="Loading practice" className="mx-auto w-full max-w-[46rem] px-5 pb-20 pt-8 sm:px-6 sm:pt-10">
    <Title />
    <div className="mt-8 rounded-2xl border border-slate-200 p-5 sm:p-6">
      <Skeleton className="h-7 w-44" />
      <Skeleton className="mt-3 h-4 w-64 max-w-full" />
      <div className="mt-6 space-y-2">
        {repeat(4, (i) => (
          <Skeleton key={i} className="h-14 rounded-xl" />
        ))}
      </div>
      <Skeleton className="mt-6 h-12 w-40 rounded-xl" />
    </div>
  </SkeletonArea>
);

const DeckPanel = () => (
  <Panel className="grid items-center gap-7 md:grid-cols-2">
    <div>
      <Skeleton className="h-11 w-60 max-w-full rounded-lg" />
      <Lines count={2} className="mt-5 max-w-sm" />
      <Skeleton className="mt-7 h-12 w-44 rounded-xl" />
    </div>
    <div className="h-52 rounded-2xl bg-white/70" />
  </Panel>
);

export const FlashcardsSkeleton = () => (
  <SkeletonArea label="Loading flashcards" className="study-wrap pb-20 pt-6 sm:pt-8">
    <DeckPanel />
    <Skeleton className="mt-10 h-7 w-36" />
    <SearchBar choices={1} className="my-5" />
    <Rows icon />
  </SkeletonArea>
);

export const SubjectDecksSkeleton = () => (
  <SkeletonArea label="Loading decks" className="study-wrap min-h-[70lvh] pb-24 pt-6 sm:pt-8">
    <Skeleton className="h-4 w-28" />
    <Panel className="mb-8 mt-6 flex items-center gap-4 sm:p-9">
      <Skeleton className="size-11 shrink-0 rounded-xl" />
      <Title className="min-w-0 flex-1" />
    </Panel>
    <Rows count={6} />
  </SkeletonArea>
);

export const DeckSkeleton = () => (
  <SkeletonArea label="Loading the deck" className="study-wrap min-h-[70lvh] pb-24 pt-6 sm:pt-8">
    <DeckPanel />
    <Skeleton className="mb-4 mt-12 h-6 w-40" />
    <Rows count={6} />
  </SkeletonArea>
);

/** A study sitting fills the window, with no site header. */
export const SittingSkeleton = () => (
  <SkeletonArea label="Loading your cards" className="mx-auto flex min-h-dvh max-w-2xl flex-col px-5">
    <div className="flex items-center gap-4 py-5">
      <Skeleton className="size-6 rounded-full" />
      <Skeleton className="h-2 flex-1 rounded-full" />
      <Skeleton className="h-4 w-12" />
    </div>
    <div className="my-auto space-y-4 py-8">
      <Skeleton className="h-6 w-full" />
      <Skeleton className="h-6 w-2/3" />
    </div>
    <Skeleton className="mb-5 h-14 rounded-2xl" />
  </SkeletonArea>
);

export const DashboardSkeleton = () => (
  <SkeletonArea label="Loading your dashboard" className="study-wrap pb-20 pt-7 sm:pt-10">
    <Title className="mb-6" />
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <Panel className="space-y-4 sm:min-h-[272px]">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-8 w-3/4 rounded-lg" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="!mt-7 h-12 w-40 rounded-xl" />
      </Panel>
      <Skeleton className="h-44 rounded-3xl lg:h-auto" />
    </div>
    <div className="mt-8 grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-5">
      <div>
        <Skeleton className="mb-5 h-7 w-36" />
        <Rows count={4} icon />
      </div>
      <div>
        <Skeleton className="mb-5 h-7 w-36" />
        <Rows count={3} />
      </div>
    </div>
  </SkeletonArea>
);

export const ProfileSkeleton = () => (
  <SkeletonArea label="Loading your profile" className="mx-auto max-w-4xl px-4 pb-32 pt-8 sm:px-6">
    <div className="flex items-center gap-4 border-b border-slate-200 pb-8">
      <Skeleton className="size-14 shrink-0 rounded-full" />
      <div className="min-w-0 flex-1 space-y-2.5">
        <Skeleton className="h-6 w-48 max-w-full" />
        <Skeleton className="h-3.5 w-56 max-w-full" />
      </div>
    </div>
    <Fields count={6} className="mt-10" />
  </SkeletonArea>
);
