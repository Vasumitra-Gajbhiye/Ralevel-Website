"use client";

import { Busy } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage } from "@/lib/flashcards/client";
import { aiPrompt, parseAiReply } from "@/lib/flashcards/import/ai";
import type { AnkiReader } from "@/lib/flashcards/import/anki/client";
import type { AnkiSummary } from "@/lib/flashcards/import/anki/package";
import {
  guessFields,
  looksLikeHeader,
  type FieldMap,
  type ParsedDeck,
} from "@/lib/flashcards/import/cards";
import { csvCards, decodeText, parseCsv } from "@/lib/flashcards/import/csv";
import { parsePaste } from "@/lib/flashcards/import/paste";
import { cn } from "@/lib/utils";
import type { DeckSource } from "@/lib/validation/flashcards";
import { Copy } from "lucide-react";
import { useState, type ReactNode, type RefObject } from "react";
import { toast } from "sonner";
import { Field, Select, SubjectSelect } from "../fields";
import FieldMapper from "./FieldMapper";
import type { Subject } from "./ImportDialog";

type OnParsed = (decks: ParsedDeck[], source: DeckSource) => void;

const SOURCES = [
  { value: "paste", label: "Quizlet" },
  { value: "csv", label: "CSV" },
  { value: "ai", label: "AI" },
  { value: "anki", label: "Anki" },
] as const;

const MAX_TEXT_FILE_BYTES = 20 * 1024 * 1024;

export default function SourceStep({
  onParsed,
  anki,
  ...aiProps
}: {
  onParsed: OnParsed;
  anki: RefObject<AnkiReader | null>;
} & Omit<Parameters<typeof AiPanel>[0], "onParsed">) {
  const [source, setSource] = useState<(typeof SOURCES)[number]["value"]>("paste");

  return (
    <div className="space-y-4">
      <div
        role="group"
        aria-label="Source"
        className="flex rounded-lg bg-slate-200/60 p-0.5 text-sm font-medium"
      >
        {SOURCES.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            aria-pressed={source === value}
            onClick={() => setSource(value)}
            className={cn(
              "flex-1 rounded-md px-3 py-1",
              source === value ? "bg-white text-slate-900 shadow-sm" : "text-slate-500",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div hidden={source !== "paste"}>
        <PastePanel onParsed={onParsed} />
      </div>
      <div hidden={source !== "csv"}>
        <CsvPanel onParsed={onParsed} />
      </div>
      <div hidden={source !== "ai"}>
        <AiPanel onParsed={onParsed} {...aiProps} />
      </div>
      <div hidden={source !== "anki"}>
        <AnkiPanel onParsed={onParsed} reader={anki} />
      </div>
    </div>
  );
}

function NextButton({
  disabled,
  busy,
  onClick,
}: {
  disabled: boolean;
  busy?: boolean;
  onClick: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
      <p className="min-w-0 flex-1 basis-60 text-xs text-slate-500">
        Only import decks we&apos;re allowed to republish: our own, or ones whose author or licence
        says so.
      </p>
      <Button
        type="button"
        onClick={onClick}
        disabled={disabled || busy}
        className="bg-blue-600 text-white hover:bg-blue-700"
      >
        {busy ? <Busy>Reading…</Busy> : "Check cards"}
      </Button>
    </div>
  );
}

const Panel = ({ children }: { children: ReactNode }) => (
  <div className="space-y-4">{children}</div>
);

const Help = ({ children }: { children: ReactNode }) => (
  <p className="text-sm text-slate-500">{children}</p>
);

function FileInput({
  accept,
  label,
  onFile,
}: {
  accept: string;
  label: string;
  onFile: (file: File) => void;
}) {
  return (
    <input
      type="file"
      accept={accept}
      aria-label={label}
      onChange={(e) => {
        const file = e.target.files?.[0];
        if (file) onFile(file);
      }}
      className="block w-full cursor-pointer rounded-lg border border-dashed border-slate-300 p-3 text-sm text-slate-600 file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-slate-700"
    />
  );
}

const fileTitle = (name: string) =>
  name
    .replace(/\.[^.]+$/, "")
    .replace(/_+/g, " ")
    .slice(0, 120);

/* ---------------------------------- Paste --------------------------------- */

const FIELD_SEPARATORS = [
  { value: "\t", label: "Tab" },
  { value: ",", label: "Comma" },
  { value: " - ", label: "Dash" },
];
const CARD_SEPARATORS = [
  { value: "\n", label: "New line" },
  { value: ";", label: "Semicolon" },
  { value: "\n\n", label: "Blank line" },
];

function SeparatorField({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  const [custom, setCustom] = useState(false);
  return (
    <Field label={label}>
      <Select
        value={custom ? "custom" : value}
        onChange={(e) => {
          const isCustom = e.target.value === "custom";
          setCustom(isCustom);
          onChange(isCustom ? "" : e.target.value);
        }}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
        <option value="custom">Custom</option>
      </Select>
      {custom && (
        <Input
          aria-label={`${label}, custom`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="For example || or \n\n"
        />
      )}
    </Field>
  );
}

function PastePanel({ onParsed }: { onParsed: OnParsed }) {
  const [text, setText] = useState("");
  const [field, setField] = useState("\t");
  const [card, setCard] = useState("\n");

  return (
    <Panel>
      <Help>In Quizlet, open the set&apos;s ⋯ menu, choose Export, and copy the text here.</Help>
      <Textarea
        aria-label="Exported text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={8}
        placeholder={"mole\tAmount of substance\nion\tA charged particle"}
        className="font-mono text-sm"
      />
      <details className="text-sm">
        <summary className="cursor-pointer font-medium text-slate-600">Separators</summary>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <SeparatorField
            label="Between question and answer"
            options={FIELD_SEPARATORS}
            value={field}
            onChange={setField}
          />
          <SeparatorField
            label="Between cards"
            options={CARD_SEPARATORS}
            value={card}
            onChange={setCard}
          />
        </div>
      </details>
      <NextButton
        disabled={!text.trim() || !field || !card}
        onClick={() =>
          onParsed([{ title: "", cards: parsePaste(text, { field, card }) }], "import")
        }
      />
    </Panel>
  );
}

/* ----------------------------------- CSV ---------------------------------- */

function CsvPanel({ onParsed }: { onParsed: OnParsed }) {
  const [file, setFile] = useState<{ title: string; rows: string[][] } | null>(null);
  const [hasHeader, setHasHeader] = useState(false);
  const [map, setMap] = useState<FieldMap | null>(null);

  async function read(next: File) {
    setFile(null);
    if (next.size > MAX_TEXT_FILE_BYTES) return void toast.error("Text files can be 20 MB at most");
    const rows = parseCsv(decodeText(new Uint8Array(await next.arrayBuffer())));
    if (!rows.length) return void toast.error("That file is empty");
    setFile({ title: fileTitle(next.name), rows });
    setHasHeader(looksLikeHeader(rows[0]));
    setMap(guessFields(rows[0]));
  }

  const example = file?.rows[hasHeader ? 1 : 0] ?? [];
  const columns = Array.from(
    {
      length: file ? Math.max(...file.rows.slice(0, 20).map((row) => row.length)) : 0,
    },
    (_, index) => ({
      name: (hasHeader && file?.rows[0][index]?.trim()) || `Column ${index + 1}`,
      example: example[index] ?? "",
    }),
  );

  return (
    <Panel>
      <Help>A spreadsheet saved as CSV or TSV, with one card per row.</Help>
      <FileInput
        accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values"
        label="CSV or TSV file"
        onFile={read}
      />
      {file && map && (
        <>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={hasHeader}
              onChange={(e) => setHasHeader(e.target.checked)}
              className="h-4 w-4 accent-blue-600"
            />
            The first row is column names
          </label>
          <FieldMapper columns={columns} map={map} onChange={setMap} tags />
        </>
      )}
      <NextButton
        disabled={!file || map?.question == null}
        onClick={() =>
          file &&
          map &&
          onParsed([{ title: file.title, cards: csvCards(file.rows, map, hasHeader) }], "import")
        }
      />
    </Panel>
  );
}

/* ----------------------------------- AI ----------------------------------- */

function AiPanel({
  subjects,
  lockSubject,
  subject,
  onSubject,
  topic,
  onTopic,
  onParsed,
}: {
  subjects: Subject[];
  lockSubject: boolean;
  subject: string;
  onSubject: (slug: string) => void;
  topic: string;
  onTopic: (topic: string) => void;
  onParsed: OnParsed;
}) {
  const [count, setCount] = useState("20");
  const [reply, setReply] = useState("");

  async function copy() {
    const prompt = aiPrompt({
      subject: subjects.find((s) => s.slug === subject)?.name ?? "",
      topic: topic.trim(),
      count: Math.min(100, Math.max(1, Number.parseInt(count, 10) || 20)),
    });
    try {
      await navigator.clipboard.writeText(prompt);
      toast.success("Prompt copied. Paste it into any AI chat.");
    } catch {
      toast.error("Your browser blocked copying");
    }
  }

  return (
    <Panel>
      <div className="grid gap-4 sm:grid-cols-[1fr_1fr_6rem]">
        <Field label="Subject">
          <SubjectSelect
            subjects={subjects}
            value={subject}
            onChange={onSubject}
            disabled={lockSubject}
          />
        </Field>
        <Field label="Topic">
          <Input
            value={topic}
            onChange={(e) => onTopic(e.target.value)}
            maxLength={80}
            placeholder="Waves"
          />
        </Field>
        <Field label="Cards">
          <Input
            type="number"
            min={1}
            max={100}
            value={count}
            onChange={(e) => setCount(e.target.value)}
          />
        </Field>
      </div>
      <Button type="button" variant="outline" onClick={copy} disabled={!subject}>
        <Copy /> Copy prompt
      </Button>
      <Field label="The AI's reply">
        <Textarea
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          rows={7}
          placeholder="Paste the whole reply here"
          className="font-mono text-sm"
        />
      </Field>
      <Help>AI gets facts wrong. Check every answer before you submit the deck.</Help>
      <NextButton
        disabled={!reply.trim()}
        onClick={() => {
          try {
            onParsed(parseAiReply(reply), "ai");
          } catch (error) {
            toast.error(errorMessage(error));
          }
        }}
      />
    </Panel>
  );
}

/* ---------------------------------- Anki ---------------------------------- */

function AnkiPanel({
  onParsed,
  reader,
}: {
  onParsed: OnParsed;
  reader: RefObject<AnkiReader | null>;
}) {
  const [summary, setSummary] = useState<AnkiSummary | null>(null);
  const [deckIds, setDeckIds] = useState<string[]>([]);
  const [maps, setMaps] = useState<Record<string, FieldMap>>({});
  const [busy, setBusy] = useState(false);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    try {
      await work();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  const read = (file: File) =>
    run(async () => {
      setSummary(null);
      reader.current?.close();
      // The Anki code and its libraries only load here.
      const { AnkiReader } = await import("@/lib/flashcards/import/anki/client");
      reader.current = new AnkiReader();
      const next = await reader.current.open(file);
      setSummary(next);
      setDeckIds(next.decks.map((deck) => deck.id));
      setMaps(Object.fromEntries(next.noteTypes.map((type) => [type.id, type.guess])));
    });

  const toggle = (id: string) =>
    setDeckIds((current) =>
      current.includes(id) ? current.filter((d) => d !== id) : [...current, id],
    );
  const all = summary !== null && deckIds.length === summary.decks.length;

  return (
    <Panel>
      <Help>
        In Anki, choose File → Export, pick “Anki Deck Package (.apkg)”, and include media. The file
        is opened in your browser. Only the cards and images you import are sent.
      </Help>
      <FileInput accept=".apkg" label="Anki deck file" onFile={read} />
      {summary && (
        <>
          <fieldset className="space-y-2">
            <div className="flex items-center justify-between">
              <legend className="text-sm font-medium text-slate-700">Decks</legend>
              {summary.decks.length > 1 && (
                <button
                  type="button"
                  onClick={() => setDeckIds(all ? [] : summary.decks.map((deck) => deck.id))}
                  className="text-sm text-blue-600 hover:underline"
                >
                  {all ? "Clear all" : "Choose all"}
                </button>
              )}
            </div>
            <div className="max-h-52 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
              {summary.decks.map((deck) => (
                <label key={deck.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                  <input
                    type="checkbox"
                    checked={deckIds.includes(deck.id)}
                    onChange={() => toggle(deck.id)}
                    className="h-4 w-4 shrink-0 accent-blue-600"
                  />
                  <span className="min-w-0 flex-1 truncate">
                    {deck.name.split("::").join(" › ")}
                  </span>
                  <span className="text-slate-400">
                    {deck.notes} {deck.notes === 1 ? "note" : "notes"}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <details className="text-sm">
            <summary className="cursor-pointer font-medium text-slate-600">Match fields</summary>
            <div className="mt-3 space-y-5">
              {summary.noteTypes.map((type) => (
                <div key={type.id} className="space-y-2">
                  <p className="text-slate-500">{type.name}</p>
                  <FieldMapper
                    columns={type.fields.map((name, index) => ({
                      name,
                      example: type.sample[index],
                    }))}
                    map={maps[type.id]}
                    onChange={(map) => setMaps((current) => ({ ...current, [type.id]: map }))}
                  />
                </div>
              ))}
            </div>
          </details>
        </>
      )}
      <NextButton
        disabled={!summary || deckIds.length === 0}
        busy={busy}
        onClick={() =>
          run(async () => {
            if (!reader.current || !summary) return;
            // In the order shown, not the order ticked.
            const ids = summary.decks.map((deck) => deck.id).filter((id) => deckIds.includes(id));
            onParsed(await reader.current.convert({ deckIds: ids, maps }), "import");
          })
        }
      />
    </Panel>
  );
}
