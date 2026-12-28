import { clearEdgePages } from "@/lib/edge-cache";
import { invalidateRedisTags } from "@/lib/redis-cache";
import { revalidateTag, unstable_cache } from "next/cache";

export function cachedQuery<T>(
  key: string[],
  fn: () => Promise<T>,
  { revalidate, tags }: { revalidate: number; tags: string[] }
): Promise<T> {
  return unstable_cache(fn, key, { revalidate, tags })();
}

/**
 * Makes the page being built be built again soon, whatever else it read. For a page put together by
 * `next build`, which may have had an empty database, and for one that found nothing to show. A page is
 * kept only as long as the shortest-lived thing it read, so this reads something that lasts ten seconds.
 */
export async function keepBriefly(): Promise<void> {
  await cachedQuery(["keep-briefly"], async () => null, { revalidate: 10, tags: [] });
}

/** Whether `next build` is running, and not the site. */
export const building = () => process.env.NEXT_PHASE === "phase-production-build";

export function revalidateDataTags(...tags: string[]) {
  for (const tag of tags) {
    revalidateTag(tag, "max");
  }
  void invalidateRedisTags(...tags);
  clearEdgePages();
}

/** Drops cached copies at once. For content that must not be seen again, such as a mistake just taken out. */
export function expireDataTags(...tags: string[]) {
  for (const tag of tags) revalidateTag(tag, { expire: 0 });
  void invalidateRedisTags(...tags);
  clearEdgePages();
}
