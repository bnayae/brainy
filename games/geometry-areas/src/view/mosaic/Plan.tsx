import { useId } from "react";
import { mosaic } from "../../logic";

const pathOf = (dots: readonly mosaic.Dot[]) => `M${dots.map(([x, y]) => `${x} ${-y}`).join("L")}z`;
/** How far a length is from its side. */
const OUT = { near: [0, 1.05], far: [0, -0.7], left: [-0.8, 0.2], right: [0.8, 0.2] } as const;

/** One shape or two on paper, with their heights, and what they become when a twin comes and the rows slide. */
export function FigurePlan({
  figure: f,
  joined = 0,
  full = [],
  over = false,
  lengths = true,
  behind,
}: {
  figure: mosaic.Figure;
  joined?: number;
  /** How much of each shape is full. */
  full?: readonly number[];
  /** The twin is counted too. */
  over?: boolean;
  lengths?: boolean;
  /** The parts of the fox around it: those that have their colour, and the others. */
  behind?: { done: readonly mosaic.Part[] };
}) {
  const id = useId();
  const own = f.forms.map((one) => mosaic.dotsOf(one));
  const now = f.moves && joined ? mosaic.placed(own[0] ?? [], f.moves, joined) : null;
  const shapes = now ? [now.own] : own;
  const all = [...shapes, ...(now?.twin ? [now.twin] : [])].flat();
  const [xs, ys] = [all.map((d) => d[0]), all.map((d) => d[1])];
  const [x, y] = [Math.min(...xs) - 2, -Math.max(...ys) - 1.8];
  const [w, h] = [Math.max(...xs) + 2 - x, 1.8 - Math.min(...ys) - y];
  // Once it is a rectangle, the height is its side.
  const slid = !!f.moves && joined >= f.moves.steps;
  return (
    <svg className="ga-plan" viewBox={`${x} ${y} ${w} ${h}`} aria-hidden="true">
      {behind &&
        mosaic.parts.map((p) => (
          <path
            key={p}
            className={behind.done.includes(p) ? "ga-lit" : "ga-tile"}
            d={pathOf(mosaic.dotsOf(mosaic.fox[p]))}
          />
        ))}
      {shapes.map((dots, i) => {
        const [low, high] = [Math.min(...dots.map((d) => d[1])), Math.max(...dots.map((d) => d[1]))];
        const up = (high - low) * (full[i] ?? 0);
        const d = pathOf(dots);
        return (
          <g key={d}>
            <clipPath id={`${id}${i}`}>
              <path d={d} />
            </clipPath>
            <path className="ga-ground" d={d} />
            <rect className="ga-lit" clipPath={`url(#${id}${i})`} x={x} y={-low - up} width={w} height={up} />
            <path className="ga-outline" d={d} />
          </g>
        );
      })}
      {now?.twin && <path className={over ? "ga-twin ga-spilled" : "ga-twin"} d={pathOf(now.twin)} />}
      {!slid &&
        mosaic
          .heights(f)
          .map(({ from, to, on }) => (
            <path
              key={`${from}`}
              className="ga-split"
              d={`M${from[0]} ${-from[1]}V${-to[1]}${on ? `M${on[0][0]} ${-on[0][1]}H${on[1][0]}` : ""}`}
            />
          ))}
      {lengths &&
        !joined &&
        mosaic.written(f).map(({ from, to, long, face }) => (
          <text
            key={`${from} ${to}`}
            x={(from[0] + to[0]) / 2 + OUT[face][0]}
            y={-(from[1] + to[1]) / 2 + OUT[face][1]}
          >
            {long}
          </text>
        ))}
    </svg>
  );
}
/** All of the fox, on paper. */
export function FoxPlan({ done }: { done: readonly mosaic.Part[] }) {
  return (
    <svg className="ga-plan" viewBox="-2 -18.5 32 19" aria-hidden="true">
      {mosaic.parts.map((p) => {
        const d = pathOf(mosaic.dotsOf(mosaic.fox[p]));
        return (
          <g key={p}>
            <path className={done.includes(p) ? "ga-lit" : "ga-ground"} d={d} />
            <path className="ga-outline" d={d} />
          </g>
        );
      })}
    </svg>
  );
}
