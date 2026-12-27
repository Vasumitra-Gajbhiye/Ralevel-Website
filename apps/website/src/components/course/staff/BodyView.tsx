import Picture from "@/components/course/figures/Picture";
import { markingWords } from "@/lib/course/content/marking-words";
import { FullSection, QuickSectionBody } from "@/components/course/lesson/LessonBlocks";
import { Units } from "@/components/course/lesson/Units";
import MotionChart, { ChartValues } from "@/components/course/lesson/MotionChart";
import VelocityTimeChart from "@/components/course/lesson/VelocityTimeChart";
import type { QuestionBody, SectionBody } from "@/lib/course/content/types";
import { describeMotion } from "@/lib/course/motion-graph";
import { UNITS } from "@/lib/course/practice/units";
import type { ReactNode } from "react";
import Md from "./Md";
import { plural } from "./ui";

const NO_GLOSSARY = { href: "", terms: {} };

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {children}
    </section>
  );
}

/** Everything in a question, including what a student only sees after answering. */
export function QuestionView({ body: q, mixUps = {} }: { body: QuestionBody; mixUps?: Record<string, string> }) {
  const mixUp = (id?: string) => id && <p className="mt-1 text-xs text-slate-500">Mix-up: {mixUps[id] ?? id}</p>;
  return (
    <div className="space-y-6 text-[15px] text-slate-700">
      <Part title="Question">
        <Md>{q.prompt}</Md>
        {q.picture && <Picture picture={q.picture} />}
        {q.graph && (
          <figure className="max-w-[420px]">
            <VelocityTimeChart id="staff-graph" graph={q.graph} show={q.reveal ?? null} label="Velocity–time graph" description={describeMotion(q.graph)} />
          </figure>
        )}
        {q.chart && (
          <figure className="max-w-[420px]">
            <MotionChart id="staff-chart" chart={q.chart} show={q.reveal ?? null} />
            <figcaption className="text-center text-sm text-slate-600">Time / s</figcaption>
            <ChartValues charts={[q.chart]} />
          </figure>
        )}
      </Part>
      {q.format === "choice" ? (
        <Part title="Choices and replies">
          <ul className="space-y-2">
            {q.choices.map((c) => {
              const right = c.id === q.answer;
              return (
                <li key={c.id} className={`rounded-xl border px-4 py-3 ${right ? "border-emerald-300 bg-emerald-50" : "border-slate-200"}`}>
                  <div className="flex gap-3">
                    <span className="font-semibold text-slate-900">{c.id.toUpperCase()}</span>
                    <div className="min-w-0 flex-1 text-slate-900">
                      {c.picture && <Picture picture={c.picture} />}
                      {c.chart && (
                        <div className="mb-1 max-w-[280px]">
                          <MotionChart id={`staff-choice-${c.id}`} chart={c.chart} size="choice" decorative />
                        </div>
                      )}
                      <Md>{c.md}</Md>
                      {right && <p className="mt-1 text-xs font-medium text-emerald-800">Right answer</p>}
                    </div>
                  </div>
                  {c.reply && (
                    <div className="mt-2 pl-7 text-sm">
                      <Md>{c.reply}</Md>
                    </div>
                  )}
                  <div className="pl-7">{mixUp(c.misconception)}</div>
                </li>
              );
            })}
          </ul>
        </Part>
      ) : (
        <>
          <Part title="Right answer">
            <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-slate-900">
              <Md>{q.answer.md}</Md>
              <p className="mt-1 text-xs text-slate-600">
                <Units>
                  {`${markingWords(q.answer, UNITS[q.answer.unit].label)} Units offered: ${q.units.map((u) => UNITS[u].label).join(", ")}.`}
                </Units>
              </p>
            </div>
          </Part>
          <Part title="Replies to wrong answers">
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {q.slips.map((s) => (
                <li key={s.value} className="px-4 py-3 text-sm">
                  <p className="font-semibold text-slate-900">
                    <Units>{`${Number(s.value.toPrecision(4))} ${UNITS[q.answer.unit].label}`}</Units>
                  </p>
                  <Md>{s.reply}</Md>
                  {mixUp(s.misconception)}
                </li>
              ))}
              <li className="px-4 py-3 text-sm">
                <p className="font-semibold text-slate-900">Anything else</p>
                <Md>{q.otherwise}</Md>
              </li>
            </ul>
          </Part>
        </>
      )}
      <Part title="Why it’s right">
        <Md>{q.right}</Md>
      </Part>
      <Part title="Worked solution">
        <ol className="space-y-4">
          {q.solution.map((step, i) => (
            <li key={i} className="flex gap-3">
              <span aria-hidden className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-cyan-100 text-xs font-semibold tabular-nums text-cyan-900">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-900">{step.title}</p>
                <Md>{step.md}</Md>
              </div>
            </li>
          ))}
        </ol>
      </Part>
      <Part title="Hint">
        <Md>{q.hint}</Md>
      </Part>
    </div>
  );
}

/** Full notes, then quick revision, as students see them. */
export function SectionView({ id, body }: { id: string; body: SectionBody }) {
  return (
    <div className="space-y-10">
      {body.opening && (
        <Part title="Opening question">
          <Md>{body.opening}</Md>
        </Part>
      )}
      <Part title="Full notes">
        <div className="text-[17px] leading-[1.7] text-slate-700">
          <FullSection id={id} blocks={body.blocks} glossary={NO_GLOSSARY} />
        </div>
      </Part>
      <Part title="Quick revision">
        <div className="text-[17px] leading-[1.7] text-slate-700">
          <QuickSectionBody quick={body.quick} glossary={NO_GLOSSARY} />
        </div>
      </Part>
    </div>
  );
}
