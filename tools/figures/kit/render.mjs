// SVG to PNG, with the site's own image library (sharp). Run `pnpm install` once if it's missing.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

let sharp;
export function loadSharp() {
  if (sharp) return sharp;
  const root = fileURLToPath(new URL("../../../", import.meta.url));
  for (const from of [`${root}apps/website/package.json`, `${root}package.json`]) {
    try { return (sharp = createRequire(from)("sharp")); } catch { /* try the next place */ }
  }
  throw new Error("Can't make pictures yet: the image library isn't installed. Run `pnpm install` in the repo root, then try again.");
}

const sized = (svg, w) => { const [, , W, H] = svg.match(/viewBox="([^"]+)"/)[1].split(" ").map(Number); return { h: Math.round((w * H) / W), svg: svg.replace("<svg ", `<svg width="${w}" height="${Math.round((w * H) / W)}" `) }; };
export async function png(svg, width, { background = "#ffffff", grey = false } = {}) {
  const s = sized(svg, width);
  let img = loadSharp()(Buffer.from(s.svg)).flatten({ background });
  if (grey) img = img.greyscale().toColourspace("srgb");
  return { data: await img.png().toBuffer(), w: width, h: s.h };
}

/** One picture to judge by: large, at phone size, and without colour. */
export async function proof(svg, file) {
  const cover = /viewBox="0 0 1200/.test(svg);
  const [big, phone, grey] = await Promise.all([png(svg, cover ? 1200 : 900), png(svg, 342), png(svg, 342, { grey: true })]);
  const gap = 24, across = cover;
  const W = across ? big.w + gap * 2 : big.w + phone.w + gap * 3;
  const H = across ? big.h + phone.h + gap * 3 : Math.max(big.h, phone.h * 2 + gap) + gap * 2;
  const x2 = across ? gap : big.w + gap * 2, y2 = across ? big.h + gap * 2 : gap;
  await loadSharp()({ create: { width: W, height: H, channels: 3, background: "#eef2f4" } })
    .composite([{ input: big.data, left: gap, top: gap }, { input: phone.data, left: x2, top: y2 }, { input: grey.data, left: across ? x2 + phone.w + gap : x2, top: across ? y2 : y2 + phone.h + gap }])
    .png({ palette: true, quality: 90 }).toFile(file);
}

/** Many figures on one page, each with its id underneath. */
export async function contactSheet(cells, file, { cols = 4, w = 420, caption }) {
  const gap = 26, cap = 34, drawn = await Promise.all(cells.map(async (c) => ({ ...c, ...(await png(c.svg, c.wide ? w * 2 + gap : w)) })));
  const heights = Array(cols).fill(gap), placed = [];
  for (const d of drawn) {
    const span = d.wide ? 2 : 1;
    let col = 0;
    for (let c = 0; c + span <= cols; c++) if (Math.max(...heights.slice(c, c + span)) < Math.max(...heights.slice(col, col + span)) - 1) col = c;
    const y = Math.max(...heights.slice(col, col + span)), x = gap + col * (w + gap);
    placed.push({ input: d.data, left: x, top: y }, { input: (await png(caption(d.id, d.w), d.w)).data, left: x, top: y + d.h + 4 });
    for (let c = col; c < col + span; c++) heights[c] = y + d.h + cap + gap;
  }
  await loadSharp()({ create: { width: cols * (w + gap) + gap, height: Math.max(...heights), channels: 3, background: "#ffffff" } }).composite(placed).png({ palette: true, quality: 88, effort: 9 }).toFile(file);
}
