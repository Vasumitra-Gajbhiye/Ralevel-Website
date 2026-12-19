// Opens an .apkg, which is a zip. There are three generations:
//   collection.anki2    plain SQLite, media list as JSON
//   collection.anki21   the same, newer scheduler
//   collection.anki21b  zstd SQLite, zstd protobuf media list, zstd media
// Newer files also hold a dummy collection.anki2 that only says to update
// Anki, so the newest one present wins.

import { unzipSync } from "fflate";
import { Decompress } from "fzstd";
import { readProtobuf, utf8 } from "./protobuf";

const MB = 1024 * 1024;
export const MAX_PACKAGE_BYTES = 200 * MB;
const MAX_COLLECTION_BYTES = 150 * MB;
const MAX_MEDIA_LIST_BYTES = 20 * MB;
const MAX_ENTRIES = 50_000;

/** A problem worth showing as it is. */
export class AnkiError extends Error {}

const tooBig = () =>
  new AnkiError("This file unpacks to more than we can handle here. Export fewer decks from Anki.");

function unzstd(data: Uint8Array, limit: number): Uint8Array {
  const chunks: Uint8Array[] = [];
  let size = 0;
  const stream = new Decompress((chunk) => {
    size += chunk.length;
    if (size > limit) throw tooBig();
    chunks.push(chunk.slice());
  });
  stream.push(data, true);

  const out = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}

export type Archive = {
  collection: Uint8Array;
  /** Unpacks the named media files that exist and are small enough. */
  readMedia: (
    names: ReadonlySet<string>,
    eachLimit: number,
    totalLimit: number,
  ) => Map<string, Uint8Array | "too-big">;
};

export function openArchive(data: Uint8Array): Archive {
  if (data.length > MAX_PACKAGE_BYTES) {
    throw new AnkiError(`Anki files can be ${MAX_PACKAGE_BYTES / MB} MB at most.`);
  }

  const sizes = new Map<string, number>();
  try {
    unzipSync(data, {
      filter: ({ name, originalSize }) => {
        sizes.set(name, originalSize);
        if (sizes.size > MAX_ENTRIES) throw tooBig();
        return false;
      },
    });
  } catch (error) {
    if (error instanceof AnkiError) throw error;
    throw new AnkiError("This isn't an Anki deck file. Export it from Anki as .apkg.");
  }

  const collectionName = ["collection.anki21b", "collection.anki21", "collection.anki2"].find(
    (name) => sizes.has(name),
  );
  if (!collectionName)
    throw new AnkiError("This isn't an Anki deck file. Export it from Anki as .apkg.");
  const compressed = collectionName.endsWith("b");

  const extract = (name: string, limit: number): Uint8Array => {
    if ((sizes.get(name) ?? 0) > limit) throw tooBig();
    const file = unzipSync(data, { filter: (entry) => entry.name === name })[name];
    if (!file) throw new AnkiError("This Anki file is damaged. Try exporting it again.");
    return compressed ? unzstd(file, limit) : file;
  };

  const collection = extract(collectionName, MAX_COLLECTION_BYTES);
  /** File name in Anki → name in the zip, which is a number. */
  let media: Map<string, string> | null = null;
  const readMediaList = () => {
    if (!sizes.has("media")) return new Map<string, string>();
    const list = extract("media", MAX_MEDIA_LIST_BYTES);
    if (!compressed) {
      const names = JSON.parse(utf8(list)) as Record<string, string>;
      return new Map(
        Object.entries(names).map(([zipName, name]) => [name.normalize("NFC"), zipName]),
      );
    }
    const files = readProtobuf(list).filter((field) => field.number === 1);
    return new Map(
      files.flatMap((field, index) => {
        if (!(field.value instanceof Uint8Array)) return [];
        const name = readProtobuf(field.value).find((inner) => inner.number === 1)?.value;
        return name instanceof Uint8Array
          ? [[utf8(name).normalize("NFC"), String(index)] as const]
          : [];
      }),
    );
  };

  return {
    collection,
    readMedia(names, eachLimit, totalLimit) {
      media ??= readMediaList();
      const wanted = new Map<string, string>();
      const result = new Map<string, Uint8Array | "too-big">();
      let total = 0;
      for (const name of names) {
        const zipName = media.get(name);
        const size = zipName === undefined ? undefined : sizes.get(zipName);
        if (zipName === undefined || size === undefined) continue;
        if (size > eachLimit) result.set(name, "too-big");
        else {
          total += size;
          wanted.set(zipName, name);
        }
      }
      if (total > totalLimit) throw tooBig();

      const files = unzipSync(data, {
        filter: (entry) => wanted.has(entry.name),
      });
      total = 0;
      for (const [zipName, name] of wanted) {
        let file: Uint8Array = files[zipName];
        if (compressed) {
          try {
            file = unzstd(file, eachLimit);
          } catch (error) {
            if (!(error instanceof AnkiError)) continue;
            result.set(name, "too-big");
            continue;
          }
        }
        total += file.length;
        if (total > totalLimit) throw tooBig();
        result.set(name, file);
      }
      return result;
    },
  };
}
