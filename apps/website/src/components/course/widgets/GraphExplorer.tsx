"use client";

import { mapLinear, pointsToPath } from "@/components/course/figures/geometry";
import { SvgUnits } from "@/components/course/lesson/Units";
import { formatValue, formatWithUnit, parseExpression } from "@/lib/course/calc";
import {
  computeReadouts,
  effectiveYRange,
  graphInitialValues,
  graphPredictionAnswer,
  graphTableRows,
  sampleCurve,
  type GraphSettings,
} from "@/lib/course/lessons/blocks/interactive/graph-explorer";
import { displayUnit, type WidgetPrediction } from "@/lib/course/lessons/blocks/interactive/shared";
import { useId, useMemo, useState } from "react";
import {
  quietButton,
  ROLE_STYLE,
  textLink,
  UnitText,
  useDebouncedAnnouncement,
  WidgetControl,
  WidgetPredictGate,
  WidgetShell,
  WidgetValuesTable,
} from "./shared";

const WIDTH = 560;
const HEIGHT = 360;
const PLOT = { left: 56, right: 536, top: 38, bottom: 312 };

type GraphBlockProps = {
  block: {
    id?: string;
    kind: "interactive";
    widget: "graph-explorer";
    settings: GraphSettings;
    caption: string;
    predict?: WidgetPrediction;
  };
};

type OverlayMode = "area" | "gradient" | "both" | "none";

function buildTicks(min: number, max: number, step: number): number[] {
  if (!(step > 0) || !(min < max)) return [min, max];
  const out: number[] = [];
  const start = Math.ceil((min - 1e-9) / step) * step;
  for (let v = start; v <= max + 1e-9 && out.length <= 20; v += step) {
    out.push(Number(v.toPrecision(10)));
  }
  return out;
}

export default function GraphExplorer({ block }: GraphBlockProps) {
  const { settings, caption, predict } = block;
  const uid = "g" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const initial = useMemo(() => graphInitialValues(settings), [settings]);
  const [params, setParams] = useState<Record<string, number>>(initial);
  const [compare, setCompare] = useState<Record<string, number> | null>(null);
  const [chosenIndex, setChosenIndex] = useState<number | null | undefined>(predict ? undefined : null);
  const [moved, setMoved] = useState(false);

  const hasArea = Boolean(settings.readouts?.area);
  const hasGradient = Boolean(settings.readouts?.gradient);
  const defaultOverlay: OverlayMode = hasArea ? "area" : hasGradient ? "gradient" : "none";
  const [overlay, setOverlay] = useState<OverlayMode>(defaultOverlay);

  const unlocked = !predict || chosenIndex !== undefined;
  const xAxis = settings.axes.x;
  const xUnit = displayUnit(xAxis.unit);
  const yUnit = displayUnit(settings.axes.y.unit);

  const yRange = useMemo(
    () => effectiveYRange(settings, params, compare),
    [settings, params, compare],
  );

  const px = (x: number) => mapLinear(x, xAxis.min, xAxis.max, PLOT.left, PLOT.right);
  const py = (y: number) => mapLinear(y, yRange.min, yRange.max, PLOT.bottom, PLOT.top);

  const xTicks = useMemo(() => buildTicks(xAxis.min, xAxis.max, xAxis.tickStep), [xAxis.min, xAxis.max, xAxis.tickStep]);
  const yTicks = useMemo(() => buildTicks(yRange.min, yRange.max, yRange.tickStep), [yRange.min, yRange.max, yRange.tickStep]);

  const primaryCurves = useMemo(
    () =>
      settings.curves.map((curve, idx) => ({
        curve,
        role: curve.colorRole ?? (idx === 0 ? "cyan" : "indigo"),
        pts: sampleCurve(settings, curve, params, 100),
      })),
    [settings, params],
  );

  const compareCurvePts = useMemo(
    () => (compare ? sampleCurve(settings, settings.curves[0], compare, 100) : []),
    [settings, compare],
  );

  const readouts = useMemo(() => computeReadouts(settings, params, 0), [settings, params]);
  const compareReadouts = useMemo(
    () => (compare ? computeReadouts(settings, compare, 0) : null),
    [settings, compare],
  );

  const pred = useMemo(() => graphPredictionAnswer(settings), [settings]);
  const predUnit = useMemo(() => {
    if (!pred) return "";
    if (pred.target === "area" || pred.target === "totalArea") return displayUnit(settings.readouts?.area?.unit ?? "");
    if (pred.target === "gradient") return displayUnit(settings.readouts?.gradient?.unit ?? "");
    if (pred.target === "yIntercept") return yUnit;
    return xUnit;
  }, [pred, settings.readouts, xUnit, yUnit]);

  const tableRows = useMemo(
    () =>
      graphTableRows(settings, params).map((row) => [
        formatValue(row.x, { maxDecimals: 2 }),
        ...row.values.map((v) => (v === null ? "—" : formatValue(v, { maxDecimals: 2 }))),
      ]),
    [settings, params],
  );

  const liveSummary = useMemo(() => {
    const bits: string[] = [];
    if (readouts.gradient) {
      const lbl = settings.readouts?.gradient?.label ?? "Gradient";
      bits.push(`${lbl} ${formatWithUnit(readouts.gradient.value, displayUnit(settings.readouts?.gradient?.unit ?? ""))}`);
    }
    if (readouts.area) {
      const lbl = settings.readouts?.area?.label ?? "Signed area";
      const aUnit = displayUnit(settings.readouts?.area?.unit ?? "");
      bits.push(`${lbl} ${formatWithUnit(readouts.area.signed, aUnit)}`);
      if (settings.readouts?.area?.showTotal) {
        bits.push(`${settings.readouts.area.totalLabel ?? "Total area"} ${formatWithUnit(readouts.area.total, aUnit)}`);
      }
    }
    return bits.join(". ");
  }, [readouts, settings.readouts]);

  const announcement = useDebouncedAnnouncement(liveSummary || "Graph updated.", moved);

  const zeroY = yRange.min <= 0 && yRange.max >= 0 ? py(0) : PLOT.bottom;
  const zeroX = xAxis.min <= 0 && xAxis.max >= 0 ? px(0) : PLOT.left;

  const showArea = unlocked && (overlay === "area" || overlay === "both") && Boolean(readouts.area);
  const showGrad = unlocked && (overlay === "gradient" || overlay === "both") && Boolean(readouts.gradient);

  function updateParam(id: string, next: number) {
    setMoved(true);
    setParams((prev) => ({ ...prev, [id]: next }));
  }

  return (
    <WidgetShell
      label={settings.title ? `Graph explorer: ${settings.title}` : "Graph explorer"}
      title={settings.title}
      caption={caption}
      announcement={unlocked ? announcement : ""}
    >
      {predict && (
        <WidgetPredictGate
          predict={predict}
          computedAnswer={pred?.value ?? null}
          unit={predUnit}
          sigFigs={3}
          revealed={unlocked}
          chosenIndex={chosenIndex}
          onUnlock={(idx) => setChosenIndex(idx)}
        />
      )}

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-slate-700 dark:text-[#cceaf2]">
        {primaryCurves.map(({ curve, role }) => (
          <span key={curve.id} className="inline-flex items-center gap-1.5">
            <span aria-hidden className={`inline-block h-1 w-5 rounded-full ${ROLE_STYLE[role].swatch}`} />
            {compare && curve.id === settings.curves[0].id ? `B: ${curve.label}` : curve.label}
          </span>
        ))}
        {compare && (
          <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-[#9cc2d3]">
            <span aria-hidden className="inline-block w-5 border-t-2 border-dashed border-slate-500 dark:border-[#7aa5b8]" />
            A: {settings.curves[0].label} (fixed)
          </span>
        )}
      </div>

      {/* SVG Plot */}
      <figure className="min-w-0">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="img"
          aria-labelledby={`${uid}-title ${uid}-desc`}
          className="mx-auto h-auto w-full max-w-[600px] select-none"
        >
          <title id={`${uid}-title`}>{settings.title ?? "Graph explorer"}</title>
          <desc id={`${uid}-desc`}>
            {`${settings.axes.y.label} against ${settings.axes.x.label}. ${unlocked ? liveSummary : ""}`}
          </desc>
          <defs>
            <pattern id={`${uid}-below`} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="9" height="9" className="fill-[#ffd0b8]/45 dark:fill-[#87421f]/40" />
              <line x1="0" y1="0" x2="0" y2="9" className="stroke-[#e2571e]/70 [stroke-width:2.5] dark:stroke-[#ee7340]/75" />
            </pattern>
            <clipPath id={`${uid}-clip`}>
              <rect x={PLOT.left} y={PLOT.top} width={PLOT.right - PLOT.left} height={PLOT.bottom - PLOT.top} />
            </clipPath>
          </defs>

          {/* Gridlines */}
          {yTicks.map((v) => (
            <line
              key={`gy-${v}`}
              x1={PLOT.left}
              x2={PLOT.right}
              y1={py(v)}
              y2={py(v)}
              className="stroke-[#dcf1f6] [stroke-width:1.5] dark:stroke-[#143a4e]"
            />
          ))}
          {xTicks.map((v) => (
            <line
              key={`gx-${v}`}
              x1={px(v)}
              x2={px(v)}
              y1={PLOT.top}
              y2={PLOT.bottom}
              className="stroke-[#dcf1f6] [stroke-width:1] dark:stroke-[#143a4e]"
            />
          ))}

          {/* Shaded signed area regions */}
          {showArea && readouts.area && (
            <g clipPath={`url(#${uid}-clip)`}>
              {readouts.area.regions.map((region, idx) => {
                const segPts = sampleCurve(
                  settings,
                  settings.curves[0],
                  params,
                  32,
                ).filter((p) => p.x >= region.from - 1e-9 && p.x <= region.to + 1e-9);
                const startPt = { x: region.from, y: evaluateAt(settings, params, region.from) };
                const endPt = { x: region.to, y: evaluateAt(settings, params, region.to) };
                if (startPt.y === null || endPt.y === null) return null;
                const polyPts = [
                  `${px(region.from)},${zeroY}`,
                  `${px(startPt.x)},${py(startPt.y)}`,
                  ...segPts.map((p) => `${px(p.x)},${py(p.y)}`),
                  `${px(endPt.x)},${py(endPt.y)}`,
                  `${px(region.to)},${zeroY}`,
                ].join(" ");
                const midX = (region.from + region.to) / 2;
                const midY = evaluateAt(settings, params, midX) ?? 0;
                const aUnit = displayUnit(settings.readouts?.area?.unit ?? "");
                return (
                  <g key={idx}>
                    <polygon
                      points={polyPts}
                      className={region.area >= 0 ? "fill-[#a5e8f4]/70 dark:fill-[#0d5f75]/60" : undefined}
                      fill={region.area < 0 ? `url(#${uid}-below)` : undefined}
                    />
                    {Math.abs(region.area) > 1e-6 && px(region.to) - px(region.from) > 48 && (
                      <text
                        x={px(midX)}
                        y={Math.abs(py(midY) - zeroY) > 36 ? py(midY / 2) + 5 : zeroY + (region.area > 0 ? 22 : -10)}
                        textAnchor="middle"
                        className="fill-slate-900 stroke-white text-[14px] font-semibold [paint-order:stroke] [stroke-linejoin:round] [stroke-width:5px] dark:fill-[#e6f7fb] dark:stroke-[#0a2233]"
                      >
                        {formatWithUnit(region.area, aUnit, { maxDecimals: 2, plus: true })}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          )}

          {/* Main axes */}
          <line x1={zeroX} x2={zeroX} y1={PLOT.top} y2={PLOT.bottom} className="stroke-[#6b93a8] [stroke-width:2] dark:stroke-[#7aa5b8]" />
          <line x1={PLOT.left} x2={PLOT.right} y1={zeroY} y2={zeroY} className="stroke-[#6b93a8] [stroke-width:2] dark:stroke-[#7aa5b8]" />

          {/* Axis ticks & labels */}
          {yTicks.map((v) => (
            <text
              key={`yt-${v}`}
              x={PLOT.left - 10}
              y={py(v) + 5}
              textAnchor="end"
              className="fill-slate-600 text-[14px] tabular-nums dark:fill-[#9cc2d3]"
            >
              {formatValue(v, { maxDecimals: 2 })}
            </text>
          ))}
          {xTicks.map((v) => (
            <g key={`xt-${v}`}>
              <line
                x1={px(v)}
                x2={px(v)}
                y1={zeroY - 4}
                y2={zeroY + 4}
                className="stroke-[#6b93a8] [stroke-width:1.5] dark:stroke-[#7aa5b8]"
              />
              <text
                x={px(v)}
                y={PLOT.bottom + 22}
                textAnchor="middle"
                className="fill-slate-600 text-[14px] tabular-nums dark:fill-[#9cc2d3]"
              >
                {formatValue(v, { maxDecimals: 2 })}
              </text>
            </g>
          ))}
          <text x={8} y={20} className="fill-slate-700 text-[14px] font-medium dark:fill-[#cceaf2]">
            <SvgUnits>{`${settings.axes.y.label}${yUnit ? ` / ${yUnit}` : ""}`}</SvgUnits>
          </text>

          {/* Compare baseline curve */}
          {compare && compareCurvePts.length >= 2 && (
            <path
              clipPath={`url(#${uid}-clip)`}
              d={pointsToPath(compareCurvePts.map((p) => ({ x: px(p.x), y: py(p.y) })))}
              className="fill-none stroke-slate-500 [stroke-dasharray:4_6] [stroke-linecap:round] [stroke-width:3] dark:stroke-[#7aa5b8]"
            />
          )}

          {/* Primary & secondary curves */}
          {primaryCurves.map(({ curve, role, pts }) => {
            if (pts.length < 2) return null;
            return (
              <path
                key={curve.id}
                clipPath={`url(#${uid}-clip)`}
                d={pointsToPath(pts.map((p) => ({ x: px(p.x), y: py(p.y) })))}
                className={`fill-none [stroke-linecap:round] [stroke-width:3.5] ${ROLE_STYLE[role].stroke} ${
                  curve.style === "dashed" ? "[stroke-dasharray:8_6]" : ""
                }`}
              />
            );
          })}

          {/* Tangent / gradient highlight */}
          {showGrad && readouts.gradient && (() => {
            const gx = readouts.gradient.at;
            const gy = evaluateAt(settings, params, gx);
            if (gy === null) return null;
            const m = readouts.gradient.value;
            const span = (xAxis.max - xAxis.min) * 0.16;
            const x1 = Math.max(xAxis.min, gx - span);
            const x2 = Math.min(xAxis.max, gx + span);
            const y1 = gy + m * (x1 - gx);
            const y2 = gy + m * (x2 - gx);
            return (
              <g clipPath={`url(#${uid}-clip)`}>
                <polyline
                  points={`${px(x1)},${py(y1)} ${px(x2)},${py(y1)} ${px(x2)},${py(y2)}`}
                  className="fill-none stroke-[#e2571e] [stroke-dasharray:6_4] [stroke-width:2] dark:stroke-[#ee7340]"
                />
                <line
                  x1={px(x1)}
                  y1={py(y1)}
                  x2={px(x2)}
                  y2={py(y2)}
                  className="stroke-[#e2571e] [stroke-width:2.5] dark:stroke-[#ee7340]"
                />
                <circle
                  cx={px(gx)}
                  cy={py(gy)}
                  r={5.5}
                  className="fill-white stroke-[#e2571e] [stroke-width:3] dark:fill-[#0a2233] dark:stroke-[#ee7340]"
                />
              </g>
            );
          })()}

          {/* Intercept markers */}
          {settings.readouts?.intercepts && readouts.intercepts && (
            <g>
              {readouts.intercepts.yIntercept !== null && (
                <circle
                  cx={px(0)}
                  cy={py(readouts.intercepts.yIntercept)}
                  r={4.5}
                  className="fill-[#4f46e5] stroke-white [stroke-width:2] dark:fill-[#7f7bf5] dark:stroke-[#0a2233]"
                />
              )}
              {readouts.intercepts.xIntercepts.slice(0, 4).map((root) => (
                <circle
                  key={`r-${root}`}
                  cx={px(root)}
                  cy={zeroY}
                  r={4.5}
                  className="fill-[#0891b2] stroke-white [stroke-width:2] dark:fill-[#06a5c4] dark:stroke-[#0a2233]"
                />
              ))}
            </g>
          )}
        </svg>
        <figcaption className="mt-1 text-center text-sm text-slate-600 dark:text-[#9cc2d3]">
          <UnitText>{`${settings.axes.x.label}${xUnit ? ` / ${xUnit}` : ""}`}</UnitText>
        </figcaption>
      </figure>

      {/* Overlay toggle (when area and/or gradient configured) */}
      {(hasArea || hasGradient) && unlocked && (
        <fieldset>
          <legend className="sr-only">Show on the graph</legend>
          <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 text-sm font-medium dark:bg-[#103044]">
            {([
              hasArea ? { id: "area" as const, label: "Area" } : null,
              hasGradient ? { id: "gradient" as const, label: "Gradient" } : null,
              hasArea && hasGradient ? { id: "both" as const, label: "Both" } : null,
              { id: "none" as const, label: "Curve only" },
            ] as const)
              .filter((o): o is NonNullable<typeof o> => Boolean(o))
              .map((opt) => (
                <label
                  key={opt.id}
                  className={
                    "flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-lg px-3 focus-within:ring-2 focus-within:ring-sky-600 motion-safe:transition-colors " +
                    (overlay === opt.id
                      ? "bg-white text-sky-800 shadow-sm dark:bg-[#0d5f75] dark:text-[#e6f7fb]"
                      : "text-slate-600 hover:text-sky-700 dark:text-[#9cc2d3]")
                  }
                >
                  <input
                    type="radio"
                    name={`${uid}-overlay`}
                    className="sr-only"
                    checked={overlay === opt.id}
                    onChange={() => setOverlay(opt.id)}
                  />
                  {opt.label}
                </label>
              ))}
          </div>
        </fieldset>
      )}

      {/* Server-computed live readouts */}
      {unlocked && (readouts.gradient || readouts.area || readouts.intercepts) && (
        <dl className="grid grid-cols-1 gap-3 xs:grid-cols-2 sm:grid-cols-3">
          {readouts.gradient && (
            <div className="rounded-xl bg-[#ffd0b8]/35 px-3 py-2.5 dark:bg-[#87421f]/30">
              <dt className="text-xs font-medium text-[#b9430f] dark:text-[#ffab86]">
                {settings.readouts?.gradient?.label ?? "Gradient"} (at x = {formatValue(readouts.gradient.at)})
              </dt>
              <dd className="mt-0.5 text-lg font-semibold tabular-nums text-slate-900 dark:text-[#e6f7fb]">
                <UnitText>
                  {formatWithUnit(readouts.gradient.value, displayUnit(settings.readouts?.gradient?.unit ?? ""))}
                </UnitText>
              </dd>
            </div>
          )}
          {readouts.area && (
            <div className="rounded-xl bg-[#a5e8f4]/30 px-3 py-2.5 dark:bg-[#0d5f75]/35">
              <dt className="text-xs font-medium text-[#0e7490] dark:text-[#5fdcf2]">
                {settings.readouts?.area?.label ?? "Signed area"} ({formatValue(readouts.area.from)} to {formatValue(readouts.area.to)})
              </dt>
              <dd className="mt-0.5 text-lg font-semibold tabular-nums text-slate-900 dark:text-[#e6f7fb]">
                <UnitText>
                  {formatWithUnit(readouts.area.signed, displayUnit(settings.readouts?.area?.unit ?? ""))}
                </UnitText>
              </dd>
            </div>
          )}
          {readouts.area && settings.readouts?.area?.showTotal && (
            <div className="rounded-xl bg-[#d3d4ff]/40 px-3 py-2.5 dark:bg-[#3b3a94]/35">
              <dt className="text-xs font-medium text-[#4338ca] dark:text-[#b0aeff]">
                {settings.readouts.area.totalLabel ?? "Total area"}
              </dt>
              <dd className="mt-0.5 text-lg font-semibold tabular-nums text-slate-900 dark:text-[#e6f7fb]">
                <UnitText>
                  {formatWithUnit(readouts.area.total, displayUnit(settings.readouts.area.unit ?? ""))}
                </UnitText>
              </dd>
            </div>
          )}
          {readouts.intercepts && (
            <div className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-[#103044]">
              <dt className="text-xs font-medium text-slate-600 dark:text-[#9cc2d3]">Intercepts</dt>
              <dd className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900 dark:text-[#e6f7fb]">
                {readouts.intercepts.yIntercept !== null
                  ? `y: ${formatValue(readouts.intercepts.yIntercept)}`
                  : "y: —"}
                {" · "}
                {readouts.intercepts.xIntercepts.length
                  ? `x: ${readouts.intercepts.xIntercepts.slice(0, 3).map((r) => formatValue(r)).join(", ")}`
                  : "x: —"}
              </dd>
            </div>
          )}
        </dl>
      )}

      {/* Compare table when pinned */}
      {compare && compareReadouts && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 p-3 dark:border-slate-700">
          <table className="w-full min-w-[240px] text-sm tabular-nums">
            <caption className="sr-only">Comparison between Graph A and Graph B</caption>
            <thead className="text-slate-600 dark:text-[#9cc2d3]">
              <tr>
                <th scope="col" className="py-1 text-left font-medium">Readout</th>
                <th scope="col" className="py-1 pl-3 text-right font-medium">Graph A</th>
                <th scope="col" className="py-1 pl-3 text-right font-medium">Graph B</th>
              </tr>
            </thead>
            <tbody>
              {readouts.gradient && compareReadouts.gradient && (
                <tr className="border-t border-slate-100 dark:border-slate-800">
                  <th scope="row" className="py-1.5 text-left font-medium">{settings.readouts?.gradient?.label ?? "Gradient"}</th>
                  <td className="py-1.5 pl-3 text-right"><UnitText>{formatWithUnit(compareReadouts.gradient.value, displayUnit(settings.readouts?.gradient?.unit ?? ""))}</UnitText></td>
                  <td className="py-1.5 pl-3 text-right font-semibold"><UnitText>{formatWithUnit(readouts.gradient.value, displayUnit(settings.readouts?.gradient?.unit ?? ""))}</UnitText></td>
                </tr>
              )}
              {readouts.area && compareReadouts.area && (
                <tr className="border-t border-slate-100 dark:border-slate-800">
                  <th scope="row" className="py-1.5 text-left font-medium">{settings.readouts?.area?.label ?? "Signed area"}</th>
                  <td className="py-1.5 pl-3 text-right"><UnitText>{formatWithUnit(compareReadouts.area.signed, displayUnit(settings.readouts?.area?.unit ?? ""))}</UnitText></td>
                  <td className="py-1.5 pl-3 text-right font-semibold"><UnitText>{formatWithUnit(readouts.area.signed, displayUnit(settings.readouts?.area?.unit ?? ""))}</UnitText></td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Parameter controls */}
      {unlocked && settings.parameters.length > 0 && (
        <div className="space-y-4">
          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            {settings.parameters.map((p) => (
              <WidgetControl
                key={p.id}
                label={p.name}
                symbol={p.symbol}
                value={params[p.id] ?? p.start}
                min={p.min}
                max={p.max}
                step={p.step}
                unit={p.unit}
                onChange={(next) => updateParam(p.id, next)}
              />
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {settings.presets?.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className={quietButton}
                onClick={() => {
                  setMoved(true);
                  setParams((prev) => ({ ...prev, ...preset.values }));
                }}
              >
                {preset.label}
              </button>
            ))}
            <button
              type="button"
              className={quietButton}
              onClick={() => {
                setMoved(true);
                setParams(initial);
                setCompare(null);
              }}
            >
              Reset
            </button>
            {settings.allowCompare && (
              <button
                type="button"
                className={textLink}
                onClick={() => setCompare(compare ? null : { ...params })}
              >
                {compare ? "Stop comparing" : "Compare with a second graph"}
              </button>
            )}
          </div>
        </div>
      )}

      <WidgetValuesTable
        caption={`${settings.axes.y.label} values across ${settings.axes.x.label}`}
        headers={[
          `${settings.axes.x.label}${xUnit ? ` / ${xUnit}` : ""}`,
          ...settings.curves.map((c) => `${c.label}${yUnit ? ` / ${yUnit}` : ""}`),
        ]}
        rows={tableRows}
      />
    </WidgetShell>
  );
}

function evaluateAt(
  settings: GraphSettings,
  params: Readonly<Record<string, number>>,
  x: number,
): number | null {
  const c = settings.curves[0];
  if (!c) return null;
  const parsed = parseExpression(c.expression, {
    angleMode: settings.angleMode ?? "deg",
    allowVariables: true,
    allowConstants: true,
  });
  if (!parsed.ok) return null;
  const res = parsed.expr.eval({ ...params, x });
  return res.ok ? res.value : null;
}
