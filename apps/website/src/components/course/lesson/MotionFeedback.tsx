import type { GraphPrediction, MotionGraph } from "@/lib/course/lessons/types";
import { explorerStage, formatValue, motion, totals } from "@/lib/course/motion-graph";
import type { ReactNode } from "react";
import { Units } from "./Units";

const strong = "font-semibold text-slate-900";
const link = "inline-flex min-h-11 items-center text-sm font-medium text-sky-700 hover:underline";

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
  working,
}: {
  first: MotionGraph;
  graph: MotionGraph;
  prediction: GraphPrediction;
  /** The value chosen, or null if the student skipped the prediction. */
  answer: number | null;
  onRestore?: () => void;
  /** Sets the end velocity the task asks for. */
  onGoal?: () => void;
  /** Shown under the reply while it is on screen: where its numbers came from. */
  working?: ReactNode;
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
        {working}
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
