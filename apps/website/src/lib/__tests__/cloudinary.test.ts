import { beforeAll, describe, expect, it, vi } from "vitest";

describe("cldThumb", () => {
  let cldThumb: typeof import("@/lib/cloudinary").cldThumb;
  beforeAll(async () => {
    vi.stubEnv("NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME", "demo");
    ({ cldThumb } = await import("@/lib/cloudinary"));
  });

  it("asks for three times the size it is shown at, and keeps the stored path", () => {
    expect(cldThumb("/books_thumb/physics/a book.png", 48)).toBe(
      "https://res.cloudinary.com/demo/image/upload/c_limit,w_144,h_144,q_auto,f_auto/ralevel/books_thumb/physics/a book.png",
    );
  });
});
