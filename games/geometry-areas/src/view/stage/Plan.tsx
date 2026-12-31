import { type Cell, cells, type Floor, parts, type Split, written } from "../../logic";

const inside = (f: Floor, list: readonly Cell[]) =>
  list.filter(([x, y]) => x > -2 && y > -2 && x < f.w + 1 && y < f.h + 1);

/** A floor on paper, seen from above, with the near side below. */
export function Plan({
  floor,
  lit = [],
  spilled = [],
  marked = [],
  split = null,
  tiles = true,
  lengths = true,
}: {
  floor: Floor;
  lit?: readonly Cell[];
  spilled?: readonly Cell[];
  marked?: readonly Cell[];
  split?: Split | null;
  tiles?: boolean | "edge";
  lengths?: boolean;
}) {
  const { w, h } = floor;
  const y = (v: number) => h - v;
  const square = ([cx, cy]: Cell, name: string) => (
    <rect
      key={`${name}${cx},${cy}`}
      className={name}
      x={cx + 0.05}
      y={y(cy) - 0.95}
      width="0.9"
      height="0.9"
    />
  );
  const cut = floor.cut;
  const at = cut && (cut.side === "left" ? cut.w : w - cut.w);
  const outline = !cut
    ? `M0 0H${w}V${h}H0z`
    : cut.side === "left"
      ? `M${at} 0H${w}V${h}H0V${cut.h}H${at}z`
      : `M0 0H${at}V${cut.h}H${w}V${h}H0z`;
  const [a, b] = (split && parts(floor, split)) || [];
  return (
    <svg
      className="ga-plan"
      viewBox={`-1.5 -1.4 ${w + 3} ${h + 2.8}`}
      aria-hidden="true"
      preserveAspectRatio="xMidYMid meet"
    >
      <path className="ga-ground" d={outline} />
      {tiles &&
        cells(floor)
          .filter(([x, y]) => tiles !== "edge" || !x || !y)
          .map((c) => square(c, "ga-tile"))}
      {marked.map((c) => square(c, "ga-marked"))}
      {lit.map((c) => square(c, "ga-lit"))}
      {inside(floor, spilled).map((c) => square(c, "ga-spilled"))}
      <path className="ga-outline" d={outline} />
      {a && b && (
        <path
          className="ga-split"
          d={split === "down" ? `M${Math.max(a.x, b.x)} ${h}V${y(b.h)}` : `M${b.x} ${y(a.h)}H${b.x + b.w}`}
        />
      )}
      {lengths &&
        written(floor).map(({ from, to, long, face }) => {
          // The two lengths at the missing corner share its room, so each goes away from where they meet.
          const inner = cut && [from, to].find((p) => p[0] === at && p[1] === h - cut.h);
          const middle = (k: 0 | 1) => {
            const half = (from[k] + to[k]) / 2;
            return inner ? inner[k] + (half - inner[k]) * 1.4 : half;
          };
          const out = { near: [0, 0.78], far: [0, -0.62], left: [-0.72, 0], right: [0.72, 0] }[face] as [
            number,
            number,
          ];
          return (
            <text key={`${from}${to}`} x={middle(0) + out[0]} y={y(middle(1)) + out[1]}>
              {long}
            </text>
          );
        })}
    </svg>
  );
}
