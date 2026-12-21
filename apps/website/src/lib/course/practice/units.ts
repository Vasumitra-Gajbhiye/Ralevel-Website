// Units a numeric answer may use. Client-safe: it says nothing about which one
// a question expects.

type Dimension = "length" | "time" | "velocity" | "acceleration";

type Unit = {
  /** As written in Cambridge papers. */
  label: string;
  /** For screen readers. */
  spoken: string;
  /** Finishes "… measures". */
  measures: string;
  dimension: Dimension;
  /** One of these in SI units. */
  si: number;
  /** Other ways to type it, without spaces and in lower case. */
  typed: readonly string[];
};

export const UNITS = {
  m: { label: "m", spoken: "metres", measures: "distance or displacement", dimension: "length", si: 1, typed: ["m"] },
  cm: { label: "cm", spoken: "centimetres", measures: "distance or displacement", dimension: "length", si: 0.01, typed: ["cm"] },
  km: { label: "km", spoken: "kilometres", measures: "distance or displacement", dimension: "length", si: 1000, typed: ["km"] },
  s: { label: "s", spoken: "seconds", measures: "time", dimension: "time", si: 1, typed: ["s"] },
  "m/s": {
    label: "m s⁻¹",
    spoken: "metres per second",
    measures: "speed or velocity",
    dimension: "velocity",
    si: 1,
    typed: ["m/s", "ms-1", "ms^-1"],
  },
  "km/h": {
    label: "km h⁻¹",
    spoken: "kilometres per hour",
    measures: "speed or velocity",
    dimension: "velocity",
    si: 1 / 3.6,
    typed: ["km/h", "kmh-1", "kmh^-1"],
  },
  "m/s2": {
    label: "m s⁻²",
    spoken: "metres per second squared",
    measures: "acceleration",
    dimension: "acceleration",
    si: 1,
    typed: ["m/s2", "m/s^2", "ms-2", "ms^-2", "m/s/s"],
  },
} as const satisfies Record<string, Unit>;

export type UnitId = keyof typeof UNITS;
export const UNIT_IDS = Object.keys(UNITS) as [UnitId, ...UnitId[]];

export const isUnitId = (value: unknown): value is UnitId => typeof value === "string" && Object.hasOwn(UNITS, value);

/** "m s⁻¹", "m/s" and "ms^-1" are the same unit. */
export function parseUnit(text: string): UnitId | null {
  const typed = text
    .replace(/[⁻−–]/g, "-")
    .replace(/¹/g, "1")
    .replace(/²/g, "2")
    .replace(/[\s{}·.]/g, "")
    .toLowerCase();
  return UNIT_IDS.find((id) => (UNITS[id].typed as readonly string[]).includes(typed)) ?? null;
}

/** The unit as maths, for replies written on the server. */
export const unitMd = (id: UnitId) => "$" + UNITS[id].label.replace(/^(.*?)( ?h| s)⁻([¹²])$/, "\\text{$1$2}^{-$3}").replace("¹", "1").replace("²", "2").replace(/^([a-z]+)$/, "\\text{$1}") + "$";
