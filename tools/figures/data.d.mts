/** Internal bridge. Parse with figureSourceSchema before drawing. */
export function checkSourceAnswers(source: { use: "question"; parts: unknown[] }, answer: string[]): {
  errors: string[];
  notes: string[];
};
export function renderSource(source: { use: "notes" | "question"; parts: unknown[] }): {
  svg: string;
  errors: string[];
  notes: string[];
};
