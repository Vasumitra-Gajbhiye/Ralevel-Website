import { cachedQuery } from "@/lib/data-cache";

/**
 * For a public list that is never really empty. An empty answer, such as the one a build gets from an
 * empty database, is asked for again each time instead of being believed until the copy runs out.
 */
export async function cachedList<T>(
  key: string[],
  fn: () => Promise<T[]>,
  options: { revalidate: number; tags: string[] }
): Promise<T[]> {
  const rows = await cachedQuery(key, fn, options);
  return rows.length ? rows : fn();
}
