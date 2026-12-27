/** Internal bridge. Parse with figureSourceSchema before drawing. */
export function renderSource(source: { use: "notes" | "question"; parts: unknown[] }): {
  svg: string;
  errors: string[];
  notes: string[];
};
