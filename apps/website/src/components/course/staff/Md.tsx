import LessonMarkdown from "@/components/course/lesson/LessonMarkdown";
import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";

const NO_GLOSSARY = { href: "", terms: {} };

/** Course text for staff, in a server or a client component. Glossary links show as plain words. */
export default function Md({ children }: { children: string }) {
  return (
    <div className="min-w-0 break-words leading-relaxed [&_.katex-display]:overflow-x-auto [&_.katex-display]:overflow-y-hidden [&_.katex-display]:py-1">
      <LessonMarkdown glossary={NO_GLOSSARY}>{children}</LessonMarkdown>
    </div>
  );
}

/** A run of words inside a sentence. */
export function InlineMd({ children }: { children: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkMath]}
      rehypePlugins={[rehypeKatex]}
      components={{ p: ({ children }) => <>{children}</>, a: ({ children }) => <>{children}</> }}
    >
      {children}
    </ReactMarkdown>
  );
}
