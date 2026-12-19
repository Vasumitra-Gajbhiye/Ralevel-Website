// Text copied from Quizlet's export, or anything with two separators.
// Client-safe.

import { buildCard, type ParsedCard } from "./cards";

/** Lets someone type \t or \n as a custom separator. */
const readSeparator = (value: string) => value.replace(/\\t/g, "\t").replace(/\\n/g, "\n");

export function parsePaste(
  text: string,
  { field = "\t", card = "\n" }: { field?: string; card?: string } = {},
): ParsedCard[] {
  const fieldSeparator = readSeparator(field) || "\t";
  const cardSeparator = readSeparator(card) || "\n";
  return text
    .replace(/\r\n?/g, "\n")
    .split(cardSeparator)
    .filter((chunk) => chunk.trim())
    .map((chunk) => {
      const at = chunk.indexOf(fieldSeparator);
      return {
        card:
          at < 0
            ? buildCard({ question: chunk })
            : buildCard({
                question: chunk.slice(0, at),
                answer: chunk.slice(at + fieldSeparator.length),
              }),
      };
    });
}
