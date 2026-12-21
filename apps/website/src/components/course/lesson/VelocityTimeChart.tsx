import type { MotionGraph } from "@/lib/course/lessons/types";
import { formatValue, motion, T_MAX, V_MAX, velocityAt } from "@/lib/course/motion-graph";
import type { PointerEvent, Ref } from "react";
import { SvgUnits } from "./Units";

// The drawing only. It has no state, so worked examples render it on the
// server and the explorer redraws it as values change. The axes never change,
// so two graphs can be compared by eye.

const WIDTH = 560;
const HEIGHT = 372;
const PLOT = { left: 48, right: 532, top: 44, bottom: 332 };

const x = (t: number) => PLOT.left + (t / T_MAX) * (PLOT.right - PLOT.left);
const y = (v: number) => PLOT.top + ((V_MAX - v) / (2 * V_MAX)) * (PLOT.bottom - PLOT.top);

/** The nearest whole velocity to a point in the drawing's own units. */
export const velocityFromY = (py: number) =>
  Math.max(-V_MAX, Math.min(V_MAX, Math.round(V_MAX - ((py - PLOT.top) / (PLOT.bottom - PLOT.top)) * 2 * V_MAX)));

export type Shown = "area" | "gradient" | null;

const points = (pairs: [number, number][]) => pairs.map(([t, v]) => `${x(t)},${y(v)}`).join(" ");
const range = (from: number, to: number, step: number) =>
  Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);

const tick = "fill-slate-600 text-[21px] sm:text-[15px]";
const callout =
  "fill-slate-900 stroke-white text-[23px] font-semibold [paint-order:stroke] [stroke-linejoin:round] [stroke-width:6px] sm:text-[17px]";

function Areas({ graph, id }: { graph: MotionGraph; id: string }) {
  const { duration } = graph;
  const { zeroAt } = motion(graph);
  const regions: [number, number][] = zeroAt === null ? [[0, duration]] : [[0, zeroAt], [zeroAt, duration]];
  return regions.map(([from, to]) => {
    const [a, b] = [velocityAt(graph, from), velocityAt(graph, to)];
    const area = ((a + b) / 2) * (to - from);
    if (!area) return null;
    // The label sits at the region's centroid, or across the axis if it won't fit.
    const [p, q] = [Math.abs(a), Math.abs(b)];
    const middle = from + ((to - from) / 3) * ((p + 2 * q) / (p + q));
    const height = velocityAt(graph, middle);
    const fits = Math.abs(y(height) - y(0)) > 44 && x(to) - x(from) > 90;
    const labelY = fits ? y(height / 2) + 7 : y(0) + (area > 0 ? 30 : -14);
    return (
      <g key={from}>
        <polygon
          points={points([[from, 0], [from, a], [to, b], [to, 0]])}
          className={area > 0 ? "fill-cyan-100" : undefined}
          fill={area > 0 ? undefined : `url(#${id}-below)`}
        />
        <text x={x(middle)} y={labelY} textAnchor="middle" className={callout}>
          {formatValue(area, { plus: true })} m
        </text>
      </g>
    );
  });
}

function Gradient({ graph }: { graph: MotionGraph }) {
  const { start, end, duration } = graph;
  const change = end - start;
  if (change === 0) {
    return (
      <text x={x(duration / 2)} y={y(start) + (start > 5 ? 32 : -14)} textAnchor="middle" className={callout}>
        No change
      </text>
    );
  }
  const roomRight = duration <= 4;
  return (
    <g>
      <polyline
        points={points([[0, start], [duration, start], [duration, end]])}
        className="fill-none stroke-amber-600 [stroke-dasharray:7_5] [stroke-width:2.5]"
      />
      <text x={x(duration / 2)} y={y(start) + (change < 0 ? -11 : 27)} textAnchor="middle" className={callout}>
        {duration} s
      </text>
      <text
        x={x(duration) + (roomRight ? 11 : -11)}
        y={y((start + end) / 2) + 6}
        textAnchor={roomRight ? "start" : "end"}
        className={callout}
      >
        <SvgUnits>{`${formatValue(change, { plus: true })} m s⁻¹`}</SvgUnits>
      </text>
    </g>
  );
}

export default function VelocityTimeChart({
  id,
  graph,
  compare,
  show = null,
  label,
  description,
  svgRef,
  onGrab,
}: {
  /** Unique on the page. */
  id: string;
  graph: MotionGraph;
  /** A second line, drawn dashed. */
  compare?: MotionGraph | null;
  show?: Shown;
  label: string;
  description: string;
  svgRef?: Ref<SVGSVGElement>;
  /** Makes both ends of the line draggable. Never the only way to change them. */
  onGrab?: (end: "start" | "end", event: PointerEvent) => void;
}) {
  const { start, end, duration } = graph;
  const labelsClash = !!compare && Math.abs(compare.end - end) < 2 && compare.duration === duration;
  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-labelledby={`${id}-title ${id}-desc`}
      className="mx-auto h-auto w-full max-w-[600px] select-none"
    >
      <title id={`${id}-title`}>{label}</title>
      <desc id={`${id}-desc`}>{description}</desc>
      <defs>
        <pattern id={`${id}-below`} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="9" height="9" className="fill-amber-50" />
          <line x1="0" y1="0" x2="0" y2="9" className="stroke-amber-400 [stroke-width:3]" />
        </pattern>
      </defs>

      {range(-V_MAX, V_MAX, 2).map((v) => (
        <line
          key={v}
          x1={PLOT.left}
          x2={PLOT.right}
          y1={y(v)}
          y2={y(v)}
          className="stroke-slate-100 [stroke-width:1.5]"
        />
      ))}
      {show === "area" && <Areas graph={graph} id={id} />}
      <line
        x1={PLOT.left}
        x2={PLOT.left}
        y1={PLOT.top}
        y2={PLOT.bottom}
        className="stroke-slate-300 [stroke-width:1.5]"
      />
      <line x1={PLOT.left} x2={PLOT.right} y1={y(0)} y2={y(0)} className="stroke-slate-500 [stroke-width:2]" />

      {range(-V_MAX, V_MAX, 4).map((v) => (
        <text key={v} x={PLOT.left - 9} y={y(v) + 6} textAnchor="end" className={tick}>
          {formatValue(v)}
        </text>
      ))}
      {range(0, T_MAX, 1).map((t) => (
        <g key={t}>
          <line x1={x(t)} x2={x(t)} y1={y(0) - 4} y2={y(0) + 4} className="stroke-slate-500 [stroke-width:1.5]" />
          <text x={x(t)} y={HEIGHT - 12} textAnchor="middle" className={tick}>
            {t}
          </text>
        </g>
      ))}
      <text x={4} y={20} className={tick}>
        <SvgUnits>Velocity / m s⁻¹</SvgUnits>
      </text>

      {compare && (
        <line
          x1={x(0)}
          y1={y(compare.start)}
          x2={x(compare.duration)}
          y2={y(compare.end)}
          className="stroke-slate-500 [stroke-dasharray:3_7] [stroke-linecap:round] [stroke-width:4]"
        />
      )}
      {show === "gradient" && <Gradient graph={graph} />}
      <line
        x1={x(0)}
        y1={y(start)}
        x2={x(duration)}
        y2={y(end)}
        className="stroke-sky-700 [stroke-linecap:round] [stroke-width:4.5]"
      />
      {compare && (
        <>
          <text x={x(compare.duration) - 6} y={y(compare.end) + (labelsClash ? 30 : -14)} textAnchor="end" className={callout}>
            A
          </text>
          <text x={x(duration) - 6} y={y(end) - 14} textAnchor="end" className={callout}>
            B
          </text>
        </>
      )}
      {(["start", "end"] as const).map((which) => {
        const [cx, cy] = which === "start" ? [x(0), y(start)] : [x(duration), y(end)];
        return (
          <g key={which}>
            <circle cx={cx} cy={cy} r={onGrab ? 9 : 6} className="fill-white stroke-sky-700 [stroke-width:4]" />
            {onGrab && (
              <circle
                cx={cx}
                cy={cy}
                r={26}
                className="cursor-ns-resize touch-none fill-transparent"
                onPointerDown={(event) => onGrab(which, event)}
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}
