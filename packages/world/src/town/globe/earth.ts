import { type Blob3D, bytes, unpack } from "../../street/load";

export type LonLat = [lon: number, lat: number];
/** A country as it is on the map. */
export interface Country {
  id: string;
  name: string;
  /** The middle of its largest part. */
  at: LonLat;
  /** Its parts and the holes in them, the largest first. The longitude may go over 180, so that nothing is torn. */
  rings: LonLat[][];
  /** From and to, in both directions. */
  box: [west: number, east: number, south: number, north: number];
}
const RAD = Math.PI / 180;
/** How far a finger may be from a small country and still mean it, in degrees. */
const CLOSE = 2.6;

/** A point of the globe as one goes there from its middle: north is up, and longitude 0 looks to z. */
export function towards([lon, lat]: LonLat): [number, number, number] {
  const c = Math.cos(lat * RAD);
  return [c * Math.sin(lon * RAD), Math.sin(lat * RAD), c * Math.cos(lon * RAD)];
}
export const lonLat = (x: number, y: number, z: number): LonLat => [
  Math.atan2(x, z) / RAD,
  Math.asin(Math.min(1, Math.max(-1, y / Math.hypot(x, y, z)))) / RAD,
];
export function inside([x, y]: LonLat, ring: readonly LonLat[]): boolean {
  let is = false;
  let [a, b] = ring[ring.length - 1] ?? [0, 0];
  for (const [p, q] of ring) {
    if (q > y !== b > y && x < ((a - p) * (y - q)) / (b - q) + p) is = !is;
    [a, b] = [p, q];
  }
  return is;
}
const areaOf = (ring: readonly LonLat[]) =>
  Math.abs(
    ring.reduce((sum, [a, b], i) => {
      const [p, q] = ring[(i + 1) % ring.length] ?? [a, b];
      return sum + a * q - p * b;
    }, 0),
  );

/** What lands.bin holds, made by packages/world/model/globe.mjs. */
export function readEarth(blob: Blob3D): Country[] {
  const list = blob.lands as { id: string; name: string; at: LonLat; rings: number }[];
  const points = blob.points as Int16Array;
  const starts = blob.starts as Uint32Array;
  let r = 0;
  return list.map(({ rings: many, ...rest }) => {
    const rings: LonLat[][] = [];
    for (const end = r + many; r < end; r++) {
      const ring: LonLat[] = [];
      for (let i = starts[r] ?? 0; i < (starts[r + 1] ?? 0); i++)
        ring.push([(points[i * 2] ?? 0) / 100, (points[i * 2 + 1] ?? 0) / 100]);
      rings.push(ring);
    }
    rings.sort((a, b) => areaOf(b) - areaOf(a));
    const all = rings.flat();
    const [xs, ys] = [all.map((p) => p[0]), all.map((p) => p[1])];
    return {
      ...rest,
      rings,
      box: [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)],
    };
  });
}
export const loadEarth = async (url: string, signal: AbortSignal) =>
  readEarth(unpack(await bytes(url, undefined, signal)));

/**
 * The country at a point of the globe. A finger is thicker than an island, so what is close counts too, and `wanted`
 * before all others.
 */
export function countryAt(earth: readonly Country[], [lon, lat]: LonLat, wanted?: Country): Country | null {
  const near = (c: Country, by: number) =>
    [0, 360, -360].some(
      (turn) =>
        lon + turn > c.box[0] - by / Math.max(0.2, Math.cos(lat * RAD)) &&
        lon + turn < c.box[1] + by / Math.max(0.2, Math.cos(lat * RAD)) &&
        lat > c.box[2] - by &&
        lat < c.box[3] + by,
    );
  const isIn = (c: Country) =>
    near(c, 0) &&
    [0, 360, -360].some(
      (turn) => c.rings.reduce((n, ring) => n + (inside([lon + turn, lat], ring) ? 1 : 0), 0) % 2 === 1,
    );
  const far = (c: Country) => {
    let least = 9e9;
    for (const ring of c.rings)
      for (const [a, b] of ring) {
        const dx = (((((a - lon + 180) % 360) + 360) % 360) - 180) * Math.cos(lat * RAD);
        least = Math.min(least, Math.hypot(dx, b - lat));
      }
    return least;
  };
  const small = (c: Country) => Math.max(c.box[1] - c.box[0], c.box[3] - c.box[2]) < 6;
  if (wanted && (isIn(wanted) || (small(wanted) && near(wanted, CLOSE) && far(wanted) < CLOSE)))
    return wanted;
  const exact = earth.find(isIn);
  if (exact) return exact;
  let best: Country | null = null;
  let least = CLOSE;
  for (const c of earth) {
    if (!near(c, CLOSE)) continue;
    const d = far(c);
    if (d < least) [best, least] = [c, d];
  }
  return best;
}

const ways = ["צפונה", "צפון־מזרחה", "מזרחה", "דרום־מזרחה", "דרומה", "דרום־מערבה", "מערבה", "צפון־מערבה"];
/** Which way one goes from one point to another: the shorter way round, as it looks on the globe. */
export function wayTo([lon, lat]: LonLat, [a, b]: LonLat): string {
  const dx = (((((a - lon + 180) % 360) + 360) % 360) - 180) * Math.cos(((lat + b) / 2) * RAD);
  const turn = Math.atan2(dx, b - lat) / (Math.PI / 4);
  return ways[(Math.round(turn) + 8) % 8] ?? "";
}
