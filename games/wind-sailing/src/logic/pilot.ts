import { type Boat, best, NEAR, offOf, type Ropes, ropeOf, sail, wrap } from "./wind";

export interface Spot {
  x: number;
  z: number;
}
const RAD = Math.PI / 180;
/** Which way one looks from here to there: 0 is ahead, and more is to the left. */
export const towards = (a: Spot, b: Spot) => Math.atan2(a.x - b.x, a.z - b.z) / RAD;
export const farOf = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

/** So far from the wind whoever beats against it holds its course: nearer there is no speed, and further it is longer. */
export const CLOSE = 46;
/** Whether one can sail straight from here to there. */
export const straight = (a: Spot, b: Spot, from: number) => Math.abs(offOf(towards(a, b), from)) >= CLOSE - 2;

/**
 * The helm that knows the way. Straight to where one wants to be when the wind lets it, and otherwise on this side of the
 * wind until the other side leads there. Between the banks of a strait it turns before each of them.
 */
export function courseTo(b: Boat, to: Spot, from: number, banks?: readonly [number, number]): number {
  const way = towards(b, to);
  const off = offOf(way, from);
  // While it turns through the wind it goes on with that.
  if (b.does !== "through" && Math.abs(off) >= CLOSE) return way;
  let side: number = b.does === "through" ? -b.side : b.side;
  if (banks && b.does === "sails") {
    const goes = wrap(from - side * CLOSE);
    const aside = -Math.sin(goes * RAD);
    if ((aside < 0 && b.x < banks[0] + 1.5) || (aside > 0 && b.x > banks[1] - 1.5)) side = -side;
  }
  return wrap(from - side * CLOSE);
}
/** How one holds both ropes to come to a course: even ones go straight on, and otherwise the one that is pulled in more turns it. */
export function ropesFor(b: Boat, course: number, from: number): Ropes {
  const now = Math.abs(offOf(b.turn, from));
  const rope = ropeOf(best(Math.max(NEAR + 10, now)).boom);
  const by = wrap(course - b.turn);
  const much = Math.min(1, Math.max(0, Math.abs(by) - 2) / 16);
  const loose = rope * (1 - much);
  const pulled = rope + much * Math.max(0, 0.8 - rope);
  // Up to the wind, or away from it.
  return by * b.side > 0 ? { jib: loose, main: pulled } : { jib: pulled, main: loose };
}
/** Lets the boat go to a place by itself and says how that went. What it passes is drawn on the water. */
export function goes(
  at: Boat,
  how: (b: Boat, t: number) => number,
  from: number | ((t: number) => number),
  until: (b: Boat) => boolean,
  most = 60,
) {
  const path: Spot[] = [{ x: at.x, z: at.z }];
  let b = at;
  const step = 0.05;
  for (let i = 0; i * step < most; i++) {
    const t = i * step;
    const wind = typeof from === "number" ? from : from(t);
    b = sail(b, ropesFor(b, how(b, t), wind), wind, step);
    if (i % 10 === 9) path.push({ x: b.x, z: b.z });
    if (until(b)) return { came: true, seconds: t, path, boat: b };
  }
  return { came: false, seconds: most, path, boat: b };
}
