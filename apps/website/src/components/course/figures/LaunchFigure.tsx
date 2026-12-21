import { pointsToPath, type Point } from "./geometry";

// A ball launched at 20 m/s, 40° above level ground, drawn to scale.
const SPEED = 20;
const ANGLE = (40 * Math.PI) / 180;
const G = 9.81;
const PX = 12.4;
const LEFT = 62;
const GROUND = 250;
const [UX, UY] = [SPEED * Math.cos(ANGLE), SPEED * Math.sin(ANGLE)];
const FLIGHT = (2 * UY) / G;
/** Pixels for each m/s, the same for every arrow. */
const ARROW = 7.4;

const at = (t: number): Point => ({ x: LEFT + UX * t * PX, y: GROUND - (UY * t - 0.5 * G * t * t) * PX });

function Arrow({ from, dx, dy, tone }: { from: Point; dx: number; dy: number; tone: "cyan" | "amber" | "slate" }) {
  const length = Math.hypot(dx, dy);
  const [ex, ey] = [from.x + dx, from.y + dy];
  const [ux, uy] = [dx / length, dy / length];
  const stroke = { cyan: "stroke-cyan-600", amber: "stroke-amber-600", slate: "stroke-slate-900" }[tone];
  const fill = { cyan: "fill-cyan-600", amber: "fill-amber-600", slate: "fill-slate-900" }[tone];
  return (
    <g>
      <line x1={from.x} y1={from.y} x2={ex - ux * 12} y2={ey - uy * 12} className={stroke} strokeWidth={4} />
      <polygon points={`${ex},${ey} ${ex - ux * 15 - uy * 7},${ey - uy * 15 + ux * 7} ${ex - ux * 15 + uy * 7},${ey - uy * 15 - ux * 7}`} className={fill} />
    </g>
  );
}

export default function LaunchFigure() {
  const start = at(0);
  const top = at(FLIGHT / 2);
  const end = at(FLIGHT);
  const path = Array.from({ length: 49 }, (_, i) => at((FLIGHT * i) / 48));
  const [dx, dy] = [UX * ARROW, -UY * ARROW];
  return (
    <svg
      viewBox="0 0 640 344"
      role="img"
      aria-labelledby="fig-launch-title fig-launch-desc"
      className="h-auto w-full"
      letterSpacing="normal"
    >
      <title id="fig-launch-title">The path of a ball launched at an angle above level ground</title>
      <desc id="fig-launch-desc">
        A symmetrical curve rises from the ground and comes back to it. At the start, the velocity u points up at an
        angle theta. It is split into u cos theta along the ground and u sin theta straight up. At the highest point
        there is only one arrow, u cos theta, pointing level and the same length as at the start. A line beneath the path marks how far away the ball lands.
      </desc>

      <line x1={20} y1={GROUND} x2={620} y2={GROUND} className="stroke-slate-400" strokeWidth={3} />
      <line x1={top.x} y1={top.y} x2={top.x} y2={GROUND} className="stroke-slate-300" strokeWidth={2} strokeDasharray="5 6" />
      <path d={pointsToPath(path)} className="stroke-sky-700" strokeWidth={4.5} fill="none" strokeLinecap="round" />

      <line x1={start.x + dx} y1={start.y} x2={start.x + dx} y2={start.y + dy} className="stroke-slate-300" strokeWidth={2} strokeDasharray="5 6" />
      <Arrow from={start} dx={0} dy={dy} tone="amber" />
      <Arrow from={start} dx={dx} dy={0} tone="cyan" />
      <Arrow from={start} dx={dx} dy={dy} tone="slate" />
      <Arrow from={top} dx={dx} dy={0} tone="cyan" />
      {[start, top, end].map((p) => (
        <circle key={p.x} cx={p.x} cy={p.y} r={7} className="fill-sky-700" />
      ))}

      <path d={`M ${start.x + 44} ${start.y} A 44 44 0 0 0 ${start.x + 44 * Math.cos(ANGLE)} ${start.y - 44 * Math.sin(ANGLE)}`} className="fill-none stroke-slate-500" strokeWidth={2.5} />

      <g fontSize={24} fontWeight={600}>
        <text x={start.x + 54} y={start.y - 13} className="fill-slate-700 italic">
          θ
        </text>
        <text x={start.x + dx + 8} y={start.y + dy + 2} className="fill-slate-900 italic">
          u
        </text>
        <text x={start.x - 34} y={start.y + dy - 14} className="fill-amber-700">
          <tspan className="italic">u</tspan> sin <tspan className="italic">θ</tspan>
        </text>
        <text x={start.x + dx / 2 + 6} y={GROUND + 32} textAnchor="middle" className="fill-cyan-700">
          <tspan className="italic">u</tspan> cos <tspan className="italic">θ</tspan>
        </text>
        <text x={top.x + dx / 2 + 6} y={top.y - 16} textAnchor="middle" className="fill-cyan-700">
          <tspan className="italic">u</tspan> cos <tspan className="italic">θ</tspan>
        </text>
      </g>
      <g fontSize={24} className="fill-slate-600">
        <text x={top.x + 14} y={(top.y + GROUND) / 2 + 2}>
          greatest
          <tspan x={top.x + 14} dy={28}>
            height
          </tspan>
        </text>
      </g>
      <g className="stroke-slate-500" strokeWidth={2.5}>
        <line x1={start.x} y1={GROUND + 56} x2={end.x} y2={GROUND + 56} />
        {[start.x, end.x].map((x) => (
          <line key={x} x1={x} y1={GROUND + 48} x2={x} y2={GROUND + 64} />
        ))}
      </g>
      <text x={top.x} y={GROUND + 86} textAnchor="middle" fontSize={24} className="fill-slate-600">
        how far away it lands
      </text>
    </svg>
  );
}
