import LessonMarkdown from "@/components/course/lesson/LessonMarkdown";
import LessonFigure from "@/components/course/figures/LessonFigure";
import { text, type ViewProps } from "../reader";

export default function View({ block, glossary }: ViewProps<"figure">) {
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
}
