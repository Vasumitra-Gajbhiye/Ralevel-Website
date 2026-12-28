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
