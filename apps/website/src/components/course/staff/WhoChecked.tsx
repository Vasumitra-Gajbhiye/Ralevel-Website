import { independentlyReviewed, reviewersOf, writerOf, type Item } from "@/lib/course/content/types";
import type { ReactNode } from "react";

/** Who has checked exactly what students get, and whether any of them didn't write it. */
export default function WhoChecked({ item, revision, children }: { item: Item; revision: number; children?: ReactNode }) {
  const independent = independentlyReviewed(item);
  const writer = writerOf(item, revision);
  const names = new Map<string, string>();
  for (const a of item.approvals) names.set(a.by.userId, a.by.name);
  for (const n of item.notes ?? []) names.set(n.by.userId, n.by.name);
  const others = reviewersOf(item, revision).filter((id) => id !== writer).map((id) => names.get(id) ?? id);
  const reasons = (item.notes ?? []).filter((n) => n.revision === revision && n.kind !== "independent");
  return (
    <section className="space-y-2 text-sm leading-relaxed text-slate-700">
      <h2 className="font-semibold text-slate-900">Who has checked version {revision}</h2>
      {independent ? (
        <p>Checked by {others.join(" and ")}, who didn’t write it.</p>
      ) : (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-amber-950">
          Only the person who wrote it has approved it. It can’t count as ready for a pilot until someone else checks it.
        </p>
      )}
      {reasons.map((n) => (
        <p key={`${n.kind}${n.about}${n.by.userId}`} className="text-slate-600">
          {n.by.name}, on {n.kind === "distinct" ? `why it differs from ${n.about}` : `why ${n.about} teaches more than one point`}: {n.note}
        </p>
      ))}
      <p className="text-slate-500">
        {independent ? "This shows two different people were involved." : "A second check would show two different people were involved."} It can’t show that either is a Physics teacher.
      </p>
      {children}
    </section>
  );
}
