// Reads the notes in an Anki deck file and turns them into cards.

import type { Database, SqlJsStatic } from "sql.js";
import { MAX_FLASHCARD_IMAGE_BYTES, plainPreview } from "../../text";
import {
  buildCard,
  guessFields,
  MAX_IMPORT_CARDS,
  type FieldMap,
  type ParsedCard,
  type ParsedDeck,
} from "../cards";
import { placeholderImage } from "../images";
import { AnkiError, openArchive } from "./archive";
import { hasAnkiBlank, isImageOcclusion, splitBlanks } from "./cloze";
import { htmlToMarkdown } from "./html";
import { readProtobuf } from "./protobuf";

const MAX_IMAGES_BYTES = 250 * 1024 * 1024;
/** Separates fields in a note, and levels in a newer deck name. */
const UNIT = "\x1f";

export type AnkiNoteType = {
  id: string;
  name: string;
  fields: string[];
  /** The first note's fields as plain text, to help match them. */
  sample: string[];
  guess: FieldMap;
};
export type AnkiSummary = {
  decks: { id: string; name: string; notes: number }[];
  noteTypes: AnkiNoteType[];
};
export type AnkiImage = { bytes: Uint8Array; type: string };
export type AnkiPackage = {
  summary: AnkiSummary;
  convert: (deckIds: readonly string[], maps: Record<string, FieldMap>) => ParsedDeck[];
  image: (ref: string) => AnkiImage | undefined;
};

type Note = { type: string; deck: string; tags: string[]; fields: string[] };

function imageType(bytes: Uint8Array): string | null {
  const starts = (...head: number[]) => head.every((byte, i) => bytes[i] === byte);
  if (starts(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x47, 0x49, 0x46, 0x38)) return "image/gif";
  const webp =
    starts(0x52, 0x49, 0x46, 0x46) && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  return webp ? "image/webp" : null;
}

const rows = (db: Database, sql: string) => db.exec(sql)[0]?.values ?? [];

/**
 * Newer collections sort names with a collation only Anki has, and SQLite then
 * refuses to read even unsorted rows from some tables. This is our own copy in
 * memory, so drop the collation from its schema.
 */
function forgetCollation(db: Database) {
  db.run("PRAGMA writable_schema = ON");
  db.run("UPDATE sqlite_master SET sql = replace(sql, 'COLLATE unicase', '')");
  db.run("PRAGMA writable_schema = RESET");
}

// Ids go through TEXT because they can be larger than a JS number holds.
function readNames(db: Database) {
  const types = new Map<string, { name: string; fields: string[] }>();
  const decks = new Map<string, string>();

  if (rows(db, "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'notetypes'").length) {
    for (const [id, name] of rows(db, "SELECT CAST(id AS TEXT), name FROM notetypes")) {
      types.set(String(id), { name: String(name), fields: [] });
    }
    for (const [id, ord, name] of rows(db, "SELECT CAST(ntid AS TEXT), ord, name FROM fields")) {
      const type = types.get(String(id));
      if (type) type.fields[Number(ord)] = String(name);
    }
    for (const [id, name] of rows(db, "SELECT CAST(id AS TEXT), name FROM decks")) {
      decks.set(String(id), String(name).split(UNIT).join("::"));
    }
  } else {
    const [[models, deckJson]] = rows(db, "SELECT models, decks FROM col");
    type Model = { name: string; flds: { name: string; ord: number }[] };
    for (const [id, model] of Object.entries(JSON.parse(String(models)) as Record<string, Model>)) {
      const fields = [...model.flds].sort((a, b) => a.ord - b.ord).map((field) => field.name);
      types.set(id, { name: model.name, fields });
    }
    for (const [id, deck] of Object.entries(
      JSON.parse(String(deckJson)) as Record<string, { name: string }>,
    )) {
      decks.set(id, deck.name);
    }
  }
  return { types, decks };
}

function readNotes(db: Database): Note[] {
  // A note belongs to the deck its first card is in. Cards borrowed by a
  // filtered deck remember their own in `odid`.
  const statement = db.prepare(`
    SELECT CAST(n.mid AS TEXT), CAST(c.home AS TEXT), n.tags, n.flds
    FROM notes n
    JOIN (
      SELECT nid, CASE WHEN odid != 0 THEN odid ELSE did END AS home, MIN(ord)
      FROM cards GROUP BY nid
    ) c ON c.nid = n.id
    ORDER BY n.id`);
  const notes: Note[] = [];
  while (statement.step()) {
    const [type, deck, tags, fields] = statement.get();
    notes.push({
      type: String(type),
      deck: String(deck),
      tags: String(tags).split(/\s+/).filter(Boolean),
      fields: String(fields).split(UNIT),
    });
  }
  statement.free();
  return notes;
}

const deckTitle = (name: string) => name.split("::").join(": ").slice(0, 120).trim();

export function openAnkiPackage(data: Uint8Array, sql: SqlJsStatic): AnkiPackage {
  const archive = openArchive(data);
  let names: ReturnType<typeof readNames>;
  let notes: Note[];
  try {
    const db = new sql.Database(archive.collection);
    try {
      forgetCollation(db);
      names = readNames(db);
      notes = readNotes(db);
    } finally {
      db.close();
    }
  } catch {
    throw new AnkiError(
      "This Anki file can't be read. Try exporting it again from a recent version of Anki.",
    );
  }
  if (!notes.length) throw new AnkiError("There are no notes in this Anki file.");

  const counts = new Map<string, number>();
  const samples = new Map<string, string[]>();
  for (const note of notes) {
    counts.set(note.deck, (counts.get(note.deck) ?? 0) + 1);
    if (!samples.has(note.type)) samples.set(note.type, note.fields);
  }
  const deckName = (id: string) => names.decks.get(id) ?? "Anki deck";

  const summary: AnkiSummary = {
    decks: [...counts]
      .map(([id, count]) => ({ id, name: deckName(id), notes: count }))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })),
    noteTypes: [...samples].map(([id, sample]) => {
      const type = names.types.get(id);
      const fields = sample.map((_, index) => type?.fields[index] ?? `Field ${index + 1}`);
      const guess = guessFields(fields);
      // On a fill-in-the-blank note the second field is extra, not an answer.
      if (hasAnkiBlank(sample[guess.question ?? 0] ?? "") && guess.explanation === guess.answer) {
        guess.answer = null;
      }
      return {
        id,
        name: type?.name ?? "Notes",
        fields,
        sample: sample.map((html) => plainPreview(htmlToMarkdown(html)).slice(0, 80)),
        guess: { ...guess, tags: null },
      };
    }),
  };

  const refs = new Map<string, string>();
  const images = new Map<string, AnkiImage>();

  function convert(deckIds: readonly string[], maps: Record<string, FieldMap>): ParsedDeck[] {
    const chosen = new Set(deckIds);
    const selected = notes.filter((note) => chosen.has(note.deck));
    if (selected.length > MAX_IMPORT_CARDS) {
      throw new AnkiError(
        `Pick fewer decks. ${MAX_IMPORT_CARDS.toLocaleString("en")} cards at a time is the most.`,
      );
    }

    // First pass finds which images are needed, so only those are unpacked.
    const wanted = new Set<string>();
    const fileNames = (src: string) => {
      let decoded = src;
      try {
        decoded = decodeURIComponent(src);
      } catch {}
      return [...new Set([src, decoded])].map((name) => name.normalize("NFC"));
    };
    const fieldsOf = (note: Note) => {
      const map = maps[note.type] ?? summary.noteTypes.find((type) => type.id === note.type)!.guess;
      const pick = (index: number | null) => (index === null ? "" : (note.fields[index] ?? ""));
      return {
        question: pick(map.question),
        answer: pick(map.answer),
        hint: pick(map.hint),
        explanation: pick(map.explanation),
      };
    };
    const jobs = selected.map((note) => ({ note, fields: fieldsOf(note) }));
    for (const { fields } of jobs) {
      for (const html of Object.values(fields)) {
        if (!/<img/i.test(html)) continue;
        htmlToMarkdown(html, (src) => {
          fileNames(src).forEach((name) => wanted.add(name));
          return null;
        });
      }
    }
    const files = archive.readMedia(wanted, MAX_FLASHCARD_IMAGE_BYTES, MAX_IMAGES_BYTES);

    const byDeck = new Map<string, ParsedCard[]>(deckIds.map((id) => [id, []]));
    let total = 0;
    for (const { note, fields } of jobs) {
      const cards = byDeck.get(note.deck)!;
      if (isImageOcclusion(fields.question)) {
        cards.push({
          card: buildCard({}),
          note: "Anki's image occlusion cards can't be imported",
        });
        continue;
      }

      let problem: string | undefined;
      const image = (src: string): string | null => {
        const name = fileNames(src).find((candidate) => files.has(candidate));
        const file = name === undefined ? undefined : files.get(name);
        if (name === undefined || file === undefined) {
          problem = /^(https?:)?\/\//i.test(src)
            ? "An image from another website was left out"
            : "An image that isn't in the file was left out";
          return null;
        }
        if (file === "too-big") {
          problem = "An image over 5 MB was left out";
          return null;
        }
        const type = imageType(file);
        if (!type) {
          problem = "An image was left out. Only JPEG, PNG, WebP and GIF work";
          return null;
        }
        let ref = refs.get(name);
        if (!ref) {
          ref = placeholderImage(refs.size);
          refs.set(name, ref);
          images.set(ref, { bytes: file, type });
        }
        return ref;
      };
      const convertField = (html: string) => htmlToMarkdown(html, image);

      const rest = {
        answer: convertField(fields.answer),
        hint: convertField(fields.hint),
        explanation: convertField(fields.explanation),
      };
      for (const question of splitBlanks(fields.question)) {
        cards.push({
          card: buildCard({ question: convertField(question), ...rest }, note.tags),
          note: problem,
        });
        if (++total > MAX_IMPORT_CARDS) {
          throw new AnkiError(
            `Pick fewer decks. ${MAX_IMPORT_CARDS.toLocaleString("en")} cards at a time is the most.`,
          );
        }
      }
    }
    return deckIds
      .map((id) => ({ title: deckTitle(deckName(id)), cards: byDeck.get(id)! }))
      .filter((deck) => deck.cards.length);
  }

  return { summary, convert, image: (ref) => images.get(ref) };
}
