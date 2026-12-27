// Client-safe. These are marking groups: moments and energy use different
// notation even though they have the same dimensions in SI.
type Dimension =
  | "length" | "time" | "velocity" | "acceleration" | "force" | "mass" | "energy"
  | "power" | "pressure" | "moment" | "momentum" | "volume" | "density" | "frequency"
  | "angle" | "voltage" | "current" | "resistance" | "charge" | "ratio";

function unit(label: string, spoken: string, measures: string, dimension: Dimension, si = 1, ...aliases: string[]) {
  return { label, spoken, measures, dimension, si, typed: [label, ...aliases] };
}

export const UNITS = {
  m: unit("m", "metres", "distance or displacement", "length"),
  cm: unit("cm", "centimetres", "distance or displacement", "length", 0.01),
  km: unit("km", "kilometres", "distance or displacement", "length", 1000),
  mm: unit("mm", "millimetres", "length", "length", 1e-3),
  "μm": unit("μm", "micrometres", "length", "length", 1e-6, "um", "µm"),
  nm: unit("nm", "nanometres", "length", "length", 1e-9),
  s: unit("s", "seconds", "time", "time"),
  "m/s": unit("m s⁻¹", "metres per second", "speed or velocity", "velocity", 1, "m/s", "ms^-1"),
  "km/h": unit("km h⁻¹", "kilometres per hour", "speed or velocity", "velocity", 1 / 3.6, "km/h", "kmh^-1"),
  "m/s2": unit("m s⁻²", "metres per second squared", "acceleration", "acceleration", 1, "m/s2", "m/s^2", "ms^-2", "m/s/s"),
  N: unit("N", "newtons", "force", "force"),
  kg: unit("kg", "kilograms", "mass", "mass"),
  g: unit("g", "grams", "mass", "mass", 1e-3),
  J: unit("J", "joules", "energy or work", "energy"),
  kJ: unit("kJ", "kilojoules", "energy or work", "energy", 1000),
  W: unit("W", "watts", "power", "power"),
  kW: unit("kW", "kilowatts", "power", "power", 1000),
  Pa: unit("Pa", "pascals", "pressure or stress", "pressure"),
  kPa: unit("kPa", "kilopascals", "pressure or stress", "pressure", 1000),
  "N m": unit("N m", "newton metres", "moment of a force", "moment"),
  "kg m/s": unit("kg m s⁻¹", "kilogram metres per second", "momentum", "momentum", 1, "kg m/s", "kg m s^-1"),
  "N s": unit("N s", "newton seconds", "impulse", "momentum"),
  m3: unit("m³", "cubic metres", "volume", "volume", 1, "m^3"),
  "kg/m3": unit("kg m⁻³", "kilograms per cubic metre", "density", "density", 1, "kg/m3", "kg/m^3", "kg m^-3"),
  Hz: unit("Hz", "hertz", "frequency", "frequency"),
  rad: unit("rad", "radians", "angle", "angle"),
  "°": unit("°", "degrees", "angle", "angle", Math.PI / 180, "deg", "degrees"),
  V: unit("V", "volts", "potential difference", "voltage"),
  mV: unit("mV", "millivolts", "potential difference", "voltage", 1e-3),
  A: unit("A", "amperes", "current", "current"),
  mA: unit("mA", "milliamperes", "current", "current", 1e-3),
  "Ω": unit("Ω", "ohms", "resistance", "resistance", 1, "ohm", "ohms"),
  "kΩ": unit("kΩ", "kilohms", "resistance", "resistance", 1000, "kohm", "kohms"),
  C: unit("C", "coulombs", "charge", "charge"),
  "%": unit("%", "per cent", "a proportion", "ratio", 0.01),
  unitless: unit("No unit", "no unit", "a ratio", "ratio", 1, "unitless"),
};

export type UnitId = keyof typeof UNITS;
export const UNIT_IDS = Object.keys(UNITS) as [UnitId, ...UnitId[]];
export const isUnitId = (value: unknown): value is UnitId => typeof value === "string" && Object.hasOwn(UNITS, value);

const normalise = (text: string) => text.normalize("NFKC").replace(/[−–]/g, "-").replace(/[\s{}·.]/g, "");
const symbols = new Map(UNIT_IDS.flatMap((id) => UNITS[id].typed.map((alias) => [normalise(alias), id] as const)));

/** Respect SI case first (Nm and nm differ). Keep accepting capitals in the original kinematics units. */
export function parseUnit(text: string): UnitId | null {
  const symbol = normalise(text);
  return symbols.get(symbol) ?? (/^(?:cm|km|m|s|m\/s(?:\^?2|\/s)?|ms\^?-[12]|km\/h|kmh\^?-1|k?ohms?)$/i.test(symbol)
    ? symbols.get(symbol.toLowerCase()) ?? null : null);
}

export const correctUnitCase = (typed: string) => symbols.has(normalise(typed));

/** The unit as maths, for replies written on the server. */
export function unitMd(id: UnitId): string {
  const label = UNITS[id].label;
  if (id === "μm") return "$\\mu\\text{m}$";
  if (id === "Ω") return "$\\Omega$";
  if (id === "kΩ") return "$\\text{k}\\Omega$";
  if (id === "%") return "$\\%$";
  if (id === "°") return "$^\\circ$";
  const [, base, power] = /^(.*?)(⁻?[¹²³])?$/.exec(label)!;
  return `$\\text{${base}}${power ? `^{${normalise(power)}}` : ""}$`;
}
