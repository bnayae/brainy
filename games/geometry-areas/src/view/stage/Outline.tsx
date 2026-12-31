import { useId } from "react";
import { type Cell, shapes } from "../../logic";

const pathOf = (dots: readonly Cell[], h: number) => `M${dots.map(([x, y]) => `${x} ${h - y}`).join("L")}z`;

/** A shape with sides that lean, on paper and seen from above, with the near side below. */
export function Outline({
  shape,
  tiles = true,
  joined = 0,
  full = 0,
  over = false,
  spilled = [],
  marked = [],
  all = false,
  lengths = true,
}: {
  shape: shapes.Shape;
  tiles?: boolean;
  /** How much of what moves is where it goes to: the twin came, or a part went to the other side. */
  joined?: number;
  /** How far from the near side the light reaches. */
  full?: number;
  /** The twin is counted too. */
  over?: boolean;
  spilled?: readonly Cell[];
  marked?: readonly Cell[];
  /** Also the length of a side that leans. */
  all?: boolean;
  lengths?: boolean;
}) {
  const id = useId();
  const { floor, dots, moves, height } = shapes.laid(shape);
  const { w, h } = floor;
  const there = moves.slice(0, joined);
  const twin = there.find((m) => m.turn);
  const part = there.find((m) => m.slide);
  const own = part ? [part.rest ?? [], shapes.moved(part)] : [dots];
  const d = own.map((p) => pathOf(p, h)).join("");
  const square = ([x, y]: Cell, name: string) => (
    <rect key={`${name}${x},${y}`} className={name} x={x + 0.05} y={h - y - 0.95} width="0.9" height="0.9" />
  );
  return (
    <svg
      className="ga-plan"
      viewBox={`-1.5 -1.4 ${w + 3} ${h + 2.8}`}
      aria-hidden="true"
      preserveAspectRatio="xMidYMid meet"
    >
      <clipPath id={id}>
        <path d={d} />
      </clipPath>
      <path className="ga-ground" d={d} />
      <g clipPath={`url(#${id})`}>
        {tiles && own.flatMap((p) => shapes.touched(p)).map((c) => square(c, "ga-tile"))}
        {marked.map((c) => square(c, "ga-marked"))}
        <rect className="ga-lit" x="0" y={h - full} width={w} height={full} />
      </g>
      {spilled
        .filter(([x, y]) => x > -2 && y > -2 && x < w + 1 && y < h + 1)
        .map((c) => square(c, "ga-spilled"))}
      {twin && <path className={over ? "ga-twin ga-spilled" : "ga-twin"} d={pathOf(shapes.moved(twin), h)} />}
      <path className="ga-outline" d={d} />
      {!shapes.upright(shape) && <path className="ga-split" d={`M${height.from[0]} ${h}V0`} />}
      {lengths &&
        shapes.written(shape, all, joined).map(({ from, to, long, face }) => {
          const [x = 0, y = 0] = { near: [0, 0.78], far: [0, -0.62], left: [-0.62], right: [0.62] }[face];
          return (
            <text key={`${from}${to}`} x={(from[0] + to[0]) / 2 + x} y={h - (from[1] + to[1]) / 2 + y}>
              {long}
            </text>
          );
        })}
    </svg>
  );
}
