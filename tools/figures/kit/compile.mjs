// The finished file: letters become shapes and colour names become colours, using only what every SVG reader understands.
import { TOKENS } from "./tokens.mjs";
import { outline } from "./type.mjs";

const unesc = (s) => s.replace(/&#10;/g, "\n").replace(/&lt;/g, "<").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

export function compile(fig, { mode = "light" } = {}) {
  const T = TOKENS[fig.style][mode], [W, H] = fig.size;
  const body = fig.source()
    .replace(/<label ([^>]*)\/>/g, (_, raw) => {
      const a = Object.fromEntries([...raw.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
      const d = outline(fig.style, unesc(a.s), { size: +a.size, bold: a.bold === "1", anchor: a.at });
      const t = `translate(${a.x} ${a.y})${+a.turn ? ` rotate(${a.turn})` : ""}`;
      return (a.halo === "1" ? `<path d="${d}" transform="${t}" fill="none" stroke="var(--page)" stroke-width="7" stroke-linejoin="round"/>` : "") + `<path d="${d}" transform="${t}" fill="${a.fill}"/>`;
    })
    .replace(/ role="[^"]*"/g, "")
    .replace(/var\(--(\w+)\)/g, (_, t) => T[t]);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(fig.title)}"><title>${esc(fig.title)}</title><desc>${esc(fig.desc)}</desc>${body}</svg>`;
}
