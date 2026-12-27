import StoredFigureWidget from "@/components/course/figures/StoredFigureWidget";
import { interactiveBlockSchema } from "./index";
import type { ViewProps } from "../reader";

export default function View({ block }: ViewProps<"interactive">) {
  const parsed = interactiveBlockSchema.safeParse(block);
  if (!parsed.success) {
    return (
      <div
        role="note"
        className="my-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
      >
        This interactive widget has invalid settings and cannot be shown yet.
      </div>
    );
  }
  return <StoredFigureWidget block={parsed.data} />;
}
