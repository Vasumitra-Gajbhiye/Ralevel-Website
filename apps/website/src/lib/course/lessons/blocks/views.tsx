import type { ComponentType } from "react";
import type { BlockKind } from "./index";
import type { ViewProps } from "./reader";
import * as renderers from "./renderers";

const views: { [K in BlockKind]: ComponentType<ViewProps<K>> } = renderers;

export function Block(props: ViewProps<BlockKind>) {
  const View = views[props.block.kind] as ComponentType<ViewProps<BlockKind>>;
  return <View {...props} />;
}
