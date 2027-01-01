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
export function kmOf(country: Country): number {
  let km = known.get(country);
  if (km === undefined) {
    km = 0;
    for (const { ring, holes } of partsIn(country.rings))
      km += holes.reduce((left, hole) => left - kmOfRing(hole), kmOfRing(ring));
    known.set(country, km);
  }
  return km;
}
const known = new WeakMap<Country, number>();
