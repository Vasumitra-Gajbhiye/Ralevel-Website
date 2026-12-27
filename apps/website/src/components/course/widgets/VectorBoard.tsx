"use client";

import { mapLinear } from "@/components/course/figures/geometry";
import { SvgUnits } from "@/components/course/lesson/Units";
import { formatValue, formatWithUnit } from "@/lib/course/calc";
import { displayUnit, type WidgetPrediction } from "@/lib/course/lessons/blocks/interactive/shared";
import {
  normalizeAngle,
  resolveOntoAxes,
  toVectorXY,
  vectorAngleDeg,
  vectorMagnitude,
  vectorPredictionAnswer,
  vectorResultant,
  type VectorSettings,
  type VectorXY,
} from "@/lib/course/lessons/blocks/interactive/vector-board";
import { type PointerEvent as ReactPointerEvent, useId, useMemo, useRef, useState } from "react";
import {
  quietButton,
  ROLE_HEX,
  ROLE_STYLE,
  UnitText,
  useDebouncedAnnouncement,
  WidgetControl,
  WidgetPredictGate,
  WidgetShell,
  WidgetValuesTable,
} from "./shared";

const SIZE = 420;
const PAD = 46;
const DEG = Math.PI / 180;

type VectorBlockProps = {
  block: {
    id?: string;
    kind: "interactive";
    widget: "vector-board";
    settings: VectorSettings;
    caption: string;
    predict?: WidgetPrediction;
  };
};

function buildTicks(max: number, step: number): number[] {
  const out: number[] = [];
  for (let v = -Math.floor(max / step) * step; v <= max + 1e-9; v += step) {
    out.push(Number(v.toPrecision(10)));
  }
  return out;
}

export default function VectorBoard({ block }: VectorBlockProps) {
  const { settings, caption, predict } = block;
  const uid = "v" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const svgRef = useRef<SVGSVGElement>(null);

  const initial = useMemo(() => settings.vectors.map((v, i) => toVectorXY(v, i)), [settings.vectors]);
  const [vectors, setVectors] = useState<VectorXY[]>(initial);
  const [chosenIndex, setChosenIndex] = useState<number | null | undefined>(predict ? undefined : null);
  const [moved, setMoved] = useState(false);

  const unlocked = !predict || chosenIndex !== undefined;
  const maxMag = settings.scale.maxMagnitude;
  const unit = displayUnit(settings.scale.unit);
  const tickStep = settings.scale.tickStep ?? Math.max(1, Math.round(maxMag / 5));
  const axisAngle = settings.axisAngleDeg ?? 0;
  const xLabel = settings.axisLabels?.x ?? "x";
  const yLabel = settings.axisLabels?.y ?? "y";

  const px = (x: number) => mapLinear(x, -maxMag, maxMag, PAD, SIZE - PAD);
  const py = (y: number) => mapLinear(y, -maxMag, maxMag, SIZE - PAD, PAD);
  const unpx = (cx: number) => mapLinear(cx, PAD, SIZE - PAD, -maxMag, maxMag);
  const unpy = (cy: number) => mapLinear(cy, SIZE - PAD, PAD, -maxMag, maxMag);

  const ticks = useMemo(() => buildTicks(maxMag, tickStep), [maxMag, tickStep]);
  const resultant = useMemo(() => vectorResultant(vectors), [vectors]);
  const pred = useMemo(() => vectorPredictionAnswer(settings), [settings]);

  const predUnit = pred?.target === "resultant-angle" ? "°" : unit;
  const liveMessage =
    settings.task === "add"
      ? `Resultant is ${formatWithUnit(resultant.magnitude, unit)} at ${formatValue(resultant.angleDeg, { maxDecimals: 1 })} degrees.`
      : (() => {
          const p = resolveOntoAxes(vectors[0], axisAngle);
          return `${vectors[0].label}: ${xLabel} ${formatWithUnit(p.parallel, unit)}, ${yLabel} ${formatWithUnit(p.perpendicular, unit)}.`;
        })();
  const announcement = useDebouncedAnnouncement(liveMessage, moved);

  function clampComp(n: number): number {
    return Math.min(maxMag, Math.max(-maxMag, Math.round(n * 2) / 2));
  }

  function updateVectorXY(idx: number, x: number, y: number) {
    setMoved(true);
    setVectors((prev) => prev.map((v, i) => (i === idx ? { ...v, x, y } : v)));
  }

  function updateVectorPolar(idx: number, magnitude: number, angleDeg: number) {
    const rad = normalizeAngle(angleDeg) * DEG;
    const x = Number((magnitude * Math.cos(rad)).toPrecision(10));
    const y = Number((magnitude * Math.sin(rad)).toPrecision(10));
    updateVectorXY(idx, Math.abs(x) < 1e-10 ? 0 : x, Math.abs(y) < 1e-10 ? 0 : y);
  }

  function handleGrab(idx: number, originX: number, originY: number, event: ReactPointerEvent) {
    if (!unlocked) return;
    event.preventDefault();
    const target = event.currentTarget;
    target.setPointerCapture(event.pointerId);

    const move = (e: Event) => {
      const ctm = svgRef.current?.getScreenCTM();
      if (!ctm) return;
      const { clientX, clientY } = e as PointerEvent;
      const pt = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
      const nextX = clampComp(unpx(pt.x) - originX);
      const nextY = clampComp(unpy(pt.y) - originY);
      updateVectorXY(idx, nextX, nextY);
    };
    const stop = () => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", stop);
      target.removeEventListener("pointercancel", stop);
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", stop);
    target.addEventListener("pointercancel", stop);
  }

  // Tip-to-tail origins for "add", or origin (0,0) for "resolve".
  const placed = useMemo(() => {
    let cx = 0;
    let cy = 0;
    return vectors.map((v) => {
      const origin = settings.task === "add" ? { x: cx, y: cy } : { x: 0, y: 0 };
      const tip = { x: origin.x + v.x, y: origin.y + v.y };
      if (settings.task === "add") {
        cx = tip.x;
        cy = tip.y;
      }
      return { v, origin, tip };
    });
  }, [vectors, settings.task]);

  const primaryProj = resolveOntoAxes(vectors[0], axisAngle);
  const axisRad = axisAngle * DEG;
  const parTip = {
    x: primaryProj.parallel * Math.cos(axisRad),
    y: primaryProj.parallel * Math.sin(axisRad),
  };

  return (
    <WidgetShell
      label={settings.title ? `Vector board: ${settings.title}` : "Vector board"}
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

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start">
        {/* SVG Board */}
        <figure className="min-w-0">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            role="img"
            aria-labelledby={`${uid}-title ${uid}-desc`}
            className="mx-auto h-auto w-full max-w-[420px] select-none touch-none"
          >
            <title id={`${uid}-title`}>{settings.title ?? "Vector board"}</title>
            <desc id={`${uid}-desc`}>{unlocked ? liveMessage : vectors.map((v) => v.label).join(", ")}</desc>
            <defs>
              {(["cyan", "indigo", "coral"] as const).map((role) => (
                <marker
                  key={role}
                  id={`${uid}-head-${role}`}
                  viewBox="0 0 10 10"
                  refX="8.5"
                  refY="5"
                  markerWidth="6.5"
                  markerHeight="6.5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill={ROLE_HEX(role).fill} />
                </marker>
              ))}
            </defs>

            {/* Gridlines */}
            {ticks.map((v) => (
              <g key={v}>
                <line x1={px(v)} x2={px(v)} y1={PAD} y2={SIZE - PAD} className="stroke-[#dcf1f6] [stroke-width:1] dark:stroke-[#143a4e]" />
                <line x1={PAD} x2={SIZE - PAD} y1={py(v)} y2={py(v)} className="stroke-[#dcf1f6] [stroke-width:1] dark:stroke-[#143a4e]" />
              </g>
            ))}

            {/* Reference axes */}
            <line x1={PAD} x2={SIZE - PAD} y1={py(0)} y2={py(0)} className="stroke-[#6b93a8] [stroke-width:1.5] dark:stroke-[#7aa5b8]" />
            <line x1={px(0)} x2={px(0)} y1={PAD} y2={SIZE - PAD} className="stroke-[#6b93a8] [stroke-width:1.5] dark:stroke-[#7aa5b8]" />

            {/* Rotated resolution axes when axisAngleDeg != 0 */}
            {settings.task === "resolve" && axisAngle !== 0 && (() => {
              const c = Math.cos(axisRad) * maxMag;
              const s = Math.sin(axisRad) * maxMag;
              return (
                <g className="stroke-slate-500 [stroke-dasharray:5_5] [stroke-width:1.5] dark:stroke-[#9cc2d3]">
                  <line x1={px(-c)} y1={py(-s)} x2={px(c)} y2={py(s)} />
                  <line x1={px(s)} y1={py(-c)} x2={px(-s)} y2={py(c)} />
                </g>
              );
            })()}

            {/* Ticks labels (edges only for legibility) */}
            {ticks
              .filter((v) => v !== 0 && (Math.abs(v) === maxMag || Math.abs(v) % (tickStep * 2) === 0 || ticks.length <= 7))
              .map((v) => (
                <g key={`tl-${v}`} className="fill-slate-600 text-[12px] tabular-nums dark:fill-[#9cc2d3]">
                  <text x={px(v)} y={py(0) + 16} textAnchor="middle">{formatValue(v)}</text>
                  <text x={px(0) - 8} y={py(v) + 4} textAnchor="end">{formatValue(v)}</text>
                </g>
              ))}

            {/* Resolution components */}
            {unlocked && settings.task === "resolve" && vectors[0] && (
              <g>
                {/* Dashed projection guide from tip to parallel axis */}
                <line
                  x1={px(parTip.x)}
                  y1={py(parTip.y)}
                  x2={px(vectors[0].x)}
                  y2={py(vectors[0].y)}
                  className="stroke-[#6b93a8] [stroke-dasharray:4_4] [stroke-width:1.5] dark:stroke-[#7aa5b8]"
                />
                {/* Parallel component arrow */}
                {Math.abs(primaryProj.parallel) > 0.01 && (
                  <line
                    x1={px(0)}
                    y1={py(0)}
                    x2={px(parTip.x)}
                    y2={py(parTip.y)}
                    markerEnd={`url(#${uid}-head-cyan)`}
                    className={`${ROLE_STYLE.cyan.stroke} [stroke-width:3]`}
                  />
                )}
                {/* Perpendicular component arrow */}
                {Math.abs(primaryProj.perpendicular) > 0.01 && (
                  <line
                    x1={px(parTip.x)}
                    y1={py(parTip.y)}
                    x2={px(vectors[0].x)}
                    y2={py(vectors[0].y)}
                    markerEnd={`url(#${uid}-head-indigo)`}
                    className={`${ROLE_STYLE.indigo.stroke} [stroke-width:3]`}
                  />
                )}
              </g>
            )}

            {/* Resultant arrow for add mode */}
            {unlocked && settings.task === "add" && resultant.magnitude > 0.01 && (
              <g>
                <line
                  x1={px(0)}
                  y1={py(0)}
                  x2={px(resultant.x)}
                  y2={py(resultant.y)}
                  markerEnd={`url(#${uid}-head-indigo)`}
                  className={`${ROLE_STYLE.indigo.stroke} [stroke-dasharray:8_5] [stroke-width:3.5]`}
                />
                <text
                  x={px(resultant.x / 2) - 10}
                  y={py(resultant.y / 2) - 8}
                  textAnchor="end"
                  className="fill-[#4338ca] stroke-white text-[15px] font-bold [paint-order:stroke] [stroke-width:5px] dark:fill-[#b0aeff] dark:stroke-[#0a2233]"
                >
                  R
                </text>
              </g>
            )}

            {/* Placed vectors + draggable arrow heads */}
            {placed.map(({ v, origin, tip }, i) => {
              const midX = px((origin.x + tip.x) / 2);
              const midY = py((origin.y + tip.y) / 2);
              return (
                <g key={v.id}>
                  <line
                    x1={px(origin.x)}
                    y1={py(origin.y)}
                    x2={px(tip.x)}
                    y2={py(tip.y)}
                    markerEnd={`url(#${uid}-head-${v.colorRole})`}
                    className={`${ROLE_STYLE[v.colorRole].stroke} [stroke-width:3.5]`}
                  />
                  <text
                    x={midX + 8}
                    y={midY - 8}
                    className={`fill-slate-900 stroke-white text-[14px] font-semibold [paint-order:stroke] [stroke-width:5px] dark:fill-[#e6f7fb] dark:stroke-[#0a2233]`}
                  >
                    <SvgUnits>{v.label}</SvgUnits>
                  </text>
                </g>
              );
            })}

            {/* Drag handles go last, so the next arrow's line never covers one. */}
            {unlocked && placed.map(({ v, origin, tip }, i) => (
              <g key={v.id}>
                <circle
                  cx={px(tip.x)}
                  cy={py(tip.y)}
                  r={6}
                  className={`fill-white ${ROLE_STYLE[v.colorRole].stroke} [stroke-width:2.5] dark:fill-[#0a2233]`}
                />
                <circle
                  cx={px(tip.x)}
                  cy={py(tip.y)}
                  r={24}
                  className="cursor-grab fill-transparent active:cursor-grabbing"
                  onPointerDown={(e) => handleGrab(i, origin.x, origin.y, e)}
                />
              </g>
            ))}

            <circle cx={px(0)} cy={py(0)} r={4} className="fill-slate-900 dark:fill-[#e6f7fb]" />
          </svg>
          <figcaption className="mt-1 text-center text-xs text-slate-600 dark:text-[#9cc2d3]">
            Scale: ±{maxMag} {unit}{unlocked ? " · Drag any arrowhead or use the sliders." : ""}
          </figcaption>
        </figure>

        {/* Live readouts */}
        <div className="min-w-0 space-y-3">
          {!unlocked ? null : settings.task === "add" ? (
            <div className="rounded-xl border border-[#4f46e5]/25 bg-[#d3d4ff]/30 px-4 py-3 dark:border-[#7f7bf5]/40 dark:bg-[#3b3a94]/30">
              <p className="text-xs font-medium text-[#4338ca] dark:text-[#b0aeff]">Resultant (R)</p>
              <p className="mt-0.5 text-xl font-semibold tabular-nums text-slate-900 dark:text-[#e6f7fb]">
                <UnitText>{formatWithUnit(resultant.magnitude, unit, { sigFigs: 3 })}</UnitText>
                <span className="ml-2 text-sm font-normal text-slate-600 dark:text-[#cceaf2]">
                  at {formatValue(resultant.angleDeg, { maxDecimals: 1 })}°
                </span>
              </p>
              <p className="mt-1 text-xs tabular-nums text-slate-700 dark:text-[#cceaf2]">
                {xLabel}: {formatWithUnit(resultant.x, unit)} · {yLabel}: {formatWithUnit(resultant.y, unit)}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="rounded-xl bg-[#a5e8f4]/30 px-4 py-2.5 dark:bg-[#0d5f75]/35">
                <p className="text-xs font-medium text-[#0e7490] dark:text-[#5fdcf2]">{xLabel}</p>
                <p className="text-lg font-semibold tabular-nums text-slate-900 dark:text-[#e6f7fb]">
                  <UnitText>{formatWithUnit(primaryProj.parallel, unit, { sigFigs: 3 })}</UnitText>
                </p>
              </div>
              <div className="rounded-xl bg-[#d3d4ff]/35 px-4 py-2.5 dark:bg-[#3b3a94]/35">
                <p className="text-xs font-medium text-[#4338ca] dark:text-[#b0aeff]">{yLabel}</p>
                <p className="text-lg font-semibold tabular-nums text-slate-900 dark:text-[#e6f7fb]">
                  <UnitText>{formatWithUnit(primaryProj.perpendicular, unit, { sigFigs: 3 })}</UnitText>
                </p>
              </div>
            </div>
          )}

          {/* Keyboard-equivalent sliders */}
          {unlocked && (
            <div className="space-y-4">
              {vectors.map((v, i) => (
                <div key={v.id} className="space-y-2 rounded-xl border border-slate-100 p-3 dark:border-slate-800">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-[#e6f7fb]">
                    <span aria-hidden className={`size-2.5 rounded-full ${ROLE_STYLE[v.colorRole].swatch}`} />
                    {v.label}
                  </div>
                  <WidgetControl
                    label={`${v.label} magnitude`}
                    value={Math.min(maxMag, vectorMagnitude(v))}
                    min={0.5}
                    max={maxMag}
                    step={0.5}
                    unit={settings.scale.unit}
                    onChange={(mag) => updateVectorPolar(i, mag, vectorAngleDeg(v))}
                  />
                  <WidgetControl
                    label={`${v.label} angle`}
                    value={vectorAngleDeg(v)}
                    min={0}
                    max={355}
                    step={5}
                    unit="°"
                    onChange={(deg) => updateVectorPolar(i, Math.max(0.5, vectorMagnitude(v)), deg)}
                  />
                </div>
              ))}
              <button
                type="button"
                className={quietButton}
                onClick={() => {
                  setMoved(true);
                  setVectors(initial);
                }}
              >
                Reset
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Values table */}
      {unlocked && (
        <WidgetValuesTable
          caption="Vector magnitudes, angles, and components"
          headers={["Vector", `Mag / ${unit || "1"}`, "Angle / °", `${xLabel} / ${unit || "1"}`, `${yLabel} / ${unit || "1"}`]}
          rows={[
            ...vectors.map((v) => {
              const p = resolveOntoAxes(v, axisAngle);
              return [
                v.label,
                formatValue(vectorMagnitude(v)),
                formatValue(vectorAngleDeg(v), { maxDecimals: 1 }),
                formatValue(p.parallel),
                formatValue(p.perpendicular),
              ];
            }),
            ...(settings.task === "add"
              ? (() => {
                  const rp = resolveOntoAxes(resultant, axisAngle);
                  return [[
                    "Resultant R",
                    formatValue(resultant.magnitude),
                    formatValue(resultant.angleDeg, { maxDecimals: 1 }),
                    formatValue(rp.parallel),
                    formatValue(rp.perpendicular),
                  ]];
                })()
              : []),
          ]}
        />
      )}
    </WidgetShell>
  );
}
