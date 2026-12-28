// The text of served revisions, kept between requests. A revision's text never
// changes, so keeping it is safe. What was not safe was reading it back out of
// the shared store after waiting for the database: another request could empty
// the store in between, and a lesson was then built with text missing.
//
// So each request takes its own copy of what it needs before it waits for
// anything, and builds only from that copy. Pure: the database read is passed in.

export type Want = { key: string };

/** The database doesn't have the text a list of revisions says it has. */
export class MissingText extends Error {}

export function createBodyCache<B>(max: number) {
  const kept = new Map<string, B>();
  return {
    size: () => kept.size,
    /**
     * The text for every one of `wanted`, as this request's own map. `fetch` is
     * asked once for those not held, and must answer with their text by key.
     * Throws if any is still missing, so nothing is ever built from a gap.
     */
    async collect<W extends Want>(wanted: readonly W[], fetch: (missing: readonly W[]) => Promise<readonly { key: string; body: B }[]>): Promise<Map<string, B>> {
      const mine = new Map<string, B>();
      const missing: W[] = [];
      // No waiting between here and the end of the loop, so nothing can change under it.
      for (const want of wanted) {
        if (kept.has(want.key)) mine.set(want.key, kept.get(want.key)!);
        else missing.push(want);
      }
      if (missing.length) {
        const rows = await fetch(missing);
        for (const { key, body } of rows) mine.set(key, body);
        // The store may have been emptied or filled by others while this waited, so it is never read again here.
        // Too full: start again from this request's own text, which is already in hand. Nothing is read twice.
        if (kept.size + rows.length > max) {
          kept.clear();
          for (const [key, body] of mine) kept.set(key, body);
        } else {
          for (const { key, body } of rows) kept.set(key, body);
        }
      }
      const gone = wanted.filter((want) => !mine.has(want.key));
      if (gone.length) throw new MissingText(`Served text is missing for ${gone.length} revision(s), such as ${gone[0].key}. The item changed while it was being read: try again.`);
      return mine;
    },
  };
}
