import Html from "@/components/practice/Html";
import { currentQuestions } from "@/lib/course/practice/bank";
import { toHtml } from "@/lib/course/practice/html";
import { unitMd } from "@/lib/course/practice/units";
import type { Question, QuestionBank } from "@/lib/course/questions/types";
import type { ReactNode } from "react";
import "katex/dist/katex.min.css";
import { Disclosure, StatusPill, plural } from "./parts";

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="gap-4 py-2 sm:flex">
    <dt className="w-28 shrink-0 text-xs font-medium text-slate-500 sm:pt-0.5">{label}</dt>
    <dd className="min-w-0 flex-1">{children}</dd>
  </div>
);
const Md = ({ children }: { children: string }) => <Html html={toHtml(children)} />;

function One({ bank, question: q }: { bank: QuestionBank; question: Question }) {
  const mixUp = (id?: string) => {
    const label = bank.misconceptions.find((m) => m.id === id)?.label;
    return label && <span className="block text-xs text-slate-500">Mix-up: {label}</span>;
  };
  return (
    <dl className="divide-y divide-slate-100 text-sm text-slate-700">
      <Row label="Question">
        <Md>{q.prompt}</Md>
        {q.graph && (
          <p className="mt-1 text-xs text-slate-500">
            Graph: {q.graph.start} to {q.graph.end} m/s over {q.graph.duration} s
          </p>
        )}
      </Row>
      {q.format === "choice" ? (
        q.choices.map((choice) => (
          <Row key={choice.id} label={choice.id === q.answer ? `${choice.id.toUpperCase()}, right` : choice.id.toUpperCase()}>
            <Md>{choice.md}</Md>
            {choice.reply && <div className="mt-1 text-slate-500"><Md>{choice.reply}</Md></div>}
            {mixUp(choice.misconception)}
          </Row>
        ))
      ) : (
        <>
          <Row label="Answer">
            <Md>{`${q.answer.md} (within ${q.answer.tolerance} ${unitMd(q.answer.unit)}${q.answer.figures ? `, at least ${plural(q.answer.figures, "significant figure")}` : ""})`}</Md>
          </Row>
          {q.slips.map((slip) => (
            <Row key={slip.value} label={`If ${Number(slip.value.toPrecision(3))}`}>
              <Md>{slip.reply}</Md>
              {mixUp(slip.misconception)}
            </Row>
          ))}
          <Row label="Other wrong">
            <Md>{q.otherwise}</Md>
          </Row>
        </>
      )}
      <Row label="Why it’s right"><Md>{q.right}</Md></Row>
      <Row label="Hint"><Md>{q.hint}</Md></Row>
      <Row label="Solution">
        <ol className="list-decimal space-y-2 pl-4">
          {q.solution.map((step) => (
            <li key={step.title}>
              <span className="font-medium text-slate-900">{step.title}</span>
              <Md>{step.md}</Md>
            </li>
          ))}
        </ol>
      </Row>
      <Row label="Mapping">
        {q.points.join(", ")} · {bank.skills.find((s) => s.id === q.skill)?.title} · difficulty {q.difficulty} · {plural(q.marks, "mark")}
      </Row>
    </dl>
  );
}

/** Every current question with its answer and marking, for a Physics reviewer. */
export default function Questions({
  banks,
  points,
  gaps,
}: {
  banks: readonly QuestionBank[];
  points: Record<string, string[]>;
  /** Missed ideas with no new question left, or null when they couldn't be read. */
  gaps: { skill: string; title: string; students: number }[] | null;
}) {
  const waiting = !gaps ? (
    <p className="text-sm text-slate-500">Couldn’t check which ideas need another question.</p>
  ) : gaps.length ? (
    <div className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-950">
      <p className="font-medium">Students are waiting for a new question on:</p>
      <ul className="mt-1 list-disc pl-5">
        {gaps.map(({ skill, title, students }) => (
          <li key={skill}>
            {title}, {plural(students, "student")}
          </li>
        ))}
      </ul>
    </div>
  ) : (
    <p className="text-sm text-slate-500">No student is waiting for a new question.</p>
  );
  const lists = banks.map((bank) => {
    const questions = currentQuestions(bank);
    const uncovered = (points[bank.topicId] ?? []).filter((id) => !questions.some((q) => q.points[0] === id));
    return (
      <div key={bank.topicId} className="space-y-3">
        <p className="text-sm text-slate-500">
          {bank.topicId}: {plural(questions.length, "question")}.{" "}
          {uncovered.length ? `No question yet for ${uncovered.join(", ")}.` : "Every syllabus point has at least one."}
        </p>
        <div className="space-y-2">
          {questions.map((q) => (
            <Disclosure
              key={q.id}
              summary={
                <>
                  {q.id} <span className="font-normal text-slate-500">revision {q.revision}</span>
                  {Object.values(bank.checks).includes(q.id) && <span className="font-normal text-slate-500"> · in the lesson</span>}
                  {Object.values(bank.reserves).includes(q.id) && <span className="font-normal text-slate-500"> · kept for a later day</span>}
                </>
              }
              aside={<StatusPill status={q.review.status} />}
            >
              <One bank={bank} question={q} />
            </Disclosure>
          ))}
        </div>
      </div>
    );
  });
  return (
    <>
      {waiting}
      {lists}
    </>
  );
}
