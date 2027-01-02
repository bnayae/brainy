import { CatmullRomCurve3, Vector3 } from "three";
import { CREWS, DIG, PLAN } from "./place";

/** The way that a part of the wind takes, and from where on it is warm, as a share of it. Null: it never is. */
export interface Way {
  curve: CatmullRomCurve3;
  warm: number | null;
  /** How far its parts are from each other, in metres, where it isn't as always. */
  wide?: number;
  /** It ends at somebody, and not in the sky. */
  ends?: true;
}
const along = (points: readonly (readonly [number, number, number])[]) =>
  new CatmullRomCurve3(
    points.map((p) => new Vector3(...p)),
    false,
    "centripetal",
  );
const { near, far, tunnels } = PLAN;
const HIGH = 9.5;
const shortWay = [
  [near.x, HIGH, near.z],
  [near.x, 5, near.z],
  [near.x + 0.1, 2.3, near.z],
  [-1.9, 1.5, -5],
  [-0.4, 1.45, -6.9],
  [-0.2, 1.45, -8.6],
  [-0.2, 1.4, -11.5],
  [far.x, 1.8, far.z + 0.9],
  [far.x, 4.5, far.z],
  [far.x, HIGH, far.z],
] as const;
const longWay = [
  [near.x, HIGH, near.z],
  [near.x, 5, near.z],
  [near.x + 0.15, 2.2, near.z + 0.1],
  [-1.2, 1.55, -3.9],
  [1.6, 1.5, -5.2],
  [3.2, 1.5, -6.9],
  [3.45, 1.5, -8.8],
  [3.7, 1.45, -11.2],
  [3.75, 1.5, -13.3],
  [2.2, 1.5, -14.9],
  [far.x + 0.5, 1.8, far.z - 0.1],
  [far.x, 4.5, far.z],
  [far.x, HIGH, far.z],
] as const;

/** To one of the crews, from the shaft where fresh air comes down: over their shoulder and into their lantern. */
function crewWay(i: number, turned: boolean) {
  const { stands: [x, y, z], side, lamp } = CREWS[i] as (typeof CREWS)[number]; // biome-ignore format: in a line
  return [
    ...(turned ? longWay.slice(-4).reverse() : [...longWay.slice(0, 7), [3.55, 1.1, -9.8] as const]),
    // Up between the two sides, over their heads, and down to the lantern.
    [DIG[0] - side * 0.04, y + 0.8, z + 0.75],
    [x - side * 0.3, y + 1.72, z + 0.62],
    [x + side * 0.3, y + 1.96, z + 0.5],
    [lamp[0] - side * 0.06, lamp[1] + 0.34, lamp[2] + 0.2],
    [lamp[0] + side * 0.1, lamp[1] - 0.25, lamp[2] + 0.16],
  ] as const;
}

/** From the shaft of one fire to the other, the short way or past those who dig, or past only one crew of them. `turned`: the fire is under the near shaft. */
export function airWay(short: boolean, turned: boolean, crew?: number): Way {
  if (crew !== undefined) return { curve: along(crewWay(crew, turned)), warm: null, wide: 0.15, ends: true };
  const all = [...(short ? shortWay : longWay)];
  if (turned) all.reverse();
  const curve = along(all);
  // It gets warm where the fire is: at the foot of the shaft that it goes up through.
  const fire = turned ? near : far;
  let warm = 0.8;
  for (let i = 0; i <= 200; i++) {
    const p = curve.getPointAt(i / 200);
    if (i > 80 && Math.hypot(p.x - fire.x, p.z - fire.z) < 1.3) {
      warm = i / 200;
      break;
    }
  }
  return { curve, warm };
}
/** From the lift into one of the three tunnels, and out at its far end. */
export function songWay(tunnel: number): Way {
  const t = tunnels[tunnel] as (typeof tunnels)[number];
  return {
    curve: along([
      [-6.6, 8.5, 3],
      [-6.6, 3.6, 3],
      [-5.6, 1.9, 2.8],
      [-3.2 + t.x * 0.2, 1.7, 0.6],
      [t.x * 0.75, 1.55, -2.6],
      [t.x, 1.45, -5.2],
      [t.x, 1.4, -7],
      [t.x + t.bend * 0.6, 1.4, -10],
      [t.x + t.bend * 1.5, 1.4, -14.5],
    ]),
    warm: null,
  };
}
