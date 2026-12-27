"use client";

import PictureField from "./PictureField";
import MotionChart from "@/components/course/lesson/MotionChart";
import type { QuestionBody } from "@/lib/course/content/types";
import { UNITS, UNIT_IDS, isUnitId, type UnitId } from "@/lib/course/practice/units";
import { useRef } from "react";
import {
  blankGraph,
  blankSlip,
  blankStep,
  setIn,
  switchFormat,
  type ChoiceBody,
  type Format,
  type NumberBody,
  type Path,
} from "./editor-model";
import { CheckField, Fieldset, GraphNumbers, Group, Items, NumberField, Note, Row, SelectField, TextField } from "./EditorFields";
import { quiet } from "./ui";

export type SectionOption = { id: string; title: string; blocks: { id: string; label: string }[] };

export type QuestionContext = {
  skills: { id: string; section: string; title: string }[];
  misconceptions: { id: string; label: string }[];
  points: { id: string; summary: string }[];
  sections: SectionOption[];
};

const MATHS = "Put maths between $ signs, such as $v = u + at$. A blank line starts a new paragraph.";

export default function EditorQuestion({
  body,
  onChange,
  context,
}: {
  body: QuestionBody;
  onChange: (body: QuestionBody) => void;
  context: QuestionContext;
}) {
  // What was typed in the other answer type, so switching back doesn't lose it.
  const parked = useRef<Partial<Record<Format, QuestionBody>>>({});
  const set = (path: Path, value: unknown) => onChange(setIn(body, path, value));
  /** Several changes at once, so none overwrites another. */
  const many = (changes: [Path, unknown][]) => onChange(changes.reduce((b, [path, value]) => setIn(b, path, value), body));
  const mixUps = context.misconceptions.map((m) => ({ value: m.id, label: m.label }));

  const chooseFormat = (format: Format) => {
    if (format === body.format) return;
    parked.current[body.format] = body;
    onChange(switchFormat(body, format, parked.current[format]));
  };

  const togglePoint = (id: string, on: boolean) =>
    set(["points"], on ? [...body.points, id] : body.points.filter((p) => p !== id));
  const makeMain = (id: string) => set(["points"], [id, ...body.points.filter((p) => p !== id)]);

  return (
    <div className="space-y-4">
      <Group title="The question" note="What the student reads" defaultOpen>
        <TextField label="Question" hint={MATHS} rows={6} value={body.prompt} onChange={(v) => set(["prompt"], v)} focusKey="prompt" />
        <PictureField value={body.picture} change={(v) => set(["picture"], v)} />
        <Graph body={body} set={set} many={many} />
      </Group>

      <Group title="The answer" note={body.format === "choice" ? "Four choices and a reply to each wrong one" : "The number, its marking and replies to wrong values"}>
        <Fieldset legend="Answer type">
          <div className="flex flex-wrap gap-x-6">
            <CheckField type="radio" name="format" checked={body.format === "choice"} onChange={() => chooseFormat("choice")} label="Multiple choice" />
            <CheckField type="radio" name="format" checked={body.format === "number"} onChange={() => chooseFormat("number")} label="A number" />
          </div>
          <Note>Switching keeps the question, hint and solution. What you typed for the other type comes back if you switch again.</Note>
        </Fieldset>
        {body.format === "choice" ? (
          <ChoiceFields body={body} set={set} mixUps={mixUps} />
        ) : (
          <NumberFields body={body} set={set} mixUps={mixUps} onChange={onChange} />
        )}
      </Group>

      <Group title="Explanation" note="Why it’s right, a hint, the working and a link to the notes">
        <TextField label="Why it’s right" hint="A sentence or two. Shown after the student answers." rows={3} value={body.right} onChange={(v) => set(["right"], v)} />
        <TextField label="Hint" hint="Points the way without giving the answer." rows={2} value={body.hint} onChange={(v) => set(["hint"], v)} />
        <Fieldset legend="Worked solution" hint="One step at a time. Give each step a short title.">
          <Items
            base="solution"
            items={body.solution}
            onChange={(v) => set(["solution"], v)}
            blank={blankStep}
            itemName="Step"
            addLabel="Add a step"
            min={1}
            max={12}
            render={(step, _i, setStep, focusKey) => (
              <>
                <TextField label="Title" value={step.title} onChange={(v) => setStep({ ...step, title: v })} focusKey={focusKey} />
                <TextField label="Working" rows={3} value={step.md} onChange={(v) => setStep({ ...step, md: v })} />
              </>
            )}
          />
        </Fieldset>
        <NotesLink body={body} set={set} many={many} sections={context.sections} />
      </Group>

      <Group title="About this question" note="Skill, syllabus points, difficulty and marks" defaultOpen={!body.skill}>
        <SelectField
          label="Skill it practises"
          value={body.skill}
          onChange={(v) => set(["skill"], v)}
          empty="Choose a skill"
          options={context.skills.map((s) => ({ value: s.id, label: s.title }))}
          focusKey="skill"
        />
        <Fieldset legend="Syllabus points" hint="Tick every point it tests. The main one is used for progress, so make the closest one main.">
          {context.points.length === 0 && <Note>This topic has no syllabus points yet.</Note>}
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {context.points.map((p) => {
              const on = body.points.includes(p.id);
              const main = body.points[0] === p.id;
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-x-3 px-3">
                  <div className="min-w-0 flex-1 basis-64">
                    <CheckField
                      checked={on}
                      onChange={(v) => togglePoint(p.id, v)}
                      label={
                        <>
                          <span className="mr-2 font-mono text-xs text-slate-500">{p.id}</span>
                          {p.summary}
                        </>
                      }
                    />
                  </div>
                  {main && <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-800">Main point</span>}
                  {on && !main && (
                    <button type="button" className={quiet} onClick={() => makeMain(p.id)} aria-label={`Make ${p.id} the main point`}>
                      Make main
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </Fieldset>
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField
            label="Difficulty"
            value={String(body.difficulty)}
            onChange={(v) => set(["difficulty"], Number(v))}
            options={[
              { value: "1", label: "1 · Easier" },
              { value: "2", label: "2 · Medium" },
              { value: "3", label: "3 · Harder" },
            ]}
          />
          <NumberField label="Marks" hint="A whole number, 1 to 20." value={body.marks} onChange={(v) => set(["marks"], v)} />
        </div>
      </Group>
    </div>
  );
}

type Setter = (path: Path, value: unknown) => void;
type Many = (changes: [Path, unknown][]) => void;

function Graph({ body, set, many }: { body: QuestionBody; set: Setter; many: Many }) {
  const g = body.graph;
  // Its points and scales are set in code, and stay with the question while the words are edited.
  if (body.chart) {
    return (
      <div className="space-y-3">
        <p className="text-sm font-medium text-slate-900">Graph</p>
        <div className="max-w-[360px]">
          <MotionChart id="editor-chart" chart={body.chart} show={body.reveal ?? null} />
        </div>
        <Note>This graph’s shape and scales are set in code. Everything written around it can be changed here.</Note>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <CheckField
        checked={!!g}
        label="This question has a velocity–time graph"
        onChange={(on) =>
          many([
            [["graph"], on ? blankGraph() : undefined],
            [["reveal"], undefined],
          ])
        }
      />
      {g && (
        <div className="space-y-5 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
          <p className="text-sm text-slate-600">A straight line from the start velocity to the end velocity.</p>
          <GraphNumbers graph={g} onChange={(next) => set(["graph"], next)} />
          <SelectField
            label="Highlight on the graph after answering"
            hint="Needed before you send it for review."
            value={body.reveal ?? ""}
            onChange={(v) => set(["reveal"], v || undefined)}
            empty="Choose one"
            options={[
              { value: "area", label: "The area under the line" },
              { value: "gradient", label: "The gradient of the line" },
            ]}
          />
        </div>
      )}
    </div>
  );
}

function ChoiceFields({ body, set, mixUps }: { body: ChoiceBody; set: Setter; mixUps: { value: string; label: string }[] }) {
  return (
    <div className="space-y-5">
      <Fieldset legend="Choices" hint="Tick the right one. Every wrong choice needs a reply, ideally tied to a real mix-up.">
        <div className="space-y-4">
          {body.choices.map((c, i) => {
            const right = body.answer === c.id;
            const known = mixUps.some((m) => m.value === c.misconception);
            return (
              <Row key={c.id} title={`Choice ${c.id.toUpperCase()}`}>
                <CheckField type="radio" name="right-choice" checked={right} onChange={() => set(["answer"], c.id)} label="This is the right answer" />
                <PictureField value={c.picture} change={(v) => set(["choices", i, "picture"], v)} />
                {c.chart && (
                  <div className="max-w-[260px]">
                    <MotionChart id={`editor-choice-${c.id}`} chart={c.chart} size="choice" decorative />
                  </div>
                )}
                <TextField label={c.chart ? "The graph in words" : "Text"} rows={2} value={c.md} onChange={(v) => set(["choices", i, "md"], v)} focusKey={`choice.${i}`} />
                {!right && (
                  <>
                    <TextField
                      label="Reply to a student who picks this"
                      hint="Say what went wrong and how to put it right."
                      rows={3}
                      value={c.reply ?? ""}
                      onChange={(v) => set(["choices", i, "reply"], v)}
                    />
                    <SelectField
                      label="Mix-up it shows"
                      value={c.misconception ?? ""}
                      onChange={(v) => set(["choices", i, "misconception"], v || undefined)}
                      empty="No particular mix-up"
                      options={known || !c.misconception ? mixUps : [...mixUps, { value: c.misconception, label: `${c.misconception} (not in this topic’s list)` }]}
                    />
                  </>
                )}
              </Row>
            );
          })}
        </div>
      </Fieldset>
      <CheckField
        checked={body.ordered === true}
        onChange={(v) => set(["ordered"], v ? true : undefined)}
        label="Keep the choices in this order"
        hint="For choices with a natural order, such as numbers from small to large. Otherwise they are shuffled."
      />
    </div>
  );
}

function NumberFields({
  body,
  set,
  mixUps,
  onChange,
}: {
  body: NumberBody;
  set: Setter;
  mixUps: { value: string; label: string }[];
  onChange: (body: QuestionBody) => void;
}) {
  const { answer } = body;
  const unit = isUnitId(answer.unit) ? answer.unit : "m/s";
  const unitLabel = UNITS[unit].label;
  const chooseUnit = (id: string) => {
    if (!isUnitId(id)) return;
    // The answer's unit is always one of the units offered.
    const units = body.units.includes(id) ? body.units : [...body.units, id];
    onChange({ ...body, answer: { ...body.answer, unit: id }, units });
  };
  const rule = answer.marking?.rule ?? "";
  const chooseRule = (next: string) => {
    if (next !== "exact" && next !== "measured") return;
    // Choosing a rule replaces the old range. It is never carried over as a reading range unseen.
    const { tolerance: _, ...rest } = body.answer;
    const marking = next === "exact" ? { rule: "exact" as const } : { rule: "measured" as const, range: undefined as unknown as number, reason: "" };
    onChange({ ...body, answer: { ...rest, marking } });
  };
  const toggleUnit = (id: UnitId, on: boolean) => set(["units"], on ? [...body.units, id] : body.units.filter((u) => u !== id));

  return (
    <div className="space-y-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <NumberField label="Right answer" hint="A number. Type − or - for a minus sign." value={answer.value} onChange={(v) => set(["answer", "value"], v)} focusKey="answer.value" />
        <SelectField
          label="Its unit"
          value={unit}
          onChange={chooseUnit}
          options={UNIT_IDS.map((id) => ({ value: id, label: `${UNITS[id].label} (${UNITS[id].spoken})` }))}
        />
        <SelectField
          label="How it is marked"
          hint={
            rule === "exact"
              ? `Right: the answer itself, or a correct rounding of it that keeps at least ${answer.figures ?? 2} significant figures. A value that is only close is wrong.`
              : rule === "measured"
                ? "Right: any value inside the reading range. Only for a value read from a graph or an instrument."
                : "This revision still uses the old “give or take”. Choose a rule to replace it."
          }
          value={rule}
          empty={rule ? undefined : `Old rule: within ${answer.tolerance ?? "?"} ${unitLabel}`}
          onChange={chooseRule}
          options={[
            { value: "exact", label: "Worked out exactly" },
            { value: "measured", label: "Read from a graph" },
          ]}
          focusKey="answer.marking"
        />
        <NumberField
          label="Significant figures (optional)"
          hint="If you set this, the question must say “at least N significant figures”."
          value={answer.figures}
          onChange={(v) => set(["answer", "figures"], v)}
        />
      </div>
      {answer.marking?.rule === "measured" && (
        <div className="grid gap-5 sm:grid-cols-2">
          <NumberField
            label={`Reading range (± ${unitLabel})`}
            hint="How far from the answer a careful reading can be. Above 0."
            value={answer.marking.range}
            onChange={(v) => set(["answer", "marking", "range"], v)}
            focusKey="answer.marking.range"
          />
          <TextField
            label="Why this range"
            hint="What limits the reading, such as “half a small square on the velocity axis is 0.1 m s⁻¹”. The reviewer checks it."
            rows={2}
            value={answer.marking.reason}
            onChange={(v) => set(["answer", "marking", "reason"], v)}
            focusKey="answer.marking.reason"
          />
        </div>
      )}
      <TextField
        label="The answer as shown"
        hint={`What the student sees as the right answer. Include the number, such as $+5.0\\ \\text{m s}^{-1}$.`}
        value={answer.md}
        onChange={(v) => set(["answer", "md"], v)}
        mono
      />
      <TextField
        label="The sum behind the answer (optional)"
        hint="The site works this out too, and stops you if it disagrees."
        placeholder="(600 - 200) / 80"
        value={body.sum ?? ""}
        onChange={(v) => set(["sum"], v)}
        mono
      />
      <Fieldset legend="Units offered" hint="Include believable wrong ones, so the student has to choose. At least two.">
        <div className="grid gap-x-6 sm:grid-cols-2">
          {UNIT_IDS.map((id) => (
            <CheckField
              key={id}
              checked={body.units.includes(id)}
              disabled={id === unit}
              onChange={(on) => toggleUnit(id, on)}
              label={`${UNITS[id].label} (${UNITS[id].spoken})`}
              hint={id === unit ? "The answer’s unit is always offered" : undefined}
            />
          ))}
        </div>
      </Fieldset>
      <Fieldset legend="Wrong values with their own reply" hint={`Values in ${unitLabel} that come from a known mix-up. A value inside the marked-right range can’t be one.`}>
        <Items
          base="slips"
          items={body.slips}
          onChange={(v) => set(["slips"], v)}
          blank={blankSlip}
          itemName="Wrong value"
          addLabel="Add a wrong value"
          max={8}
          empty="None yet. Add the answers students most often get wrong."
          render={(s, _i, setSlip, focusKey) => {
            const known = mixUps.some((m) => m.value === s.misconception);
            return (
              <>
                <div className="grid gap-5 sm:grid-cols-2">
                  <NumberField label={`Value (${unitLabel})`} value={s.value} onChange={(v) => setSlip(setIn(s, ["value"], v))} focusKey={focusKey} />
                  <NumberField
                    label="Give or take (optional)"
                    hint="Leave empty to match the value exactly."
                    value={s.tolerance}
                    onChange={(v) => setSlip(setIn(s, ["tolerance"], v))}
                  />
                </div>
                <TextField label="Reply" hint="What went wrong, and how to put it right." rows={3} value={s.reply} onChange={(v) => setSlip({ ...s, reply: v })} />
                <SelectField
                  label="Mix-up it shows"
                  value={s.misconception ?? ""}
                  onChange={(v) => setSlip(setIn(s, ["misconception"], v || undefined))}
                  empty="No particular mix-up"
                  options={known || !s.misconception ? mixUps : [...mixUps, { value: s.misconception, label: `${s.misconception} (not in this topic’s list)` }]}
                />
              </>
            );
          }}
        />
      </Fieldset>
      <TextField
        label="Reply to any other wrong answer"
        hint="Used when the value isn’t one of the above."
        rows={3}
        value={body.otherwise}
        onChange={(v) => set(["otherwise"], v)}
      />
    </div>
  );
}

function NotesLink({ body, set, many, sections }: { body: QuestionBody; set: Setter; many: Many; sections: SectionOption[] }) {
  const { section: sectionId, block, title } = body.explain;
  const section = sections.find((s) => s.id === sectionId);
  const blocks = section?.blocks ?? [];
  const missing = block && !blocks.some((b) => b.id === block);
  return (
    <Fieldset legend="Link to the notes" hint="After answering, the student can open the part of the lesson that explains it.">
      <div className="grid gap-5 sm:grid-cols-2">
        <SelectField
          label="Lesson section"
          value={sectionId}
          onChange={(v) =>
            many([
              [["explain", "section"], v],
              [["explain", "block"], ""],
            ])
          }
          empty="Choose a section"
          options={sections.map((s) => ({ value: s.id, label: s.title }))}
        />
        <SelectField
          label="Part of the section"
          value={block}
          onChange={(v) => set(["explain", "block"], v)}
          empty={section ? "Choose a part" : "Choose a section first"}
          options={missing ? [...blocks.map((b) => ({ value: b.id, label: b.label })), { value: block, label: `${block} (not found)` }] : blocks.map((b) => ({ value: b.id, label: b.label }))}
        />
      </div>
      {section && blocks.length === 0 && <Note>This section has no parts that can be linked to yet. Parts get a link when they are added in the lesson editor.</Note>}
      <TextField label="Link text" hint="The name shown to the student, such as “A walk that turns back”." value={title} onChange={(v) => set(["explain", "title"], v)} />
    </Fieldset>
  );
}
