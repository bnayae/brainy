import { fields } from "../../logic";

const { joined: leftOf, lies, piece, roads, trees } = fields;
type Point = fields.Point;

type Cell = readonly [x: number, y: number];

/** A field on paper, seen from above, with the near side below. */
export function FieldPlan({
  field,
  grown = [],
  mud = [],
  marked = [],
  whole = false,
  beds = true,
  folded = false,
  joined = false,
  asked = false,
  less,
}: {
  field: fields.Field;
  grown?: readonly Cell[];
  mud?: readonly Cell[];
  marked?: readonly Cell[];
  /** What is marked is on both sides of the trees. */
  whole?: boolean;
  beds?: boolean;
  folded?: boolean;
  joined?: boolean;
  /** What is asked about has a line around it, and what isn't is pale. */
  asked?: boolean;
  /** One less is written beside a length. */
  less?: { w: boolean; h: boolean };
}) {
  // What the roads left, pushed together, is one rectangle.
  if (joined) return <FieldPlan field={leftOf(field)} beds={beds} />;
  const { w, h } = field;
  const all = Array.from({ length: w * h }, (_, i): Cell => [i % w, Math.floor(i / w)]);
  const inside = ([x, y]: Cell) => x >= 0 && y >= 0 && x < w && y < h;
  const y = (v: number) => h - v;
  const line = (points: readonly Point[]) => `M${points.map(([px, py]) => `${px} ${y(py)}`).join("L")}z`;
  /** The bed, a little smaller than its place, or its piece on one side of the trees. */
  const shape = (cell: Cell, where: "front" | "behind", name: string) => {
    const points = piece(field, [cell[0], cell[1]], where);
    if (!points.length) return null;
    const middle = [cell[0] + 0.5, cell[1] + 0.5] as const;
    const small = points.map(
      ([px, py]): Point => [middle[0] + (px - middle[0]) * 0.9, middle[1] + (py - middle[1]) * 0.9],
    );
    return <path key={`${name}${where}${cell}`} className={name} d={line(small)} />;
  };
  const { down, across } = roads(field);
  const isRoad = (c: Cell) => [...down, ...across].some((r) => r[0] === c[0] && r[1] === c[1]);
  const square = (c: Cell, name: string) => (
    <rect key={`${name}${c}`} className={name} x={c[0] + 0.05} y={y(c[1]) - 0.95} width="0.9" height="0.9" />
  );
  const lines = trees(field);
  return (
    <svg
      className="ga-plan"
      viewBox={`${less?.h ? -2.5 : -1.5} -1.4 ${w + (less?.h ? 4 : 3)} ${h + 2.8}`}
      aria-hidden="true"
      preserveAspectRatio="xMidYMid meet"
    >
      <rect className="ga-ground" x="0" y="0" width={w} height={h} />
      {beds && all.filter((c) => !isRoad(c)).map((c) => square(c, "ga-tile"))}
      {[...down, ...across].map((c) => square(c, "ga-road"))}
      {marked.map((c) => (whole || isRoad(c) ? square(c, "ga-marked") : shape(c, "front", "ga-marked")))}
      {grown.map((c) => shape(c, "front", "ga-lit"))}
      {mud.map((c) =>
        inside(c) && !isRoad(c) && lines.length
          ? shape(c, "behind", "ga-spilled")
          : near(c, w, h) && square(c, "ga-spilled"),
      )}
      {folded && all.filter((c) => lies(field, c) !== "behind").map((c) => shape(c, "front", "ga-marked"))}
      {asked && lines.length > 0 && all.map((c) => shape(c, "behind", "ga-pale"))}
      <rect className="ga-outline" x="0" y="0" width={w} height={h} />
      {asked && field.peak !== undefined && (
        <path className="ga-asked" d={`M0 ${h}L${w} ${h}L${field.peak} 0z`} />
      )}
      {lines.map(({ from, to }) => (
        <g key={`${from}${to}`}>
          <path className="ga-split" d={`M${from[0]} ${y(from[1])}L${to[0]} ${y(to[1])}`} />
          {Array.from({ length: 5 }, (_, i) => (i + 0.5) / 5).map((t) => (
            <circle
              key={t}
              className="ga-tree"
              cx={from[0] + (to[0] - from[0]) * t}
              cy={y(from[1] + (to[1] - from[1]) * t)}
              r="0.24"
            />
          ))}
        </g>
      ))}
      <text x={w / 2} y={h + 0.78}>
        {less?.w ? `${w} − 1` : w}
      </text>
      <text x={less?.h ? -1.2 : -0.72} y={h / 2}>
        {less?.h ? `${h} − 1` : h}
      </text>
    </svg>
  );
}
const near = ([x, y]: Cell, w: number, h: number) => x > -2 && y > -2 && x < w + 1 && y < h + 1;
