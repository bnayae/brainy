import { MathUtils } from "three";

// How the cow moves, second by second: only numbers, so it can be checked without a picture.

/** Four numbers of a foot: how far ahead and how high it is on the ground, and how it is turned. */
type Foot = [ahead: number, up: number, turn: number];
type Four<T> = [T, T, T, T];
/** How she stands now. Lengths are in metres and turns in radians. */
export interface Pose {
  /** Her body: ahead, up, how it is turned, and how much it is squeezed. */
  x: number;
  up: number;
  pitch: number;
  roll: number;
  squeeze: number;
  /** Her head: to her left, down, to its side, and moved. */
  yaw: number;
  nod: number;
  tilt: number;
  hx: number;
  hy: number;
  hz: number;
  /** From 0, shut, to 1, and how far the jaw is to the side. */
  mouth: number;
  side: number;
  /** Her tongue stays inside. */
  chews: boolean;
  /** From 0 to 1, and eyes that smile. */
  eye: number;
  happy: boolean;
  brow: number;
  gaze: [side: number, up: number];
  /** Both ears, each of them, the fringe, and the tail: down, to the side, and curled. */
  ears: number;
  earL: number;
  earR: number;
  fringeX: number;
  fringeZ: number;
  tail: number;
  wag: number;
  curl: number;
  /** From 0, on the ground, to 1, in the air, and how the legs are folded there. */
  air: number;
  feet: Four<Foot>;
}
const down = (): Four<Foot> => [
  [0, 0, 0],
  [0, 0, 0],
  [0, 0, 0],
  [0, 0, 0],
];
export const newPose = (): Pose => ({
  x: 0,
  up: 0,
  pitch: 0,
  roll: 0,
  squeeze: 1,
  yaw: 0,
  nod: 0,
  tilt: 0,
  hx: 0,
  hy: 0,
  hz: 0.05,
  mouth: 0,
  side: 0,
  chews: false,
  eye: 1,
  happy: false,
  brow: 0,
  gaze: [0, 0],
  ears: 0,
  earL: 0,
  earR: 0,
  fringeX: 0,
  fringeZ: 0,
  tail: 0,
  wag: 0,
  curl: 0,
  air: 0,
  feet: down(),
});

/** When everything happens, in seconds since the food was held out. */
export const WHEN = {
  see: 0.9,
  reach: 1.75,
  bite: 2.45,
  chew: 2.75,
  swallow: 5.15,
  hop: 5.75,
  again: 6.66,
  /** A glass is there, one walks to her side, kneels and puts it under her. */
  glass: 7.7,
  walk: 8.45,
  calm: 9,
  kneel: 9.9,
  beside: 10,
  set: 11.55,
  milk: 11.9,
  full: 14.9,
  rise: 15.2,
  up: 16.5,
  end: 18.4,
} as const;

/** From 0 to 1 between two moments, softly. */
export const between = (a: number, b: number, t: number) => MathUtils.smoothstep(t, a, b);
type Key = readonly [at: number, value: number, way?: "in" | "out"];
/** Goes from one value to the next, softly, or fast at one of its ends. */
export function along(keys: readonly Key[], t: number): number {
  const first = keys[0] as Key;
  if (t <= first[0]) return first[1];
  for (let i = 1; i < keys.length; i++) {
    const [b, y, way] = keys[i] as Key;
    if (t >= b) continue;
    const [a, x] = keys[i - 1] as Key;
    const u = (t - a) / (b - a);
    const k = way === "in" ? u * u : way === "out" ? 1 - (1 - u) ** 2 : u * u * (3 - 2 * u);
    return x + (y - x) * k;
  }
  return (keys.at(-1) as Key)[1];
}

/** How far she turns her head to whoever feeds her. */
const TURN = -0.72;
/** How high the second jump is. */
const HOP = 0.374;
const HOPS = { down: 0.24, air: 0.5, land: 0.1, rest: 0.34 } as const;
interface Hop {
  up: number;
  squeeze: number;
  air: number;
  push: number;
  land: number;
  /** How much of the time in the air is over. */
  u: number;
}
/** Down, up in the air, and down again. `low` is how low she is already, after the jump before. */
function hopAt(t: number, from: number, high: number, low = 0): Hop | null {
  const { down, air, land, rest } = HOPS;
  const s = t - from;
  if (s < 0 || s > down + air + land + rest) return null;
  const u = MathUtils.clamp((s - down) / air, 0, 1);
  if (s < down) {
    const k = Math.max(Math.sin((Math.min(1, (s / down) * 1.12) * Math.PI) / 2), low);
    return { up: -0.085 * k, squeeze: 1 - 0.1 * k, air: 0, push: k, land: 0, u };
  }
  if (s < down + air)
    return {
      up: -0.085 * (1 - between(0, 0.12, u)) + 4 * high * u * (1 - u),
      squeeze: 1 + 0.07 * Math.sin(Math.PI * u) * (1 - u * 0.7) - 0.03 * u,
      air: between(0.05, 0.24, u) * (1 - between(0.8, 0.98, u)),
      push: 0,
      land: 0,
      u,
    };
  const v = s - down - air;
  const k =
    v < land
      ? Math.sin(((v / land) * Math.PI) / 2)
      : Math.cos((Math.min(1, (v - land) / rest) * Math.PI) / 2);
  const over = v > land ? Math.sin(((v - land) / rest) * Math.PI) * 0.022 : 0;
  return { up: -0.075 * k + over, squeeze: 1 - 0.11 * k + over, air: 0, push: 0, land: k, u };
}
/** A lid that comes down for a moment. */
const blink = (t: number, at: number, eye: number) =>
  t > at && t < at + 0.13 ? (t < at + 0.04 || t > at + 0.09 ? 0.6 : 0.2) : eye;
/** One ear shakes off a fly. */
const flick = (t: number, at: number) =>
  Math.max(0, Math.sin((t - at) * 17)) * between(at, at + 0.03, t) * (1 - between(at + 0.18, at + 0.24, t));

/** She sees the food, reaches for it, bites, chews and jumps for joy, and then stands still and gives milk. */
export function fed(t: number): Pose {
  return t > WHEN.calm ? gives(t) : eats(t);
}
function eats(t: number): Pose {
  const w = WHEN;
  const p = newPose();
  const breath = Math.sin(t * 2.2);
  p.squeeze = 1 + 0.006 * breath;
  // The head: out to the field, then to the food, back to chew, and up to whoever feeds her.
  p.yaw = along(
    [
      [0, TURN * 0.45],
      [w.see - 0.05, TURN * 0.45],
      [w.see + 0.35, TURN * 1.08, "out"],
      [w.see + 0.6, TURN],
      [w.bite, TURN],
      [w.chew + 0.5, TURN * 0.92],
      [w.swallow, TURN * 0.92],
      [w.calm, TURN],
    ],
    t,
  );
  p.nod = along(
    [
      [0, 0.1],
      [w.see, 0.12],
      [w.see + 0.32, -0.03, "out"],
      [w.see + 0.7, 0],
      [w.reach, 0.02],
      [w.bite - 0.12, -0.25],
      [w.bite, -0.14],
      [w.chew + 0.35, 0.02],
      [w.swallow - 0.25, 0.03],
      [w.swallow, 0.17],
      [w.swallow + 0.28, -0.05],
      [w.hop, 0.02],
    ],
    t,
  );
  p.hx = along(
    [
      [w.see, 0],
      [w.see + 0.4, 0.015],
      [w.reach, 0],
      [w.bite - 0.04, 0.095],
      [w.bite + 0.12, 0.09],
      [w.chew + 0.35, -0.01],
      [w.chew + 0.8, 0],
    ],
    t,
  );
  p.x = along(
    [
      [w.reach, 0],
      [w.bite - 0.04, 0.05],
      [w.bite + 0.12, 0.045],
      [w.chew + 0.45, 0],
    ],
    t,
  );
  p.hy =
    0.006 * breath +
    along(
      [
        [w.see, 0],
        [w.see + 0.35, 0.035, "out"],
        [w.reach, 0.02],
        [w.bite - 0.04, 0.05],
        [w.bite + 0.12, 0.04],
        [w.chew + 0.4, 0],
        [w.swallow - 0.2, 0],
        [w.swallow, -0.03],
        [w.swallow + 0.3, 0.02],
        [w.hop, 0],
      ],
      t,
    );
  p.tilt = along(
    [
      [0, 0.03],
      [w.see + 0.3, 0.03],
      [w.see + 0.62, 0.17],
      [w.reach - 0.05, 0.17],
      [w.reach + 0.35, 0.04],
      [w.bite, 0.05],
      [w.chew + 0.4, -0.05],
      [w.swallow, -0.05],
      [w.swallow + 0.4, 0.06],
    ],
    t,
  );
  p.ears = along(
    [
      [0, 0.1],
      [w.see, 0.1],
      [w.see + 0.16, -0.42, "out"],
      [w.see + 0.5, -0.26],
      [w.bite, -0.1],
      [w.chew + 0.4, 0.14],
      [w.swallow, 0.14],
      [w.swallow + 0.22, -0.38, "out"],
      [w.hop, -0.2],
    ],
    t,
  );
  p.earR = 0.55 * flick(t, 0.35);
  p.mouth = along(
    [
      [0, 0],
      [w.see + 0.3, 0],
      [w.see + 0.55, 0.16],
      [w.reach, 0.1],
      [w.bite - 0.16, 0.88],
      [w.bite - 0.03, 0.82],
      [w.bite + 0.07, 0.1, "in"],
      [w.chew, 0.1],
    ],
    t,
  );
  p.eye = t > w.bite && t < w.swallow ? 0.6 : 1;
  if (t > w.chew - 0.1 && t < w.swallow - 0.05) {
    // As cows do: down, to the side and up, with the head and the ears a little behind.
    const turn = (t - w.chew) * 2.05;
    const u = turn - Math.floor(turn);
    const much =
      between(w.chew - 0.1, w.chew + 0.2, t) * (1 - between(w.swallow - 0.35, w.swallow - 0.05, t));
    const wave = (late: number) => much * Math.sin(2 * Math.PI * (u - late));
    p.mouth = 0.03 + 0.3 * much * Math.sin(Math.PI * u) ** 1.3;
    p.side = 0.026 * wave(0);
    p.nod += 0.03 * wave(0.12);
    p.tilt += 0.03 * wave(0);
    p.ears += 0.1 * wave(0.25);
    p.chews = true;
    p.happy = t > w.chew + 0.45;
  }
  if (t >= w.swallow - 0.1 && t < w.swallow + 0.06) p.happy = true;
  if (t >= w.swallow)
    p.mouth = along(
      [
        [w.swallow, 0.02],
        [w.swallow + 0.1, 0.02],
        [w.swallow + 0.38, 0.45],
        [w.hop, 0.35],
      ],
      t,
    );
  p.brow = along(
    [
      [w.see, 0],
      [w.see + 0.2, 0.018, "out"],
      [w.reach, 0.006],
      [w.bite, 0.012],
      [w.chew + 0.4, 0],
      [w.swallow, 0],
      [w.swallow + 0.2, 0.02],
      [w.calm, 0.004],
    ],
    t,
  );
  for (const at of [0.62, 1.5]) p.eye = blink(t, at, p.eye);
  // The tail is slow, and then wild.
  const wild = between(w.swallow, w.hop, t) * (1 - 0.75 * between(w.again + 1.2, w.calm - 0.3, t));
  p.wag =
    (0.35 + 0.25 * between(w.see, w.see + 0.4, t)) * Math.sin(t * 2.6) * (1 - wild) +
    wild * Math.sin(t * 10.5);
  p.curl = p.wag * 0.6;
  p.tail = 0.1 + 0.55 * wild;
  if (t >= w.hop) jumps(p, t, breath);
  if (t > w.calm - 0.95) p.happy = false;
  return p;
}
/** Two jumps, and a head that is held to the side after them. */
function jumps(p: Pose, t: number, breath: number) {
  const w = WHEN;
  const one = hopAt(t, w.hop, HOP * 0.727);
  const two = hopAt(t, w.again, HOP, one ? one.land * 0.88 : 0);
  const h = two ?? one;
  p.eye = 1;
  p.happy = true;
  p.mouth = along(
    [
      [w.hop, 0.35],
      [w.hop + 0.24, 0.25],
      [w.hop + 0.45, 1],
      [w.hop + 0.8, 0.75],
      [w.again + 0.1, 0.4],
      [w.again + 0.45, 1],
      [w.again + 0.95, 0.8],
      [w.again + 1.5, 0.45],
      [w.calm, 0.4],
    ],
    t,
  );
  if (!h) {
    if (t > w.again + 1.15) {
      p.tilt += 0.1 * between(0, 0.5, t - w.again - 1.15);
      p.up = 0.006 * breath;
    }
    return;
  }
  const over = Math.sin(Math.PI * h.u);
  const way = h === two ? 1 : -1;
  p.up = h.up;
  p.squeeze = h.squeeze;
  p.air = h.air;
  p.pitch =
    (h === one ? 0.2 : 0.24) *
      Math.sin(Math.PI * h.u + 0.55) *
      between(0, 0.12, h.u) *
      (1 - between(0.86, 1, h.u)) -
    0.03 * h.land;
  p.roll = 0.06 * way * over;
  p.nod += 0.1 * h.push - 0.12 * over + 0.12 * h.land;
  p.hy += -0.045 * h.push + 0.02 * over - 0.05 * h.land;
  p.tilt += 0.1 * way * over;
  const flies = h.u > 0 && h.u < 1;
  for (const foot of p.feet) {
    foot[1] = flies ? Math.max(0, p.up - 0.02) * (h.u < 0.5 ? 0.55 : 0.8) : 0;
    foot[2] = h.u > 0 && h.u < 0.3 ? -0.5 * between(0, 0.12, h.u) : 0;
  }
}
/** She looks at who kneels beside her, blinks, and is content. */
function gives(t: number): Pose {
  const w = WHEN;
  const p = eats(w.calm);
  const breath = Math.sin(t * 2.2);
  const low = between(w.kneel, w.kneel + 0.8, t) * (1 - between(w.rise, w.rise + 0.9, t));
  const thanks = between(w.rise + 1.2, w.rise + 1.5, t);
  p.squeeze = 1 + 0.006 * breath;
  p.yaw = TURN * (1 + 0.1 * low);
  p.nod += 0.2 * low + 0.012 * Math.sin(t * 1.3);
  p.hy -= 0.035 * low;
  p.tilt = 0.06 + 0.12 * between(w.kneel + 0.4, w.kneel + 1.1, t) * (1 - between(w.rise, w.rise + 0.5, t));
  p.mouth = Math.max(0.4 * (1 - between(w.calm, w.calm + 0.7, t)), 0.5 * thanks);
  p.eye = 1;
  p.happy = (t > w.milk + 0.25 && t < w.full + 0.35) || (t > w.rise + 1.35 && t < w.end);
  for (const at of [w.kneel + 0.55, w.milk - 0.35]) p.eye = blink(t, at, p.eye);
  p.ears = 0.05 + 0.1 * low - 0.3 * between(w.rise + 0.9, w.rise + 1.2, t);
  p.earL = 0.5 * flick(t, w.milk + 1);
  p.tail = 0.12;
  p.wag = 0.35 * Math.sin(t * 2.6);
  p.curl = p.wag * 0.6;
  p.brow = 0.004 + 0.01 * between(w.rise + 1.1, w.rise + 1.3, t);
  p.gaze = [0, 0.1 * low];
  return p;
}

/**
 * She only stands there. `turn` is how far she turns her head to somebody, and `near`, from 0 to 1, how close they are:
 * then her ears go up and her tail is faster.
 */
export function stands(t: number, turn: number, near: number): Pose {
  const p = newPose();
  const breath = Math.sin(t * 1.9);
  // Now and then she looks somewhere else, or down at the grass.
  const roams = 1 - near;
  p.squeeze = 1 + 0.006 * breath;
  p.yaw = turn + roams * (0.22 * Math.sin(t * 0.23) + 0.1 * Math.sin(t * 0.61));
  p.nod = 0.06 + 0.014 * breath + roams * 0.1 * Math.max(0, Math.sin(t * 0.31));
  p.hy = 0.006 * breath + 0.02 * near;
  p.tilt = 0.03 + 0.1 * near + roams * 0.04 * Math.sin(t * 0.4);
  p.ears = 0.1 - 0.26 * near;
  p.earR = 0.55 * flick(t % 7.3, 2.1);
  p.earL = 0.5 * flick(t % 9.1, 6.2);
  p.wag = (0.35 + 0.35 * near) * Math.sin(t * (1.7 + 1.2 * near));
  p.curl = p.wag * 0.6;
  p.tail = 0.1 + 0.1 * near;
  p.brow = 0.008 * near;
  p.eye = blink(t % 4.7, 3.1, 1);
  p.eye = blink(t % 7.9, 5.6, p.eye);
  return p;
}

const numbers = Object.entries(newPose()).flatMap(([k, v]) =>
  typeof v === "number" ? [k] : [],
) as (keyof Pose)[];
/** From one way to stand to another. */
export function blend(a: Pose, b: Pose, k: number): Pose {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const near = k < 0.5 ? a : b;
  const p = { ...near };
  for (const n of numbers) (p[n] as number) = MathUtils.lerp(a[n] as number, b[n] as number, k);
  // Lids come down in steps, so between two of them she only has the eyes of one.
  p.eye = near.eye;
  return p;
}

/** What hangs follows a little late: the ears, the fringe and the tail. */
export class Hangs {
  #springs = { ears: [0, 0], fringeZ: [0, 0], fringeX: [0, 0], tail: [0, 0] } as Record<
    "ears" | "fringeZ" | "fringeX" | "tail",
    [at: number, speed: number]
  >;
  #last: { y: number; nod: number; tilt: number } | null = null;
  #speed = 0;

  step(p: Pose, dt: number): Pose {
    if (dt <= 0) return p;
    const now = { y: p.up + p.hy, nod: p.nod, tilt: p.tilt };
    const last = this.#last ?? now;
    this.#last = now;
    const speed = (now.y - last.y) / dt;
    const push = MathUtils.clamp((speed - this.#speed) / dt, -26, 26);
    const nods = (now.nod - last.nod) / dt;
    const tilts = (now.tilt - last.tilt) / dt;
    this.#speed = speed;
    const go = (
      name: keyof typeof this.springs,
      force: number,
      stiff: number,
      damp: number,
      most: number,
    ) => {
      const s = this.#springs[name];
      const n = Math.max(1, Math.ceil(dt * 480));
      for (let i = 0; i < n; i++) {
        s[1] += ((force - stiff * stiff * s[0] - 2 * damp * stiff * s[1]) * dt) / n;
        s[0] += (s[1] * dt) / n;
      }
      return most * Math.tanh(s[0] / most);
    };
    return {
      ...p,
      ears: p.ears + go("ears", push * 7 + nods * 20, 15, 0.24, 0.65),
      fringeZ: go("fringeZ", push * 3 - nods * 26, 17, 0.26, 0.13),
      fringeX: go("fringeX", -tilts * 24, 17, 0.28, 0.14),
      tail: p.tail + go("tail", -push * 4.2, 10, 0.3, 0.7),
    };
  }
  get springs() {
    return this.#springs;
  }
}
