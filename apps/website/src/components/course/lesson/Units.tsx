import type { ReactNode } from "react";

// The site font draws ⁻¹ too small to read, so powers in units are set as
// real superscripts.

const POWER = /⁻([¹²])/;
const digit = (power: string) => (power === "¹" ? "−1" : "−2");

function split(text: string, render: (power: string, key: number) => ReactNode) {
  // A number and its whole unit stay on one line.
  const joined = text.replace(/(\d) (m|s)\b/g, "$1\u00a0$2").replace(/m s⁻/g, "m\u00a0s⁻");
  return joined.split(POWER).map((part, i) => (i % 2 ? render(digit(part), i) : part));
}

/** Text that may contain m s⁻¹ or m s⁻². */
export const Units = ({ children }: { children: string }) => (
  <>
    {split(children, (power, key) => (
      <sup key={key} className="text-[0.72em] leading-none">
        {power}
      </sup>
    ))}
  </>
);

/** The same inside an SVG text element. */
export const SvgUnits = ({ children }: { children: string }) => (
  <>
    {split(children, (power, key) => (
      <tspan key={key} dy="-0.45em" className="[font-size:0.72em]">
        {power}
      </tspan>
    ))}
  </>
);
