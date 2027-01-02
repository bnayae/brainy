import { PAINTS } from "@brainy/world/electric";
import type { CSSProperties, ReactNode } from "react";

/**
 * What a point at the side shows: a round glass over the wall, and in it the same wire, the same signs and the same things as on the
 * wall, from near. It moves by the style sheet (game.css), and stands still for whoever asked for less motion.
 */

/** So many charges stand in a wire that is this long, one beside the other: it is always full. */
const APART = 17;
const Charges = ({ from, to, minus }: { from: number; to: number; minus?: boolean }) => (
  <g className={minus ? "es-charges es-minus" : "es-charges"}>
    {Array.from({ length: Math.round((to - from) / APART) + 3 }, (_, i) => {
      const x = from + (i - 1.5) * APART;
      return (
        // biome-ignore lint/suspicious/noArrayIndexKey: they are all alike
        <g key={i}>
          <circle cx={x} cy={0} r={6.2} />
          <path d={`M${x - 2.8} 0h5.600${minus ? "" : `M${x} -2.800v5.600`}`} />
        </g>
      );
    })}
  </g>
);
/** A piece of wire that is cut open along its side. */
interface Cut {
  id: string;
  from: number;
  to: number;
  y?: number;
  minus?: boolean;
}
const Wire = ({ id, from, to, y = 0, minus = false }: Cut) => (
  <g transform={`translate(0 ${y})`}>
    <clipPath id={id}>
      <rect x={from} y={-10} width={to - from} height={20} rx={from > -90 || to < 90 ? 4 : 0} />
    </clipPath>
    <rect className="es-skin" x={from} y={-16} width={to - from} height={32} rx={3} />
    <rect className="es-core" x={from} y={-10} width={to - from} height={20} rx={3} />
    <g clipPath={`url(#${id})`}>
      <Charges from={from} to={to} minus={minus} />
    </g>
    <path className="es-shine" d={`M${from + 3} -12.600H${to - 3}`} />
  </g>
);
const BULB =
  "M-20 50C-23 34 -52 17 -52 -12A52 52 0 0 1 52 -12C52 17 23 34 20 50ZM-20 50H20V72Q20 77 15 78L8 84H-8L-15 78Q-20 77 -20 72Z";

/** A battery that lies down, with its knob, which is the plus, on the left. */
const CELL = "M-52 -37H50Q56 -37 56 -31V31Q56 37 50 37H-52Q-58 37 -58 31V-31Q-58 -37 -52 -37Z";
const KNOB = "M-58 -15H-66Q-70 -15 -70 -11V11Q-70 15 -66 15H-58Z";

/** Around both wheels of a bicycle's chain, and the thin thread of a bulb. */
const CHAIN = "M-46 -33L52 -21A21 21 0 0 1 52 21L-46 33A33 33 0 0 1 -46 -33Z";
const COIL = "M16 84V46L24 -6L16 -22L8 -4L0 -22L-8 -4L-16 -22L-24 -6L-16 46V84";

/** A thin wire: as many waves as it is long. */
const waves = (from: number, to: number, many: number, high = 9) => {
  const w = (to - from) / many / 2;
  return `M${from} 0${Array.from({ length: many }, () => `q${w / 2} ${-high} ${w} 0t${w} 0`).join("")}`;
};
/** A tube of glass with two caps, and the thread in it, whole or melted. */
const Fuse = ({ y = 0, torn = false }: { y?: number; torn?: boolean }) => (
  <g transform={`translate(0 ${y})`}>
    <path className="es-wire" d="M-110 0H-52M52 0H110" />
    <path className={torn ? "es-pipe es-dark" : "es-pipe"} d="M-46 -19H46V19H-46Z" />
    <path className="es-cap" d="M-56 -21H-32V21H-56ZM32 -21H56V21H32Z" />
    <path className="es-red" d={torn ? "M-32 0H-10L-5 7M32 0H12L7 -6" : "M-32 0H32"} />
  </g>
);
/** What is written in a round sign of its own. */
const Letter = ({ x, y = 0, children }: { x: number; y?: number; children: string }) => (
  <g transform={`translate(${x} ${y})`}>
    <circle className="es-face" r={22} />
    <text className="es-count es-small" y={9}>
      {children}
    </text>
  </g>
);
const RAYS = "M0 -74V-90M-44 -58L-54 -71M44 -58L54 -71M-66 -16H-82M66 -16H82";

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
  // The two lines stand where the battery's two ends are: the long one at its knob.
  "source-0": (
    <g data-turns>
      <g className="es-real">
        <path className="es-knob" d={KNOB} />
        <path className="es-cell" d={CELL} />
        <path className="es-top" d="M-22 -37H-52Q-58 -37 -58 -31V31Q-58 37 -52 37H-22Z" />
        <path className="es-gleam" d="M-44 -24H40" />
        <path className="es-word" d="M-46 2h12M-40 -4v12M30 2h12" />
      </g>
      <g className="es-sign">
        <path d="M-15 -46V46M-100 0H-15" />
        <path d="M15 -22V22M15 0H100" />
        <path d="M-15 -46V46M-100 0H-15" />
        <path d="M15 -22V22M15 0H100" />
      </g>
    </g>
  ),
  // The points of light go one way, as the arrows of the builders say, and the electrons in the wire go the other way.
  "source-1": (
    <g data-runs>
      <g transform="translate(0 -36)">
        <g className="es-lights">
          {[-3, -2, -1, 0, 1, 2, 3].map((i) => (
            <circle key={i} cx={i * 34} r={5} />
          ))}
        </g>
      </g>
      <path className="es-way" d="M30 -60H-30M-22 -67l-9 7 9 7" />
      <g className="es-back">
        <Wire id="es-e" from={-110} to={110} y={14} minus />
      </g>
      <path className="es-way" d="M-30 50H30M22 43l9 7 -9 7" />
    </g>
  ),
  // Cut open: in the battery, as in the wires, everything is already there, and it only pushes.
  "source-2": (
    <g data-runs>
      <Wire id="es-f" from={-110} to={-66} />
      <Wire id="es-g" from={54} to={110} />
      <path className="es-knob" d={KNOB} />
      <path className="es-cell" d={CELL} />
      <path className="es-inside" d="M-48 -27H46V27H-48Z" />
      <clipPath id="es-h">
        <path d="M-48 -27H46V27H-48Z" />
      </clipPath>
      <g clipPath="url(#es-h)">
        <Charges from={-60} to={60} />
      </g>
      <path className="es-push" d="M-10 -17H-34M-28 -22l-7 5 7 5M-10 17H-34M-28 12l-7 5 7 5" />
      <path className="es-way" d="M30 62H-30M-22 55l-9 7 9 7" />
    </g>
  ),
  // It only counts: the same charges go in and come out.
  "same-0": (
    <g data-runs>
      <Wire id="es-i" from={-110} to={110} y={44} />
      <path
        className="es-case"
        d="M-54 -76H54Q62 -76 62 -68V16Q62 24 54 24H-54Q-62 24 -62 16V-68Q-62 -76 -54 -76Z"
      />
      <circle className="es-face" cy={-26} r={42} />
      <path className="es-way" d="M-27 -46l5 4M-10 -58l2 6M10 -58l-2 6M27 -46l-5 4" />
      <text className="es-count" y={-18}>
        2
      </text>
      <text className="es-unit" y={6}>
        A
      </text>
      <path className="es-ink" d="M-20 24v4M20 24v4" />
    </g>
  ),
  // The chain goes round whole. What the wheel takes from it is the turning.
  "same-1": (
    <g>
      <g className="es-chain">
        <path d={CHAIN} />
        <path className="es-links" d={CHAIN} />
      </g>
      {[
        [-50, 30, 1],
        [50, 18, 30 / 18],
      ].map(([x = 0, r = 0, fast = 1]) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <g className="es-wheel" style={{ animationDuration: `${6 / fast}s` }}>
            <circle r={r} />
            <path d={`M0 ${-r}V${r}M${-r} 0H${r}`} />
          </g>
        </g>
      ))}
      <path className="es-way" d="M22 -58H-22M-14 -65l-9 7 9 7" />
    </g>
  ),
  // All of them go in and all of them come out, and on the way they make the thin thread hot.
  "same-2": (
    <g data-runs>
      <circle r={58} cy={-6} fill="url(#es-warm)" />
      <path className="es-glass es-clear" d={BULB} transform="translate(0 -4) scale(1.16)" />
      <path className="es-coil" d={COIL} />
      <path className="es-dots" d={COIL} />
      <path className="es-ink" d="M-23 62H23M-23 72H23" />
      <path className="es-way" d="M84 78V52M77 60l7 -9 7 9M-84 52V78M-91 70l7 9 7 -9" />
    </g>
  ),
  // Two that look the same way push together.
  "volts-0": (
    <g data-runs>
      <Wire id="es-j" from={-110} to={110} />
      {[-34, 42].map((x) => (
        <g key={x} transform={`translate(${x} 0) scale(.56)`}>
          <path className="es-knob" d={KNOB} />
          <path className="es-cell" d={CELL} />
          <path className="es-top" d="M-22 -37H-52Q-58 -37 -58 -31V31Q-58 37 -52 37H-22Z" />
          <text className="es-count" x={18} y={14}>
            3V
          </text>
        </g>
      ))}
      <path className="es-way" d="M62 -44H-10M-2 -51l-9 7 9 7" />
      <path className="es-way" d="M-14 -44H-62M-54 -51l-9 7 9 7" />
      <text className="es-count" y={64}>
        6V
      </text>
    </g>
  ),
  // The push is there before anything moves. What moves because of it is the current.
  "volts-1": (
    <g>
      <g data-runs>
        <Wire id="es-k" from={-110} to={110} y={34} />
      </g>
      <path className="es-way" d="M24 62H-24M-16 55l-9 7 9 7" />
      <g className="es-pushes">
        <path className="es-big" d="M58 -50H-14V-68L-58 -36L-14 -4V-22H58Z" />
        <text className="es-count" x={10} y={-22}>
          V
        </text>
      </g>
      <text className="es-unit" y={90}>
        A
      </text>
    </g>
  ),
  // Too much goes through it, and the thread tears: the way is cut.
  "volts-2": (
    <g>
      <path className="es-glass es-dark" d={BULB} transform="translate(0 -4) scale(1.16)" />
      <path className="es-torn" d="M-16 84V46L-24 -6L-16 -22L-9 -8M16 84V46L24 -6L16 -22L11 -2" />
      <path className="es-spark" d="M-1 -18V-30M-10 -14l-7 -8M8 -14l7 -8" />
      <path className="es-air" d="M-10 -46q5 -7 0 -14t0 -14M10 -44q5 -7 0 -14t0 -14" />
      <path className="es-ink" d="M-23 62H23M-23 72H23" />
    </g>
  ),
  // Thick, thin and long, and thick again: in the thin one it gets warm.
  "ohms-0": (
    <g data-runs>
      <ellipse rx={74} ry={44} fill="url(#es-warm)" opacity={0.7} />
      <Wire id="es-l" from={-110} to={-58} />
      <Wire id="es-m" from={58} to={110} />
      <path className="es-thin" d={waves(-58, 58, 7)} />
      <path className="es-air" d="M-18 -30q5 -7 0 -14t0 -14M0 -30q5 -7 0 -14t0 -14M18 -30q5 -7 0 -14t0 -14" />
      <text className="es-count es-small" y={54}>
        Ω
      </text>
    </g>
  ),
  // Two of them, one beside the other: twice the room.
  "ohms-1": (
    <g data-runs>
      <Wire id="es-n" from={-110} to={-62} />
      <Wire id="es-o" from={62} to={110} />
      <path className="es-wire" d="M-62 -26V26M62 -26V26" />
      <path className="es-thin" d={waves(-62, 62, 7)} transform="translate(0 -26)" />
      <path className="es-thin" d={waves(-62, 62, 7)} transform="translate(0 26)" />
      <path className="es-way" d="M22 -54H-22M-14 -61l-9 7 9 7M22 54H-22M-14 47l-9 7 9 7" />
    </g>
  ),
  // The same wire of copper and of iron, and how hard it is to go through each.
  "ohms-2": (
    <g>
      <g transform="translate(-18 -34)">
        <path className="es-thin es-of-copper" d={waves(-70, 62, 8, 12)} />
      </g>
      <g transform="translate(-18 38)">
        <path className="es-thin es-of-iron" d={waves(-70, 62, 8, 12)} />
      </g>
      <text className="es-count es-small" x={64} y={-25}>
        1
      </text>
      <text className="es-count es-small" x={64} y={47}>
        6
      </text>
      <path className="es-way" d="M-50 2H50" opacity={0.4} />
    </g>
  ),
  // From the plus with a finger: here another way begins.
  "ways-0": (
    <g>
      <path className="es-wire" d="M110 0H42M42 0V-46H-48V0M42 0V46H-48V0M-48 0H-110" />
      <circle className="es-dot" cx={42} r={10} />
      <circle className="es-dot" cx={-48} r={10} />
      <path className="es-way" d="M16 -66H-22M-14 -73l-9 7 9 7M16 66H-22M-14 59l-9 7 9 7" />
      <text className="es-count es-small" y={-18}>
        1
      </text>
      <text className="es-count es-small" y={28}>
        2
      </text>
    </g>
  ),
  // One battery, two ways, and the same push in both.
  "ways-1": (
    <g>
      <path className="es-wire" d="M-62 54V-60H62V54M-62 -6H62M-62 54H62" />
      <g transform="translate(0 54) scale(.52)">
        <path className="es-knob" d={KNOB} />
        <path className="es-cell" d={CELL} />
        <path className="es-top" d="M-22 -37H-52Q-58 -37 -58 -31V31Q-58 37 -52 37H-22Z" />
        <text className="es-count" x={18} y={14}>
          3V
        </text>
      </g>
      <Letter x={0} y={-60}>
        3V
      </Letter>
      <Letter x={0} y={-6}>
        3V
      </Letter>
    </g>
  ),
  // All that comes goes on: some here and some there.
  "ways-2": (
    <g data-runs>
      <Wire id="es-p" from={10} to={110} />
      <g transform="translate(6 0) rotate(28)">
        <Wire id="es-q" from={-120} to={0} />
      </g>
      <g transform="translate(6 0) rotate(-28)">
        <Wire id="es-r" from={-120} to={0} />
      </g>
      <circle className="es-dot" cx={8} r={17} />
      <text className="es-count es-small" x={62} y={-26}>
        2
      </text>
      <text className="es-count es-small" x={-42} y={-52}>
        1
      </text>
      <text className="es-count es-small" x={-42} y={70}>
        1
      </text>
    </g>
  ),
  "law-0": (
    <g>
      <Letter x={-66}>V</Letter>
      <path className="es-way" d="M-39 -5H-27M-39 6H-27" />
      <Letter x={0}>A</Letter>
      <path className="es-way" d="M28 -5L38 5M38 -5L28 5" />
      <Letter x={66}>Ω</Letter>
    </g>
  ),
  // Twice as many ohms with the same push: half of the current.
  "law-1": (
    <g>
      <g transform="translate(-22 -36)">
        <path className="es-thin" d={waves(-30, 30, 3)} />
      </g>
      <g transform="translate(-22 36)">
        <path className="es-thin" d={waves(-60, 60, 6)} />
      </g>
      <text className="es-count es-small" x={60} y={-27}>
        2A
      </text>
      <text className="es-count es-small" x={60} y={45}>
        1A
      </text>
    </g>
  ),
  // The hotter its thread, the harder it is to go through it.
  "law-2": (
    <g>
      <circle r={58} cy={-6} fill="url(#es-warm)" />
      <path className="es-glass es-clear" d={BULB} transform="translate(0 -4) scale(1.16)" />
      <path className="es-coil" d={COIL} />
      <path className="es-ink" d="M-23 62H23M-23 72H23" />
      <text className="es-count es-small" x={70} y={12}>
        Ω
      </text>
      <path className="es-way" d="M70 -18V-48M63 -40l7 -9 7 9" />
    </g>
  ),
  "power-0": (
    <g>
      <Letter x={-66}>W</Letter>
      <path className="es-way" d="M-39 -5H-27M-39 6H-27" />
      <Letter x={0}>V</Letter>
      <path className="es-way" d="M28 -5L38 5M38 -5L28 5" />
      <Letter x={66}>A</Letter>
    </g>
  ),
  // So much in every second, and for how long.
  "power-1": (
    <g>
      <g transform="translate(-42 2) scale(.72)">
        <circle r={66} cy={-6} fill="url(#es-warm)" />
        <path className="es-glass" d={BULB} />
        <path className="es-ink" d="M-20 58H20M-20 67H20" />
      </g>
      <path className="es-way" d="M4 -5L14 5M14 -5L4 5" />
      <g transform="translate(54 0)">
        <circle className="es-face" r={30} />
        <path className="es-way" d="M0 0V-19M0 0L12 8" />
        <path className="es-way" d="M0 -27v3M0 24v3M-27 0h3M24 0h3" />
      </g>
    </g>
  ),
  // Out of it come light and heat.
  "power-2": (
    <g>
      <circle r={80} cy={-14} fill="url(#es-warm)" />
      <path className="es-glass" d={BULB} transform="translate(0 2) scale(.9)" />
      <path className="es-thread" d="M-8 46L-14 10L-6 -4L0 10L6 -4L14 10L8 46" />
      <path className="es-way" d={RAYS} />
      <path className="es-air" d="M-58 62q6 -8 0 -16t0 -16M58 62q6 -8 0 -16t0 -16" />
      <path className="es-ink" d="M-18 54H18M-18 62H18" />
    </g>
  ),
  // First what went wrong is mended, and only then a new one goes in.
  "fuse-0": (
    <g>
      <Fuse y={-42} torn />
      <path className="es-way" d="M0 -8V8M-7 1l7 9 7 -9" />
      <Fuse y={42} />
    </g>
  ),
  // So much goes through it that all of it glows.
  "fuse-1": (
    <g data-runs>
      <ellipse rx={110} ry={46} fill="url(#es-warm)" opacity={0.8} />
      <g className="es-hurry">
        <Wire id="es-s" from={-110} to={110} />
      </g>
      <path
        className="es-hot"
        d="M-52 -34q7 -10 0 -20t0 -20M0 -34q7 -10 0 -20t0 -20M52 -34q7 -10 0 -20t0 -20"
      />
      <text className="es-count es-small" y={56}>
        A
      </text>
    </g>
  ),
  // At home nobody touches it.
  "fuse-2": (
    <g>
      <path
        className="es-plate"
        d="M-46 -46H46Q54 -46 54 -38V38Q54 46 46 46H-46Q-54 46 -54 38V-38Q-54 -46 -46 -46Z"
      />
      <circle className="es-socket" r={34} />
      <circle className="es-hole" cx={-14} r={5} />
      <circle className="es-hole" cx={14} r={5} />
      <circle className="es-stop" r={74} />
      <path className="es-stop" d="M-52 -52L52 52" />
    </g>
  ),
};

/** What is drawn on the button of each point, in a square of 24. */
export const ideas: Readonly<Record<string, string>> = {
  "loop-0": "M2 8h20M2 16h20M6.500 12h3M8 10.500v3M14.500 12h3M16 10.500v3",
  "loop-1": "M2 12h6M16 12h6M8 9v6M16 9v6M11 6l2-3M11 18l2 3",
  "loop-2": "M12 5.500a6.500 6.500 0 1 0 .01 0M7.400 7.400l9.200 9.200M16.600 7.400l-9.200 9.200",
  "source-0": "M2 12h7M9 5v14M15 8.500v7M15 12h7",
  "source-1": "M12 4.500a7.500 7.500 0 1 0 .01 0M8.500 12h7",
  "same-0": "M12 3.500a8.500 8.500 0 1 0 .01 0M8.500 15.500l3.500-9 3.500 9M9.800 12.500h4.400",
  "same-1": "M7 7.500a4.500 4.500 0 1 0 .01 0M18 9.500a2.500 2.500 0 1 0 .01 0M7 7.500l11 2M7 16.500l11-2",
  "same-2":
    "M9 17c0-3-3.500-4-3.500-8a6.500 6.500 0 0 1 13 0c0 4-3.500 5-3.500 8zM9.500 20.500h5M10 17V11l2 2 2-2v6",
  "volts-0": "M3 9h8v6H3zM13 9h8v6h-8zM11 11h2v2h-2M5.500 12h3M17 10.500v3M15.500 12h3",
  "volts-1": "M4 12l7-6v3.500h9v5h-9V18z",
  "volts-2": "M8.500 17c0-3-3-4-3-8a6.500 6.500 0 0 1 13 0c0 4-3 5-3 8zM9.500 20.500h5M10 14l1-3M14 14l-1-3",
  "ohms-0": "M2 12h3l1.500-4 3 8 3-8 3 8 3-8 1.500 4h2",
  "ohms-1": "M2 12h3v-4h14v4h3M5 12v4h14v-4M9 8l1.500-2M9 16l1.500 2",
  "ohms-2": "M2 8h20M2 16h6M10 16h3M15 16h3M20 16h2",
  "ways-0": "M2 12h4M6 12V6h12v6M6 12v6h12v-6M18 12h4",
  "ways-1": "M4 18V6h16v12M4 12h16M4 18h5M15 18h5M9.500 15v6M14.500 16.500v3",
  "ways-2": "M2 12h8M10 12l10-6M10 12l10 6",
  "law-0": "M3 7l3.500 10L10 7M13.500 10.500h7M13.500 14h7",
  "law-1": "M3 9h18v6H3zM9 9v6M15 9v6",
  "law-2":
    "M9 17c0-3-3.500-4-3.500-8a6.500 6.500 0 0 1 13 0c0 4-3.500 5-3.500 8zM9.500 20.500h5M12 13V7M9.500 9.500L12 7l2.500 2.500",
  "power-0": "M13 2.500L5.500 13.500h5L10 21.500l7.500-11h-5z",
  "power-1": "M12 3.500a8.500 8.500 0 1 0 .01 0M12 7.500V12l3.500 2",
  "power-2":
    "M7 20c2-2.500-2-4.500 0-7M12 20c2-2.500-2-4.500 0-7M17 20c2-2.500-2-4.500 0-7M12 9V3M7 9L5 5M17 9l2-4",
  "fuse-0": "M3 8h18v8H3zM7 8v8M17 8v8M7 12h3l1 1.500M17 12h-3l-1-1.500",
  "fuse-1": "M2 17h20M7 13c2-2.500-2-4.500 0-7M12 13c2-2.500-2-4.500 0-7M17 13c2-2.500-2-4.500 0-7",
  "fuse-2": "M4 11l8-7 8 7M6 10v10h12V10M10 14v2M14 14v2",
  "source-2": "M5 7.500h13v9H5zM18 10h2.500v4H18M8 12h3M14 10.500v3M12.500 12h3",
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
