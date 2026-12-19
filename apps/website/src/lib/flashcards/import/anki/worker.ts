// Runs everything Anki off the main thread. The page ends it if it takes too
// long, so a file made to unpack forever can't freeze the tab.

import initSqlJs from "sql.js";
import { AnkiError, MAX_PACKAGE_BYTES } from "./archive";
import type { AnkiRequest, AnkiResponse } from "./messages";
import { openAnkiPackage, type AnkiPackage } from "./package";

const reply = (message: AnkiResponse) => self.postMessage(message);
let current: AnkiPackage | null = null;

async function handle(request: AnkiRequest): Promise<unknown> {
  if (request.call === "open") {
    const { file } = request.input;
    if (file.size > MAX_PACKAGE_BYTES) {
      throw new AnkiError(`Anki files can be ${MAX_PACKAGE_BYTES / 1024 / 1024} MB at most.`);
    }
    // Bundled with the site, so it's served from our own address.
    const wasm = new URL("sql.js/dist/sql-wasm-browser.wasm", import.meta.url).href;
    const sql = await initSqlJs({ locateFile: () => wasm });
    current = openAnkiPackage(new Uint8Array(await file.arrayBuffer()), sql);
    return current.summary;
  }
  if (!current) throw new AnkiError("Choose the file again.");
  if (request.call === "convert") return current.convert(request.input.deckIds, request.input.maps);
  const image = current.image(request.input.ref);
  if (!image) throw new AnkiError("The image is missing from the file");
  return image;
}

self.onmessage = async ({ data }: MessageEvent<AnkiRequest>) => {
  try {
    reply({ id: data.id, output: await handle(data) });
  } catch (error) {
    if (!(error instanceof AnkiError)) console.error("Anki import:", error);
    reply({
      id: data.id,
      error: error instanceof AnkiError ? error.message : "This Anki file couldn't be read.",
    });
  }
};
