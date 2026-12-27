"use client";

// A lesson's interactive block, with stored drawings for the step-through figure.
// Client-side because a server component can't pass a render function down.

import { InteractiveWidget } from "@/components/course/widgets/renderers";
import type { InteractiveBlock } from "@/lib/course/lessons/blocks/interactive";
import Picture from "./Picture";

export default function StoredFigureWidget({ block }: { block: InteractiveBlock }) {
  return <InteractiveWidget block={block} renderFigure={(ref) => <Picture picture={ref} use="notes" />} />;
}
