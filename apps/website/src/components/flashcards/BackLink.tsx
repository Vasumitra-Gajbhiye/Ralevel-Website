import { PiCaretLeftBold } from "react-icons/pi";
import Link from "next/link";
import type { ReactNode } from "react";

export default function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="-ml-1 inline-flex items-center gap-1 text-sm text-sky-800 transition hover:text-slate-900"
    >
      <PiCaretLeftBold className="h-4 w-4" aria-hidden />
      {children}
    </Link>
  );
}
