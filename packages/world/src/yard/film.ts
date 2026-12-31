import { MathUtils } from "three";
import type { Member, Spots } from "../band";
import type { Clip } from "../music";

// The camera of a long show, as at a real concert: it rises over the people and goes around the band, and then other
// shots follow, each from a strong beat. All of it is slow. Behind the band nothing was built, so it never goes there.

type Point = [x: number, y: number, z: number];
type Side = 1 | -1;
/** Where a camera is, what it looks at, and how wide it sees, in degrees from top to bottom. */
export interface View {
  eye: readonly [x: number, y: number, z: number];
  look: readonly [x: number, y: number, z: number];
  fov: number;
}
/** The middle of the band. */
const BAND: Point = [0, 2.5, -10.9];
/** How far around the band the camera may go to each side, in degrees. Further on one sees where things have no back. */
export const ARC = 78;
/** Seconds: the way over the people and around, a wide shot, a close one, and the last one with everybody. */
const LONG = { first: 10, wide: 6.5, close: 4, last: 4 };
/** How long a strong hit is waited for, and else the next beat will do. */
const PATIENCE = 1.6;
const [NARROW, OPEN] = [24, 62];

const { clamp, lerp, smoothstep, degToRad } = MathUtils;
const mix = (a: Point, b: Point, k: number) => a.map((v, i) => lerp(v, b[i] as number, k)) as Point;
/** A place around another one. At 0 degrees it is in front of it, on the side of the people. */
const around = ([x, , z]: Point, deg: number, far: number, y: number): Point => [
  x + far * Math.sin(degToRad(deg)),
  y,
  z + far * Math.cos(degToRad(deg)),
];
/** What has to be seen at the place that is looked at, in metres. */
interface Frame {
  eye: Point;
  look: Point;
  wide: number;
  high: number;
}
/** `u` goes from 0 to 1 over the shot. */
type Shot = (u: number) => Frame;
/** The camera starts and stops softly inside a shot, and never stands quite still. */
const soft = (u: number) => lerp(u, smoothstep(u, 0, 1), 0.6);

/** From behind the people up over their heads, and on around the band without a stop. */
const first =
  (side: Side): Shot =>
  (u) => {
    const k = smoothstep(u, -0.08, 0.58);
    const up = mix([-1.6 * side, 2.9, 17.4], [0, 6.4, 2.5], k);
    const turn = side * ARC * 0.8 * smoothstep(u, 0.36, 1);
    const ring = around(BAND, turn, lerp(12.4, 9.6, u), lerp(6.4, 3.6, smoothstep(u, 0.45, 1)));
    return { eye: mix(up, ring, smoothstep(u, 0.3, 0.66)), look: BAND, wide: 9.5, high: 4.6 };
  };
/** Around the band, from one side to the other. */
const orbit =
  (side: Side): Shot =>
  (u) => ({
    eye: around(BAND, side * lerp(-52, 52, soft(u)), 9.8, 3.4 + Math.sin(u * Math.PI) * 1.1),
    look: BAND,
    wide: 8.5,
    high: 4,
  });
/** Up from the floor, with the band below. */
const rise =
  (side: Side): Shot =>
  (u) => ({
    eye: mix([side * 4.2, 1.75, -3.4], [side * 2, 6.6, -1.2], soft(u)),
    look: mix([0, 2.6, -10.6], BAND, u),
    wide: 8.5,
    high: 4,
  });
/** Close to one of them, and slowly around. `aside` turns the way to where nobody else stands in between. */
const FROM: Record<Member, { deg: number; far: number; y: number; at: number; aside?: number }> = {
  decoder: { deg: 26, far: 3.7, y: 2.5, at: 1.3 },
  runner: { deg: 24, far: 3.6, y: 2.4, at: 1.3 },
  surfer: { deg: 24, far: 3.6, y: 2.4, at: 1.3 },
  android: { deg: 16, far: 3.8, y: 2.9, at: 1.35, aside: -22 },
  builder: { deg: 30, far: 3.9, y: 3.6, at: 1.05 },
};
const close =
  (who: Member, spots: Spots, side: Side): Shot =>
  (u) => {
    const { x, y, z, facing } = spots[who];
    const { deg, far, y: high, at, aside = 0 } = FROM[who];
    const look: Point = [x, y + at, z];
    const turn = (facing * 180) / Math.PI + aside + side * lerp(-deg, deg, soft(u));
    return { eye: around(look, turn, lerp(far + 0.5, far, u), high), look, wide: 1.8, high: 2.1 };
  };
/** Everybody together at the end, from further and further. */
const last: Shot = (u) => ({
  eye: mix([0, 3, -2.4], [0, 4.6, 3.4], soft(u)),
  look: BAND,
  wide: 10,
  high: 4.6,
});

/** What the picture shows, in a frame that is so wide for its height. */
function seen({ eye, look, wide, high }: Frame, aspect: number): View {
  const far = Math.hypot(...eye.map((v, i) => v - (look[i] as number)));
  const half = Math.max(high / 2, wide / 2 / aspect);
  return { eye, look, fov: clamp((2 * Math.atan(half / far) * 180) / Math.PI, NARROW, OPEN) };
}

const shuffled = <T>(all: readonly T[], random: () => number) => {
  const out = [...all];
  for (let i = out.length - 1; i > 0; i--) {
    const k = Math.floor(random() * (i + 1));
    [out[i], out[k]] = [out[k] as T, out[i] as T];
  }
  return out;
};

export class Film {
  /** When each shot begins, and its name. */
  readonly shots: readonly { from: number; name: string }[];
  #shots: { from: number; to: number; name: string; shot: Shot }[] = [];

  /** `before` is the order of the film before this one, so that this one is another. */
  constructor(clip: Clip, spots: Spots, members: readonly Member[], before = "", random = Math.random) {
    // A few tries are enough: with more than one shot there are many orders.
    for (let i = 0; i < 20 && (!i || this.order === before); i++) this.#cut(clip, spots, members, random);
    this.shots = this.#shots;
  }
  get order() {
    return this.#shots.map((s) => s.name).join();
  }
  #cut({ seconds, hits, beats }: Clip, spots: Spots, members: readonly Member[], random: () => number) {
    const side = (): Side => (random() < 0.5 ? 1 : -1);
    const wide = shuffled(["orbit", "rise"] as const, random);
    const faces = shuffled(members, random);
    /** The first strong hit from here on, or a beat. */
    const beat = (from: number) =>
      hits.find(([at]) => at >= from && at < from + PATIENCE)?.[0] ?? beats.find((at) => at >= from) ?? from;
    const s = side();
    this.#shots = [];
    const add = (from: number, name: string, shot: Shot) => {
      const old = this.#shots.at(-1);
      if (old) old.to = from;
      this.#shots.push({ from, to: seconds, name, shot });
    };
    add(0, `first${s}`, first(s));
    let at = beat(LONG.first);
    // One close, one wide, and so on, and always time for the last one.
    for (let i = 0; at + LONG.close + LONG.last < seconds; i++) {
      const w = side();
      const who = faces[(i >> 1) % faces.length];
      if (i % 2 === 0 && who) add(at, `${who}${w}`, close(who, spots, w));
      else if (at + LONG.wide + LONG.last < seconds) {
        const which = wide[(i >> 1) % 2] as "orbit" | "rise";
        add(at, `${which}${w}`, (which === "orbit" ? orbit : rise)(w));
        at = beat(at + LONG.wide);
        continue;
      }
      at = beat(at + LONG.close);
    }
    if (at + 1.5 < seconds) add(at, "last", last);
  }

  at(t: number, aspect: number): View {
    const now = this.#shots.findLast((s) => s.from <= t) ?? this.#shots[0];
    if (!now) return still(aspect);
    return seen(now.shot(clamp((t - now.from) / (now.to - now.from), 0, 1)), aspect);
  }
}
/** For whoever asked for less motion: one wide picture that doesn't move. */
export const still = (aspect: number): View =>
  seen({ eye: [0, 3.6, 1.2], look: BAND, wide: 11.5, high: 5 }, aspect);
