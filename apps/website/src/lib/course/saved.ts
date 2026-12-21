// Lesson sections a student saved, kept on this device only. A section is
// found by its ID, so renaming a heading never loses a bookmark.

export type SavedSection = {
  /** Course key with exam years, e.g. "cambridge/physics/9702/2025-2027". */
  course: string;
  topicId: string;
  section: string;
  /** Lesson revision when saved. */
  revision: number;
  /** Titles when saved. Only shown when the current ones are not known. */
  title: string;
  lesson: string;
  at: number;
};

/** What the site has now for one lesson, for resolving saved sections. */
export type SavedLesson = {
  course: string;
  topicId: string;
  /** "2.1 Equations of motion" */
  title: string;
  subject: string;
  href: string;
  /** Section ID to its current title and address. */
  sections: Record<string, { title: string; href: string }>;
};
