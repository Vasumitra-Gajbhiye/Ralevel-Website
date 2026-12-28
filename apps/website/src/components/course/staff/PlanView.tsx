import type { TopicPlan } from "@/lib/course/content/plan";
import { CircleHelp } from "lucide-react";
import { InlineMd } from "./Md";
import { card, plural } from "./ui";

type Section = TopicPlan["sections"][number];

const Label = ({ children }: { children: string }) => <h4 className="text-sm font-semibold text-slate-900">{children}</h4>;

const Check = ({ title }: { title: string }) => (
  <p className="mt-2 flex gap-2 rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-950">
    <CircleHelp aria-hidden size={16} className="mt-0.5 shrink-0" />
    <span className="min-w-0 break-words">
      <span className="font-medium">Question here:</span> <InlineMd>{title}</InlineMd>
    </span>
  </p>
);

function PlanSection({ plan, section, n }: { plan: TopicPlan; section: Section; n: number }) {
  const checks = plan.checks[section.id] ?? [];
  // An older plan places a question by a block, which the outline can't point at.
  const loose = checks.filter((c) => !section.parts.some((p) => p.id === c.part));
  const skills = plan.skills.filter((s) => s.section === section.id);
  const quick = Object.entries(plan.evidence ?? {}).filter(([, e]) => e.section === section.id);
  return (
    <section className={`${card} space-y-5 p-5 sm:p-6`}>
      <div>
        <p className="text-sm text-slate-500">
          Section {n} · Covers {section.points.join(", ")}
        </p>
        <h3 className="mt-0.5 break-words text-lg font-semibold text-slate-900">
          <InlineMd>{section.title}</InlineMd>
        </h3>
        {section.purpose && (
          <p className="mt-1 text-[15px] text-slate-700">
            <InlineMd>{section.purpose}</InlineMd>
          </p>
        )}
      </div>
      <ol className="space-y-5">
        {section.parts.map((part, i) => (
          <li key={part.id} className="flex gap-3">
            <span className="w-4 shrink-0 text-sm leading-6 tabular-nums text-slate-500">{i + 1}</span>
            <div className="min-w-0 flex-1 text-[15px] leading-relaxed text-slate-700">
              <p className="break-words font-medium text-slate-900">
                <InlineMd>{part.title}</InlineMd>
              </p>
              {part.scope && (
                <p className="text-sm text-slate-500">
                  <InlineMd>{part.scope}</InlineMd>
                </p>
              )}
              {part.done && (
                <p className="mt-1">
                  <span className="font-medium">In short:</span> <InlineMd>{part.done}</InlineMd>
                </p>
              )}
              {checks
                .filter((c) => c.part === part.id)
                .map((c) => (
                  <Check key={c.question} title={c.title} />
                ))}
            </div>
          </li>
        ))}
      </ol>
      {loose.length > 0 && (
        <div>
          <Label>Questions in this section</Label>
          {loose.map((c) => (
            <Check key={c.question} title={c.title} />
          ))}
        </div>
      )}
      {skills.length > 0 && (
        <div>
          <Label>Skills students practise</Label>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-[15px] text-slate-700">
            {skills.map((s) => (
              <li key={s.id}>
                <InlineMd>{s.title}</InlineMd>
                {!plan.reserves[s.id] && <span className="text-amber-800"> (no spare question)</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {quick.length > 0 && (
        <div>
          <Label>Quick revision must mention</Label>
          <ul className="mt-1 space-y-1 text-[15px] text-slate-700">
            {quick.map(([point, e]) => (
              <li key={point} className="flex gap-3">
                <span className="shrink-0 text-sm leading-6 tabular-nums text-slate-500">{point}</span>
                <span className="min-w-0 break-words">
                  <InlineMd>{e.quick.join(", ")}</InlineMd>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** A topic plan as an outline a reviewer can read, in the order students will meet it. */
export default function PlanView({ body: plan }: { body: TopicPlan }) {
  const parts = plan.sections.reduce((n, s) => n + s.parts.length, 0);
  const checks = Object.values(plan.checks).flat().length;
  return (
    <div className="space-y-6">
      <p className="text-[15px] text-slate-700">
        {[plural(plan.sections.length, "section"), plural(parts, "part"), `${plural(checks, "question")} in the notes`, plural(plan.skills.length, "skill")].join(" · ")}
      </p>
      <section>
        <h3 className="font-semibold text-slate-900">Syllabus points</h3>
        <ul className="mt-2 divide-y divide-slate-100 text-[15px] text-slate-700">
          {plan.points.map((point) => {
            const taught = plan.sections.flatMap((s, i) => (s.points.includes(point.id) ? [i + 1] : []));
            return (
              <li key={point.id} className="flex flex-wrap gap-x-3 py-2">
                <span className="shrink-0 text-sm leading-6 tabular-nums text-slate-500">{point.id}</span>
                <span className="min-w-0 flex-1 basis-48 break-words">
                  <InlineMd>{point.summary}</InlineMd>
                </span>
                <span className={`shrink-0 text-sm leading-6 ${taught.length ? "text-slate-500" : "font-medium text-rose-700"}`}>
                  {taught.length ? `Section ${taught.join(", ")}` : "Not covered"}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
      {plan.sections.map((section, i) => (
        <PlanSection key={section.id} plan={plan} section={section} n={i + 1} />
      ))}
      {plan.misconceptions.length > 0 && (
        <section>
          <h3 className="font-semibold text-slate-900">Mistakes it plans for</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px] text-slate-700">
            {plan.misconceptions.map((m) => (
              <li key={m.id}>
                <InlineMd>{m.label}</InlineMd>
              </li>
            ))}
          </ul>
        </section>
      )}
      <details className="text-sm text-slate-600">
        <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-sm font-medium text-sky-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600">
          Show the raw data
        </summary>
        <pre className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-4 text-xs">{JSON.stringify(plan, null, 2)}</pre>
      </details>
    </div>
  );
}
