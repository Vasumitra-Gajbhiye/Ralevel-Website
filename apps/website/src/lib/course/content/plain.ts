// Markdown as plain words. Client-safe.

const PLAIN: [RegExp, string][] = [
  [/\$\$?([^$]+)\$\$?/g, "$1"],
  [/\\[td]?frac\{([^}]*)\}\{([^}]*)\}/g, "$1/$2 "],
  [/\^\{?\\circ\}?/g, "°"],
  [/\\(?:text|mathrm)\{([^}]*)\}/g, "$1"],
  [/\^\{?-1\}?/g, "⁻¹"],
  [/\^\{?-2\}?/g, "⁻²"],
  [/\^\{?2\}?/g, "²"],
  [/\\times/g, "×"],
  [/\\[ ,;]/g, " "],
  [/\\[a-zA-Z]+/g, " "],
  [/\[([^\]]+)\]\([^)]+\)/g, "$1"],
  [/[*_{}|\\]/g, ""],
  [/\s+/g, " "],
];
/** Markdown as one plain line, for lists and page titles. */
export function plainLine(md: string, max = 170) {
  const line = PLAIN.reduce((text, [from, to]) => text.replace(from, to), md).trim();
  return line.length > max ? `${line.slice(0, max).replace(/\s+\S*$/, "").replace(/[.,;:?]$/, "")}…` : line;
}
