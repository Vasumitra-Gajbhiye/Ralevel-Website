import { cardInputSchema, type CardInput } from "@/lib/validation/flashcards";
import { describe, expect, it } from "vitest";
import { findDuplicates, questionOnly, renderProblems } from "../quality";

const basic = (question: string, answer = "An answer", extra: object = {}): CardInput =>
  cardInputSchema.parse({ type: "basic", question, answer, ...extra });
const cloze = (text: string, extra: object = {}): CardInput =>
  cardInputSchema.parse({ type: "cloze", text, ...extra });

const compare = (a: CardInput, b: CardInput) => {
  const [found] = findDuplicates([a], [{ card: b, deckId: "d1", deckTitle: "Old" }]);
  return found.same ? "same" : found.close.length ? "close" : null;
};

describe("renderProblems", () => {
  it.each([
    ["maths", basic("What is $\\frac{1}{2}mv^2$?", "Kinetic energy, $E_k$")],
    ["chemistry", basic("Name $\\ce{H2SO4}$.", "Sulfuric acid")],
    ["block maths", basic("State the equation.", "$$v = f\\lambda$$")],
    ["a literal dollar", basic("What is opportunity cost?", "The \\$5 you gave up")],
    ["a less-than sign", basic("When is x < 5 and y > 2?", "Never")],
    ["code", basic("What does `print(\"a\\n\")` do?", "Prints `<b>` or `x_{1}`")],
    ["a table", basic("Compare them.", "| a | b |\n|---|---|\n| 1 | 2 |")],
    ["blanks in and out of maths", cloze("{{c1::Speed::a scalar}} is $v = {{c1::\\frac{d}{t}}}$.")],
    ["our image", basic("Name this.\n\n![A wave](/flashcard_images/a1.png)")],
  ])("allows %s", (_name, card) => {
    expect(renderProblems(card)).toEqual([]);
  });

  it.each([
    ["broken LaTeX", basic("What is $\\frac{1}{$?"), /question: the maths can't be displayed/],
    ["an unknown command", basic("Q", "$\\notacommand{x}$"), /answer: the maths.*notacommand/],
    ["LaTeX outside maths", basic("Q", "It is \\frac{1}{2}"), /answer: "\\frac" would show as code/],
    ["\\ce outside maths", basic("Name \\ce{H2O}"), /"\\ce"/],
    ["a bare exponent", basic("Q", "10^{-3} m"), /"\^\{"/],
    ["a blank in a basic card", basic("Light is {{c1::fast}}"), /only cloze text can have blanks/i],
    ["a blank in an explanation", cloze("a {{c1::b}}", { explanation: "{{c2::x}}" }), /explanation: .*blank/],
    ["HTML", basic("Q", "H<sub>2</sub>O"), /HTML isn't allowed/],
    ["an HTML block", basic("<div>Q</div>"), /HTML isn't allowed/],
    ["a bad hint", basic("Q", "A", { hint: "\\alpha" }), /hint:/],
    ["another site's image", basic("![x](https://evil.test/a.png)"), /isn't one of ours/],
    ["an image by reference", basic("![x][1]\n\n[1]: https://evil.test/a.png"), /isn't one of ours/],
    ["an image without alt text", basic("![](/flashcard_images/a1.png)"), /no alt text/],
  ])("refuses %s", (_name, card, message) => {
    expect(renderProblems(card).join("\n")).toMatch(message);
  });
});

describe("findDuplicates", () => {
  it.each([
    ["the same question", basic("Define speed."), basic("define **speed**", "Other")],
    ["another way of asking", basic("Define frequency."), basic("What is meant by frequency?")],
    ["explain what is meant by", basic("Explain what is meant by a wave"), basic("Define the term wave")],
    ["what does it mean", basic("What does diffraction mean?"), basic("State the definition of diffraction")],
    ["a plural", basic("What are longitudinal waves?"), basic("Define longitudinal wave")],
    [
      "nearly the same question with the same long answer",
      basic("Define the frequency of a wave", "Number of oscillations per unit time"),
      basic("Define wave frequency", "The number of oscillations per unit time."),
    ],
    ["the same sentence and blank", cloze("Light is {{c1::fast}}."), cloze("Light is {{c2::fast}}")],
  ])("refuses %s", (_name, a, b) => {
    expect(compare(a, b)).toBe("same");
    expect(compare(b, a)).toBe("same");
  });

  it.each([
    ["speed and velocity", basic("Define speed"), basic("Define velocity")],
    ["g and G", basic("Define g"), basic("Define G")],
    ["two formulas", basic("Differentiate $x^2$"), basic("Differentiate $x^3$")],
    ["$a$ and $A$", basic("What is $a$?"), basic("What is $A$?")],
    ["why and how", basic("Why does diffraction occur?"), basic("How does diffraction occur?")],
    [
      "the same question about two images",
      basic("What is this? ![a](/flashcard_images/a.png)"),
      basic("What is this? ![a](/flashcard_images/b.png)"),
    ],
  ])("allows %s", (_name, a, b) => {
    expect(compare(a, b)).not.toBe("same");
  });

  it("warns, but doesn't refuse, when a card might be different", () => {
    const up = basic("What happens to the resistance of a thermistor as temperature rises?", "Falls");
    const down = basic("What happens to the resistance of a wire as temperature rises?", "Rises");
    expect(compare(up, down)).toBe("close");
    // One word differs and the short answer is the same: still a different question.
    const a = basic("What happens to pressure in a gas at constant volume when heated?", "Increases");
    const b = basic("What happens to energy in a gas at constant volume when heated?", "Increases");
    expect(compare(a, b)).toBe("close");
    // Order can matter.
    expect(
      compare(
        basic("What converts alkenes to alcohols?", "Steam"),
        basic("What converts alcohols to alkenes?", "Hot aluminium oxide"),
      ),
    ).toBe("close");
    // One sentence, two blanks.
    expect(compare(cloze("{{c1::Light}} is fast"), cloze("Light is {{c1::fast}}"))).toBe("close");
  });

  it("catches repeats within one call, and never shows an answer", () => {
    const [first, second] = findDuplicates(
      [basic("Define speed"), basic("What is meant by speed?")],
      [],
    );
    expect(first.same).toBeUndefined();
    expect(second.same).toBe("card 1 in this call");
    const old = cloze("Light moves at {{c1::SECRET}} in air");
    expect(questionOnly(old)).toBe("Light moves at ____ in air");
    const [found] = findDuplicates([old], [{ card: old, deckId: "d1", deckTitle: "Old" }]);
    expect(found.same).toBe('"Light moves at ____ in air" in "Old" (deck d1)');
  });
});
