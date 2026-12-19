/** An expected failure with a status code and a message safe to show. */
export class FlashcardError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: "stale",
  ) {
    super(message);
    this.name = "FlashcardError";
  }
}
