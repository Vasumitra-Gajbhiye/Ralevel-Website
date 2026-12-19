"use client";

import { CARD_FIELDS, type CardField, type FieldMap } from "@/lib/flashcards/import/cards";
import { Field, Select } from "../fields";

const LABELS: Record<CardField, string> = {
  question: "Question",
  answer: "Answer",
  hint: "Hint",
  explanation: "Explanation",
  tags: "Tags",
};

/** Chooses which column fills each part of a card. */
export default function FieldMapper({
  columns,
  map,
  onChange,
  tags = false,
}: {
  columns: { name: string; example: string }[];
  map: FieldMap;
  onChange: (map: FieldMap) => void;
  tags?: boolean;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {CARD_FIELDS.filter((field) => tags || field !== "tags").map((field) => {
        const index = map[field];
        return (
          <Field key={field} label={LABELS[field]}>
            <Select
              value={index ?? ""}
              onChange={(e) =>
                onChange({
                  ...map,
                  [field]: e.target.value === "" ? null : Number(e.target.value),
                })
              }
            >
              <option value="">{field === "question" ? "Choose" : "None"}</option>
              {columns.map((column, i) => (
                <option key={i} value={i}>
                  {column.name}
                </option>
              ))}
            </Select>
            {index !== null && columns[index]?.example && (
              <span className="block truncate text-xs text-slate-400">
                {columns[index].example}
              </span>
            )}
          </Field>
        );
      })}
    </div>
  );
}
