import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import GuestNote, { deckHint, SaveWorkPrompt, STAYS_HERE } from "@/components/study/GuestNote";
import { mobileMenuItems, navListItems } from "../navigation-data";

// BUG-02 in the student experience audit: a guest in a guest-only rehearsal was
// invited to sign in, and the link led to a closed page.

const extra = [{ title: "Practice", href: "/practice" }];
const asksToSignIn = (html: string) => /sign-in|sign-up|Sign in|Sign up/.test(html);

describe("the small-screen menu", () => {
  it("offers Sign up to a guest on the ordinary site", () => {
    const items = mobileMenuItems(extra, { signedIn: false, accountsClosed: false });
    expect(items.at(-1)).toEqual({ title: "Sign up", href: "/sign-up" });
    expect(items).toHaveLength(navListItems.length + 2);
  });

  it("offers no account page in a guest-only rehearsal", () => {
    const items = mobileMenuItems(extra, { signedIn: false, accountsClosed: true });
    expect(items.some((item) => /^\/sign-(in|up)/.test(item.href))).toBe(false);
    expect(items).toEqual([...navListItems, ...extra]);
  });

  it("never offers Sign up to someone signed in", () => {
    for (const accountsClosed of [true, false]) {
      expect(mobileMenuItems(extra, { signedIn: true, accountsClosed }).some((item) => item.href === "/sign-up")).toBe(false);
    }
  });
});

describe("the dashboard's account line for a guest", () => {
  const render = (practice: boolean, closed: boolean) => renderToStaticMarkup(createElement(SaveWorkPrompt, { practice, closed }));

  it("invites sign-in on the ordinary site, as before", () => {
    expect(render(true, false)).toContain('href="/sign-in?redirect_url=/dashboard"');
    expect(render(true, false)).toContain("Sign in to save future work");
    expect(render(false, false)).toContain("Sign in to track flashcard progress");
  });

  it("only says where the work is kept in a guest-only rehearsal", () => {
    for (const practice of [true, false]) {
      const html = render(practice, true);
      expect(asksToSignIn(html)).toBe(false);
      expect(html).toContain(STAYS_HERE);
      expect(html).not.toContain("<a");
    }
  });
});

describe("the empty flashcards list", () => {
  it("promises a schedule only where an account can keep one", () => {
    expect(deckHint(true, false)).toContain("due for review");
    expect(deckHint(false, false)).toContain("Sign in to save your ratings and review schedule.");
    expect(deckHint(false, true)).toBe("Bookmark a deck to keep it here.");
  });
});

describe("the note under guest work", () => {
  it("still links to sign-in on the ordinary site", () => {
    expect(renderToStaticMarkup(createElement(GuestNote, { returnTo: "/practice" }))).toContain("/sign-in?redirect_url=/practice");
  });
});
