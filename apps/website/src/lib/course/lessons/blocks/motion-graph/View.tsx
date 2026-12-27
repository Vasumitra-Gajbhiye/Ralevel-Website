import MotionGraph from "@/components/course/lesson/MotionGraph";
import type { ViewProps } from "../reader";

export default function View({ block, next }: ViewProps<"motion-graph">) {
  return <MotionGraph graph={block.graph} prediction={block.prediction} next={next} />;
}
