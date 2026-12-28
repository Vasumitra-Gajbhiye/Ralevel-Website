import type { NotebookItem } from "@/lib/course/practice/notebook-types";
import type { OutcomeLine } from "@/lib/course/practice/outcome";
import { MISTAKES_HREF } from "@/lib/course/practice/urls";
import { PiCalendarDotsBold, PiCheckBold, PiCircleDashedBold } from "react-icons/pi";
import Link from "next/link";
import { quiet } from "./Question";

const names = new Intl.ListFormat("en-GB", { type: "conjunction" });
const list = (items: NotebookItem[]) => names.format(items.map((item) => item.title));

/**
 * What this set changed in the mistake notebook: which ideas, when each comes
 * back, and why. A right answer can leave an idea open, so the reason is said
 * beside it and never left to the colour of the last answer.
 */
export default function Outcome({ lines }: { lines: readonly OutcomeLine[] }) {
  if (!lines.length) return null;
  return (
    <section aria-label="Your mistakes" className="mt-4 rounded-2xl border border-slate-200 px-4 py-3 sm:px-5">
      <ul className="space-y-2.5 py-1">
        {lines.map((line) => {
          const [Icon, tone] =
            line.kind === "cleared"
              ? ([PiCheckBold, "text-emerald-700"] as const)
              : line.kind === "gap"
                ? ([PiCircleDashedBold, "text-slate-500"] as const)
                : ([PiCalendarDotsBold, "text-sky-700"] as const);
          return (
            <li key={line.kind + line.label} className="flex gap-2.5">
              <Icon aria-hidden size={18} className={`mt-1 shrink-0 ${tone}`} />
              <span className="min-w-0">
                <span className="font-medium text-slate-900">{line.label}:</span> {list(line.items)}
                <span className="block text-sm text-slate-600">{line.why}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <Link href={MISTAKES_HREF} className={quiet}>
        Review mistakes
      </Link>
    </section>
  );
}
