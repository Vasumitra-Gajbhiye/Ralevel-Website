"use client";

import type { GraphPrediction, MotionGraph } from "@/lib/course/lessons/types";
import {
  compareMotions,
  describeMotion,
  formatExact,
  formatValue,
  isRounded,
  motion,
  readings,
  T_MAX,
  V_MAX,
} from "@/lib/course/motion-graph";
import { type PointerEvent as ReactPointerEvent, useEffect, useId, useRef, useState } from "react";
import MotionControl from "./MotionControl";
import MotionPrediction from "./MotionPrediction";
import { Units } from "./Units";
import VelocityTimeChart, { velocityFromY, type Shown } from "./VelocityTimeChart";

const quiet =
  "inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:border-sky-300 hover:bg-sky-50";
const link = "inline-flex min-h-11 items-center text-sm font-medium text-sky-700 hover:underline";
const strong = "font-semibold text-slate-900";

const PRESETS: { label: string; graph: MotionGraph }[] = [
  { label: "At rest", graph: { start: 0, end: 0, duration: 4 } },
  { label: "Steady", graph: { start: 4, end: 4, duration: 4 } },
  { label: "Always backwards", graph: { start: -2, end: -6, duration: 4 } },
  { label: "From rest", graph: { start: 0, end: 6, duration: 4 } },
];

const sameGraph = (a: MotionGraph, b: MotionGraph) =>
  a.start === b.start && a.end === b.end && a.duration === b.duration;

const RESULTS = [
  { label: "Acceleration", hint: "Gradient", unit: "m s⁻²", key: "acceleration" },
  { label: "Displacement", hint: "Signed area", unit: "m", key: "displacement" },
  { label: "Distance", hint: "Total area", unit: "m", key: "distance" },
] as const;

function Results({ graph, compare }: { graph: MotionGraph; compare: MotionGraph | null }) {
  const graphs = compare ? [compare, graph] : [graph];
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">Results from the graph</caption>
      <thead className={compare ? "text-slate-600" : "sr-only"}>
        <tr>
          <th scope="col" className="py-1 text-left font-medium">
            Quantity
          </th>
          {graphs.map((_, i) => (
            <th key={i} scope="col" className="py-1 pl-3 text-right font-medium">
              {compare ? (i ? "Graph B" : "Graph A") : "Value"}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {RESULTS.map(({ label, hint, unit, key }) => (
          <tr key={key} className="border-t border-slate-100">
            <th scope="row" className="py-2 text-left font-medium text-slate-900">
              {label}
              <span className="block text-xs font-normal text-slate-600">{hint}</span>
            </th>
            {graphs.map((g, i) => (
              <td key={i} className="whitespace-nowrap py-2 pl-3 text-right font-semibold tabular-nums text-slate-900">
                {isRounded(motion(g)[key]) && "≈ "}
                {formatValue(motion(g)[key])} <span className="font-normal text-slate-600"><Units>{unit}</Units></span>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Readings({ graph, compare }: { graph: MotionGraph; compare: MotionGraph | null }) {
  const graphs = compare ? [compare, graph] : [graph];
  const rows = Math.max(...graphs.map((g) => g.duration)) + 1;
  return (
    <details className="mt-1">
      <summary className="flex min-h-11 w-fit cursor-pointer items-center text-sm font-medium text-sky-700 hover:underline">
        Values table
      </summary>
      <table className="mt-1 w-full max-w-xs text-sm tabular-nums">
        <caption className="sr-only">Velocity at each second</caption>
        <thead className="text-slate-600">
          <tr>
            <th scope="col" className="py-1.5 text-left font-medium">
              Time / s
            </th>
            {graphs.map((_, i) => (
              <th key={i} scope="col" className="py-1.5 pl-3 text-right font-medium">
                <Units>{`${compare ? (i ? "B" : "A") : "Velocity"} / m s⁻¹`}</Units>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, t) => (
            <tr key={t} className="border-t border-slate-100">
              <th scope="row" className="py-1.5 text-left font-normal">
                {t}
              </th>
              {graphs.map((g, i) => {
                const reading = readings(g)[t];
                return (
                  <td key={i} className="py-1.5 pl-3 text-right">
                    {reading ? formatValue(reading.v) : "–"}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

function Working({ graph, show }: { graph: MotionGraph; show: Shown }) {
  const m = motion(graph);
  if (show === "gradient") {
    const change = graph.end - graph.start;
    return (
      <p>
        <strong className={strong}>Gradient is acceleration.</strong> Change in velocity ÷ time ={" "}
        <Units>{`${formatValue(change)} ÷ ${graph.duration} ${isRounded(m.acceleration) ? "≈" : "="} ${formatValue(m.acceleration)} m s⁻².`}</Units>
      </p>
    );
  }
  const [out, back] = [formatValue(m.forwards), formatValue(-m.backwards)];
  return (
    <p>
      <strong className={strong}>Area is displacement.</strong>{" "}
      {m.zeroAt !== null
        ? isRounded(m.forwards) || isRounded(m.backwards)
          ? // Rounded areas may not add up to the rounded total, so don't show the sum.
            `About ${out} m above the axis is forwards. About ${back} m below is backwards. Displacement is the difference, ${formatValue(m.displacement)} m. Distance is the total, ${formatExact(m.distance)} m.`
          : `${out} m above the axis is forwards. ${back} m below is backwards. Displacement = ${out} − ${back} = ${formatValue(m.displacement)} m. Distance = ${out} + ${back} = ${formatValue(m.distance)} m.`
        : m.displacement < 0
          ? "It’s all below the axis, so the displacement is negative. The distance has the same size."
          : m.displacement > 0
            ? "None of it is below the axis, so displacement and distance are equal."
            : "There’s no area, so the object hasn’t moved."}
    </p>
  );
}

/** Predict, then see how the signed area and the gradient of one line differ. */
export default function MotionGraphExplorer({
  graph: first,
  prediction,
}: {
  graph: MotionGraph;
  prediction: GraphPrediction;
}) {
  const id = "motion" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const [graph, setGraph] = useState(first);
  const [compare, setCompare] = useState<MotionGraph | null>(null);
  const [show, setShow] = useState<Shown>(null);
  // Undefined until the student predicts. Null means they skipped it.
  const [answer, setAnswer] = useState<number | null | undefined>(undefined);
  const [announcement, setAnnouncement] = useState("");
  const feedback = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const exploring = answer !== undefined;
  const changed = !sameGraph(graph, first);
  // What the feedback asks for: the same graph with only the end changed.
  const tried = sameGraph(graph, { ...first, end: prediction.next.end });

  useEffect(() => {
    if (exploring) feedback.current?.focus({ preventScroll: true });
  }, [exploring]);

  // Reads the result once the student pauses, not at every step of a slider.
  useEffect(() => {
    if (!changed) return setAnnouncement("");
    const m = motion(graph);
    const timer = setTimeout(
      () =>
        setAnnouncement(
          `Acceleration ${formatExact(m.acceleration)} metres per second squared. Displacement ${formatExact(m.displacement)} metres. Distance ${formatExact(m.distance)} metres.`,
        ),
      700,
    );
    return () => clearTimeout(timer);
  }, [changed, graph]);

  function grab(which: "start" | "end", event: ReactPointerEvent) {
    event.preventDefault();
    const target = event.currentTarget;
    target.setPointerCapture(event.pointerId);
    const move = (e: Event) => {
      const matrix = svg.current?.getScreenCTM();
      if (!matrix) return;
      const { clientX, clientY } = e as PointerEvent;
      const point = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
      setGraph((g) => ({ ...g, [which]: velocityFromY(point.y) }));
    };
    const stop = () => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", stop);
      target.removeEventListener("pointercancel", stop);
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", stop);
    target.addEventListener("pointercancel", stop);
  }

  const inWords = describeMotion(graph);
  return (
    <section
      aria-label="Explore a velocity–time graph"
      className="my-8 rounded-2xl border border-slate-200 p-4 sm:p-6"
    >
      <p className="mb-4 leading-relaxed text-slate-700">
        <Units>
          {changed
          ? inWords.replaceAll(" metres per second", " m s⁻¹")
          : prediction.intro}
        </Units>
      </p>
      <div className="grid items-start gap-x-8 gap-y-5 xl:grid-cols-[minmax(0,1fr)_292px]">
        <figure className="min-w-0">
          <VelocityTimeChart
            id={id}
            svgRef={svg}
            graph={graph}
            compare={compare}
            show={show}
            label={compare ? "Velocity–time graphs A and B" : "Velocity–time graph"}
            description={compare ? `Graph A: ${describeMotion(compare)} Graph B: ${inWords}` : inWords}
            onGrab={exploring ? grab : undefined}
          />
          <figcaption className="text-center text-sm text-slate-600">Time / s</figcaption>
          <Readings graph={graph} compare={compare} />
        </figure>

        {!exploring ? (
          <MotionPrediction
            question={prediction.question}
            choices={prediction.choices}
            onDone={(choice) => {
              setAnswer(choice);
              setShow("area");
            }}
          />
        ) : (
          <div className="min-w-0 space-y-5">
            <div
              ref={feedback}
              tabIndex={-1}
              className="space-y-3 rounded-xl bg-sky-50 p-4 text-sm leading-relaxed text-slate-700 focus:!outline-none"
            >
              {answer !== null && (
                <p>
                  <strong className={strong}>
                    {answer === prediction.answer
                      ? `Yes, ${formatValue(answer)} m.`
                      : `Not quite. It’s ${formatValue(prediction.answer)} m, not ${formatValue(answer)} m.`}
                  </strong>{" "}
                  <Units>{prediction.choices.find((c) => c.value === answer)?.reply ?? ""}</Units>
                </p>
              )}
              <p role="status">
                {tried ? (
                  <>
                    <strong className={strong}>Now both are {formatValue(motion(graph).distance)} m.</strong>{" "}
                    {prediction.next.done}
                  </>
                ) : (
                  <>
                    <strong className={strong}>Try this.</strong> {prediction.next.prompt}
                  </>
                )}
              </p>
            </div>
            <fieldset>
              <legend className="sr-only">Show on the graph</legend>
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-sm font-medium">
                {(["area", "gradient"] as const).map((option) => (
                  <label
                    key={option}
                    className={
                      "flex min-h-11 cursor-pointer items-center justify-center rounded-lg focus-within:ring-2 focus-within:ring-sky-600 " +
                      (show === option ? "bg-white text-sky-800 shadow-sm" : "text-slate-600 hover:text-sky-700")
                    }
                  >
                    <input
                      type="radio"
                      name={id + "-show"}
                      className="sr-only"
                      checked={show === option}
                      onChange={() => setShow(option)}
                    />
                    {option === "area" ? "Area" : "Gradient"}
                  </label>
                ))}
              </div>
              <div className="mt-3 text-sm leading-relaxed text-slate-600">
                <Working graph={graph} show={show} />
              </div>
            </fieldset>
          </div>
        )}

        {exploring && (
          <>
            <div className="min-w-0">
              <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                <MotionControl
                  label="Start velocity"
                  value={graph.start}
                  min={-V_MAX}
                  max={V_MAX}
                  unit="m s⁻¹"
                  spokenUnit="metres per second"
                  onChange={(start) => setGraph({ ...graph, start })}
                />
                <MotionControl
                  label="End velocity"
                  value={graph.end}
                  min={-V_MAX}
                  max={V_MAX}
                  unit="m s⁻¹"
                  spokenUnit="metres per second"
                  onChange={(end) => setGraph({ ...graph, end })}
                />
                <MotionControl
                  label="Time taken"
                  value={graph.duration}
                  min={1}
                  max={T_MAX}
                  unit="s"
                  spokenUnit={graph.duration === 1 ? "second" : "seconds"}
                  onChange={(duration) => setGraph({ ...graph, duration })}
                />
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {PRESETS.map((preset) => (
                  <button key={preset.label} type="button" className={quiet} onClick={() => setGraph(preset.graph)}>
                    {preset.label}
                  </button>
                ))}
                <button
                  type="button"
                  className={quiet}
                  onClick={() => {
                    setGraph(first);
                    setCompare(null);
                  }}
                >
                  Reset
                </button>
              </div>
            </div>
            <div className="min-w-0">
              <Results graph={graph} compare={compare} />
              {compare && (
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {sameGraph(graph, compare)
                    ? "Graph A stays where it is. Now change graph B."
                    : compareMotions(compare, graph)}
                </p>
              )}
              <button type="button" className={link} onClick={() => setCompare(compare ? null : graph)}>
                {compare ? "Stop comparing" : "Compare with a second graph"}
              </button>
            </div>
          </>
        )}
      </div>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </section>
  );
}
