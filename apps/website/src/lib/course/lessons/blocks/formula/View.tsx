import LessonMarkdown from "@/components/course/lesson/LessonMarkdown";
import { text, type ViewProps } from "../reader";

export default function View({ block, glossary }: ViewProps<"formula">) {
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
}
