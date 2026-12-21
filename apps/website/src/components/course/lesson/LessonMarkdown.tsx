import "katex/dist/katex.min.css";
import ReactMarkdown, { type Components } from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import GlossaryTerm from "./GlossaryTerm";

export type Glossary = { href: string; terms: Record<string, { term: string; definition: string }> };

const TERM = "glossary:";

const components = (glossary: Glossary): Components => ({
  p: ({ children }) => <p className="my-4 first:mt-0 last:mb-0">{children}</p>,
  ul: ({ children }) => (
    <ul className="my-4 list-disc space-y-2 pl-5 marker:text-cyan-600 first:mt-0 last:mb-0">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="my-4 list-decimal space-y-2 pl-5 marker:font-medium marker:text-sky-700 first:mt-0 last:mb-0">
      {children}
    </ol>
  ),
  strong: ({ children }) => <strong className="font-semibold text-slate-900">{children}</strong>,
  a: ({ href = "", children }) => {
    if (!href.startsWith(TERM)) {
      return (
        <a href={href} className="font-medium text-sky-700 underline underline-offset-4 hover:text-sky-800">
          {children}
        </a>
      );
    }
    const found = glossary.terms[href.slice(TERM.length)];
    if (!found) return <>{children}</>;
    return (
      <GlossaryTerm {...found} href={`${glossary.href}#${found.term[0].toUpperCase()}`}>
        {children}
      </GlossaryTerm>
    );
  },
  table: ({ children }) => (
    <table className="my-6 w-full border-collapse text-[15px] leading-snug sm:text-base">{children}</table>
  ),
  th: ({ children }) => (
    <th className="border-b border-slate-300 py-2 pr-3 text-left align-bottom text-sm font-semibold text-slate-900 last:pr-0">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border-b border-slate-100 py-2.5 pr-3 align-top last:pr-0 [&:first-child]:text-slate-900">
      {children}
    </td>
  ),
});

/**
 * Puts $$maths$$ on its own lines so it is displayed, and keeps a number with
 * its unit when a line wraps.
 */
const prepare = (md: string) =>
  md
    .replace(/^\$\$([\s\S]+?)\$\$$/gm, (_, tex: string) => ["$$", tex, "$$"].join("\n"))
    .replace(/(\d) (m|km|s)\b/g, "$1\u00a0$2");

/** Lesson text, rendered on the server. */
export default function LessonMarkdown({ children, glossary }: { children: string; glossary: Glossary }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkMath]}
      rehypePlugins={[rehypeKatex]}
      components={components(glossary)}
      // Lessons are written by the team. Only our own glossary links are unusual.
      urlTransform={(url) => (/^(https:\/\/|\/|#|glossary:)/.test(url) ? url : "")}
    >
      {prepare(children)}
    </ReactMarkdown>
  );
}
