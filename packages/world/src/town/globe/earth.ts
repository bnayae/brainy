import { type Blob3D, bytes, unpack } from "../../street/load";
import called from "./called.json";
import within from "./within.json";

export type LonLat = [lon: number, lat: number];
/** A country as it is on the map. */
export interface Country {
  id: string;
  name: string;
  /** The same inside a sentence: in some languages a few of them take a word before them there. */
  said: string;
  /** The middle of its largest part. */
  at: LonLat;
  /** Where its name stands best: always inside it. */
  says: LonLat;
  /** Its parts and the holes in them, the largest first. The longitude may go over 180, so that nothing is torn. */
  rings: LonLat[][];
  /** From and to, in both directions. */
  box: [west: number, east: number, south: number, north: number];
}
type Names = Readonly<Record<string, string>>;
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

/** A line of the map. Two countries share their border, so it is there once: a shore, a border, or a disputed one, dashed. */
export interface Line {
  /** `bare`: another line, which is dashed, lies there, so this one isn't drawn. */
  kind: "shore" | "border" | "dashed" | "bare";
  points: LonLat[];
}
const KINDS = ["shore", "border", "dashed", "bare"] as const;
export interface Earth {
  countries: Country[];
  lines: Line[];
}

/** Puts the lines of a ring together. Over the end of the map it goes on past it, and one round a pole is closed there. */
function ringOf(refs: Int16Array, lines: readonly Line[]): LonLat[] {
  const ring: LonLat[] = [];
  let turn = 0;
  for (const ref of refs) {
    const points = lines[ref < 0 ? ~ref : ref]?.points ?? [];
    // Where one line ends the next one begins, and the last one ends where the first began.
    for (let i = 0; i < points.length - 1; i++) {
      const [a, b] = points[ref < 0 ? points.length - 1 - i : i] as LonLat;
      const before = ring[ring.length - 1];
      if (before) {
        const step = a + turn - before[0];
        if (Math.abs(step) > 180) turn -= Math.round(step / 360) * 360;
      }
      ring.push([a + turn, b]);
    }
  }
  const [first, last] = [ring[0], ring[ring.length - 1]];
  if (first && last && Math.abs(first[0] - last[0]) > 180) {
    const pole = 90 * Math.sign(first[1]);
    const end = first[0] + 360 * Math.sign(last[0] - first[0]);
    ring.push([end, first[1]], [end, pole], [first[0], pole]);
  }
  const middle = ring.reduce((sum, [x]) => sum + x, 0) / ring.length;
  const by = Math.round(middle / 360) * -360;
  return by ? ring.map(([x, y]) => [x + by, y]) : ring;
}
const ends = (rings: readonly LonLat[][], k: 0 | 1): [least: number, most: number] => {
  let [least, most] = [9e9, -9e9];
  for (const ring of rings)
    for (const p of ring) {
      least = Math.min(least, p[k]);
      most = Math.max(most, p[k]);
    }
  return [least, most];
};
/** Parts on both ends of the map come together on the side where most of it is: Russia, Fiji, the United States. */
function together(rings: LonLat[][], side: number): LonLat[][] {
  const wide = (all: LonLat[][]) => ends(all, 0)[1] - ends(all, 0)[0];
  if (wide(rings) <= 180) return rings;
  const moved = rings.map((ring) => {
    const middle = ring.reduce((sum, [x]) => sum + x, 0) / ring.length;
    const by = Math.round((side - middle) / 360) * 360;
    return by ? ring.map(([x, y]): LonLat => [x + by, y]) : ring;
  });
  return wide(moved) < wide(rings) ? moved : rings;
}

/** What lands.bin holds, made by packages/world/model/globe.mjs. */
export function readEarth(blob: Blob3D): Earth {
  const list = blob.lands as { id: string; name: string; at: LonLat; says: LonLat; rings: number }[];
  const { first, counts, refs, lengths, kinds, dx, dy } = blob as Record<string, Int16Array>;
  const lines: Line[] = [];
  let s = 0;
  counts?.forEach((many, i) => {
    let [x, y] = [first?.[i * 2] ?? 0, first?.[i * 2 + 1] ?? 0];
    const points: LonLat[] = [[x / 100, y / 100]];
    for (const end = s + many; s < end; s++) {
      x += dx?.[s] ?? 0;
      y += dy?.[s] ?? 0;
      points.push([x / 100, y / 100]);
    }
    lines.push({ kind: KINDS[kinds?.[i] ?? 0] ?? "shore", points });
  });
  let [r, from] = [0, 0];
  const countries = list.map(({ rings: many, ...rest }) => {
    let rings: LonLat[][] = [];
    for (const end = r + many; r < end; r++) {
      const long = lengths?.[r] ?? 0;
      const ring = ringOf((refs as Int16Array).subarray(from, from + long), lines);
      from += long;
      if (ring.length > 2) rings.push(ring);
    }
    rings = together(rings, rest.at[0]).sort((a, b) => areaOf(b) - areaOf(a));
    // Their names are in the code and not in the file, so that they are there in every language.
    const name = (called as Names)[rest.id] ?? rest.name;
    const said = (within as Names)[rest.id] ?? name;
    return { ...rest, name, said, rings, box: [...ends(rings, 0), ...ends(rings, 1)] as Country["box"] };
  });
  return { countries, lines };
}
export const loadEarth = async (url: string, signal: AbortSignal) =>
  readEarth(unpack(await bytes(url, undefined, signal)));

/**
 * How far a finger may be from a country and still mean it, in degrees: `sea` where it touched nothing else, and `land`
 * where it touched a neighbour of what is asked for.
 */
export interface Reach {
  sea: number;
  land: number;
}
/** With the whole globe in the picture. */
export const FAR: Reach = { sea: CLOSE, land: CLOSE };

const turns = [0, 360, -360];
const near = (c: Country, [lon, lat]: LonLat, by: number) => {
  const aside = by / Math.max(0.2, Math.cos(lat * RAD));
  return (
    lat > c.box[2] - by &&
    lat < c.box[3] + by &&
    turns.some((turn) => lon + turn > c.box[0] - aside && lon + turn < c.box[1] + aside)
  );
};
export const isIn = (c: Country, [lon, lat]: LonLat) =>
  near(c, [lon, lat], 0) &&
  turns.some(
    (turn) => c.rings.reduce((n, ring) => n + (inside([lon + turn, lat], ring) ? 1 : 0), 0) % 2 === 1,
  );
/** How far a point is from the edge of a country, in degrees. */
const farFrom = (c: Country, [lon, lat]: LonLat) => {
  let least = 9e9;
  const cos = Math.cos(lat * RAD);
  const here = (p: LonLat): LonLat => [half(p[0] - lon) * cos, p[1] - lat];
  for (const ring of c.rings) {
    let [a, b] = here(ring[ring.length - 1] ?? [0, 0]);
    for (const point of ring) {
      const [p, q] = here(point);
      const [u, v] = [p - a, q - b];
      // A side that goes round the other side of the earth isn't near.
      const t = Math.abs(u) > 90 ? 1 : Math.min(1, Math.max(0, -(a * u + b * v) / (u * u + v * v || 1)));
      least = Math.min(least, Math.hypot(a + u * t, b + v * t));
      [a, b] = [p, q];
    }
  }
  return least;
};
const half = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;
/** How large a country is, in degrees: its longer side. */
export const sizeOf = ({ box: [west, east, south, north] }: Country) =>
  Math.max((east - west) * Math.cos(((south + north) / 2) * RAD), north - south);

/**
 * The country at a point of the globe. A finger is thicker than an island, so what is close counts too, and `wanted`
 * before all others.
 */
export function countryAt(
  earth: readonly Country[],
  at: LonLat,
  wanted?: Country,
  { sea, land }: Reach = FAR,
): Country | null {
  const exact = earth.find((c) => isIn(c, at));
  if (wanted && exact !== wanted && sizeOf(wanted) < 6) {
    const by = exact ? land : sea;
    if (near(wanted, at, by) && farFrom(wanted, at) < by) return wanted;
  }
  if (exact) return exact;
  let best: Country | null = null;
  let least = sea;
  for (const c of earth) {
    if (!near(c, at, sea)) continue;
    const d = farFrom(c, at);
    if (d < least) [best, least] = [c, d];
  }
  return best;
}
/** How many countries are so close to a point that a finger there could mean any of them. */
export const crowd = (earth: readonly Country[], at: LonLat, by: number) =>
  earth.filter((c) => near(c, at, by) && (isIn(c, at) || farFrom(c, at) < by)).length;

const ways = ["צפונה", "צפון־מזרחה", "מזרחה", "דרום־מזרחה", "דרומה", "דרום־מערבה", "מערבה", "צפון־מערבה"];
/** Which way one goes from one point to another: the shorter way round, as it looks on the globe. */
export function wayTo([lon, lat]: LonLat, [a, b]: LonLat): string {
  const dx = half(a - lon) * Math.cos(((lat + b) / 2) * RAD);
  const turn = Math.atan2(dx, b - lat) / (Math.PI / 4);
  return ways[(Math.round(turn) + 8) % 8] ?? "";
}
