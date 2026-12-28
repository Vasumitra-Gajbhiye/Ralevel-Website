import type { GraphPrediction, MotionGraph } from "@/lib/course/lessons/types";
import { areaWorking, explorerStage, formatValue, motion, totals } from "@/lib/course/motion-graph";
import { PiCaretDownBold } from "react-icons/pi";
import { Units } from "./Units";

const strong = "font-semibold text-slate-900";
const link = "inline-flex min-h-11 items-center text-sm font-medium text-sky-700 hover:underline";

/**
 * Where the first graph's areas came from, one sum to a line. Folded, because a
 * student who already sees it shouldn't have to read past it. Only ever shown
 * with the first graph, so its numbers are always the ones on screen.
 */
function Working({ label, graph }: { label: string; graph: MotionGraph }) {
  const { areas, totals: combined } = areaWorking(graph);
  const triangles = motion(graph).zeroAt !== null;
  return (
    <details className="group/working">
      <summary className={`${link} cursor-pointer list-none gap-1.5 [&::-webkit-details-marker]:hidden`}>
        {label}
        <PiCaretDownBold aria-hidden size={16} className="group-open/working:rotate-180 motion-safe:transition-transform" />
      </summary>
      <ol className="mt-1 space-y-1.5 tabular-nums">
        {[...areas, ...combined].map((line) => (
          <li key={line}>
            <Units>{line}</Units>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-slate-600">
        <Units>{`${triangles ? "Each area is a triangle: half its base, a time, times its height, a velocity. " : ""}Seconds times m s⁻¹ gives metres.`}</Units>
      </p>
    </details>
  );
}

/**
 * What is said about the prediction, and what to try next.
 *
 * The reply to a prediction is about the first graph only. Once the graph has
 * changed, the reply is put away and the first graph is named by its totals, so
 * no sentence here can be read as being about the line on screen when it isn’t
 * (EDU-01 in the student experience audit). No hooks, so it can be checked as
 * plain markup.
 */
export default function MotionFeedback({
  first,
  graph,
  prediction,
  answer,
  onRestore,
  onGoal,
}: {
  first: MotionGraph;
  graph: MotionGraph;
  prediction: GraphPrediction;
  /** The value chosen, or null if the student skipped the prediction. */
  answer: number | null;
  onRestore?: () => void;
  /** Sets the end velocity the task asks for. */
  onGoal?: () => void;
}) {
  const stage = explorerStage(first, graph, prediction.next.end);
  const now = motion(graph);
  if (stage === "first") {
    return (
      <>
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
        {prediction.working && <Working label={prediction.working} graph={first} />}
        <p>
          <strong className={strong}>Try this.</strong> {prediction.next.prompt}
        </p>
        {onGoal && (
          <button type="button" className={link} onClick={onGoal}>
            Set the end velocity to {formatValue(prediction.next.end)} for me
          </button>
        )}
      </>
    );
  }
  return (
    <>
      <p className="text-slate-600">
        <span className="font-medium text-slate-700">First graph:</span> <Units>{totals(first)}</Units>.
      </p>
      {stage === "done" ? (
        <p>
          <strong className={strong}>
            {now.displacement === now.distance
              ? `Now both are ${formatValue(now.distance)} m.`
              : `Now the displacement is ${formatValue(now.displacement)} m and the distance is ${formatValue(now.distance)} m.`}
          </strong>{" "}
          {prediction.next.done}
        </p>
      ) : stage === "task" ? (
        <p>
          <strong className={strong}>Keep going.</strong> {prediction.next.prompt}
        </p>
      ) : (
        <p>
          <strong className={strong}>This is your own graph now.</strong> You changed the start or the time, so the first question no longer
          applies. The results beside the control describe the line you can see.
        </p>
      )}
      {onRestore && (
        <button type="button" className={link} onClick={onRestore}>
          Restore the first graph
        </button>
      )}
    </>
  );
}
