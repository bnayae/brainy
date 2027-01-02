import { CatmullRomCurve3, Vector3 } from "three";
import { PLAN } from "./place";

/** The way that a part of the wind takes, and from where on it is warm, as a share of it. Null: it never is. */
export interface Way {
  curve: CatmullRomCurve3;
  warm: number | null;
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

/** From the shaft of one fire to the other, the short way or past those who dig. `turned`: the fire is under the near shaft. */
export function airWay(short: boolean, turned: boolean): Way {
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
