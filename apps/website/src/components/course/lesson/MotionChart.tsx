import { CHART_NAMES, describeChart, regions, runs, tableTimes, tangentEnds, ticks, valuesAt, type MotionChart as Chart } from "@/lib/course/chart";
import { formatValue } from "@/lib/course/motion-graph";
import { SvgUnits, Units } from "./Units";

// The drawing only, like VelocityTimeChart. Size "choice" is for a graph
// inside an answer, where the text has to stay readable much smaller.

const SIZES = {
  full: { width: 560, height: 372, left: 56, right: 536, top: 46, bottom: 322, font: 15, phone: "text-[21px] sm:text-[15px]", line: 4.5 },
  choice: { width: 400, height: 196, left: 46, right: 388, top: 34, bottom: 166, font: 16, phone: "text-[18px] sm:text-[19px]", line: 4 },
} as const;

const callout = "fill-slate-900 stroke-white font-semibold [paint-order:stroke] [stroke-linejoin:round] [stroke-width:6px]";

export default function MotionChart({
  id,
  chart,
  show = null,
  size = "full",
  label,
  decorative = false,
}: {
  /** Unique on the page. */
  id: string;
  chart: Chart;
  /** Marks the area or the tangent's gradient once a question has been answered. */
  show?: "area" | "gradient" | null;
  size?: keyof typeof SIZES;
  label?: string;
  /** The words beside it already say everything it shows. */
  decorative?: boolean;
}) {
  const s = SIZES[size];
  const { time, values, shows } = chart;
  const x = (t: number) => s.left + (t / time.max) * (s.right - s.left);
  const y = (v: number) => s.top + ((values.max - v) / (values.max - values.min)) * (s.bottom - s.top);
  const path = (points: { t: number; y: number }[]) => points.map((p) => `${x(p.t).toFixed(1)},${y(p.y).toFixed(1)}`).join(" ");
  const { name, unit } = CHART_NAMES[shows];
  const small = size === "choice";
  const tangent = tangentEnds(chart);
  const areas = show === "area" ? regions(chart) : [];
  const tick = `fill-slate-600 ${s.phone}`;

  return (
    <svg
      viewBox={`0 0 ${s.width} ${s.height}`}
      {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-labelledby": `${id}-title ${id}-desc` })}
      className={`h-auto w-full select-none ${small ? "max-w-[400px]" : "mx-auto max-w-[600px]"}`}
      letterSpacing="normal"
    >
      {!decorative && (
        <>
          <title id={`${id}-title`}>{label ?? `${name}–time graph`}</title>
          <desc id={`${id}-desc`}>{describeChart(chart)}</desc>
        </>
      )}
      <defs>
        <pattern id={`${id}-below`} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="9" height="9" className="fill-amber-50" />
          <line x1="0" y1="0" x2="0" y2="9" className="stroke-amber-400 [stroke-width:3]" />
        </pattern>
      </defs>

      {areas.map((region) => (
        <polygon
          key={region.from}
          points={path([{ t: region.from, y: 0 }, ...region.line, { t: region.to, y: 0 }])}
          className={region.area > 0 ? "fill-cyan-100" : undefined}
          fill={region.area > 0 ? undefined : `url(#${id}-below)`}
        />
      ))}

      {/* Half-step lines, so values between the numbers can be read too. */}
      <g className="stroke-slate-100 [stroke-width:1.25]">
        {!small &&
          ticks(values.min, values.max, values.step / 2).map((v) => <line key={v} x1={s.left} x2={s.right} y1={y(v)} y2={y(v)} />)}
        {!small && ticks(0, time.max, time.step).map((t) => <line key={t} x1={x(t)} x2={x(t)} y1={s.top} y2={s.bottom} />)}
      </g>
      <g className="stroke-slate-200 [stroke-width:1.5]">
        {ticks(values.min, values.max, values.step).map((v) => (
          <line key={v} x1={s.left} x2={s.right} y1={y(v)} y2={y(v)} />
        ))}
      </g>
      <line x1={s.left} x2={s.left} y1={s.top} y2={s.bottom} className="stroke-slate-400 [stroke-width:2]" />
      <line x1={s.left} x2={s.right} y1={y(0)} y2={y(0)} className="stroke-slate-500 [stroke-width:2]" />

      {ticks(values.min, values.max, values.step).map((v) => (
        <text key={v} x={s.left - 9} y={y(v) + s.font * 0.42} textAnchor="end" className={tick}>
          {formatValue(v)}
        </text>
      ))}
      {ticks(0, time.max, time.step).map((t, i) => (
        <g key={t}>
          <line x1={x(t)} x2={x(t)} y1={y(0) - 4} y2={y(0) + 4} className="stroke-slate-500 [stroke-width:1.5]" />
          {(time.max / time.step <= 8 || i % 2 === 0) && (
            <text x={x(t)} y={s.height - (small ? 8 : 20)} textAnchor="middle" className={tick}>
              {formatValue(t)}
            </text>
          )}
        </g>
      ))}
      <text x={4} y={small ? 18 : 22} className={tick}>
        <SvgUnits>{`${name} / ${unit}`}</SvgUnits>
      </text>

      {runs(chart).map((run) => (
        <polyline
          key={run[0].t}
          points={path(run)}
          strokeWidth={s.line}
          className="fill-none stroke-sky-700 [stroke-linecap:round] [stroke-linejoin:round]"
        />
      ))}

      {tangent && (
        <g>
          {show === "gradient" && (
            <>
              <polyline
                points={path([tangent[0], { t: tangent[1].t, y: tangent[0].y }, tangent[1]])}
                className="fill-none stroke-amber-600 [stroke-dasharray:3_5] [stroke-width:2.5]"
              />
              <text x={x((tangent[0].t + tangent[1].t) / 2)} y={y(tangent[0].y) + (tangent[1].y > tangent[0].y ? -12 : 28)} textAnchor="middle" className={`${callout} ${s.phone}`}>
                {formatValue(tangent[1].t - tangent[0].t)} s
              </text>
              <text x={x(tangent[1].t) - 10} y={y((tangent[0].y + tangent[1].y) / 2) + 6} textAnchor="end" className={`${callout} ${s.phone}`}>
                {formatValue(tangent[1].y - tangent[0].y, { plus: true })} {unit}
              </text>
            </>
          )}
          <polyline points={path(tangent)} className="fill-none stroke-slate-700 [stroke-dasharray:9_6] [stroke-width:2.75]" />
          {tangent.map((p) => (
            <circle key={p.t} cx={x(p.t)} cy={y(p.y)} r={5} className="fill-white stroke-slate-700 [stroke-width:2.5]" />
          ))}
          <circle cx={x(chart.tangent!.at)} cy={y(valuesAt(chart, chart.tangent!.at)[0])} r={6} className="fill-sky-700" />
        </g>
      )}
      {areas.map((region) => {
        const middle = (region.from + region.to) / 2;
        // Inside the area when it's tall enough, otherwise across the axis from it.
        const height = valuesAt(chart, middle)[0] ?? 0;
        const inside = Math.abs(y(height) - y(0)) > 56 && x(region.to) - x(region.from) > 90;
        return (
          <text key={region.from} x={x(middle)} y={inside ? y(height / 2) + 7 : y(0) + (region.area > 0 ? 30 : -14)} textAnchor="middle" className={`${callout} ${s.phone}`}>
            {formatValue(region.area, { plus: true })} m
          </text>
        );
      })}
    </svg>
  );
}

/** One or more graphs as numbers, for anyone who can't read them by eye. */
export function ChartValues({ charts, names }: { charts: readonly Chart[]; names?: readonly string[] }) {
  const { name, unit } = CHART_NAMES[charts[0].shows];
  const ends = charts.length === 1 ? tangentEnds(charts[0]) : null;
  return (
    <details className="mt-1">
      <summary className="flex min-h-11 w-fit cursor-pointer items-center text-sm font-medium text-sky-700 hover:underline">
        {charts.length > 1 ? "Show the values for each graph" : "Show the values"}
      </summary>
      <table className="mt-1 w-full max-w-sm text-sm tabular-nums text-slate-700">
        <caption className="pb-1 text-left text-slate-600">
          {charts.length > 1 ? <Units>{`${name} / ${unit}`}</Units> : <span className="sr-only">{name} at different times</span>}
        </caption>
        <thead className="text-slate-600">
          <tr>
            <th scope="col" className="py-1.5 text-left font-medium">
              Time / s
            </th>
            {charts.map((_, i) => (
              <th key={i} scope="col" className="py-1.5 pl-3 text-right font-medium">
                {names?.[i] ?? <Units>{`${name} / ${unit}`}</Units>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tableTimes(charts).map((t) => (
            <tr key={t} className="border-t border-slate-100">
              <th scope="row" className="py-1.5 text-left font-normal">
                {formatValue(t)}
              </th>
              {charts.map((chart, i) => (
                <td key={i} className="py-1.5 pl-3 text-right">
                  {valuesAt(chart, t).map((v) => formatValue(v)).join(", then ") || "–"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {ends && (
        <p className="mt-2 text-sm text-slate-600">
          The dashed tangent goes from {ends.map((p) => `(${formatValue(p.t)} s, ${formatValue(p.y)} ${unit})`).join(" to ")}.
        </p>
      )}
    </details>
  );
}
