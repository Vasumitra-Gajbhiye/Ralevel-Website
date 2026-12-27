import type { ComponentType } from "react";
import type { BlockKind } from "./index";
import type { FormProps } from "./form";
import TextForm from "./text/Form";
import FormulaForm from "./formula/Form";
import TrapForm from "./trap/Form";
import StepsForm from "./steps/Form";
import ExampleForm from "./example/Form";
import FigureForm from "./figure/Form";
import MotionGraphForm from "./motion-graph/Form";
import AskForm from "./ask/Form";
import GoalForm from "./goal/Form";

const forms = {
  text: TextForm,
  formula: FormulaForm,
  trap: TrapForm,
  steps: StepsForm,
  example: ExampleForm,
  figure: FigureForm,
  "motion-graph": MotionGraphForm,
  ask: AskForm,
  goal: GoalForm,
} satisfies { [K in BlockKind]: ComponentType<FormProps<K>> };

export function BlockFields(props: Omit<FormProps<BlockKind>, "patch">) {
  const Form = forms[props.block.kind] as ComponentType<FormProps<BlockKind>>;
  return <Form {...props} patch={(changes) => props.onChange({ ...props.block, ...changes } as typeof props.block)} />;
}
