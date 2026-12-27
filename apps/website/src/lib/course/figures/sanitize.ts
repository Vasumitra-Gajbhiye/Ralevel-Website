import "server-only";
import { SaxesParser } from "saxes";

// Re-serialise only the kit's outlined geometry. Never pass unparsed markup
// through to either Sharp or the browser, even from an approved DB record.
const elements = new Set(["svg", "title", "desc", "g", "clipPath", "path", "circle"]);
const attrs = new Map<string, RegExp>([
  ["xmlns", /^http:\/\/www\.w3\.org\/2000\/svg$/],
  ["viewBox", /^0 0 640 [2-6]\d\d$/],
  ["role", /^img$/], ["aria-label", /^[^<>]+$/],
  ["id", /^[a-z][a-z0-9-]+$/], ["clip-path", /^url\(#[a-z][a-z0-9-]+\)$/],
  ["fill", /^(none|#[a-f0-9]{6})$/i], ["stroke", /^#[a-f0-9]{6}$/i],
  ["d", /^[MLQCHVZalmqchvz0-9. ,+-]+$/],
  ["transform", /^(?:(?:rotate|translate)\([.\d ,+-]+\) *)+$/],
  ["stroke-linecap", /^round$/], ["stroke-linejoin", /^round$/],
  ["stroke-dasharray", /^[.\d ]+$/],
]);
for (const key of ["cx", "cy", "r", "opacity", "stroke-width"]) attrs.set(key, /^-?\d+(?:\.\d+)?$/);
const escape = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
function refuse(): never { throw new Error("Invalid kit drawing."); }

export function cleanFigure(svg: string) {
  if (Buffer.byteLength(svg) > 512 * 1024) refuse();
  const parser = new SaxesParser();
  const stack: string[] = [];
  let out = "";
  parser.on("doctype", refuse);
  parser.on("processinginstruction", refuse);
  parser.on("cdata", refuse);
  parser.on("opentag", ({ name, attributes }) => {
    if (!elements.has(name) || (name === "svg") !== !stack.length || stack.length > 12) refuse();
    if (name === "svg" && !attributes.viewBox) refuse();
    if (["title", "desc"].includes(stack.at(-1) ?? "")) refuse();
    if (stack.includes("clipPath") && attributes["clip-path"]) refuse();
    out += "<" + name;
    for (const [key, value] of Object.entries(attributes)) {
      if (!attrs.get(key)?.test(value)) refuse();
      out += ' ' + key + '="' + escape(value) + '"';
    }
    stack.push(name);
    out += ">";
  });
  parser.on("text", (s) => {
    if (["title", "desc"].includes(stack.at(-1) ?? "")) out += escape(s);
    else if (s.trim()) refuse();
  });
  parser.on("closetag", () => { out += "</" + stack.pop() + ">"; });
  parser.write(svg).close();
  return out;
}
