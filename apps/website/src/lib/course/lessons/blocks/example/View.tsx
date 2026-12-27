import { describeMotion } from "../../../motion-graph";
import type { MotionGraph } from "../shared";
import LessonMarkdown from "@/components/course/lesson/LessonMarkdown";
import VelocityTimeChart from "@/components/course/lesson/VelocityTimeChart";
import { text, Steps, Reveal, type ViewProps } from "../reader";

function StaticGraph({ graph, id }: { graph: MotionGraph; id: string }) {
  return (
    <figure className="my-5 max-w-[480px]">
      <VelocityTimeChart
        id={id}
        graph={graph}
        show="area"
        label="Velocity–time graph for this example"
        description={describeMotion(graph)}
      />
      <figcaption className="text-center text-sm text-slate-600">Time / s</figcaption>
    </figure>
  );
}

export default function View({ block, id, glossary, H }: ViewProps<"example">) {
  return (
    <div className={`${text} rounded-2xl border border-slate-200 p-4 sm:p-6`}>
      <H className="font-semibold text-slate-900">
        <span className="block text-sm font-medium text-sky-700">Worked example</span>
        {block.title}
      </H>
      <div className="mt-3">
        <LessonMarkdown glossary={glossary}>{block.question}</LessonMarkdown>
      </div>
      <div className="mt-2">
        <Reveal label="Show solution">
          {block.graph && <StaticGraph graph={block.graph} id={id} />}
          <Steps steps={block.steps} glossary={glossary} />
          <div className="mt-5 rounded-xl bg-sky-50 px-4 py-3">
            <p className="text-sm font-semibold text-slate-900">Answer</p>
            <LessonMarkdown glossary={glossary}>{block.answer}</LessonMarkdown>
          </div>
        </Reveal>
      </div>
    </div>
  );
}
