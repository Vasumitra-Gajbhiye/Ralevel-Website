"use client";

import { formatValue } from "@/lib/course/motion-graph";
import { PiMinusBold, PiPlusBold } from "react-icons/pi";
import { useId } from "react";
import { Units } from "./Units";

const step =
  "grid size-11 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-700 hover:border-sky-300 hover:bg-sky-50 aria-disabled:opacity-40";

/** A labelled value that works by slider, arrow keys or plain taps. */
export default function MotionControl({
  label,
  value,
  min,
  max,
  unit,
  spokenUnit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  spokenUnit: string;
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <label htmlFor={id} className="font-medium text-slate-700">
          {label}
        </label>
        <span aria-hidden className="font-semibold tabular-nums text-slate-900">
          <Units>{`${formatValue(value)} ${unit}`}</Units>
        </span>
      </div>
      <div className="mt-1 flex items-center gap-2">
        <button
          type="button"
          className={step}
          aria-label={`Decrease ${label.toLowerCase()}`}
          aria-disabled={value <= min}
          onClick={() => value > min && onChange(value - 1)}
        >
          <PiMinusBold size={16} aria-hidden />
        </button>
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={1}
          value={value}
          aria-valuetext={`${formatValue(value)} ${spokenUnit}`}
          onChange={(event) => onChange(Number(event.target.value))}
          className="h-11 w-full min-w-0 cursor-pointer accent-sky-700"
        />
        <button
          type="button"
          className={step}
          aria-label={`Increase ${label.toLowerCase()}`}
          aria-disabled={value >= max}
          onClick={() => value < max && onChange(value + 1)}
        >
          <PiPlusBold size={16} aria-hidden />
        </button>
      </div>
    </div>
  );
}
