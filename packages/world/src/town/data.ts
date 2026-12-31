import { type Blob3D, bytes, unpack } from "../street/load";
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
  /** What the leaves of the trees are multiplied by. */
  leaf?: Three;
  sun?: DaySun | LowSun;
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
type Canal = [x0: number, x1: number, z0: number, z1: number];
export type Floor =
  | { kind: "table"; tile: number; x: number; z: number; w: number; dry?: undefined; still?: undefined }
  | {
      kind: "square";
      x: number;
      z: number;
      rails: [number, number];
      tram: Three;
      canal: Canal;
      dry?: undefined;
      still?: undefined;
    }
  | {
      kind: "cut";
      dry: true;
      still: true;
      size: [number, number];
      warm: { at: [number, number]; count: [number, number] };
      pale: [number, number];
      canal: Canal;
      seed: [number, number];
      share: number;
      colours: Three[];
    };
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
}
export interface GateSpot {
  /** The id of the place it leads to. */
  to: string;
  x: number;
  z: number;
  /** Which way it looks: 0 is towards us. */
  turn: number;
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
  towers?: [x: number, z: number, wide: number, high: number, twist?: number][];
  floor: Floor;
  mood: Mood;
  water?: Water;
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
  at: [Three, Three];
  on: [number[], number[]];
};
/** Brings a place, and gives every point its true measure back. */
export async function readPlace(url: string, count: (n: number) => void, signal: AbortSignal) {
  const blob: Blob3D = unpack(await bytes(url, count, signal));
  const place = blob.place as PlaceData & { parts: Packed[] };
  const real = (v: Uint16Array, [lo, step]: [number[], number[]]) => {
    const n = lo.length;
    return Float32Array.from(v, (a, i) => (lo[i % n] ?? 0) + a * (step[i % n] ?? 0));
  };
  const parts: Part[] = place.parts.map(({ name, sheet, spots, at, on }, i) => ({
    name,
    sheet,
    spots,
    xyz: real(blob[`P${i}`] as Uint16Array, at),
    uv: real(blob[`U${i}`] as Uint16Array, on),
    shade: blob[`S${i}`] as Uint8Array,
    index: blob[`I${i}`] as Uint16Array | Uint32Array,
  }));
  return { place: place as PlaceData, parts };
}
