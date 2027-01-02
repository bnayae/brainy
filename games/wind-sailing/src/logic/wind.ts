/** How the wind drives a small boat with two sails. Angles are in degrees, lengths in metres and times in seconds. */
const RAD = Math.PI / 180;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** From -180 to 180. */
export const wrap = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;

/** How strong the wind here is. */
export const WIND = 5;
const AIR = 1.2;
const WATER = 1025;
/** Metres of cloth: the sail in front, and the one behind the mast. */
const AREA = { jib: 3.2, main: 5.8 };
const ALL = AREA.jib + AREA.main;
const KEEL = 1.1;
/** A rope that is pulled in all the way holds its sail at this angle from the middle of the boat, and a free one here. */
export const TIGHT = 12;
export const FREE = 88;

/** What a thin curved sail does at an angle to the air: how much it turns the air aside, and how much it only holds it up. */
function cloth(a: number) {
  const lift =
    a < 20
      ? 1.5 * Math.sin((a / 20) * (Math.PI / 2))
      : 1.5 * Math.max(0, Math.cos(((a - 20) / 70) * (Math.PI / 2))) ** 0.9;
  const drag = 0.06 + lift ** 2 / (4 * Math.PI) + (a > 20 ? 1.25 * Math.sin(a * RAD) ** 2 : 0);
  return { lift, drag };
}
/** The air as one feels it on board: our own way through it is a wind from ahead. `off` is from where it really blows. */
export function felt(off: number, speed: number) {
  const ahead = WIND * Math.cos(off * RAD) + speed;
  const aside = WIND * Math.sin(Math.abs(off) * RAD);
  return { strong: Math.hypot(ahead, aside), from: Math.atan2(aside, ahead) / RAD };
}
export interface Push {
  /** What is left of the push along the boat, and what goes to its side. */
  on: number;
  aside: number;
  /** From 0, full, to 1: it only shakes, because the air runs along both of its sides. */
  shakes: number;
  /** How much it presses across the boat, from 0 to 1. That is what turns it. */
  turns: number;
  /**
   * What the sail does to the wind that meets it, in parts of the wind: as much as the wind pushes the sail one way, the sail
   * pushes the wind the other way. So `on` is how much of it goes back, and `aside` how much less goes over to the far side.
   */
  wind: { on: number; aside: number };
}
/** So many metres of air meet one metre of sail. */
const MEETS = 1.25;
/** What one metre of sail does when its rope lets it out to `boom` degrees. */
export function push(off: number, speed: number, boom: number): Push {
  const { strong, from } = felt(off, speed);
  const at = from - boom;
  const shakes = clamp(1 - at / 5);
  // A loose sail lies along the air and only brakes a little.
  const { lift, drag } = cloth(Math.max(0, at));
  const q = 0.5 * AIR * strong ** 2;
  const full = 1 - shakes;
  const on = q * (full * (lift * Math.sin(from * RAD) - drag * Math.cos(from * RAD)) - shakes * 0.12);
  const aside = q * full * (lift * Math.cos(from * RAD) + drag * Math.sin(from * RAD));
  // Every second so much air comes to the sail, and the push is what is given to it.
  const comes = AIR * strong * MEETS * WIND || 1;
  return {
    on,
    aside,
    wind: { on: on / comes, aside: aside / comes },
    shakes,
    turns: full * Math.sin(Math.min(180, Math.max(0, at)) * RAD) * Math.cos(boom * RAD),
  };
}
/** What the water does against all of this: it holds the boat back, and the keel keeps it from sliding. */
function holds(speed: number, aside: number) {
  const slides = Math.min(15, aside / (2 * WATER * KEEL * Math.max(speed, 0.6) ** 2) / RAD);
  const back =
    0.036 * WATER * speed ** 2 * (1 + 0.02 * slides ** 2) +
    108 * Math.max(0, speed - 2.1) ** 2 +
    0.6 * WATER * KEEL * speed ** 2 * (slides * RAD) ** 2;
  return { back, slides };
}
const MASS = 130;
/** How much both sails push the boat on, as a part of the most that they ever do. */
export const drives = (jib: Push, main: Push) =>
  clamp((AREA.jib * jib.on + AREA.main * main.on) / (ALL * 23));
/** What a sail does on a course, with its rope held like that. */
export const pushOf = (off: number, speed: number, rope: number) => push(off, speed, boomOf(rope));

/** How one sail may be let out: from 0, free, to 1, pulled in all the way. */
export const boomOf = (rope: number) => FREE + (TIGHT - FREE) * clamp(rope);
export const ropeOf = (boom: number) => clamp((FREE - boom) / (FREE - TIGHT));

/** The speed that one comes to at last, with both sails let out to `boom`. */
export function settles(off: number, boom: number) {
  let v = 0.5;
  for (let i = 0; i < 400; i++) {
    const p = push(off, v, boom);
    v = Math.max(0, v + (0.05 * (ALL * p.on - holds(v, ALL * p.aside).back)) / MASS);
  }
  return v;
}
const known = new Map<number, { boom: number; speed: number }>();
/** How far to let the sails out for a course, and how fast that is. */
export function best(off: number) {
  const a = Math.round(Math.abs(wrap(off)) / 2) * 2;
  const was = known.get(a);
  if (was) return was;
  let it = { boom: FREE, speed: 0 };
  for (let boom = TIGHT; boom <= FREE; boom += 2) {
    const speed = settles(a, boom);
    if (speed > it.speed + 1e-3) it = { boom, speed };
  }
  known.set(a, it);
  return it;
}

export interface Boat {
  x: number;
  z: number;
  /** Where it looks: 0 is ahead (-z), and more is to the left. */
  turn: number;
  speed: number;
  /** How fast it turns, in degrees a second. */
  spin: number;
  /** `through`: its bow goes through the wind to the other side. `stuck`: it looks into the wind and stands. */
  does: "sails" | "through" | "stuck";
  /** For how long it does that. */
  since: number;
  /** From which side the wind comes: 1 is from the left. */
  side: 1 | -1;
}
export interface Ropes {
  jib: number;
  main: number;
}
/** How far the wind is from ahead: 0 is straight against us, and more is from the left. */
export const offOf = (turn: number, from: number) => wrap(from - turn);

/** Nobody gets nearer to the wind than this. */
export const NEAR = 32;
/** One that stands looks so long into the wind, and then it is blown round: nobody stays stuck. */
const STANDS = 2.6;
/** How much the two sails turn the boat, when only one of them pulls. */
const TURNS = 30;
const HOLDS = 0.1;
/** So much more of one than of the other turns it as fast as it can. */
const MOST = 0.36;
const clampTo = (x: number) => clamp(x, -1, 1);
/** One metre of ours is so much of this sea. */
export const SEA = 1.15;

/**
 * One short step. The sails turn the boat: the one in front pushes its bow away from the wind, and the one behind pushes
 * the stern away, so the bow comes up. Between them the helm holds the course by itself.
 */
export function sail(b: Boat, ropes: Ropes, from: number, dt: number): Boat & { jib: Push; main: Push } {
  const off = offOf(b.turn, from);
  let { side, does, since, speed, spin } = b;
  const near = Math.abs(off);
  if (does !== "through") side = off >= 0 ? 1 : -1;
  const jib = push(off, speed, boomOf(ropes.jib));
  const main = push(off, speed, boomOf(ropes.main));
  const on = AREA.jib * jib.on + AREA.main * main.on;
  const aside = AREA.jib * jib.aside + AREA.main * main.aside;
  const { back, slides } = holds(speed, aside);
  speed = Math.max(0, speed + (dt * (on - back)) / MASS);

  // The one in front is smaller and stands further out, so even ropes press evenly.
  const more = (jib.turns - main.turns) / MOST;
  const way = clamp(speed / 1.1, 0.25, 1);
  // Away from the wind is to the right when it comes from the left.
  // Hands are never quite even, so a little of it is held by the helm.
  const left = Math.sign(more) * Math.max(0, Math.abs(more) - HOLDS);
  let wants = -side * clampTo(left) * TURNS * way;
  since += dt;
  if (does === "sails" && near < NEAR) {
    const comes = spin * side > 4;
    [does, since] = [comes && speed > 0.7 ? "through" : "stuck", 0];
  }
  if (does === "through") {
    wants = side * 30;
    if (off * side < -NEAR - 10) [does, since, side] = ["sails", 0, side === 1 ? -1 : 1];
    else if (since > 4) [does, since] = ["stuck", 0];
  } else if (does === "stuck") {
    wants = since < STANDS ? 0 : -side * 16;
    speed *= 1 - 0.5 * dt;
    if (near > NEAR + 12) [does, since] = ["sails", 0];
  }
  spin += (wants - spin) * (1 - Math.exp(-dt / 0.45));
  const turn = wrap(b.turn + spin * dt);
  const slip = (turn - side * slides * 0.5) * RAD;
  return {
    x: b.x - Math.sin(slip) * speed * SEA * dt,
    z: b.z - Math.cos(slip) * speed * SEA * dt,
    turn,
    speed,
    spin,
    does,
    since,
    side,
    jib,
    main,
  };
}
export type Trim = "good" | "loose" | "tight";
/** How a rope is for the course one is on: a loose sail shakes, and one that is too tight only drags. */
export function trimOf(rope: number, off: number): Trim {
  const by = boomOf(rope) - best(Math.max(NEAR + 8, Math.abs(off))).boom;
  return by > 11 ? "loose" : by < -11 ? "tight" : "good";
}
