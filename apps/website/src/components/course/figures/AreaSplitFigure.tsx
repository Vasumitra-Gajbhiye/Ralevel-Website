// The area under a line that rises from u to v in time t: a rectangle ut and
// a triangle of height at.

const LEFT = 96;
const RIGHT = 470;
const BASE = 344;
const U = 232;
const V = 84;

const Var = ({ children }: { children: string }) => <tspan className="italic">{children}</tspan>;

export default function AreaSplitFigure() {
  return (
    <svg
      viewBox="0 0 640 420"
      role="img"
      aria-labelledby="fig-area-split-title fig-area-split-desc"
      className="h-auto w-full"
      letterSpacing="normal"
    >
      <title id="fig-area-split-title">The area under a velocity–time line, split into a rectangle and a triangle</title>
      <desc id="fig-area-split-desc">
        A velocity–time graph rises in a straight line from u at time zero to v at time t. A level dashed line at u
        splits the area beneath it. The lower part is a rectangle, u high and t wide, labelled u t. The upper part is a
        triangle, a t high and t wide, labelled one half a t squared.
      </desc>

      <rect x={LEFT} y={U} width={RIGHT - LEFT} height={BASE - U} className="fill-cyan-100" />
      <polygon points={`${LEFT},${U} ${RIGHT},${U} ${RIGHT},${V}`} className="fill-sky-200" />

      <g className="stroke-slate-400" strokeWidth={3}>
        <line x1={LEFT} y1={48} x2={LEFT} y2={BASE} />
        <line x1={LEFT} y1={BASE} x2={540} y2={BASE} />
      </g>
      <line x1={LEFT} y1={U} x2={RIGHT} y2={U} className="stroke-slate-500" strokeWidth={2.5} strokeDasharray="7 6" />
      <g className="stroke-slate-300" strokeWidth={2} strokeDasharray="5 6">
        <line x1={LEFT} y1={V} x2={RIGHT} y2={V} />
        <line x1={RIGHT} y1={U} x2={RIGHT} y2={BASE} />
      </g>
      <line x1={LEFT} y1={U} x2={RIGHT} y2={V} className="stroke-sky-700" strokeWidth={5} strokeLinecap="round" />

      {/* How high the triangle is. */}
      <path d={`M ${RIGHT + 14} ${V} h 12 V ${U} h -12`} className="fill-none stroke-amber-600" strokeWidth={3} />

      <g fontSize={28} fontWeight={600} textAnchor="middle" className="fill-slate-900">
        <text x={(LEFT + RIGHT) / 2} y={(U + BASE) / 2 + 10}>
          <Var>ut</Var>
        </text>
        <text x={LEFT + (RIGHT - LEFT) * 0.7} y={U - 26}>
          ½<Var>at</Var>
          <tspan dy={-10} fontSize={20}>
            2
          </tspan>
        </text>
      </g>
      <text x={RIGHT + 42} y={(U + V) / 2 + 9} fontSize={26} fontWeight={600} className="fill-amber-700">
        <Var>v − u</Var> = <Var>at</Var>
      </text>

      <g fontSize={26} className="fill-slate-600">
        <text x={LEFT - 16} y={U + 9} textAnchor="end">
          <Var>u</Var>
        </text>
        <text x={LEFT - 16} y={V + 9} textAnchor="end">
          <Var>v</Var>
        </text>
        <text x={LEFT - 16} y={BASE + 9} textAnchor="end">
          0
        </text>
        <text x={RIGHT} y={BASE + 34} textAnchor="middle">
          <Var>t</Var>
        </text>
        <text x={LEFT} y={30} textAnchor="middle" fontSize={24}>
          Velocity
        </text>
        <text x={(LEFT + RIGHT) / 2} y={BASE + 58} textAnchor="middle" fontSize={24}>
          Time
        </text>
      </g>
    </svg>
  );
}
