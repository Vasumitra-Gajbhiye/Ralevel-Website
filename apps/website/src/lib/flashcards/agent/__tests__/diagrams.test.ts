import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import { cleanSvg, previewDiagram, renderSvg, setDiagramUploaderForTests } from "../diagrams";

vi.mock("@/lib/cloudinaryUpload", () => ({ uploadFlashcardImageToCloudinary: vi.fn() }));
vi.mock("@/lib/mongodb", () => ({ default: async () => {} }));
const { updateOne } = vi.hoisted(() => ({ updateOne: vi.fn() }));
vi.mock("@/models/flashcardDiagram", () => ({ default: { updateOne } }));

const svg = (body: string, attributes = 'viewBox="0 0 400 300"') =>
  `<svg xmlns="http://www.w3.org/2000/svg" ${attributes}>${body}</svg>`;

const WAVE = svg(`
  <title>A wave &amp; its wavelength</title>
  <defs>
    <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M0 0L10 5L0 10z" fill="#111"/>
    </marker>
    <linearGradient id="g"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#ddd"/></linearGradient>
    <clipPath id="c"><rect width="400" height="300"/></clipPath>
  </defs>
  <!-- axis -->
  <g stroke="#111" stroke-width="2" fill="none" clip-path="url(#c)">
    <line x1="20" y1="150" x2="380" y2="150" marker-end="url(#arrow)"/>
    <path d="M20 150 Q65 50 110 150 T200 150 T290 150"/>
  </g>
  <rect x="300" y="20" width="60" height="30" fill="url(#g)"/>
  <text x="150" y="280" font-family="DejaVu Sans, Arial, sans-serif" font-size="24">λ = <tspan font-weight="bold">0.5 m</tspan></text>
`);

describe("cleanSvg", () => {
  it("accepts a normal diagram, and its own output", () => {
    const clean = cleanSvg(WAVE);
    expect(clean).toMatchObject({ width: 400, height: 300 });
    expect(clean.svg).toContain('marker-end="url(#arrow)"');
    expect(clean.svg).toContain("A wave &amp; its wavelength");
    expect(clean.svg).not.toContain("axis");
    expect(cleanSvg(clean.svg)).toEqual(clean);
  });

  it("accepts an XML declaration, the xlink namespace and a missing xmlns", () => {
    const source = `<?xml version="1.0"?>\n<svg xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0,0,100,50" width="5" height="900"/>`;
    expect(cleanSvg(source).svg).toBe(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50"></svg>',
    );
  });

  it("keeps escaped characters escaped", () => {
    const clean = cleanSvg(svg('<text aria-label="a &quot;b&quot;">x &lt; y &#38; z</text>'));
    expect(clean.svg).toContain('aria-label="a &quot;b&quot;"');
    expect(clean.svg).toContain("x &lt; y &amp; z");
  });

  it.each([
    ["script", svg("<script>alert(1)</script>"), /<script> isn't allowed/],
    ["style element", svg("<style>a{}</style>"), /<style> isn't allowed/],
    ["use", svg('<use href="#a"/>'), /<use> isn't allowed/],
    ["image", svg('<image href="file:///etc/passwd"/>'), /<image> isn't allowed/],
    ["foreignObject", svg("<foreignObject/>"), /<foreignObject> isn't allowed/],
    ["filter", svg("<filter/>"), /<filter> isn't allowed/],
    ["pattern", svg("<pattern/>"), /<pattern> isn't allowed/],
    ["link", svg('<a href="https://x.test"/>'), /<a> isn't allowed/],
    ["animation", svg('<rect><animate attributeName="x"/></rect>'), /<animate> isn't allowed/],
    ["a prefixed element", svg('<svg:script xmlns:svg="http://www.w3.org/2000/svg"/>'), /isn't allowed/],
    ["a nested svg", svg('<svg viewBox="0 0 100 100"/>'), /inside another/],
    ["event handler", svg('<rect onclick="x()"/>'), /event handlers/],
    ["event handler on the root", svg("", 'viewBox="0 0 100 100" onload="x()"'), /event handlers/],
    ["href", svg('<path href="#a"/>'), /links/],
    ["xlink:href", svg('<path xlink:href="#a"/>'), /links/],
    ["style attribute", svg('<rect style="fill:red"/>'), /style isn't allowed/],
    ["unknown attribute", svg('<rect data-x="1"/>'), /attribute data-x/],
    ["another namespace", svg("", 'viewBox="0 0 100 100" xmlns:e="http://e.test"'), /xmlns:e/],
    ["outside url", svg('<rect fill="url(http://x.test/a)"/>'), /only point inside/],
    ["quoted outside url", svg(`<rect fill="url('file:///a#b')"/>`), /only point inside/],
    ["escaped url", svg('<rect fill="\\75rl(file:///a)"/>'), /only point inside/],
    ["character reference in url", svg('<rect fill="&#117;rl(http://x.test)"/>'), /only point inside/],
    ["second url outside", svg('<rect fill="url(#a) url(//x.test)"/>'), /only point inside/],
    ["doctype", `<!DOCTYPE svg>${svg("")}`, /DOCTYPE/],
    ["entity", `<!DOCTYPE svg [<!ENTITY a "b">]>${svg("&a;")}`, /DOCTYPE/],
    ["HTML entity", svg("<text>&lambda;</text>"), /valid XML/],
    ["processing instruction", `<?xml-stylesheet href="a.css"?>${svg("")}`, /processing/],
    ["unclosed tag", svg("<g>"), /valid XML/],
    ["not SVG", "<html/>", /<html> isn't allowed/],
    ["wrong root", "<g/>", /single <svg>/],
    ["two roots", svg("") + svg(""), /valid XML|single/],
    ["nothing", "", /valid XML/],
    ["words outside text", svg("<g>hello</g>"), /in a <text>/],
    ["marker in a marker", svg('<marker><path marker-end="url(#a)"/></marker>'), /other markers/],
    ["marker on a group", svg('<g marker-end="url(#a)"/>'), /on the line or path itself/],
    ["clip in a clip", svg('<clipPath><rect clip-path="url(#a)"/></clipPath>'), /clip-path/],
    ["no viewBox", svg("", 'width="100" height="100"'), /viewBox/],
    ["bad viewBox", svg("", 'viewBox="0 0 a 100"'), /viewBox/],
    ["tiny viewBox", svg("", 'viewBox="0 0 49 100"'), /50 to 2000/],
    ["huge viewBox", svg("", 'viewBox="0 0 100 2001"'), /50 to 2000/],
    ["over 100 KB", svg(`<text>${"é".repeat(52_000)}</text>`), /100 KB/],
    ["over 1,000 elements", svg("<g/>".repeat(1000)), /1000 elements/],
  ])("refuses: %s", (_name, source, message) => {
    expect(() => cleanSvg(source)).toThrow(message);
  });
});

describe("renderSvg", () => {
  /** How many dark pixels are in a box given in viewBox units. */
  async function darkPixels(image: Buffer, [left, top, width, height]: number[]) {
    const { data } = await sharp(image)
      .extract({ left: left * 2, top: top * 2, width: width * 2, height: height * 2 })
      .greyscale()
      .raw()
      .toBuffer({ resolveWithObject: true });
    return data.filter((value) => value < 100).length;
  }

  it("draws text and arrows on white at twice the size", async () => {
    const { image, preview } = await renderSvg(cleanSvg(WAVE));
    expect(await sharp(image).metadata()).toMatchObject({
      format: "png",
      width: 800,
      height: 600,
      hasAlpha: false,
    });
    expect(await sharp(preview).metadata()).toMatchObject({ width: 800, height: 600 });
    // Fails when the machine has no fonts, like Alpine without font-dejavu.
    expect(await darkPixels(image, [150, 255, 120, 30])).toBeGreaterThan(200);
    expect(await darkPixels(image, [370, 140, 10, 20])).toBeGreaterThan(20);
    expect(await darkPixels(image, [20, 200, 100, 40])).toBe(0);
  });

  it("caps the image at 1600 and the preview at 900", async () => {
    const { image, preview } = await renderSvg(cleanSvg(svg("", 'viewBox="0 0 2000 1000"')));
    expect(await sharp(image).metadata()).toMatchObject({ width: 1600, height: 800 });
    expect(await sharp(preview).metadata()).toMatchObject({ width: 900, height: 450 });
  });
});

describe("previewDiagram", () => {
  const runId = "run_abcdefghijkl";
  const path = "/flashcard_images/abc.png";

  it("stores nothing unless asked", async () => {
    const upload = vi.fn();
    setDiagramUploaderForTests(upload);
    expect((await previewDiagram({ runId, svg: WAVE })).markdown).toBeNull();
    expect(upload).not.toHaveBeenCalled();
    expect(updateOne).not.toHaveBeenCalled();
  });

  it("needs usable alt text before it uploads", async () => {
    const upload = vi.fn();
    setDiagramUploaderForTests(upload);
    for (const alt of [undefined, "  ", "a ]( b", "$x$", "a".repeat(301)]) {
      await expect(previewDiagram({ runId, svg: WAVE, alt, save: true })).rejects.toThrow(/alt/i);
    }
    expect(upload).not.toHaveBeenCalled();
  });

  it("uploads, keeps the source and returns Markdown", async () => {
    setDiagramUploaderForTests(async () => ({ path }));
    const saved = await previewDiagram({ runId, svg: WAVE, alt: " A wave\n on a string ", save: true });
    expect(saved.markdown).toBe(`![A wave on a string](${path})`);
    expect(updateOne).toHaveBeenCalledWith(
      { path },
      { $setOnInsert: expect.objectContaining({ runId, svg: cleanSvg(WAVE).svg }) },
      { upsert: true },
    );
  });

  it("explains a failed upload without leaking why", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    setDiagramUploaderForTests(async () => {
      throw new Error("Must supply api_key");
    });
    await expect(previewDiagram({ runId, svg: WAVE, alt: "A wave", save: true })).rejects.toThrow(
      /couldn't be stored/,
    );
    log.mockRestore();
  });
});
