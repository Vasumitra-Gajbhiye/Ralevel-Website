import type { ComponentType } from "react";
import type { BlockKind } from "./index";
import type { FormProps } from "./form";
import * as editors from "./editors";

const forms: { [K in BlockKind]: ComponentType<FormProps<K>> } = editors;

export function BlockFields(props: Omit<FormProps<BlockKind>, "patch">) {
  const Form = forms[props.block.kind] as ComponentType<FormProps<BlockKind>>;
  return <Form {...props} patch={(changes) => props.onChange({ ...props.block, ...changes } as typeof props.block)} />;
}
