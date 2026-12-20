import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";

let render: (text: string) => string;

beforeAll(async () => {
  process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME ??= "test";
  const { default: CardText } = await import("@/components/flashcards/CardText");
  render = (text) => renderToStaticMarkup(createElement(CardText, null, text));
});

describe("CardText", () => {
  it("renders maths and chemistry", () => {
    expect(render("$\\frac{1}{2}$")).toContain("mfrac");
    const water = render("$\\ce{H2O}$");
    expect(water).toContain("katex");
    expect(water).not.toContain("katex-error");
  });

  it("shows a one-line $$ formula as a block", () => {
    expect(render("So:\n$$x^2$$\ndone")).toContain("katex-display");
  });

  it("never renders raw HTML", () => {
    expect(render('<img src=x onerror="alert(1)"> <script>alert(1)</script>')).not.toMatch(
      /<(img|script)/,
    );
    expect(render("[x](javascript:alert(1))")).not.toContain("javascript:");
  });

  it("only shows images we host", () => {
    expect(render("![a](https://evil.test/x.png)")).not.toContain("<img");
    expect(render("![a](/flashcard_images/abc.png)")).toContain(
      "/image/upload/ralevel/flashcard_images/abc.png",
    );
  });

  it("shows a blank's hint in brackets", async () => {
    const { clozeToMarkdown } = await import("../cloze");
    expect(render(clozeToMarkdown("Water is {{c1::wet::a state}}", false))).toContain(
      ">[a state]</span>",
    );
  });

  it("styles blanks", () => {
    const html = render("Speed is [letter](#blank)");
    expect(html).toContain("letter</span>");
    expect(html).not.toContain("<a");
  });
});
