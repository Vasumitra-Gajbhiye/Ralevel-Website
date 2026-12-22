/**
 * DOES NOT WORK. Kept so that nobody writes it again, and so that anyone who
 * runs it is told plainly instead of being left to think a cache was dropped.
 *
 * It was meant to invalidate Next.js data cache tags from the command line.
 * Next only allows that inside the running server, so the call below is
 * refused here and nothing is invalidated: not the page cache, and not the
 * shared cache, which is only reached after that call. Found in Phase 7.5.6b
 * and confirmed by the independent audit of Phase 7.5.
 *
 * What works instead: for Physics course pages, "Refresh student pages now" on
 * the course review page. For every other tag there is no working command yet.
 * That is the owner's decision 17 in docs/plans/physics-phase-7-5-progress.md.
 *
 * Usage:
 *   npx tsx scripts/invalidate-cache.ts blogs
 *   npx tsx scripts/invalidate-cache.ts resources certs
 */
import "dotenv/config";
import { revalidateDataTags } from "../src/lib/data-cache";

async function main() {
  const tags = process.argv.slice(2);
  if (tags.length === 0) {
    console.error("Usage: npx tsx scripts/invalidate-cache.ts <tag> [tag...]");
    console.error(
      "Tags: blogs, resources, resources-legacy, certs, curriculum",
    );
    process.exit(1);
  }

  try {
    revalidateDataTags(...tags);
  } catch (error) {
    console.error(`Nothing was invalidated. This script cannot work: a cache tag can only be dropped from inside the running site.`);
    console.error(`For Physics course pages, use "Refresh student pages now" on the course review page. Other tags have no working command.`);
    console.error(`(${error instanceof Error ? error.message.split("\n")[0] : String(error)})`);
    process.exit(1);
  }
  // Reached only if a later version of Next allows the call. Even then this process cannot know the running site saw it.
  console.log(`Asked to invalidate: ${tags.join(", ")}. Check the site itself: this script cannot confirm it.`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
