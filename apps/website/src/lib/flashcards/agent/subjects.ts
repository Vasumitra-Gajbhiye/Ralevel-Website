import { FlashcardError } from "../errors";
import { listSubjects } from "../service";

/** An empty result for a misspelt subject would read as "nothing there yet". */
export async function requireSubject(slug: string): Promise<void> {
  if (!(await listSubjects()).some((subject) => subject.slug === slug)) {
    throw new FlashcardError(
      400,
      `There's no subject "${slug}". Use a slug from list_subjects.`,
    );
  }
}
