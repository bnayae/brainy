import { PAINTS } from "@brainy/world/electric";
import type { CSSProperties, ReactNode } from "react";

/**
 * What a point at the side shows: a round glass over the wall, and in it the same wire, the same signs and the same things as on the
 * wall, from near. It moves by the style sheet (game.css), and stands still for whoever asked for less motion.
 */

/** So many charges stand in a wire that is this long, one beside the other: it is always full. */
const APART = 17;
const Charges = ({ from, to }: { from: number; to: number }) => (
  <g className="es-charges">
    {Array.from({ length: Math.round((to - from) / APART) + 3 }, (_, i) => {
      const x = from + (i - 1.5) * APART;
      return (
        // biome-ignore lint/suspicious/noArrayIndexKey: they are all alike
        <g key={i}>
          <circle cx={x} cy={0} r={6.2} />
          <path d={`M${x - 2.8} 0h5.600M${x} -2.800v5.600`} />
        </g>
      );
    })}
  </g>
);
/** A piece of wire that is cut open along its side. */
const Wire = ({ id, from, to, y = 0 }: { id: string; from: number; to: number; y?: number }) => (
  <g transform={`translate(0 ${y})`}>
    <clipPath id={id}>
      <rect x={from} y={-10} width={to - from} height={20} rx={from > -90 || to < 90 ? 4 : 0} />
    </clipPath>
    <rect className="es-skin" x={from} y={-16} width={to - from} height={32} rx={3} />
    <rect className="es-core" x={from} y={-10} width={to - from} height={20} rx={3} />
    <g clipPath={`url(#${id})`}>
      <Charges from={from} to={to} />
    </g>
    <path className="es-shine" d={`M${from + 3} -12.600H${to - 3}`} />
  </g>
);
const BULB =
  "M-20 50C-23 34 -52 17 -52 -12A52 52 0 0 1 52 -12C52 17 23 34 20 50ZM-20 50H20V72Q20 77 15 78L8 84H-8L-15 78Q-20 77 -20 72Z";

const SIGN = "M-23 -23L23 23M-23 23L23 -23M-100 0H-33M33 0H100";

const views: Readonly<Record<string, ReactNode>> = {
  // The wire is full before anything happens, and all that is in it goes together.
  "loop-0": (
    <g data-runs>
      <Wire id="es-a" from={-110} to={110} y={-8} />
      <path className="es-way" d="M30 30H-30M-22 23l-9 7 9 7" />
    </g>
  ),
  // The bridge goes down and everything moves, it goes up and everything stands, before it and after it.
  "loop-1": (
    <g data-waits>
      <Wire id="es-b" from={-110} to={-30} y={8} />
      <Wire id="es-c" from={30} to={110} y={8} />
      <g className="es-bridge">
        <Wire id="es-d" from={-29} to={29} y={8} />
      </g>
      <path className="es-air" d="M-13 2q5 -5 10 0t10 0M-9 16q5 -5 10 0t10 0" />
    </g>
  ),
  "loop-2": (
    <g data-turns>
      <g className="es-real" transform="translate(0 -8)">
        <circle r={92} cy={-14} fill="url(#es-warm)" />
        <path className="es-glass" d={BULB} />
        <circle r={44} cy={-12} fill="url(#es-warm)" />
        <path className="es-gleam" d="M-37 -24A40 40 0 0 1 -14 -49" />
        <path className="es-thread" d="M-8 48L-14 10L-6 -4L0 10L6 -4L14 10L8 48" />
        <path className="es-ink" d="M-20 58H20M-20 67H20" />
      </g>
      <g className="es-sign" transform="translate(0 -20)">
        {/* The line of the pen, and the glass on it. */}
        <circle r={33} />
        <path d={SIGN} />
        <circle r={33} />
        <path d={SIGN} />
      </g>
    </g>
  ),
};

/** What is drawn on the button of each point, in a square of 24. */
export const ideas: Readonly<Record<string, string>> = {
  "loop-0": "M2 8h20M2 16h20M6.500 12h3M8 10.500v3M14.500 12h3M16 10.500v3",
  "loop-1": "M2 12h6M16 12h6M8 9v6M16 9v6M11 6l2-3M11 18l2 3",
  "loop-2": "M12 5.500a6.500 6.500 0 1 0 .01 0M7.400 7.400l9.200 9.200M16.600 7.400l-9.200 9.200",
};

export const Lens = ({ id }: { id: string }) =>
  views[id] ? (
    <svg className="es-lens" style={PAINTS as CSSProperties} viewBox="-100 -100 200 200" aria-hidden="true">
      <clipPath id="es-lens">
        <circle r={96} />
      </clipPath>
      {/* Light falls into its middle, and its edge is darker, as in a round glass. */}
      <radialGradient id="es-round" cy="42%">
        <stop offset=".25" stopColor="var(--es-air)" stopOpacity=".26" />
        <stop offset=".7" stopColor="var(--es-crack)" stopOpacity="0" />
        <stop offset="1" stopColor="var(--es-ink)" stopOpacity=".72" />
      </radialGradient>
      <radialGradient id="es-warm">
        <stop offset=".2" stopColor="var(--es-hot)" stopOpacity=".95" />
        <stop offset=".55" stopColor="var(--es-lit)" stopOpacity=".55" />
        <stop offset="1" stopColor="var(--es-lit)" stopOpacity="0" />
      </radialGradient>
      <circle className="es-wall" r={96} />
      <circle fill="url(#es-round)" r={96} />
      <g clipPath="url(#es-lens)">
        <path
          className="es-cracks"
          d="M-96 -40l22 10 8 -12 20 6M40 -90l-6 20 12 10 -8 18M50 92l-4 -18 14 -10"
        />
        {views[id]}
      </g>
      <circle className="es-rim" r={96} />
    </svg>
  ) : null;
