"use client";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import Link from "next/link";
import type { ReactNode } from "react";

/** A term with its definition in place, so checking a word never loses the page. */
export default function GlossaryTerm({
  children,
  term,
  definition,
  href,
}: {
  children: ReactNode;
  term: string;
  definition: string;
  href: string;
}) {
  return (
    <Popover>
      <PopoverTrigger className="rounded-sm font-[inherit] text-inherit underline decoration-cyan-500 decoration-dotted decoration-2 underline-offset-4 hover:text-sky-700">
        {children}
      </PopoverTrigger>
      <PopoverContent
        collisionPadding={16}
        className="w-72 max-w-[calc(100vw-2rem)] rounded-2xl border-slate-200 text-sm tracking-normal"
      >
        <p className="font-semibold text-slate-900">{term}</p>
        <p className="mt-1 leading-relaxed text-slate-600">{definition}</p>
        <Link href={href} className="mt-1 inline-flex min-h-11 items-center font-medium text-sky-700 hover:underline">
          Open glossary
        </Link>
      </PopoverContent>
    </Popover>
  );
}
