import type { MotionGraph } from "@/lib/course/lessons/types";
import { formatValue, readings } from "@/lib/course/motion-graph";
import { Units } from "./Units";

/** The graph as numbers, for anyone who can’t read it by eye. */
export default function MotionReadings({ graph, compare = null }: { graph: MotionGraph; compare?: MotionGraph | null }) {
  const graphs = compare ? [compare, graph] : [graph];
  const rows = Math.max(...graphs.map((g) => g.duration)) + 1;
  return (
    <details className="mt-1">
      <summary className="flex min-h-11 w-fit cursor-pointer items-center text-sm font-medium text-sky-700 hover:underline">
        Show the values
      </summary>
      <table className="mt-1 w-full max-w-xs text-sm tabular-nums">
        <caption className="sr-only">Velocity at each second</caption>
        <thead className="text-slate-600">
          <tr>
            <th scope="col" className="py-1.5 text-left font-medium">
              Time / s
            </th>
            {graphs.map((_, i) => (
              <th key={i} scope="col" className="py-1.5 pl-3 text-right font-medium">
                <Units>{`${compare ? (i ? "B" : "A") : "Velocity"} / m s⁻¹`}</Units>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, t) => (
            <tr key={t} className="border-t border-slate-100">
              <th scope="row" className="py-1.5 text-left font-normal">
                {t}
              </th>
              {graphs.map((g, i) => {
                const reading = readings(g)[t];
                return (
                  <td key={i} className="py-1.5 pl-3 text-right">
                    {reading ? formatValue(reading.v) : "–"}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
