import type { Session } from "../logic";
import { offOf } from "../logic";

/** How long the longest arrow is, in pixels. */
const LONG = 104;
interface Arrow {
  from: readonly [number, number];
  to: readonly [number, number];
  look: "wind" | "air" | "sail" | "water" | "stays";
  name: string;
  /** Where its name stands, from its head. */
  at?: readonly [number, number];
}
/**
 * What an explanation at the side shows over the boat, as one sees it from above with its bow up: the wind, what the sail
 * pushes, what the water pushes back, and what is left.
 */
export function Forces({ session, wind }: { session: Session; wind: number }) {
  const { point } = session.state;
  const { forces, boat, asks, answered } = session;
  // Whoever is asked guesses first.
  const told = !asks || answered;
  const off = offOf(boat.turn, wind);
  const lee = off >= 0 ? 1 : -1;
  const a = (off * Math.PI) / 180;
  const comes = [-Math.sin(a), -Math.cos(a)] as const;
  const arrows: Arrow[] = [
    {
      from: [comes[0] * 128, comes[1] * 128 + 50],
      to: [comes[0] * 70, comes[1] * 70 + 50],
      look: "wind",
      name: "רוח",
      at: [comes[0] * 26, comes[1] * 26 + (Math.abs(comes[0]) > 0.6 ? -14 : 4)],
    },
  ];
  // Where the wind itself is asked about, its own lines show it.
  if (point === "wind" && asks) arrows.length = 0;
  const sail = [lee * 16, 8] as const;
  if (forces && told && (point === "pushes" || point === "sail" || point === "keel")) {
    const [x, y] = [lee * forces.aside * LONG, -forces.on * LONG];
    // The two are as long as each other, and each is on something else: that is the law.
    if (point !== "keel")
      arrows.push({
        from: sail,
        to: [sail[0] - x, sail[1] - y],
        look: "air",
        name: "הרוח נדחפת",
        at: [-lee * 56, 4],
      });
    arrows.push({
      from: sail,
      to: [sail[0] + x, sail[1] + y],
      look: "sail",
      name: "המפרש נדחף",
      at: [lee * 8, -12],
    });
    if (point === "keel" && forces.aside > 0.12)
      arrows.push({
        from: [-lee * 14, 84],
        to: [-lee * 14 - x, 84],
        look: "water",
        name: "המים דוחפים",
        at: [-lee * -18, 24],
      });
    if (point === "keel")
      arrows.push({
        from: [0, 0],
        to: [0, Math.min(-34, y)],
        look: "stays",
        name: "נשאר: קדימה",
        at: [-lee * 46, -10],
      });
  }
  if (point === "hands") {
    arrows.push(
      {
        from: [lee * 6, -118],
        to: [lee * 82, -118],
        look: "sail",
        name: "קדמי: מהרוח",
        at: [0, -16],
      },
      { from: [lee * 22, 62], to: [lee * 98, 62], look: "water", name: "אחורי: אל הרוח", at: [-lee * 8, 28] },
    );
  }
  return (
    <svg className="ws-forces b-over" viewBox="-180 -180 360 360" aria-hidden="true">
      {arrows.map(({ from, to, look, name, at = [0, 0] }) => {
        const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
        const long = Math.hypot(dx, dy) || 1;
        const [ux, uy] = [dx / long, dy / long];
        const neck = [to[0] - ux * 15, to[1] - uy * 15] as const;
        const wide = look === "wind" ? 6 : 10;
        return (
          <g key={look} data-look={look}>
            <path
              d={`M${from[0]} ${from[1]}L${neck[0]} ${neck[1]}`}
              strokeWidth={look === "wind" ? 2.5 : 7}
            />
            <path
              className="ws-head"
              d={`M${to[0]} ${to[1]}L${neck[0] - uy * wide} ${neck[1] + ux * wide}L${neck[0] + uy * wide} ${neck[1] - ux * wide}Z`}
            />
            <text x={to[0] + at[0]} y={to[1] + at[1]} textAnchor="middle">
              {name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
