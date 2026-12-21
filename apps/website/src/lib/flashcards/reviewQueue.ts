// Sends ratings to the server in small batches. Anything that fails stays
// queued for the next try, which is safe because the server ignores repeats.
// Client-safe.

import { MAX_REVIEWS_PER_REQUEST, type ReviewInput } from "@/lib/validation/flashcards";

export class ReviewQueue {
  private waiting: ReviewInput[] = [];
  private sending: Promise<boolean> | null = null;

  constructor(private readonly send: (reviews: ReviewInput[]) => Promise<boolean>) {}

  /** Whether any rating is still unsaved. */
  get pending() {
    return this.waiting.length > 0;
  }

  add(review: ReviewInput) {
    this.waiting.push(review);
  }

  /** Sends everything. True once nothing is left to save. */
  async flush(): Promise<boolean> {
    while (this.sending) await this.sending;
    while (this.waiting.length > 0) {
      const batch = this.waiting.slice(0, MAX_REVIEWS_PER_REQUEST);
      this.sending = this.send(batch).catch(() => false);
      const ok = await this.sending;
      this.sending = null;
      if (!ok) return false;
      this.waiting.splice(0, batch.length);
    }
    return true;
  }

  /**
   * For when the page is closing: sends at once without waiting for a request
   * already under way. Nothing leaves the queue, in case the page stays open.
   */
  flushNow() {
    for (let i = 0; i < this.waiting.length; i += MAX_REVIEWS_PER_REQUEST) {
      void this.send(this.waiting.slice(i, i + MAX_REVIEWS_PER_REQUEST)).catch(() => false);
    }
  }
}

export async function postReviews(reviews: ReviewInput[]): Promise<boolean> {
  const res = await fetch("/api/flashcards/reviews", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reviews, timeZone: browserTimeZone() }),
    // Lets the request finish after the page has closed.
    keepalive: true,
  });
  return res.ok;
}

function browserTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
}
