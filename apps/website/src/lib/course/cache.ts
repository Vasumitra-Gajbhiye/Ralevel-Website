// How long course pages remember what they read, and what forgets it.
//
// Two kinds of record decide what a course shows. Reviewed lessons and
// questions are read on every request, and a change to one also drops
// `course:<key>` at once (lib/course/content/store). Older topic records are
// written by scripts outside this site, which cannot reach a running server's
// memory: until staff press "Refresh student pages" a change to one is seen
// only when the copy runs out. So every read of them shares one lifetime, and
// search, the course page, a chapter and a lesson's address cannot disagree
// for longer than that. Client-safe: constants only.

/** Seconds. Was a day for the course and an hour for search, which let them disagree for 23 hours. */
export const COURSE_REVALIDATE = 3600;

/** Older topic records, glossaries and chapter guides. */
export const LEGACY_TAG = "curriculum";

export const courseTag = (key: string) => `course:${key}`;

/** Everything a course's pages remember. */
export const courseTags = (key: string) => [LEGACY_TAG, courseTag(key)];
