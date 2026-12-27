// Points and shapes. Everything returns plain [x, y] lists; y grows downwards.

export const rad = (deg) => (deg * Math.PI) / 180;
export const f = (n) => +(+n).toFixed(1);
export const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** A point at a distance and angle from another. 0° is right, 90° is up. */
export const polar = (p, r, deg) => [p[0] + r * Math.cos(rad(deg)), p[1] - r * Math.sin(rad(deg))];

export const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
/** An ellipse or part of one. Angles run clockwise from the right, in degrees. */
export const oval = (cx, cy, rx, ry = rx, from = 0, to = 360, n = 40) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = rad(from + ((to - from) * i) / n);
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  });
export const roundBox = (x, y, w, h, r) => [
  ...oval(x + w - r, y + r, r, r, -90, 0, 7), ...oval(x + w - r, y + h - r, r, r, 0, 90, 7),
  ...oval(x + r, y + h - r, r, r, 90, 180, 7), ...oval(x + r, y + r, r, r, 180, 270, 7), [x + w - r, y],
];
/** Turns points clockwise about a centre. */
export const spin = (pts, deg, cx, cy) => {
  const c = Math.cos(rad(deg)), s = Math.sin(rad(deg));
  return pts.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]);
};
export const shift = (pts, dx, dy) => pts.map(([x, y]) => [x + dx, y + dy]);

/** A smooth line through a few hand-placed points. */
export function smooth(pts, per = 10, closed = false) {
  if (pts.length < 3) return pts;
  const at = (i) => (closed ? pts[(i + pts.length) % pts.length] : pts[Math.max(0, Math.min(pts.length - 1, i))]);
  const out = [];
  const spans = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < spans; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let j = 0; j < per; j++) {
      const t = j / per, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3)));
    }
  }
  out.push(closed ? out[0] : pts.at(-1));
  return out;
}
/** A line bent through one control point. */
export const bend = (a, m, b, n = 14) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, u = 1 - t;
    return [u * u * a[0] + 2 * u * t * m[0] + t * t * b[0], u * u * a[1] + 2 * u * t * m[1] + t * t * b[1]];
  });
/** Points on y = fn(x). */
export const sample = (fn, x0, x1, n = 60) => Array.from({ length: n + 1 }, (_, i) => { const x = x0 + ((x1 - x0) * i) / n; return [x, fn(x)]; });

/** A projectile's path to scale: `range` in units, launched at `deg` over level ground. */
export function flight(x0, y0, range, deg = 55) {
  const top = (range * Math.tan(rad(deg))) / 4;
  const at = (k) => [x0 + range * k, y0 - 4 * top * k * (1 - k)];
  return { at, top, path: Array.from({ length: 61 }, (_, i) => at(i / 60)), ux: Math.cos(rad(deg)), uy: Math.sin(rad(deg)) };
}

/** A slope climbing left to right. `at(d, up)` is the point d along it and `up` away from its surface. */
export function incline(x0, y0, length, deg) {
  const u = [Math.cos(rad(deg)), -Math.sin(rad(deg))], n = [-Math.sin(rad(deg)), -Math.cos(rad(deg))];
  const at = (d, up = 0) => [x0 + u[0] * d + n[0] * up, y0 + u[1] * d + n[1] * up];
  const top = at(length);
  return { at, top, foot: [x0, y0], corner: [top[0], y0], outline: [[x0, y0], top, [top[0], y0]], u, n, deg };
}

/** Is a point inside a polygon? */
export function inside(p, poly) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = [poly[i], poly[j]];
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) hit = !hit;
  }
  return hit;
}
export const bounds = (pts) => {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};
