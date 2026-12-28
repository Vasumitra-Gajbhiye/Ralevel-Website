import { PiWarningFill } from "react-icons/pi";
import LessonMarkdown from "@/components/course/lesson/LessonMarkdown";
import { text, type ViewProps } from "../reader";

export default function View({ block, glossary, H }: ViewProps<"trap">) {
  return (
    <div className={`${text} border-l-4 border-amber-400 pl-4 sm:pl-5`}>
      <H className="flex items-start gap-2 font-semibold text-slate-900">
        <PiWarningFill aria-hidden size={18} className="mt-1 shrink-0 text-amber-600" />
        {block.title}
      </H>
      <div className="mt-1.5">
        <LessonMarkdown glossary={glossary}>{block.md}</LessonMarkdown>
      </div>
    </div>
  );
}
