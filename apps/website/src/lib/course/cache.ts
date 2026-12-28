// How long course pages remember what they read, and what forgets it.
//
// Two kinds of record decide what a course shows. What reviewers approved or
// hid is remembered for five minutes, and a change made in the staff pages
// drops `course:<key>` (lib/course/content/store), which clears this server's
// copies, whole pages included, there and then. A copy held between the server
// and a student, such as Cloudflare's, runs out by itself. Older topic records are
// written by scripts outside this site, which cannot reach a running server's
// memory: until staff press "Refresh student pages" a change to one is seen
// only when the copy runs out. So every read of them shares one lifetime, and
// search, the course page, a chapter and a lesson's address cannot disagree
// for longer than that. Client-safe: constants only.

/** Seconds. Was a day for the course and an hour for search, which let them disagree for 23 hours. */
export const COURSE_REVALIDATE = 3600;

/**
 * Seconds. Which lessons and questions are approved or hidden. It is also how long a page showing them is kept,
 * because a page lasts as long as the shortest-lived thing it read. The owner accepts a few minutes here, and
 * a copy outside the server adds its own, so don't raise it.
 */
export const REVIEWED_REVALIDATE = 300;

/** Older topic records, glossaries and chapter guides. */
export const LEGACY_TAG = "curriculum";

export const courseTag = (key: string) => `course:${key}`;

/** Everything a course's pages remember. */
export const courseTags = (key: string) => [LEGACY_TAG, courseTag(key)];
