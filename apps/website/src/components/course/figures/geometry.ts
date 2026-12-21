export interface Point {
  x: number;
  y: number;
}

/** Trim `startTrim` px from the start and `endTrim` px from the end of a segment so arrowheads land cleanly at the target points. */
export function trimSegment(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  startTrim: number,
  endTrim: number,
): { x1: number; y1: number; x2: number; y2: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len === 0) return { x1, y1, x2, y2 };
  const ux = dx / len;
  const uy = dy / len;
  return {
    x1: x1 + ux * startTrim,
    y1: y1 + uy * startTrim,
    x2: x2 - ux * endTrim,
    y2: y2 - uy * endTrim,
  };
}

/** Build an SVG polyline path string `M x0 y0 L x1 y1 ...` from points. */
export function pointsToPath(points: readonly Point[]): string {
  return points
    .map((p, index) => `${index === 0 ? "M" : "L"} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
    .join(" ");
}

/** Linear coordinate mapping from a physics domain `[min, max]` to SVG pixel range `[pxStart, pxEnd]`. */
export function mapLinear(
  value: number,
  domainMin: number,
  domainMax: number,
  pxStart: number,
  pxEnd: number,
): number {
  const ratio = (value - domainMin) / (domainMax - domainMin);
  return pxStart + ratio * (pxEnd - pxStart);
}

/** Displacement-time model s(t) = 0.5 * a * t^2. */
export function constantAccelDisplacement(t: number, acceleration: number): number {
  return 0.5 * acceleration * t * t;
}

/** Secant value through (t0, s(t0)) and (t1, s(t1)). */
export function secantDisplacement(t: number, t0: number, t1: number, acceleration: number): number {
  const s0 = constantAccelDisplacement(t0, acceleration);
  const s1 = constantAccelDisplacement(t1, acceleration);
  const gradient = (s1 - s0) / (t1 - t0);
  return s0 + gradient * (t - t0);
}

/** Tangent line value at tTouch for s(t) = 0.5 * a * t^2. */
export function tangentDisplacement(t: number, tTouch: number, acceleration: number): number {
  const sTouch = constantAccelDisplacement(tTouch, acceleration);
  const gradient = acceleration * tTouch;
  return sTouch + gradient * (t - tTouch);
}

/** Horizontal projectile coordinates from height h with horizontal speed u and gravity g. */
export function projectilePosition(
  t: number,
  u: number,
  h: number,
  g: number,
): { x: number; y: number } {
  return {
    x: u * t,
    y: h - 0.5 * g * t * t,
  };
}
