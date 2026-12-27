import LessonMarkdown from "@/components/course/lesson/LessonMarkdown";
import { text, type ViewProps } from "../reader";

export default function View({ block, glossary }: ViewProps<"text">) {
  return (
    <div className={text}>
      <LessonMarkdown glossary={glossary}>{block.md}</LessonMarkdown>
    </div>
  );
}
