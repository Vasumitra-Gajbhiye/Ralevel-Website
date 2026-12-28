import { PiNotePencil } from "react-icons/pi";
import LessonMarkdown from "@/components/course/lesson/LessonMarkdown";
import { text, Steps, Reveal, type ViewProps } from "../reader";

/**
 * A task done on paper before the steps are shown. There is nothing to type
 * and nothing is sent: it is never marked and never counts for anything.
 */
function WriteFirstBlock({ block, glossary, H }: Pick<ViewProps<"steps">, "block" | "glossary" | "H">) {
  const { write } = block;
  if (!write) return null;
  return (
    <div className={text}>
      <H className="mb-2 text-lg font-semibold text-slate-900">{block.title}</H>
      {block.md && <LessonMarkdown glossary={glossary}>{block.md}</LessonMarkdown>}
      <div className="mt-3 rounded-2xl border border-slate-200 p-4 sm:p-6">
        <p className="flex items-center gap-2 text-sm font-medium text-sky-700">
          <PiNotePencil aria-hidden size={16} />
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

export default function View({ block, glossary, H }: ViewProps<"steps">) {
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
}
