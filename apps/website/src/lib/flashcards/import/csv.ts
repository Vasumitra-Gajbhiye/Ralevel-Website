// CSV and TSV files. Client-safe.

import Papa from "papaparse";
import { cardFromRow, type FieldMap, type ParsedCard } from "./cards";

/** Excel still saves CSVs as UTF-16 or Windows-1252, depending on the menu item. */
export function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

export function parseCsv(text: string): string[][] {
  return Papa.parse<string[]>(text, { skipEmptyLines: "greedy" }).data;
}

export function csvCards(
  rows: readonly string[][],
  map: FieldMap,
  hasHeader: boolean,
): ParsedCard[] {
  return rows.slice(hasHeader ? 1 : 0).map((row) => ({ card: cardFromRow(row, map) }));
}
