import LessonFigure from "@/components/course/figures/LessonFigure";
import { sectionPages } from "@/lib/course/lessons/pages";
import { goalGroups, type LessonBlock, type QuickSection } from "@/lib/course/lessons/types";
import { Block } from "@/lib/course/lessons/blocks/views";
import { Reveal, text, type Heading } from "@/lib/course/lessons/blocks/reader";
import { PiWarningFill } from "react-icons/pi";
import { Fragment, type ReactNode } from "react";
import LessonMarkdown, { type Glossary } from "./LessonMarkdown";

// A linked block lands clear of the bars above it. They are measured, because the line under them comes and goes.
// Until they are measured, the guess is the phone's taller stack below the widest layout, and the bar alone above it.
const under = "!scroll-mt-[calc(var(--lesson-top,156px)+12px)] lg:!scroll-mt-[calc(var(--lesson-top,73px)+12px)]";
// Maths is written to fit 320px. With larger text it scrolls by itself, not the page.
const wideMaths = "[&_.katex-display]:overflow-x-auto [&_.katex-display]:overflow-y-hidden [&_.katex-display]:py-1 [&_.katex-display]:relative";

type Placed = { block: LessonBlock; index: number };
type Extras = {
  /** What follows a block, by block ID. */
  after?: Record<string, ReactNode>;
  /** What an activity sends a student on to, by the activity's block ID. */
  next?: Record<string, ReactNode>;
};

function Blocks({ section, blocks, glossary, H, after = {}, next = {} }: { section: string; blocks: readonly Placed[]; glossary: Glossary; H: Heading } & Extras) {
  return blocks.map(({ block, index }) => (
    <Fragment key={index}>
      <div id={block.id} className={block.id && under}>
        <Block block={block} id={`${section}-${index}`} glossary={glossary} H={H} next={block.id ? next[block.id] : undefined} />
      </div>
      {block.id && after[block.id]}
    </Fragment>
  ));
}

/** What a page covered. It never says the student has learnt it. */
function InShort({ done, glossary }: { done: string; glossary: Glossary }) {
  return (
    <div className={`${text} border-t border-slate-200 pt-6 text-base`}>
      <LessonMarkdown glossary={glossary}>{`**In short.** ${done}`}</LessonMarkdown>
    </div>
  );
}

/** One page of a lesson, under the page's own title. */
export function PageBody({ section, page, glossary, ...extras }: { section: string; page: { done?: string; blocks: readonly Placed[] }; glossary: Glossary } & Extras) {
  return (
    <div className={`space-y-12 ${wideMaths}`}>
      <Blocks section={section} blocks={page.blocks} glossary={glossary} H="h2" {...extras} />
      {page.done && <InShort done={page.done} glossary={glossary} />}
    </div>
  );
}

/** A whole section in one piece, for staff who are reviewing it. Students get its pages one at a time. */
export function FullSection({ id, blocks, glossary }: { id: string; blocks: readonly LessonBlock[]; glossary: Glossary }) {
  // Written before sections had parts: one page, with no heading but the section's.
  if (!goalGroups(blocks).some((group) => group.goal)) {
    const [{ blocks: own }] = sectionPages({ id, blocks }, "");
    return (
      <div className={`space-y-8 ${wideMaths}`}>
        <Blocks section={id} blocks={own} glossary={glossary} H="h3" />
      </div>
    );
  }
  return (
    <div className={`space-y-14 ${wideMaths}`}>
      {sectionPages({ id, blocks }, "").map((page) => (
        <div key={page.id} id={page.id} role="group" aria-labelledby={`${page.id}-heading`} className={`${under} space-y-8`}>
          <div className={text}>
            <h3 id={`${page.id}-heading`} className="text-xl font-semibold tracking-tight text-slate-900">
              {page.title}
            </h3>
            {page.scope && <p className="mt-1 text-sm text-slate-600">{page.scope}</p>}
          </div>
          <Blocks section={id} blocks={page.blocks} glossary={glossary} H="h4" />
          {page.done && <InShort done={page.done} glossary={glossary} />}
        </div>
      ))}
    </div>
  );
}

export function QuickSectionBody({
  quick,
  glossary,
}: {
  quick: QuickSection;
  glossary: Glossary;
}) {
  return (
    <div className={`${text} space-y-5 ${wideMaths}`}>
      <LessonMarkdown glossary={glossary}>{quick.points.map((point) => `- ${point}`).join("\n")}</LessonMarkdown>
      <div className="flex gap-2.5 border-l-4 border-amber-400 pl-4">
        <PiWarningFill aria-hidden size={18} className="mt-1 shrink-0 text-amber-600" />
        <span className="sr-only">Watch out.</span>
        <div>
          <LessonMarkdown glossary={glossary}>{quick.trap}</LessonMarkdown>
        </div>
      </div>
      {quick.figure && (
        <figure>
          <div className="max-w-[26rem]">
            <LessonFigure id={quick.figure.figure} />
          </div>
          <figcaption className="mt-2 text-base leading-relaxed text-slate-600">
            <LessonMarkdown glossary={glossary}>{quick.figure.caption}</LessonMarkdown>
          </figcaption>
        </figure>
      )}
      <div className="rounded-2xl border border-slate-200 px-4 pb-2 pt-4 sm:px-5">
        <LessonMarkdown glossary={glossary}>{`**Recall.** ${quick.recall.prompt}`}</LessonMarkdown>
        <Reveal label="Show answer">
          <LessonMarkdown glossary={glossary}>{quick.recall.answer}</LessonMarkdown>
        </Reveal>
      </div>
    </div>
  );
}
