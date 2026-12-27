import { Lightbulb } from "lucide-react";
import LessonMarkdown from "@/components/course/lesson/LessonMarkdown";
import { text, Reveal, type ViewProps } from "../reader";

export default function View({ block, glossary }: ViewProps<"ask">) {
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
}
