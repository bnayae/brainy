import { type Country, inside, type LonLat } from "./earth";

/** The earth as a ball of the same size, in kilometres. */
export const EARTH = 6371.0088;
const RAD = Math.PI / 180;

/** What a ring on the ball holds, in square kilometres, whichever way round it goes. */
export function kmOfRing(ring: readonly LonLat[]): number {
  let sum = 0;
  let [a, b] = ring[ring.length - 1] ?? [0, 0];
  for (const [p, q] of ring) {
    sum += (p - a) * RAD * (2 + Math.sin(b * RAD) + Math.sin(q * RAD));
    [a, b] = [p, q];
  }
  return Math.abs((sum * EARTH * EARTH) / 2);
}
/** Its parts, each with the holes in it, such as Lesotho in South Africa. The largest first. */
export function partsIn(rings: readonly LonLat[][]): { ring: LonLat[]; holes: LonLat[][] }[] {
  const parts: { ring: LonLat[]; holes: LonLat[][] }[] = [];
  for (const ring of rings) {
    const first = ring[0];
    const around =
      first && parts.find((p) => inside(first, p.ring) && !p.holes.some((h) => inside(first, h)));
    if (around) around.holes.push(ring);
    else parts.push({ ring, holes: [] });
  }
  return parts;
}
/**
 * How large a country is, in square kilometres, from its shape on the globe. All of them are measured in the same way, so
 * one can be set against another. The shapes are simple, and a large country is up to 4 percent off the official number.
 */
export function kmOf(country: Pick<Country, "rings">): number {
  let km = known.get(country);
  if (km === undefined) {
    km = 0;
    for (const { ring, holes } of partsIn(country.rings))
      km += holes.reduce((left, hole) => left - kmOfRing(hole), kmOfRing(ring));
    known.set(country, km);
  }
  return km;
}
const known = new WeakMap<Pick<Country, "rings">, number>();
/** How far it is between two places, the shortest way, in kilometres. */
export function farOf([a, b]: LonLat, [p, q]: LonLat): number {
  const s = Math.sin(((q - b) * RAD) / 2) ** 2;
  const t = Math.sin(((p - a) * RAD) / 2) ** 2;
  return 2 * EARTH * Math.asin(Math.sqrt(s + Math.cos(b * RAD) * Math.cos(q * RAD) * t));
}
/** How much everything is stretched on a flat map of the sea, to each side and upwards, at a latitude. */
export const stretched = (lat: number) => 1 / Math.cos(lat * RAD);
/** How high a latitude lies on such a map, in the degrees of its equator. */
export const upOf = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2)) / RAD;
/** The same way, straight on the map, in kilometres: one goes with the compass always to the same side. */
export function straightOf([a, b]: LonLat, [p, q]: LonLat): number {
  const up = upOf(q) - upOf(b);
  const wide = Math.abs(up) < 1e-6 ? Math.cos(b * RAD) : (q - b) / up;
  return EARTH * RAD * Math.hypot(q - b, wide * (p - a));
}
