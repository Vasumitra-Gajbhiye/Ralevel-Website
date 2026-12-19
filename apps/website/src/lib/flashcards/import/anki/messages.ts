import type { FieldMap, ParsedDeck } from "../cards";
import type { AnkiImage, AnkiSummary } from "./package";

export type AnkiCalls = {
  open: { input: { file: File }; output: AnkiSummary };
  convert: {
    input: { deckIds: string[]; maps: Record<string, FieldMap> };
    output: ParsedDeck[];
  };
  image: { input: { ref: string }; output: AnkiImage };
};
export type AnkiRequest = {
  [K in keyof AnkiCalls]: { id: number; call: K; input: AnkiCalls[K]["input"] };
}[keyof AnkiCalls];
export type AnkiResponse = { id: number; output: unknown } | { id: number; error: string };
