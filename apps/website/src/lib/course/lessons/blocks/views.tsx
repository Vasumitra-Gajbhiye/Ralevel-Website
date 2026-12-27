import type { ComponentType } from "react";
import type { BlockKind } from "./index";
import type { ViewProps } from "./reader";
import TextView from "./text/View";
import FormulaView from "./formula/View";
import TrapView from "./trap/View";
import StepsView from "./steps/View";
import ExampleView from "./example/View";
import FigureView from "./figure/View";
import MotionGraphView from "./motion-graph/View";
import AskView from "./ask/View";
import GoalView from "./goal/View";

const views = {
  text: TextView,
  formula: FormulaView,
  trap: TrapView,
  steps: StepsView,
  example: ExampleView,
  figure: FigureView,
  "motion-graph": MotionGraphView,
  ask: AskView,
  goal: GoalView,
} satisfies { [K in BlockKind]: ComponentType<ViewProps<K>> };

export function Block(props: ViewProps<BlockKind>) {
  const View = views[props.block.kind] as ComponentType<ViewProps<BlockKind>>;
  return <View {...props} />;
}
