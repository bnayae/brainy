import { type Blob3D, bytes, unpack } from "../street/load";
import type { LabData } from "./lab/data";
import type { TownPlace } from "./places";
import { arms, turned } from "./signs";
import type { Walk } from "./walk";
import { whole } from "./whole";

type Three = [number, number, number];
/** The colours of an hour of the day. Three numbers are red, green and blue, and 1 leaves a colour as it was painted. */
export interface Mood {
  /** By day no lamp gives light. */
  day?: boolean;
  mist: Three;
  /** How much of it there is far away, from 0 to 1. Without it, 0.8. */
  haze?: number;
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
  /**
   * There is no power until somebody brings it back: x and z of where it comes from. How far it has come is `PlaceScene.power`. What
   * it hasn't reached lies in the light of the moon, and its windows are dark.
   */
  power?: [x: number, z: number];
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
  /** Seen only from the side it looks to: letters without a board, whose backs would be the wrong way round. */
  single?: boolean;
  /** A thing for itself, that something else takes hold of by its name. */
  apart?: boolean;
  /** Fewer triangles, for where it is always far away (model/thin.mjs). Only what is heavy has them. */
  thin?: Uint16Array | Uint32Array;
}
export interface GateSpot {
  /** The id of the place it leads to. */
  to: string;
  x: number;
  z: number;
  /** Which way it looks: 0 is towards us. */
  turn: number;
  /** Which way one looks who comes out of it, where something large stands right before it. */
  looks?: number;
  /** It lies on the ground: there is no ring, and one steps onto it. */
  lies?: true;
  /** What stops one there, and what the camera may not stand in. */
  stops: Pick<Walk, "boxes" | "solids">;
}
/** A gate that is another way through than the ring that the file holds (ways/). */
export interface Moved {
  to: string;
  x: number;
  z: number;
  turn: number;
  /** It leads nowhere yet. */
  sleeps: boolean;
  /** What stops one there, seen from it: x, z, half width, half depth, and how high it is. */
  boxes: readonly (readonly [number, number, number, number, number])[];
  /** Where its sign hangs, seen from it. */
  sign?: readonly [number, number, number];
  /** What the place has there otherwise: things of a name that stand closer than so many metres. */
  clears?: { names: readonly string[]; near: number };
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
  /** What shares a painting is drawn in pieces of about so many triangles, and a piece only while it is in the picture. */
  pieces?: number;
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

/** Some parts stand there larger than they were made, and so does what stops one there, in the middle of it or beside. */
export function enlarge(
  { walk }: Pick<PlaceData, "walk">,
  parts: readonly Part[],
  larger: Readonly<Record<string, number>>,
) {
  for (const part of parts) {
    const by = larger[part.name];
    if (!by) continue;
    for (let i = 0; i < part.xyz.length; i++) part.xyz[i] = (part.xyz[i] ?? 0) * by;
    const [low, high] = [0, 2].map((axis) => {
      let [a, b] = [0, 0];
      for (let i = axis; i < part.xyz.length; i += 3) {
        a = Math.min(a, part.xyz[i] ?? 0);
        b = Math.max(b, part.xyz[i] ?? 0);
      }
      return [a / by, b / by] as const;
    }) as [readonly [number, number], readonly [number, number]];
    for (const [x = 0, , z = 0, turn = 0] of part.spots) {
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      for (const box of [...walk.boxes, ...walk.solids] as number[][]) {
        const [bx = 0, bz = 0, bt = 0, wide = 0, deep = 0] = box;
        const [a, b] = [(bx - x) * c - (bz - z) * s, (bx - x) * s + (bz - z) * c];
        const within = (v: number, [from, to]: readonly [number, number]) => v > from - 0.1 && v < to + 0.1;
        // Whatever turns with it and lies inside of it belongs to it.
        if (Math.abs(bt - turn) > 0.01 || !within(a, low) || !within(b, high)) continue;
        box[0] = x + (a * c + b * s) * by;
        box[1] = z + (b * c - a * s) * by;
        box[3] = wide * by;
        box[4] = deep * by;
        for (const i of [5, 6]) if (box.length > 6) box[i] = (box[i] ?? 0) * by;
      }
    }
  }
}

/** How much lower a sign hangs on the face of its ring than it would stand on top, in metres. */
const LOWER = 0.14;

type Packed = {
  name: string;
  sheet: string;
  spots: number[][];
  live?: boolean;
  at: [Three, Three];
  on: [number[], number[]];
  single?: boolean;
  apart?: boolean;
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
  moved: readonly Moved[] = [],
) {
  const blob: Blob3D = unpack(await bytes(url, count, signal));
  const place = blob.place as PlaceData & { parts: Packed[] };
  const closed = place.gates.filter((g) => shut.includes(g.to));
  place.gates = place.gates.filter((g) => !shut.includes(g.to));
  const from = new Map(place.gates.map((g) => [g.to, { x: g.x, z: g.z }]));
  for (const { to, sleeps, x, z, turn, boxes } of moved) {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    for (const [a, b, w, d, high] of boxes) {
      const there: [number, number, number, number, number] = [
        x + a * c + b * s,
        z - a * s + b * c,
        turn,
        w,
        d,
      ];
      place.walk.boxes.push(there);
      // Nor does the camera stand in it.
      place.walk.solids.push([...there, 0, high]);
    }
    const gate = place.gates.find((g) => g.to === to);
    const spot = { to, x, z, turn, stops: { boxes: [], solids: [] } };
    if (gate && !sleeps) Object.assign(gate, spot);
    // It stands where there never was a ring.
    else if (!sleeps) place.gates.push(spot);
  }
  for (const { stops } of place.gates) {
    place.walk.boxes.push(...stops.boxes);
    place.walk.solids.push(...stops.solids);
  }
  const gone = (name: string, [x, , z]: number[]) =>
    (name === "gate" || name.startsWith("sign-to-")) && closed.some((g) => g.x === x && g.z === z);
  /** A ring whose way through is something else now isn't there, and its sign hangs where that one stands. */
  const spotsOf = (name: string, spots: number[][]) =>
    spots
      .filter((at) => !gone(name, at))
      .flatMap((at) => {
        const it = moved.find(({ to }) => {
          const was = from.get(to);
          return was?.x === at[0] && was?.z === at[2];
        });
        if (!it || (name !== "gate" && !name.startsWith("sign-to-"))) return [at];
        if (name === "gate" || !it.sign) return [];
        const [a, b, d] = it.sign;
        const [c, s] = [Math.cos(it.turn), Math.sin(it.turn)];
        return [[it.x + a * c + d * s, (at[1] ?? 0) + b, it.z - a * s + d * c, it.turn, ...at.slice(4)]];
      });
  const cleared = (name: string, [x = 0, , z = 0]: number[]) =>
    moved.some((w) => w.clears?.names.includes(name) && Math.hypot(x - w.x, z - w.z) < w.clears.near);
  const real = (v: Uint16Array, [lo, step]: [number[], number[]]) => {
    const n = lo.length;
    return Float32Array.from(v, (a, i) => (lo[i % n] ?? 0) + a * (step[i % n] ?? 0));
  };
  const [startX, startZ] = place.start;
  const parts: Part[] = place.parts.map(({ name, sheet, live, spots, at, on, single, apart }, i) => {
    const xyz = real(blob[`P${i}`] as Uint16Array, at);
    const gate = moved.find((w) => !w.sleeps && w.to === arms[name]);
    const wide = gate ? xyz.reduce((most, v, k) => (k % 3 ? most : Math.max(most, v)), 0) : 0;
    return whole({
      name,
      sheet,
      live,
      single,
      apart,
      spots: gate
        ? spots.map((spot) => turned(spot, wide, gate, { x: startX, z: startZ }))
        : spotsOf(name, spots).filter((at) => !cleared(name, at)),
      xyz,
      uv: real(blob[`U${i}`] as Uint16Array, on),
      shade: blob[`S${i}`] as Uint8Array,
      index: blob[`I${i}`] as Uint16Array | Uint32Array,
      thin: blob[`T${i}`] as Uint16Array | Uint32Array | undefined,
    });
  });
  const ring = place.parts.find((p) => p.name === "gate");
  const rings = ring ? spotsOf("gate", ring.spots) : [];
  return {
    place: place as PlaceData,
    parts: parts.flatMap((part) => {
      const [at = []] = part.spots;
      const over = part.name.startsWith("sign-to-") && rings.some(([x, , z]) => x === at[0] && z === at[2]);
      return ring && over ? onFaces(part, -ring.at[0][2]) : [part];
    }),
  };
}
/**
 * The sign of a ring, on both of its faces. In the middle of its top, where the files have it, the ring would hide the foot
 * of the words from whoever stands before it. Each of the two is seen from its own side only, or the words of the one behind
 * would come out under the one in front. `deep`: from the middle of the ring to its face.
 */
function onFaces(part: Part, deep: number): Part[] {
  const { xyz, index, spots } = part;
  const at = (i: number) => [0, 1, 2].map((k) => xyz[(index[i] as number) * 3 + k] as number) as Three;
  const half = xyz.reduce((most, v, i) => (i % 3 === 2 ? Math.max(most, v) : most), 0);
  return [1, -1].map((way) => {
    const mine: number[] = [];
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [at(i), at(i + 1), at(i + 2)];
      // Which way the triangle looks, along the depth of the ring. What looks at the ring is left out.
      const looks = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (looks * way > -1e-6) mine.push(...index.slice(i, i + 3));
    }
    const out = way * (deep + half);
    return {
      ...part,
      single: true,
      index: Uint16Array.from(mine),
      spots: spots.map(([x = 0, y = 0, z = 0, turn = 0, ...more]) => [
        x + out * Math.sin(turn),
        y - LOWER,
        z + out * Math.cos(turn),
        turn,
        ...more,
      ]),
    };
  });
}
/** Trees step aside from where one plays, and with them what stops one there. */
export function makeRoom({ cards, walk }: PlaceData, aside: TownPlace["aside"] = []) {
  const at = (a: number, b: number, x: number, z: number) => Math.hypot(a - x, b - z) < 0.05;
  for (const [x, z, toX, toZ] of aside) {
    for (const c of cards) if (at(c[1], c[2], x, z)) [c[1], c[2]] = [toX, toZ];
    for (const p of walk.posts) if (at(p[0], p[1], x, z)) [p[0], p[1]] = [toX, toZ];
    for (const b of walk.solids) if (at(b[0], b[1], x, z)) [b[0], b[1]] = [toX, toZ];
  }
}
