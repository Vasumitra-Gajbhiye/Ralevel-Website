import "server-only";

import rehypeKatex from "rehype-katex";
import rehypeStringify from "rehype-stringify";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import { displayMaths } from "../markdown";

// Question text becomes HTML here, so the browser needs no Markdown or maths
// code. Raw HTML in the source is dropped, not passed through.
const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkMath)
  .use(remarkRehype)
  .use(rehypeKatex)
  .use(rehypeStringify)
  .freeze();

const done = new Map<string, string>();

/** Our own question text, which is a fixed set, so each piece is made once. */
export function toHtml(md: string): string {
  const known = done.get(md);
  if (known !== undefined) return known;
  const html = String(processor.processSync(displayMaths(md)));
  done.set(md, html);
  return html;
}
