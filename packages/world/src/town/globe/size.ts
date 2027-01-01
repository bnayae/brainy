import { type Country, inside, type LonLat } from "./earth";

/** How far it is from the middle of the earth to its face, in kilometres. */
const R = 6371;
const RAD = Math.PI / 180;

/** The area inside a ring, on a ball, in square kilometres. Above 0 or under it, by the way the ring goes round. */
function around(ring: readonly LonLat[]): number {
  let sum = 0;
  ring.forEach(([a, b], i) => {
    const [p, q] = ring[(i + 1) % ring.length] ?? [a, b];
    sum += (p - a) * RAD * (Math.sin(b * RAD) + Math.sin(q * RAD));
  });
  return (sum * R * R) / 2;
}
/**
 * How large a country really is, in square kilometres: on the ball itself and not on a map, which stretches the north. The
 * only place where that is worked out, so that every play says the same. It comes from the same shapes that one sees, and is
 * up to 4 percent from what the books say, so it is told in round numbers.
 */
export function kmOf({ rings }: Pick<Country, "rings">): number {
  // A hole goes round the other way, or lies inside of a part that is larger.
  return rings.reduce((sum, ring, i) => {
    const hole = rings.some((other, k) => k < i && ring[0] && inside(ring[0], other));
    return sum + (hole ? -1 : 1) * Math.abs(around(ring));
  }, 0);
}
/** How far it is between two places, the shortest way, in kilometres. */
export function farOf([a, b]: LonLat, [p, q]: LonLat): number {
  const s = Math.sin(((q - b) * RAD) / 2) ** 2;
  const t = Math.sin(((p - a) * RAD) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s + Math.cos(b * RAD) * Math.cos(q * RAD) * t));
}
/** How much everything is stretched on a flat map of the sea, to each side and upwards, at a latitude. */
export const stretched = (lat: number) => 1 / Math.cos(lat * RAD);
/** How high a latitude lies on such a map, in the degrees of its equator. */
export const upOf = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2)) / RAD;
/** The same way, straight on the map, in kilometres: one goes with the compass always to the same side. */
export function straightOf([a, b]: LonLat, [p, q]: LonLat): number {
  const up = upOf(q) - upOf(b);
  const wide = Math.abs(up) < 1e-6 ? Math.cos(b * RAD) : (q - b) / up;
  return R * RAD * Math.hypot(q - b, wide * (p - a));
}
