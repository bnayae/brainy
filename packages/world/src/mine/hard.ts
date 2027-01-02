/**
 * What happens to the canary where the air is bad, and how she comes back. She tries to sing and can't, she is cross about
 * it, she loses her hold and comes down on the floor of the cage, and there she looks up for help. She never lies still:
 * she breathes and looks at whoever can help, and she always comes back to her perch.
 *
 * Only numbers, so that a test can look at every moment (mine.test.ts). In metres of the bird, whose perch is at 0.
 */
export interface Pose {
  /** Which of her two drawings is seen. */
  tired: boolean;
  /** To her side, forwards, and where her feet are. */
  roll: number;
  pitch: number;
  at: [x: number, y: number, z: number];
  /** How far her head is up, and how it shakes. */
  lifts: number;
  shakes: number;
  beak: number;
  /** How far each wing hangs away from her body, and how much both are open and beat. */
  wings: [left: number, right: number];
  flaps: number;
  /** How far her eyes are closed. */
  shut: number;
  /** How her lids lie: above nought they hang outwards, as of somebody weary, and below it she is cross. */
  brow: number;
  /** How much she looks up at whoever can help. */
  asks: number;
  /** All of her shakes, with her feathers up, as birds do. */
  rouse: number;
  /** Her feet hold the perch. */
  holds: number;
}

/** The straw on the floor of the cage, seen from her perch, and how far she leans on it. */
export const FLOOR = -0.0285;
const LEAN = 0.98;
/** The middle of her, tired, when she stands, and half of her from side to side. */
const MIDDLE = 0.066;
const HALF = 0.05;
/** A little before the perch, and far enough from the bars of the door, which closes while she lies there. */
const FRONT = 0.032;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const soft = (t: number, a: number, b: number) => {
  const k = clamp((t - a) / (b - a));
  return k * k * (3 - 2 * k);
};
/** There and back again between two moments. */
const once = (t: number, a: number, b: number) => Math.sin(Math.PI * clamp((t - a) / (b - a)));

/** When each thing happens, in seconds. Sounds and broken notes go by these. */
export const CRACKS = 1.42;
export const FAILS = 3.28;
export const LANDS = 5.5;
const SLIPS = 5.0;
export const RESTS = 6.5;
/** What is shown without motion: one still picture for each part of the story. */
export const STILLS = [1.42, 2.3, 4.5, RESTS + 1.1] as const;
/** So long she needs until she is on her perch again. */
export const BACK = 2.8;

/** Where her feet are when she leans to her side on the floor. */
function low(roll: number): [number, number, number] {
  const k = clamp(Math.abs(roll) / LEAN);
  const middle = FLOOR + MIDDLE + (HALF - MIDDLE) * k;
  return [MIDDLE * Math.sin(roll) * 0.55, middle - MIDDLE * Math.cos(roll), FRONT];
}

/** So many seconds after the air went bad. */
export function hard(t: number): Pose {
  const first = once(t, 0.95, 2.0);
  const second = once(t, 2.95, 3.65);
  const cross = once(t, 1.9, 2.95);
  const sways = soft(t, 3.6, 4.2) * (1 - soft(t, SLIPS, LANDS));
  const falls = clamp((t - SLIPS) / (LANDS - SLIPS));
  const down = soft(t, SLIPS, LANDS);
  const roll = 0.36 * sways * Math.sin((t - 3.6) * 5.4) + LEAN * down - 0.13 * once(t, LANDS, LANDS + 0.35);
  const floor = low(roll);
  const flaps = once(t, 4.5, LANDS + 0.15);
  const asks = t > RESTS ? once((t - RESTS) % 3.8, 0, 2.6) : 0;
  const pants = down * (0.14 + 0.1 * Math.sin(t * 5.2));
  return {
    tired: t >= 0.55,
    roll,
    pitch: -0.1 * first - 0.06 * second + 0.1 * cross + 0.12 * down,
    at: [floor[0] * down, floor[1] * falls * falls, floor[2] * down],
    lifts: 0.9 * first + 0.7 * second - 0.35 * cross - 0.3 * down * (1 - asks),
    shakes: cross * 0.5 * Math.sin(t * 21),
    beak: Math.max(0.85 * first, second, 0.3 * cross, 0.55 * asks, pants),
    wings: [0.1 + 0.22 * cross + 0.3 * down, 0.06 + 0.22 * cross],
    flaps,
    shut: 0.5 - 0.26 * Math.max(first, second, asks) + 0.06 * cross - 0.3 * flaps,
    brow: 0.3 - 0.85 * cross,
    asks,
    rouse: once(t, 0.2, 0.95),
    holds: 1 - down,
  };
}

/** So many seconds after good air came. `fell`: whether she was on the floor by then. */
export function better(t: number, fell: boolean): Pose {
  const w = fell ? t : Math.max(t, 1.55);
  const up = soft(w, 0.85, 1.55);
  const flies = fell ? soft(w, 2.05, 2.65) : 1;
  const roll = fell ? LEAN * (1 - up) : 0;
  const floor = low(roll);
  const over = fell ? 0.03 * once(w, 2.05, 2.65) : 0;
  // They open a little before she goes, and close once she stands.
  const flaps = fell ? soft(w, 1.9, 2.1) * (1 - soft(w, 2.6, 2.8)) : 0;
  return {
    tired: w < 1.85,
    roll,
    pitch: 0.12 * (1 - up) - 0.1 * once(w, 2.05, 2.65),
    at: [floor[0] * (1 - flies), floor[1] * (1 - flies) + over, floor[2] * (1 - flies)],
    lifts: 0.35 * up * (1 - flies),
    shakes: 0,
    beak: 0.3 * once(w, 0.1, 0.85),
    wings: [0.4 * (1 - up), 0],
    flaps,
    shut: 0.5 * (1 - soft(w, 0.1, 1.3)),
    brow: 0.3 * (1 - soft(w, 0.4, 1.3)),
    asks: 1 - up,
    rouse: once(w, 1.5, 2.2),
    holds: flies,
  };
}
