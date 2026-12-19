// The .apkg fixtures were exported with Anki's own library (26.11), one with
// "Support older Anki versions" on and one without.

import { readFileSync } from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import initSqlJs, { type SqlJsStatic } from "sql.js";
import { beforeAll, describe, expect, it } from "vitest";
import { splitBlanks } from "../anki/cloze";
import { htmlToMarkdown } from "../anki/html";
import { openAnkiPackage } from "../anki/package";
import { checkCards } from "../cards";
import { placeholderImage } from "../images";

// In Node since 22.15, but not in our version of its types.
const { zstdCompressSync } = zlib as unknown as {
  zstdCompressSync: (data: Uint8Array) => Buffer;
};

const fixture = (name: string) =>
  new Uint8Array(readFileSync(path.join(__dirname, "fixtures", name)));

describe("htmlToMarkdown", () => {
  const cases: [string, string, string][] = [
    [
      "formatting and lines",
      "<div>A <b>bold </b>word</div><div><i>next</i></div>",
      "A **bold** word\n*next*",
    ],
    ["a blank line", "<div>a</div><div><br></div><div>b</div>c<br><div>d</div>", "a\n\nb\nc\nd"],
    ["line breaks", "one<br>two&nbsp;three", "one\ntwo three"],
    ["MathJax", "\\(\\frac{a}{b} &lt; 1\\)<br>\\[x^2<br>+1\\]", "$\\frac{a}{b} < 1$\n$$x^2 +1$$"],
    ["older LaTeX tags", "[latex]$x$[/latex] and [$]y[/$]", "$x$ and $y$"],
    ["simple indices", "H<sub>2</sub>SO<sub>4</sub>, Ca<sup>2+</sup>", "H₂SO₄, Ca²⁺"],
    ["other indices", "E<sub>cell</sub>", "E$_{\\text{cell}}$"],
    ["lists", "<ul><li>a</li><li>b<ul><li>c</li></ul></li></ul>", "- a\n- b\n  - c"],
    [
      "tables",
      "<table><tr><th>a</th><th>b</th></tr><tr><td>1|2</td><td>3</td></tr></table>",
      "| a | b |\n| --- | --- |\n| 1\\|2 | 3 |",
    ],
    [
      "characters Markdown would eat",
      "5 * 3 costs $4, a_b, *x*, &lt;b&gt;",
      "5 * 3 costs \\$4, a_b, \\*x\\*, \\<b>",
    ],
    ["a negative number isn't a bullet", "- 3<br>&gt; 5", "\\- 3\n\\> 5"],
    ["sound and scripts", "cat[sound:cat.mp3]<script>alert(1)</script>", "cat"],
    [
      "links",
      '<a href="https://a.test/x">here</a> <a href="javascript:x">no</a>',
      "[here](https://a.test/x) no",
    ],
    ["blanks", "{{c1::<b>x</b>::a hint}}", "{{c1::**x**::a hint}}"],
  ];
  it.each(cases)("%s", (_name, html, markdown) => {
    expect(htmlToMarkdown(html)).toBe(markdown);
  });

  it("asks for each image by its file name", () => {
    expect(
      htmlToMarkdown('<img src="a b.png"> <img src="gone.png">', (src) =>
        src === "a b.png" ? "/x.png" : null,
      ),
    ).toBe("![](/x.png)");
  });
});

describe("splitBlanks", () => {
  it("makes one text per number and shows the others", () => {
    expect(splitBlanks("{{c1::a::h}} {{c2::b}} {{c1::c}}")).toEqual([
      "{{c1::a::h}} b {{c1::c}}",
      "a {{c1::b}} c",
    ]);
  });

  it("handles nested blanks, shared numbers and braces in formulas", () => {
    expect(splitBlanks("{{c1::a {{c2::b}}}}")).toEqual(["{{c1::a b}}", "a {{c1::b}}"]);
    expect(splitBlanks("{{c1,2::x}} {{c2::y}}")).toEqual(["{{c1::x}} y", "{{c1::x}} {{c1::y}}"]);
    expect(splitBlanks("{{c1::\\(\\frac{a}{b^{2}}\\)}}!")).toEqual([
      "{{c1::\\(\\frac{a}{b^{2}}\\)}}!",
    ]);
    expect(splitBlanks("no blanks")).toEqual(["no blanks"]);
  });
});

describe("openAnkiPackage", () => {
  let sql: SqlJsStatic;
  beforeAll(async () => {
    sql = await initSqlJs();
  });

  describe.each(["legacy.apkg", "modern.apkg"])("%s", (name) => {
    it("lists decks and note types", () => {
      const { summary } = openAnkiPackage(fixture(name), sql);
      expect(summary.decks.map((d) => [d.name, d.notes])).toEqual([
        ["Biology::Cells", 4],
        ["Physics", 3],
      ]);
      const type = (n: string) => summary.noteTypes.find((t) => t.name === n)!;
      expect(type("Basic")).toMatchObject({
        fields: ["Front", "Back"],
        guess: { question: 0, answer: 1 },
      });
      expect(type("Cloze")).toMatchObject({
        fields: ["Text", "Back Extra"],
        guess: { question: 0, answer: null, explanation: 1 },
      });
    });

    it("converts notes, images and blanks", () => {
      const anki = openAnkiPackage(fixture(name), sql);
      const decks = anki.convert(
        anki.summary.decks.map((d) => d.id),
        {},
      );
      expect(decks.map((d) => d.title)).toEqual(["Biology: Cells", "Physics"]);

      const biology = checkCards(decks[0].cards, "b");
      const [diagram, heart] = [placeholderImage(0), placeholderImage(1)];
      expect(biology.map((c) => c.card)).toMatchObject([
        {
          question: `What is this?\n![](${diagram})`,
          answer: "A **plant cell**",
          tags: ["cells", "diagram"],
        },
        {
          question: "Formula of water & its charge",
          answer: "H₂O, $\\frac{1}{2}$ \\< 1",
        },
        { question: "Old picture" },
        {
          type: "cloze",
          text: `The {{c1::mitochondrion::organelle}} makes ATP ![](${heart})`,
          explanation: "Seen in *most* cells",
        },
        {
          type: "cloze",
          text: `The mitochondrion makes {{c1::ATP}} ![](${heart})`,
        },
      ]);
      expect(biology.map((c) => c.issue)).toEqual([
        null,
        null,
        "An image was left out. Only JPEG, PNG, WebP and GIF work",
        null,
        null,
      ]);
      expect(anki.image(diagram)).toMatchObject({ type: "image/png" });
      expect([...anki.image(heart)!.bytes.slice(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);

      const physics = checkCards(decks[1].cards, "p");
      expect(physics.map((c) => c.card)).toMatchObject([
        { question: "Unit of force", answer: "newton" },
        {
          type: "cloze",
          text: "Kinetic energy is {{c1::$\\frac{1}{2}mv^{2}$}}",
        },
        { answer: "N" },
      ]);
      expect(physics[2].issue).toBe("Same question as card 1");
    });

    it("follows a changed field match and the chosen decks", () => {
      const anki = openAnkiPackage(fixture(name), sql);
      const basic = anki.summary.noteTypes.find((t) => t.name === "Basic")!;
      const physics = anki.summary.decks.find((d) => d.name === "Physics")!;
      const decks = anki.convert([physics.id], {
        [basic.id]: { ...basic.guess, question: 1, answer: 0 },
      });
      expect(decks).toHaveLength(1);
      expect(decks[0].cards.at(-1)!.card).toMatchObject({
        question: "N",
        answer: "Unit of force",
      });
    });
  });

  it("reads the oldest format, where collection.anki2 is the real thing", () => {
    const { "collection.anki21": collection, media } = unzipSync(fixture("legacy.apkg"));
    const { summary } = openAnkiPackage(zipSync({ "collection.anki2": collection, media }), sql);
    expect(summary.decks).toHaveLength(2);
  });

  it("marks an image that's missing from the file", () => {
    const { media, ...files } = unzipSync(fixture("legacy.apkg"));
    expect(strFromU8(media)).toContain("heart.png");
    const anki = openAnkiPackage(zipSync({ ...files, media: strToU8("{}") }), sql);
    const [deck] = anki.convert([anki.summary.decks[0].id], {});
    expect(checkCards(deck.cards, "x")[0]).toMatchObject({
      issue: "An image that isn't in the file was left out",
      canImport: true,
    });
  });

  it("refuses files that aren't decks, are damaged, or unpack to too much", () => {
    const open = (data: Uint8Array) => () => openAnkiPackage(data, sql);
    expect(open(strToU8("hello"))).toThrow(/isn't an Anki deck/);
    expect(open(zipSync({ "a.txt": strToU8("x") }))).toThrow(/isn't an Anki deck/);
    expect(open(zipSync({ "collection.anki21": strToU8("not sqlite") }))).toThrow(/can't be read/);
    // Real bombs: small files that unpack past the 150 MB limit.
    const zeros = new Uint8Array(151 * 1024 * 1024);
    expect(open(zipSync({ "collection.anki21": [zeros, { level: 1 }] }))).toThrow(
      /unpacks to more/,
    );
    const zstd = new Uint8Array(zstdCompressSync(zeros));
    expect(zstd.length).toBeLessThan(100_000);
    expect(open(zipSync({ "collection.anki21b": zstd }))).toThrow(/unpacks to more/);
  });
});
