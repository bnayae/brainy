import { type Blob3D, bytes, unpack } from "../street/load";
import type { LabData } from "./lab/data";
import type { Walk } from "./walk";

type Three = [number, number, number];
/** The colours of an hour of the day. Three numbers are red, green and blue, and 1 leaves a colour as it was painted. */
export interface Mood {
  /** By day no lamp gives light. */
  day?: boolean;
  mist: Three;
  shade: Three;
  dark: Three;
  warm: Three;
  /** The sky over the painting of it, and how many degrees up that painting goes. */
  top: Three;
  tall?: number;
  /** How far the painting of the sky is turned to the left. 1 is half way round. */
  turn?: number;
  /** What the leaves of the trees are multiplied by. */
  leaf?: Three;
  sun?: DaySun | LowSun;
  /** At night: what a colour without light of its own is multiplied by, and white the same way. Every lamp has a colour. */
  night?: Three;
  white?: Three;
  /** A round building, so that the light of the lamps goes around it with no corners: x, z, and how far it reaches. */
  round?: Three;
}
/** A sun that throws real shadows, worked out once when the place opens. */
export interface DaySun {
  cast: true;
  dir: Three;
  middle: Three;
  /** Half of the side of the square that gets shadows, in metres. */
  wide: number;
  colour: Three;
  shade: Three;
}
/** The last sun of an evening, which comes in over the roofs on one side: from z, to z, and how high they are. */
export interface LowSun {
  cast?: undefined;
  dir: Three;
  colour: Three;
  wall: number;
  roofs: Three[];
}
type Area = [x0: number, x1: number, z0: number, z1: number];
type Canal = [x0: number, x1: number, z0: number, z1: number];
/** The ground. How it is painted was written by design/2026-12-30-painted/view/floors.js, for the graphics card. */
export interface Floor {
  /** From a place `u` on the ground, in metres, to its colour `c`. */
  paint: string;
  /** The paintings it is made of. */
  map: string;
  table?: string;
  /** No puddles. By day the shadows lie on it. */
  dry?: boolean;
  /** The water next to it hardly moves. */
  still?: boolean;
  side: number;
  /** One long step across the place: at which z, and how high. */
  step?: [z: number, high: number];
}
export interface Water {
  /** x, height, z, radius. */
  pool?: [number, number, number, number];
  /** Where the curtain falls from: x, height, z, half width. */
  fall?: [number, number, number, number];
  /** Parts of a round pool: x, height, z, radius, from, how much. */
  slices?: [number, number, number, number, number, number][];
  jets?: [number, number, number, number, number][];
  canal?: [...Canal, number];
  canals?: [...Canal, number][];
  /** Falls without a pool: x, top, z, half width, foot. */
  falls?: [number, number, number, number, number][];
}
export interface Part {
  name: string;
  sheet: string;
  /** x, height, z, turn: once for each time it stands in the place. */
  spots: number[][];
  xyz: Float32Array;
  uv: Float32Array;
  shade: Uint8Array;
  index: Uint16Array | Uint32Array;
  /** It moves, comes or goes: the place doesn't draw it, whoever moves it does (live.ts). */
  live?: boolean;
}
export interface GateSpot {
  /** The id of the place it leads to. */
  to: string;
  x: number;
  z: number;
  /** Which way it looks: 0 is towards us. */
  turn: number;
  /** What stops one there, and what the camera may not stand in. */
  stops: Pick<Walk, "boxes" | "solids">;
}
/** What stands in a place of the world: written by packages/world/model/town.mjs. */
export interface PlaceData {
  pictures: string[];
  /** Where each tree and table is in their painting, and how wide it is next to its height. */
  boxes: Record<string, [number, number, number, number, number]>;
  cards: [name: string, x: number, z: number, high: number, y?: number][];
  /** Round house numbers: which one, x, height, z. */
  numbers: [number, number, number, number][];
  /** From, to, how low it hangs, and how many lamps are on it. */
  cables: [Three, Three, number, number][];
  lamps: Three[];
  lights: Three[];
  /** What lights the painted things, when it isn't every lamp: x, height, z, red, green and blue. */
  lit?: number[][];
  towers?: [x: number, z: number, wide: number, high: number, twist?: number][];
  floor: Floor;
  mood: Mood;
  water?: Water;
  /** What gives light of its own at night: x, height, z, red, green, blue, and how far one sees it. */
  glows?: [number, number, number, number, number, number, number][];
  /** What only the street of chemistry has. */
  lab?: LabData;
  /** Small lights that drift over the grass. */
  flies?: { count: number; area: Area; high: [number, number]; colour: Three };
  /** Leaves or snow that come down slowly. */
  leaves?: { count: number; area: Area; high: number; size?: number; colours: Three[] };
  /** What rises far behind the houses, cut out of a painting: where it is there, and x, z, turn, width and height. */
  flats?: [
    sheet: string,
    u0: number,
    v0: number,
    u1: number,
    v1: number,
    x: number,
    z: number,
    turn: number,
    wide: number,
    high: number,
  ][];
  start: [x: number, z: number, yaw: number];
  walk: Walk;
  gates: GateSpot[];
  /** The opening of a gate: how high its middle is, and how far its edge is from there in every direction. */
  hole: { middle: number; reach: number[] };
}

type Packed = {
  name: string;
  sheet: string;
  spots: number[][];
  live?: boolean;
  at: [Three, Three];
  on: [number[], number[]];
};
/**
 * Brings a place, and gives every point its true measure back. A gate that leads to one of `shut` isn't there at all: not
 * its ring, not its sign, and nothing stops one where it would stand.
 */
export async function readPlace(
  url: string,
  count: (n: number) => void,
  signal: AbortSignal,
  shut: readonly string[] = [],
) {
  const blob: Blob3D = unpack(await bytes(url, count, signal));
  const place = blob.place as PlaceData & { parts: Packed[] };
  const closed = place.gates.filter((g) => shut.includes(g.to));
  place.gates = place.gates.filter((g) => !shut.includes(g.to));
  for (const { stops } of place.gates) {
    place.walk.boxes.push(...stops.boxes);
    place.walk.solids.push(...stops.solids);
  }
  const gone = (name: string, [x, , z]: number[]) =>
    (name === "gate" || name.startsWith("sign-to-")) && closed.some((g) => g.x === x && g.z === z);
  const real = (v: Uint16Array, [lo, step]: [number[], number[]]) => {
    const n = lo.length;
    return Float32Array.from(v, (a, i) => (lo[i % n] ?? 0) + a * (step[i % n] ?? 0));
  };
  const parts: Part[] = place.parts.map(({ name, sheet, live, spots, at, on }, i) => ({
    name,
    sheet,
    live,
    spots: spots.filter((at) => !gone(name, at)),
    xyz: real(blob[`P${i}`] as Uint16Array, at),
    uv: real(blob[`U${i}`] as Uint16Array, on),
    shade: blob[`S${i}`] as Uint8Array,
    index: blob[`I${i}`] as Uint16Array | Uint32Array,
  }));
  return { place: place as PlaceData, parts };
}
