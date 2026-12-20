// Diagrams the agent draws as SVG. Only listed elements and attributes get
// through, and the renderer is given a copy written from what we parsed, never
// the original text, so it can't read anything we didn't check.

import { uploadFlashcardImageToCloudinary } from "@/lib/cloudinaryUpload";
import connectDB from "@/lib/mongodb";
import FlashcardDiagram from "@/models/flashcardDiagram";
import { SaxesParser } from "saxes";
import sharp from "sharp";
import { FlashcardError } from "../errors";
import { isFlashcardImage } from "../text";

const MAX_BYTES = 100 * 1024;
const MAX_ELEMENTS = 1000;
const MIN_SIDE = 50;
const MAX_SIDE = 2000;
const MAX_IMAGE_SIDE = 1600;
const MAX_PREVIEW_SIDE = 900;
const MAX_ALT = 300;
const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

const words = (text: string) => new Set(text.trim().split(/\s+/));

const ELEMENTS = words(`
  svg g defs path line polyline polygon rect circle ellipse text tspan marker
  linearGradient radialGradient stop clipPath title desc
`);
const TEXT_ELEMENTS = words("text tspan title desc");
/** Elements whose edges can carry markers. */
const MARKED_ELEMENTS = words("path line polyline polygon");

const ATTRIBUTES = words(`
  id role aria-label version xml:space viewBox width height preserveAspectRatio
  x y x1 y1 x2 y2 cx cy r rx ry fx fy dx dy d points transform rotate
  fill fill-opacity fill-rule opacity color
  stroke stroke-width stroke-opacity stroke-linecap stroke-linejoin
  stroke-miterlimit stroke-dasharray stroke-dashoffset vector-effect
  font-family font-size font-weight font-style letter-spacing text-anchor
  text-decoration dominant-baseline alignment-baseline baseline-shift
  textLength lengthAdjust
  marker-start marker-mid marker-end markerWidth markerHeight markerUnits
  refX refY orient
  gradientUnits gradientTransform spreadMethod offset stop-color stop-opacity
  clip-path clip-rule clipPathUnits
`);
/** Declarations that drawing tools add. Dropped, because nothing uses them. */
const NAMESPACES: Record<string, string> = {
  xmlns: SVG_NAMESPACE,
  "xmlns:xlink": "http://www.w3.org/1999/xlink",
};

const refuse = (message: string) => new FlashcardError(400, `Diagram refused: ${message}`);

const escapeText = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escapeAttribute = (text: string) =>
  escapeText(text).replace(/"/g, "&quot;").replace(/[\t\n\r]/g, " ");

function checkAttribute(element: string, name: string, value: string, parents: string[]) {
  if (/^on/i.test(name)) throw refuse(`event handlers such as ${name} aren't allowed.`);
  if (/href$/i.test(name)) throw refuse("links (href) aren't allowed. Draw the shape again.");
  if (name === "style" || name === "class") {
    throw refuse(`${name} isn't allowed. Use attributes such as fill and stroke-width.`);
  }
  if (!ATTRIBUTES.has(name)) throw refuse(`the attribute ${name} on <${element}> isn't allowed.`);

  // A backslash could spell url() in a way this check wouldn't see.
  if (value.includes("\\") || /url\s*\(/i.test(value.replace(/url\(#[\w.-]+\)/g, ""))) {
    throw refuse(`${name} may only point inside the diagram, like url(#arrow).`);
  }

  // Markers inside markers and clips inside clips multiply the drawing work.
  if (name.startsWith("marker-")) {
    if (!MARKED_ELEMENTS.has(element)) {
      throw refuse(`put ${name} on the line or path itself, not on <${element}>.`);
    }
    if (parents.includes("marker")) throw refuse("a marker can't use other markers.");
  }
  if (
    name === "clip-path" &&
    [...parents, element].some((parent) => parent === "marker" || parent === "clipPath")
  ) {
    throw refuse("clip-path can't be used inside a marker or another clipPath.");
  }
}

function parseViewBox(value: string | undefined) {
  const numbers = (value ?? "").trim().split(/[\s,]+/).map(Number);
  if (!value?.trim() || numbers.length !== 4 || !numbers.every(Number.isFinite)) {
    throw refuse('the <svg> needs a viewBox with four numbers, like viewBox="0 0 400 300".');
  }
  const [, , width, height] = numbers;
  if (Math.min(width, height) < MIN_SIDE || Math.max(width, height) > MAX_SIDE) {
    throw refuse(`each side of the viewBox must be ${MIN_SIDE} to ${MAX_SIDE}.`);
  }
  return { viewBox: numbers.join(" "), width, height };
}

export type CleanSvg = { svg: string; width: number; height: number };

/** Checks an SVG and returns a clean copy with its viewBox size. */
export function cleanSvg(source: string): CleanSvg {
  if (Buffer.byteLength(source) > MAX_BYTES) throw refuse("it's over 100 KB. Simplify it.");

  const parser = new SaxesParser();
  const open: string[] = [];
  let elements = 0;
  let size: ReturnType<typeof parseViewBox> | undefined;
  let out = "";

  const addText = (text: string) => {
    const parent = open[open.length - 1];
    if (parent !== undefined && TEXT_ELEMENTS.has(parent)) out += escapeText(text);
    else if (text.trim()) throw refuse(`put the words "${text.trim().slice(0, 40)}" in a <text>.`);
  };

  parser.on("error", (error) => {
    throw refuse(
      `it isn't valid XML (${error.message}). Write symbols as Unicode characters, not as entities.`,
    );
  });
  parser.on("doctype", () => {
    throw refuse("a DOCTYPE isn't allowed.");
  });
  parser.on("processinginstruction", () => {
    throw refuse("processing instructions aren't allowed.");
  });
  parser.on("text", addText);
  parser.on("cdata", addText);
  parser.on("opentag", ({ name, attributes }) => {
    if (!ELEMENTS.has(name)) {
      throw refuse(`<${name}> isn't allowed. Use only: ${[...ELEMENTS].join(", ")}.`);
    }
    if (open.length === 0 && name !== "svg") throw refuse("it must be a single <svg>.");
    if (open.length > 0 && name === "svg") throw refuse("an <svg> inside another isn't allowed.");
    if (++elements > MAX_ELEMENTS) throw refuse(`it has over ${MAX_ELEMENTS} elements.`);

    out += `<${name}`;
    for (const [attribute, value] of Object.entries(attributes)) {
      if (Object.hasOwn(NAMESPACES, attribute) && value === NAMESPACES[attribute]) continue;
      checkAttribute(name, attribute, value, open);
      // The size comes from the viewBox, so these would only distort it.
      if (name === "svg" && /^(?:viewBox|width|height|preserveAspectRatio)$/.test(attribute)) {
        continue;
      }
      out += ` ${attribute}="${escapeAttribute(value)}"`;
    }
    if (name === "svg") {
      size = parseViewBox(attributes.viewBox);
      out += ` xmlns="${SVG_NAMESPACE}" viewBox="${size.viewBox}"`;
    }
    out += ">";
    open.push(name);
  });
  parser.on("closetag", ({ name }) => {
    open.pop();
    out += `</${name}>`;
  });

  parser.write(source.trim()).close();
  return { svg: out, width: size!.width, height: size!.height };
}

/** Draws a clean SVG on white, at twice its size so text stays sharp. */
export async function renderSvg({ svg, width, height }: CleanSvg) {
  const scale = Math.min(2, MAX_IMAGE_SIDE / Math.max(width, height));
  const sized = svg.replace(
    "<svg",
    `<svg width="${Math.round(width * scale)}" height="${Math.round(height * scale)}"`,
  );
  try {
    const image = await sharp(Buffer.from(sized), { limitInputPixels: MAX_IMAGE_SIDE ** 2 })
      .timeout({ seconds: 20 })
      .flatten({ background: "#ffffff" })
      .png()
      .toBuffer();
    const preview = await sharp(image)
      .resize({
        width: MAX_PREVIEW_SIDE,
        height: MAX_PREVIEW_SIDE,
        fit: "inside",
        withoutEnlargement: true,
      })
      .png()
      .toBuffer();
    return { image, preview };
  } catch (error) {
    throw refuse(
      `it couldn't be drawn (${error instanceof Error ? error.message.split("\n")[0] : "unknown error"}).`,
    );
  }
}

/** An image on a card, for the agent to look at. */
export async function diagramPreview(path: string): Promise<Buffer> {
  await connectDB();
  const drawn = await FlashcardDiagram.findOne({ path }, { svg: 1 }).lean<{ svg: string } | null>();
  if (drawn) return (await renderSvg(cleanSvg(drawn.svg))).preview;

  // One that staff uploaded. The path was checked when the card was saved.
  if (!isFlashcardImage(path)) throw new Error(`Not one of our images: ${path}`);
  const { cldImage } = await import("@/lib/cloudinary");
  const res = await fetch(cldImage(path), { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`Image ${path} answered ${res.status}`);
  return sharp(Buffer.from(await res.arrayBuffer()))
    .resize({
      width: MAX_PREVIEW_SIDE,
      height: MAX_PREVIEW_SIDE,
      fit: "inside",
      withoutEnlargement: true,
    })
    .flatten({ background: "#ffffff" })
    .png()
    .toBuffer();
}

export type DiagramUploader = (png: Buffer) => Promise<{ path: string }>;
let upload: DiagramUploader = uploadFlashcardImageToCloudinary;

/** Tests swap in a fake so nothing reaches Cloudinary. Null restores it. */
export function setDiagramUploaderForTests(fake: DiagramUploader | null) {
  upload = fake ?? uploadFlashcardImageToCloudinary;
}

/** Alt text goes inside ![…](…), so characters Markdown would read are out. */
function cleanAlt(alt: string | undefined): string {
  const text = (alt ?? "").replace(/\s+/g, " ").trim();
  if (!text) {
    throw new FlashcardError(400, "Add alt text: say what the diagram shows, not the answer.");
  }
  if (text.length > MAX_ALT) {
    throw new FlashcardError(400, `Alt text can be ${MAX_ALT} characters at most.`);
  }
  if (/[[\]{}\\`$]/.test(text)) {
    throw new FlashcardError(400, "Write alt text in plain words, without [ ] { } \\ ` or $.");
  }
  return text;
}

export async function previewDiagram({
  runId,
  svg,
  alt,
  save = false,
}: {
  runId: string;
  svg: string;
  alt?: string;
  save?: boolean;
}): Promise<{ preview: Buffer; markdown: string | null }> {
  const altText = save ? cleanAlt(alt) : "";
  const clean = cleanSvg(svg);
  const { image, preview } = await renderSvg(clean);
  if (!save) return { preview, markdown: null };

  let path: string;
  try {
    ({ path } = await upload(image));
  } catch (error) {
    console.error(
      "[flashcards-mcp] diagram upload failed:",
      error instanceof Error ? error.message : (error as { message?: string } | null)?.message,
    );
    throw new FlashcardError(
      502,
      "The diagram is fine but couldn't be stored. Try once more; if it fails again, tell the person.",
    );
  }

  // Images are named by content, so drawing the same one again is the same row.
  await connectDB();
  await FlashcardDiagram.updateOne(
    { path },
    { $setOnInsert: { svg: clean.svg, runId, createdAt: new Date() } },
    { upsert: true },
  );
  return { preview, markdown: `![${altText}](${path})` };
}
