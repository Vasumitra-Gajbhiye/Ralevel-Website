// The page's side of the Anki worker.

import type { AnkiCalls, AnkiResponse } from "./messages";
import type { AnkiSummary } from "./package";

const TIMEOUT_MS = 60_000;

export class AnkiReader {
  private worker = new Worker(new URL("./worker.ts", import.meta.url));
  private nextId = 0;
  private closed = false;
  private waiting = new Map<
    number,
    { resolve: (value: never) => void; reject: (error: Error) => void }
  >();

  constructor() {
    this.worker.onmessage = ({ data }: MessageEvent<AnkiResponse>) => {
      const call = this.waiting.get(data.id);
      this.waiting.delete(data.id);
      if ("error" in data) call?.reject(new Error(data.error));
      else call?.resolve(data.output as never);
    };
    this.worker.onerror = () => this.close("This Anki file couldn't be read.");
  }

  private call<K extends keyof AnkiCalls>(call: K, input: AnkiCalls[K]["input"]) {
    return new Promise<AnkiCalls[K]["output"]>((resolve, reject) => {
      if (this.closed) return reject(new Error("Choose the Anki file again."));
      const id = this.nextId++;
      const timer = setTimeout(
        () => this.close("This file took too long to read. Export fewer decks from Anki."),
        TIMEOUT_MS,
      );
      const settle =
        <T>(done: (value: T) => void) =>
        (value: T) => {
          clearTimeout(timer);
          done(value);
        };
      this.waiting.set(id, {
        resolve: settle(resolve),
        reject: settle(reject),
      });
      this.worker.postMessage({ id, call, input });
    });
  }

  open(file: File): Promise<AnkiSummary> {
    return this.call("open", { file });
  }

  convert(input: AnkiCalls["convert"]["input"]) {
    return this.call("convert", input);
  }

  async image(ref: string): Promise<File> {
    const { bytes, type } = await this.call("image", { ref });
    return new File([bytes as Uint8Array<ArrayBuffer>], `image.${type.split("/")[1]}`, { type });
  }

  close(reason = "The import was closed.") {
    this.closed = true;
    this.worker.terminate();
    for (const { reject } of this.waiting.values()) reject(new Error(reason));
    this.waiting.clear();
  }
}
