/** An expected failure with a status code and a message safe to show staff. */
export class ContentError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** `stale`: someone changed it first, so the page should reload. */
    readonly code?: "stale" | "problems",
    readonly problems?: string[],
  ) {
    super(message);
    this.name = "ContentError";
  }
}
