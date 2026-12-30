import { useEffect, useState } from "react";
import { type Corner, type Item, largest, type Point, type Shape, type Triangle } from "../logic";
import { houseWidth, shapeOf } from "./sizes";

const f = (n: number) => n.toFixed(2);
export const path = (p: readonly Point[]) => `M${p.map((q) => `${f(q[0])} ${f(q[1])}`).join("L")}Z`;
const step = (at: Point, angle: number, by: number): Point => [
  at[0] + Math.cos(angle) * by,
  at[1] + Math.sin(angle) * by,
];
/** The slice of the largest angle. */
export function slice({ at, from, sweep, side }: Corner, most: number) {
  const r = Math.min(side * 0.4, most);
  const a = step(at, from, r);
  const b = step(at, from + sweep, r);
  return `M${f(at[0])} ${f(at[1])}L${f(a[0])} ${f(a[1])}A${f(r)} ${f(r)} 0 0 ${sweep > 0 ? 1 : 0} ${f(b[0])} ${f(b[1])}Z`;
}

/** False for a moment, and then true: lets a drawing move into its place. */
function useLanded(key: string) {
  const [landed, setLanded] = useState("");
  useEffect(() => {
    const id = setTimeout(() => setLanded(key), 60);
    return () => clearTimeout(id);
  }, [key]);
  return landed === key;
}

/** The corner of a square, laid on the largest angle: one side of it exactly along a side of the triangle. */
export function CornerOn({ points, most, from }: { points: Triangle; most: number; from: Point }) {
  const c = largest(points);
  const size = Math.min(c.side * 0.62, most);
  const name = c.degrees.toFixed(1);
  const landed = useLanded(name);
  const turn = (c.from * 180) / Math.PI;
  const side = c.sweep > 0 ? 1 : -1;
  const place = landed
    ? `translate(${f(c.at[0])}px, ${f(c.at[1])}px) rotate(${f(turn)}deg)`
    : `translate(${f(from[0])}px, ${f(from[1])}px) rotate(${f(turn - 80)}deg)`;
  return (
    <g>
      <g className="gt-corner" style={{ transform: place }}>
        <path d={`M0 0H${f(size)}V${f(size * side)}H0Z`} />
        <path className="gt-corner-mark" d={`M${f(size * 0.26)} 0V${f(size * 0.26 * side)}H0`} />
      </g>
      <path className="gt-slice" d={slice(c, size * 0.6)} />
    </g>
  );
}

/** A triangle on paper: as a roof on its house, or as a statue on its stand. */
export function Drawing({
  shape,
  stand,
  index,
  mark,
  corner,
  bare,
}: {
  shape: Shape;
  stand: Item["stand"];
  index: number;
  /** Marks the largest angle. */
  mark?: boolean;
  corner?: boolean;
  /** Only the triangle, without what it stands on. */
  bare?: boolean;
}) {
  const up = shapeOf(shape, stand, index);
  const k = 40;
  const p = up.map(([x, y]) => [x * k, -y * k]) as Triangle;
  const house = houseWidth(index) * k;
  const base = bare ? 18 : stand === "roof" ? 50 : 26;
  const w = bare ? 270 : 284;
  const h = stand === "roof" ? 124 : 134;
  return (
    <svg className="gt-drawing" viewBox={`${-w / 2} ${-h - 12} ${w} ${h + base + 24}`} aria-hidden="true">
      {!bare && stand === "roof" && (
        <g className="gt-house">
          <path d={`M${-house / 2 + 6} 0H${house / 2 - 6}V${base}H${-house / 2 + 6}Z`} />
          <path d={`M-13 ${base}V14H13V${base}`} />
        </g>
      )}
      {!bare && stand === "statue" && <path className="gt-house" d="M-62 4H62L74 26H-74Z" />}
      <path className="gt-tri" d={path(p)} />
      {mark && !corner && <path className="gt-slice" d={slice(largest(p), 30)} />}
      {corner && <CornerOn points={p} most={52} from={[0, -h]} />}
    </svg>
  );
}
