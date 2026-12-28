"use client";

import type { GraphPrediction, MotionGraph } from "@/lib/course/lessons/types";
import {
  compareMotions,
  describeMotion,
  explorerStage,
  formatExact,
  formatValue,
  isRounded,
  liveValues,
  motion,
  spokenResults,
  T_MAX,
  V_MAX,
} from "@/lib/course/motion-graph";
import { PiCaretDownBold } from "react-icons/pi";
import { type PointerEvent as ReactPointerEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";
import MotionControl from "./MotionControl";
import MotionFeedback from "./MotionFeedback";
import MotionPrediction from "./MotionPrediction";
import MotionReadings from "./MotionReadings";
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
  { label: "Displacement", hint: "Area above the axis − area below", unit: "m", key: "displacement" },
  { label: "Distance", hint: "Area above the axis + area below", unit: "m", key: "distance" },
] as const;

/** Two graphs side by side. One graph's results sit beside its control instead. */
function Results({ graph, compare }: { graph: MotionGraph; compare: MotionGraph }) {
  const graphs = [compare, graph];
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">Results from graphs A and B</caption>
      <thead className="text-slate-600">
        <tr>
          <th scope="col" className="py-1 text-left font-medium">
            Quantity
          </th>
          {graphs.map((_, i) => (
            <th key={i} scope="col" className="py-1 pl-3 text-right font-medium">
              {i ? "Graph B" : "Graph A"}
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

/**
 * Predict, then see how the signed area and the gradient of one line differ.
 *
 * `next` is what follows the graph in the lesson, offered once the task is done.
 */
export default function MotionGraphExplorer({
  graph: first,
  prediction,
  next,
}: {
  graph: MotionGraph;
  prediction: GraphPrediction;
  next?: ReactNode;
}) {
  const id = "motion" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const [graph, setGraph] = useState(first);
  const [compare, setCompare] = useState<MotionGraph | null>(null);
  const [show, setShow] = useState<Shown>(null);
  // Undefined until the student predicts. Null means they skipped it.
  const [answer, setAnswer] = useState<number | null | undefined>(undefined);
  const [announcement, setAnnouncement] = useState("");
  // The reply's height when the graph first changed. Kept, so the control under it doesn't jump away from a second tap.
  const [held, setHeld] = useState<number | undefined>(undefined);
  const feedback = useRef<HTMLDivElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const figure = useRef<HTMLElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const moved = useRef(false);
  const exploring = answer !== undefined;
  const stage = explorerStage(first, graph, prediction.next.end);
  const changed = stage !== "first";

  useEffect(() => {
    if (!exploring) return;
    const box = feedback.current;
    if (!box) return;
    // The choices are gone, so the page has moved up. Keep the reply clear of the bars and of a graph that stays in view.
    const pinned = figure.current && getComputedStyle(figure.current).position === "sticky" ? figure.current : null;
    const under = pinned ? (parseFloat(getComputedStyle(pinned).top) || 0) + pinned.offsetHeight + 12 : 160;
    box.style.scrollMarginTop = `${under}px`;
    box.focus({ preventScroll: true });
    box.scrollIntoView({ block: "nearest" });
  }, [exploring]);

  // Reads the result once the student pauses, not at every step of a slider. The only live region here.
  useEffect(() => {
    if (!changed) {
      // Back on the first graph after a change, so say so. Nothing is read before the first change.
      if (moved.current) setAnnouncement(spokenResults(graph, "This is the first graph again."));
      moved.current = false;
      return;
    }
    moved.current = true;
    const m = motion(graph);
    const after =
      stage === "done" ? `${m.displacement === m.distance ? "Now both are the same." : ""} ${prediction.next.done}`.trim() : "";
    const timer = setTimeout(() => setAnnouncement(spokenResults(graph, after)), 700);
    return () => clearTimeout(timer);
  }, [changed, stage, graph, prediction.next.done]);

  /** Every change to the line goes through here. */
  function change(next: MotionGraph | ((g: MotionGraph) => MotionGraph)) {
    if (held === undefined && holder.current) setHeld(holder.current.offsetHeight);
    setGraph(next);
  }
  const restore = () => {
    setGraph(first);
    setCompare(null);
  };

  function grab(which: "start" | "end", event: ReactPointerEvent) {
    event.preventDefault();
    const target = event.currentTarget;
    target.setPointerCapture(event.pointerId);
    const move = (e: Event) => {
      const matrix = svg.current?.getScreenCTM();
      if (!matrix) return;
      const { clientX, clientY } = e as PointerEvent;
      const point = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
      change((g) => ({ ...g, [which]: velocityFromY(point.y) }));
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
  const live = liveValues(graph);
  return (
    <section
      aria-label="Explore a velocity–time graph"
      className="my-8 rounded-2xl border border-slate-200 p-4 sm:p-6"
    >
      {/* Only before the prediction. Afterwards the line's description sits under its control, where a longer one moves nothing. */}
      {!exploring && (
        <p className="mb-4 leading-relaxed text-slate-700">
          <Units>{prediction.intro}</Units>
        </p>
      )}
      <div className="space-y-5 xl:grid xl:grid-cols-[minmax(0,1fr)_292px] xl:items-start xl:gap-x-8 xl:gap-y-5 xl:space-y-0">
        {/* Below the widest layout the graph stays under the bars, so a change made further down can be seen. */}
        <div className="contents xl:col-start-1 xl:row-start-1 xl:block xl:min-w-0">
          <figure
            ref={figure}
            className={
              exploring
                ? "z-10 bg-white pb-1 max-xl:border-b max-xl:border-slate-100 max-xl:[@media(min-height:700px)]:sticky max-xl:[@media(min-height:700px)]:top-[var(--lesson-top,126px)] md:max-xl:[&_svg]:max-w-[440px]"
                : undefined
            }
          >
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
          </figure>
          <MotionReadings graph={graph} compare={compare} />
        </div>

        {!exploring ? (
          <div className="xl:col-start-2 xl:row-start-1">
            <MotionPrediction
              question={prediction.question}
              choices={prediction.choices}
              onDone={(choice) => {
                setAnswer(choice);
                setShow("area");
              }}
            />
          </div>
        ) : (
          <div className="min-w-0 space-y-4 xl:col-start-2 xl:row-span-2 xl:row-start-1">
            {/* The space the reply first took is kept, so the control below never moves under a finger. A shorter
                reply sits at the bottom of it, next to the control and the values it has just changed. */}
            <div ref={holder} style={{ minHeight: held }} className="flex flex-col justify-end">
            <div
              ref={feedback}
              tabIndex={-1}
              className="space-y-3 rounded-xl bg-sky-50 p-4 text-sm leading-relaxed text-slate-700 focus:!outline-none"
            >
              <MotionFeedback
                first={first}
                graph={graph}
                prediction={prediction}
                answer={answer}
                onRestore={restore}
                onGoal={() => change({ ...first, end: prediction.next.end })}
              />
              {/* What follows the graph in the lesson, offered once the task is done. */}
              {stage === "done" && next}
            </div>
            </div>
            {/* The one control the task asks for. What it changes is straight above it, so both are read together
                even where the graph can't stay in view, and a longer description below moves nothing. */}
            <div>
              <dl className="mb-3 grid grid-cols-2 gap-x-4 text-sm">
                {(["displacement", "distance"] as const).map((key) => (
                  <div key={key}>
                    <dt className="text-slate-600">{compare ? `Graph B ${key}` : key === "displacement" ? "Displacement" : "Distance"}</dt>
                    <dd className="font-semibold tabular-nums text-slate-900">{live[key]}</dd>
                  </div>
                ))}
              </dl>
              <MotionControl
                label="End velocity"
                value={graph.end}
                min={-V_MAX}
                max={V_MAX}
                unit="m s⁻¹"
                spokenUnit="metres per second"
                onChange={(end) => change({ ...graph, end })}
              />
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                <Units>{inWords.replaceAll(" metres per second", " m s⁻¹")}</Units>
              </p>
            </div>
          </div>
        )}

        {exploring && (
          <div className="min-w-0 space-y-4 xl:col-start-1 xl:row-start-2">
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
            {/* Everything else that can change, one step away, so the control the task asks for comes first. */}
            <details className="group/more">
              <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 text-sm font-medium text-sky-700 hover:underline [&::-webkit-details-marker]:hidden">
                Explore other speeds
                <PiCaretDownBold aria-hidden size={16} className="group-open/more:rotate-180 motion-safe:transition-transform" />
              </summary>
              <div className="pt-3">
                <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                  <MotionControl
                    label="Start velocity"
                    value={graph.start}
                    min={-V_MAX}
                    max={V_MAX}
                    unit="m s⁻¹"
                    spokenUnit="metres per second"
                    onChange={(start) => change({ ...graph, start })}
                  />
                  <MotionControl
                    label="Time taken"
                    value={graph.duration}
                    min={1}
                    max={T_MAX}
                    unit="s"
                    spokenUnit={graph.duration === 1 ? "second" : "seconds"}
                    onChange={(duration) => change({ ...graph, duration })}
                  />
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {PRESETS.map((preset) => (
                    <button key={preset.label} type="button" className={quiet} onClick={() => change(preset.graph)}>
                      {preset.label}
                    </button>
                  ))}
                  <button type="button" className={quiet} onClick={restore}>
                    Reset
                  </button>
                </div>
                {compare && (
                  <div className="mt-4">
                    <Results graph={graph} compare={compare} />
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      {sameGraph(graph, compare)
                        ? "Graph A stays where it is. Now change graph B."
                        : `Graph A is fixed. Graph B is the one you are changing. ${compareMotions(compare, graph)}`}
                    </p>
                  </div>
                )}
                <button type="button" className={link} onClick={() => setCompare(compare ? null : graph)}>
                  {compare ? "Stop comparing" : "Compare with a second graph"}
                </button>
              </div>
            </details>
          </div>
        )}
      </div>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </section>
  );
}
