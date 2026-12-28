import { PiCaretDownBold } from "react-icons/pi";
import type { ReactNode } from "react";
import LessonMarkdown, { type Glossary } from "@/components/course/lesson/LessonMarkdown";
import type { Step } from "./shared";
import type { BlockKind, BlockOf } from "./index";

export const text = "max-w-[42rem]";
export type Heading = "h2" | "h3" | "h4";

export type ViewProps<K extends BlockKind> = {
  block: BlockOf<K>;
  id: string;
  glossary: Glossary;
  H: Heading;
  next?: ReactNode;
};

export function Reveal({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="group/reveal">
      <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 font-medium text-sky-700 hover:underline [&::-webkit-details-marker]:hidden">
        {label}
        <PiCaretDownBold aria-hidden size={17} className="group-open/reveal:rotate-180 motion-safe:transition-transform" />
      </summary>
      <div className="pb-1 pt-3">{children}</div>
    </details>
  );
}

export function Steps({ steps, glossary }: { steps: readonly Step[]; glossary: Glossary }) {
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
