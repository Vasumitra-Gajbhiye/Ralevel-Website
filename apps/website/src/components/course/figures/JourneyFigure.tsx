import { mapLinear, trimSegment } from "./geometry";

const TRACK_MIN_M = 0;
const TRACK_MAX_M = 12;
const X_LEFT = 60;
const X_RIGHT = 588;

const TRACK_Y = 166;
const OUT_ARROW_Y = 62;
const RETURN_ARROW_Y = 116;
const DISP_ARROW_Y = 278;

const TICKS_M = [0, 4, 8, 12] as const;

function xForMetres(m: number): number {
  return mapLinear(m, TRACK_MIN_M, TRACK_MAX_M, X_LEFT, X_RIGHT);
}

export default function JourneyFigure() {
  const x0 = xForMetres(0);
  const x8 = xForMetres(8);
  const x12 = xForMetres(12);

  const outArrow = trimSegment(x0, OUT_ARROW_Y, x12, OUT_ARROW_Y, 0, 10);
  const returnArrow = trimSegment(x12, RETURN_ARROW_Y, x8, RETURN_ARROW_Y, 0, 10);
  const dispArrow = trimSegment(x0, DISP_ARROW_Y, x8, DISP_ARROW_Y, 0, 10);

  return (
    <svg
      viewBox="0 0 640 388"
      role="img"
      aria-labelledby="fig-journey-title fig-journey-desc"
      className="h-auto w-full"
      letterSpacing="normal"
    >
      <title id="fig-journey-title">Distance and displacement along a straight track</title>
      <desc id="fig-journey-desc">
        A straight number line marked position in metres from 0 to 12 with ticks at 0, 4, 8, and 12.
        A walker starts at 0 m, walks 12 m out to 12 m, then turns around and walks 4 m back to finish
        at 8 m. Total distance travelled is 16 m, while the net displacement from 0 m to 8 m is 8 m.
      </desc>

      <defs>
        <marker
          id="fig-journey-arrow-sky"
          markerUnits="userSpaceOnUse"
          markerWidth={14}
          markerHeight={12}
          refX={4}
          refY={6}
          orient="auto"
        >
          <path d="M 0 0.5 L 14 6 L 0 11.5 z" className="fill-sky-700" />
        </marker>
        <marker
          id="fig-journey-arrow-amber"
          markerUnits="userSpaceOnUse"
          markerWidth={14}
          markerHeight={12}
          refX={4}
          refY={6}
          orient="auto"
        >
          <path d="M 0 0.5 L 14 6 L 0 11.5 z" className="fill-amber-600" />
        </marker>
        <marker
          id="fig-journey-arrow-cyan"
          markerUnits="userSpaceOnUse"
          markerWidth={14}
          markerHeight={12}
          refX={4}
          refY={6}
          orient="auto"
        >
          <path d="M 0 0.5 L 14 6 L 0 11.5 z" className="fill-cyan-500" />
        </marker>
      </defs>

      {/* Vertical alignment guides connecting motion arrows to the track */}
      <g className="stroke-slate-300" strokeWidth={1.5} strokeDasharray="4 5">
        <line x1={x0} y1={OUT_ARROW_Y} x2={x0} y2={TRACK_Y - 12} />
        <line x1={x0} y1={TRACK_Y + 48} x2={x0} y2={DISP_ARROW_Y} />
        <line x1={x8} y1={RETURN_ARROW_Y} x2={x8} y2={TRACK_Y - 12} />
        <line x1={x8} y1={TRACK_Y + 48} x2={x8} y2={DISP_ARROW_Y} />
        <line x1={x12} y1={OUT_ARROW_Y} x2={x12} y2={TRACK_Y - 12} />
      </g>

      {/* Outward motion: 0 m -> 12 m */}
      <text
        x={(x0 + x12) / 2}
        y={38}
        textAnchor="middle"
        fontSize={26}
        fontWeight={600}
        className="fill-sky-700"
      >
        12 m out
      </text>
      <line
        x1={outArrow.x1}
        y1={outArrow.y1}
        x2={outArrow.x2}
        y2={outArrow.y2}
        className="stroke-sky-700"
        strokeWidth={4}
        markerEnd="url(#fig-journey-arrow-sky)"
      />

      {/* Return motion: 12 m -> 8 m */}
      <text
        x={(x8 + x12) / 2}
        y={96}
        textAnchor="middle"
        fontSize={26}
        fontWeight={600}
        className="fill-amber-700"
      >
        4 m back
      </text>
      <line
        x1={returnArrow.x1}
        y1={returnArrow.y1}
        x2={returnArrow.x2}
        y2={returnArrow.y2}
        className="stroke-amber-600"
        strokeWidth={4}
        strokeDasharray="10 7"
        markerEnd="url(#fig-journey-arrow-amber)"
      />

      {/* Number line track */}
      <line x1={x0} y1={TRACK_Y} x2={x12} y2={TRACK_Y} className="stroke-slate-300" strokeWidth={3} />
      {TICKS_M.map((m) => {
        const tx = xForMetres(m);
        return (
          <g key={m}>
            <line
              x1={tx}
              y1={TRACK_Y - 9}
              x2={tx}
              y2={TRACK_Y + 9}
              className="stroke-slate-300"
              strokeWidth={3}
            />
            <text
              x={tx}
              y={TRACK_Y + 38}
              textAnchor="middle"
              fontSize={24}
              className="fill-slate-600"
            >
              {m}
            </text>
          </g>
        );
      })}
      <text
        x={(x0 + x12) / 2}
        y={TRACK_Y + 72}
        textAnchor="middle"
        fontSize={24}
        className="fill-slate-600"
      >
        position / m
      </text>

      {/* Start dot at 0 m and finish dot at 8 m */}
      <circle cx={x0} cy={TRACK_Y} r={7} className="fill-slate-900" />
      <circle
        cx={x8}
        cy={TRACK_Y}
        r={9}
        className="fill-cyan-100 stroke-cyan-500"
        strokeWidth={3}
      />
      <circle cx={x8} cy={TRACK_Y} r={4} className="fill-slate-900" />

      {/* Net displacement: 0 m -> 8 m */}
      <line
        x1={dispArrow.x1}
        y1={dispArrow.y1}
        x2={dispArrow.x2}
        y2={dispArrow.y2}
        className="stroke-cyan-500"
        strokeWidth={6}
        markerEnd="url(#fig-journey-arrow-cyan)"
      />
      <text
        x={(x0 + x8) / 2}
        y={DISP_ARROW_Y + 36}
        textAnchor="middle"
        fontSize={26}
        fontWeight={600}
        className="fill-slate-900"
      >
        displacement 8 m
      </text>

      {/* Total distance set clearly apart */}
      <text
        x={(x0 + x12) / 2}
        y={368}
        textAnchor="middle"
        fontSize={26}
        fontWeight={600}
        className="fill-slate-900"
      >
        distance 16 m
      </text>
    </svg>
  );
}
