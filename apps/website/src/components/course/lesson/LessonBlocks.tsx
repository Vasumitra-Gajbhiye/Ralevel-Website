import LessonFigure from "@/components/course/figures/LessonFigure";
import { goalGroups, type LessonBlock, type MotionGraph as Graph, type QuickSection, type Step } from "@/lib/course/lessons/types";
import { describeMotion } from "@/lib/course/motion-graph";
import { ArrowDown, ChevronDown, Lightbulb, PencilLine, TriangleAlert } from "lucide-react";
import { Fragment, type ReactNode } from "react";
import LessonMarkdown, { type Glossary } from "./LessonMarkdown";
import MotionGraph from "./MotionGraph";
import VelocityTimeChart from "./VelocityTimeChart";

const text = "max-w-[42rem]";
// A linked block lands clear of the bars above it. They are measured, because the line under them comes and goes.
// Until they are measured, the guess is the phone's taller stack below the widest layout, and the bar alone above it.
const under = "!scroll-mt-[calc(var(--lesson-top,156px)+12px)] lg:!scroll-mt-[calc(var(--lesson-top,125px)+12px)]";
// Maths is written to fit 320px. With larger text it scrolls by itself, not the page.
const wideMaths = "[&_.katex-display]:overflow-x-auto [&_.katex-display]:overflow-y-hidden [&_.katex-display]:py-1 [&_.katex-display]:relative";

function Reveal({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="group/reveal">
      <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 font-medium text-sky-700 hover:underline [&::-webkit-details-marker]:hidden">
        {label}
        <ChevronDown aria-hidden size={17} className="group-open/reveal:rotate-180 motion-safe:transition-transform" />
      </summary>
      <div className="pb-1 pt-3">{children}</div>
    </details>
  );
}

function Steps({ steps, glossary }: { steps: readonly Step[]; glossary: Glossary }) {
  return (
    <ol className="space-y-5">
      {steps.map((step, index) => (
        <li key={step.title} className="flex gap-3">
          <span
            aria-hidden
            className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-cyan-100 text-xs font-semibold tabular-nums text-cyan-900"
          >
            {index + 1}
          </span>
          <div className="min-w-0 flex-1">
            <p className="mb-2 font-semibold text-slate-900">{step.title}</p>
            <LessonMarkdown glossary={glossary}>{step.md}</LessonMarkdown>
          </div>
        </li>
      ))}
    </ol>
  );
}

/**
 * A task done on paper before the steps are shown. There is nothing to type
 * and nothing is sent: it is never marked and never counts for anything.
 */
function WriteFirstBlock({ block, glossary, H }: { block: Extract<LessonBlock, { kind: "steps" }>; glossary: Glossary; H: "h3" | "h4" }) {
  const { write } = block;
  if (!write) return null;
  return (
    <div className={text}>
      <H className="mb-2 text-lg font-semibold text-slate-900">{block.title}</H>
      {block.md && <LessonMarkdown glossary={glossary}>{block.md}</LessonMarkdown>}
      <div className="mt-3 rounded-2xl border border-slate-200 p-4 sm:p-6">
        <p className="flex items-center gap-2 text-sm font-medium text-sky-700">
          <PencilLine aria-hidden size={16} />
          Try it on paper first
        </p>
        <div className="mt-2">
          <LessonMarkdown glossary={glossary}>{write.prompt}</LessonMarkdown>
        </div>
        <p className="mt-2 text-sm text-slate-600">This isn’t marked, and nothing you write is saved.</p>
        <div className="mt-2">
          <Reveal label="Show the steps and check yours">
            <Steps steps={block.steps} glossary={glossary} />
            <div className="mt-5 rounded-xl bg-sky-50 px-4 py-3">
              <p className="text-sm font-semibold text-slate-900">Check yours</p>
              <LessonMarkdown glossary={glossary}>{write.check.map((item) => `- ${item}`).join("\n")}</LessonMarkdown>
            </div>
          </Reveal>
        </div>
      </div>
    </div>
  );
}

function StaticGraph({ graph, id }: { graph: Graph; id: string }) {
  return (
    <figure className="my-5 max-w-[480px]">
      <VelocityTimeChart
        id={id}
        graph={graph}
        show="area"
        label="Velocity–time graph for this example"
        description={describeMotion(graph)}
      />
      <figcaption className="text-center text-sm text-slate-600">Time / s</figcaption>
    </figure>
  );
}

function Block({
  block,
  id,
  glossary,
  deep = false,
  next,
}: {
  block: LessonBlock;
  id: string;
  glossary: Glossary;
  /** Inside a part of the section, which has the heading above this one. */
  deep?: boolean;
  /** What an activity sends a student on to. */
  next?: ReactNode;
}) {
  const H = deep ? "h4" : "h3";
  switch (block.kind) {
    case "text":
      return (
        <div className={text}>
          <LessonMarkdown glossary={glossary}>{block.md}</LessonMarkdown>
        </div>
      );
    case "formula":
      return (
        <div className={`${text} rounded-2xl bg-sky-50 px-4 py-5 sm:px-6`}>
          <div className="text-slate-900">
            <LessonMarkdown glossary={glossary}>{`$$${block.tex}$$`}</LessonMarkdown>
          </div>
          <div className="mt-4 text-base leading-relaxed">
            <LessonMarkdown glossary={glossary}>{`**When it applies.** ${block.condition}`}</LessonMarkdown>
          </div>
        </div>
      );
    case "trap":
      return (
        <div className={`${text} border-l-4 border-amber-400 pl-4 sm:pl-5`}>
          <H className="flex items-start gap-2 font-semibold text-slate-900">
            <TriangleAlert aria-hidden size={18} className="mt-1 shrink-0 text-amber-600" />
            {block.title}
          </H>
          <div className="mt-1.5">
            <LessonMarkdown glossary={glossary}>{block.md}</LessonMarkdown>
          </div>
        </div>
      );
    case "steps":
      if (block.write) return <WriteFirstBlock block={block} glossary={glossary} H={H} />;
      return (
        <div className={text}>
          <H className="mb-2 text-lg font-semibold text-slate-900">{block.title}</H>
          {block.md ? (
            <>
              <LessonMarkdown glossary={glossary}>{block.md}</LessonMarkdown>
              <div className="mt-2">
                <Reveal label="Show the steps">
                  <Steps steps={block.steps} glossary={glossary} />
                </Reveal>
              </div>
            </>
          ) : (
            <div className="mt-4">
              <Steps steps={block.steps} glossary={glossary} />
            </div>
          )}
        </div>
      );
    case "example":
      return (
        <div className={`${text} rounded-2xl border border-slate-200 p-4 sm:p-6`}>
          <H className="font-semibold text-slate-900">
            <span className="block text-sm font-medium text-sky-700">Worked example</span>
            {block.title}
          </H>
          <div className="mt-3">
            <LessonMarkdown glossary={glossary}>{block.question}</LessonMarkdown>
          </div>
          <div className="mt-2">
            <Reveal label="Show solution">
              {block.graph && <StaticGraph graph={block.graph} id={id} />}
              <Steps steps={block.steps} glossary={glossary} />
              <div className="mt-5 rounded-xl bg-sky-50 px-4 py-3">
                <p className="text-sm font-semibold text-slate-900">Answer</p>
                <LessonMarkdown glossary={glossary}>{block.answer}</LessonMarkdown>
              </div>
            </Reveal>
          </div>
        </div>
      );
    case "figure":
      return (
        <figure className={text}>
          <div className="max-w-[29rem]">
            <LessonFigure id={block.figure} />
          </div>
          <figcaption className="mt-3 text-base leading-relaxed text-slate-600">
            <LessonMarkdown glossary={glossary}>{block.caption}</LessonMarkdown>
          </figcaption>
        </figure>
      );
    case "motion-graph":
      return <MotionGraph graph={block.graph} prediction={block.prediction} next={next} />;
    case "ask":
      // One soft surface for something to do. Its answer waits behind a control, with or without scripts.
      return (
        <div className={`${text} rounded-2xl bg-sky-50 px-4 pb-2 pt-4 sm:px-6`}>
          <p className="flex items-center gap-2 text-sm font-medium text-sky-700">
            <Lightbulb aria-hidden size={16} />
            Think first
          </p>
          <div className="mt-2 font-medium text-slate-900">
            <LessonMarkdown glossary={glossary}>{block.prompt}</LessonMarkdown>
          </div>
          <p className="mt-2 text-sm text-slate-600">Decide before you look. This isn’t marked or saved.</p>
          <Reveal label="Compare with the answer">
            <LessonMarkdown glossary={glossary}>{block.answer}</LessonMarkdown>
          </Reveal>
        </div>
      );
    case "goal":
      // A goal is drawn by the section, as the heading of its part.
      return null;
  }
}

type Place = { id: string; title: string };

/**
 * Where a part ends: what it covered, the next part, and that stopping is
 * fine. It never says the student has learnt it. Scrolling here shows nothing.
 */
function GoalEnd({ done, next, nextIs, glossary }: { done?: string; next?: Place; nextIs: "part" | "section"; glossary: Glossary }) {
  if (!done && !next) return null;
  return (
    <div className={`${text} border-t border-slate-200 pt-4 text-base`}>
      {done && <LessonMarkdown glossary={glossary}>{`**This part covered.** ${done}`}</LessonMarkdown>}
      <p className="mt-1 flex flex-wrap items-center gap-x-5 text-slate-600">
        {next && (
          <a href={`#${next.id}`} className="inline-flex min-h-11 items-center gap-1.5 font-medium text-sky-700 hover:underline">
            <span>
              {nextIs === "part" ? "Next part" : "Next section"}: {next.title}
            </span>
            <ArrowDown aria-hidden size={16} className="shrink-0" />
          </a>
        )}
        <span className="py-2">{next ? "Or stop here. Sections brings you back to this part." : "A good place to stop."}</span>
      </p>
    </div>
  );
}

// The same shape as a section’s heading ID, so the list of sections can move the keyboard to either.
const partHeading = (goal: string) => `${goal}-heading`;

export function FullSection({
  id,
  blocks,
  glossary,
  after = {},
  next = {},
  nextSection,
}: {
  id: string;
  blocks: readonly LessonBlock[];
  glossary: Glossary;
  /** What follows a block, by block ID. */
  after?: Record<string, ReactNode>;
  /** What an activity sends a student on to, by the activity's block ID. */
  next?: Record<string, ReactNode>;
  /** The section after this one, for the end of its last part. */
  nextSection?: Place;
}) {
  const groups = goalGroups(blocks);
  const draw = ({ block, index }: { block: LessonBlock; index: number }, deep: boolean) => (
    <Fragment key={index}>
      <div id={block.id} className={block.id && under}>
        <Block block={block} id={`${id}-${index}`} glossary={glossary} deep={deep} next={block.id ? next[block.id] : undefined} />
      </div>
      {block.id && after[block.id]}
    </Fragment>
  );
  // Written before sections had parts: exactly the reader it always was.
  if (!groups.some((group) => group.goal)) {
    return <div className={`space-y-8 ${wideMaths}`}>{groups.flatMap((group) => group.blocks.map((b) => draw(b, false)))}</div>;
  }
  return (
    <div className={`space-y-14 ${wideMaths}`}>
      {groups.map(({ goal, blocks: own }, n) => {
        if (!goal) return <div key="before" className="space-y-8">{own.map((b) => draw(b, false))}</div>;
        const following = groups[n + 1]?.goal;
        return (
          <div key={goal.id} id={goal.id} role="group" aria-labelledby={partHeading(goal.id)} className={`${under} space-y-8`}>
            <div className={text}>
              <h3 id={partHeading(goal.id)} tabIndex={-1} className="text-xl font-semibold tracking-tight text-slate-900 focus:!outline-none">
                {goal.title}
              </h3>
              {goal.scope && <p className="mt-1 text-sm text-slate-600">{goal.scope}</p>}
            </div>
            {own.map((b) => draw(b, true))}
            <GoalEnd
              done={goal.done}
              next={following ? { id: following.id, title: following.title } : nextSection}
              nextIs={following ? "part" : "section"}
              glossary={glossary}
            />
          </div>
        );
      })}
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
        <TriangleAlert aria-hidden size={18} className="mt-1 shrink-0 text-amber-600" />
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
