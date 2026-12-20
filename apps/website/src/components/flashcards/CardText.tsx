import { cldImage } from "@/lib/cloudinary";
import { BLANK_HREF, clozeToMarkdown } from "@/lib/flashcards/cloze";
import { isFlashcardImage, toRenderableMarkdown } from "@/lib/flashcards/text";
import { cn } from "@/lib/utils";
import type { CardInput } from "@/lib/validation/flashcards";
import "katex/contrib/mhchem";
import "katex/dist/katex.min.css";
import ReactMarkdown, { type Components } from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

const components: Components = {
  a: ({ href, children }) =>
    href === BLANK_HREF ? (
      <span className="rounded bg-blue-50 px-1.5 py-0.5 font-medium text-blue-700">{children}</span>
    ) : (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="text-blue-600 underline underline-offset-2"
      >
        {children}
      </a>
    ),
  img: ({ src, alt }) =>
    typeof src === "string" && isFlashcardImage(src) ? (
      // Sizes vary per card, so next/image has nothing to work with.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={cldImage(src)}
        alt={alt ?? ""}
        loading="lazy"
        className="my-2 max-h-72 max-w-full rounded-lg"
      />
    ) : null,
  ul: ({ children }) => <ul className="list-disc space-y-1 pl-5">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal space-y-1 pl-5">{children}</ol>,
  table: ({ children }) => (
    <div className="overflow-x-auto">
      <table className="text-left [&_td]:border [&_td]:border-slate-200 [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-slate-200 [&_th]:px-2 [&_th]:py-1">
        {children}
      </table>
    </div>
  ),
  code: ({ children }) => (
    <code className="rounded bg-slate-100 px-1 py-0.5 text-[0.9em]">{children}</code>
  ),
};

/** Markdown, LaTeX, chemistry (\ce{…}), blanks and our own images. No raw HTML. */
export default function CardText({ children, className }: { children: string; className?: string }) {
  return (
    <div
      className={cn(
        // The site's wide letter spacing pulls formulas apart.
        "space-y-2 break-words leading-relaxed tracking-normal [&_.katex-display]:overflow-x-auto [&_.katex-display]:overflow-y-hidden",
        className,
      )}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={components}
      >
        {toRenderableMarkdown(children)}
      </ReactMarkdown>
    </div>
  );
}

/** What a student sees before and after revealing the answer. */
export function cardSides(card: CardInput): { front: string; back: string } {
  return card.type === "basic"
    ? { front: card.question, back: card.answer }
    : { front: clozeToMarkdown(card.text, false), back: clozeToMarkdown(card.text, true) };
}
