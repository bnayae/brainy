import type { Thing } from "./things";
import type { Round, Tube } from "./tubes";
import { CLIMB, DUCT, KERB, LAMPS, RISE, ROOM, SHOPS, signX, WALL } from "./way";

/**
 * Any circuit, as tubes on the wall. Whoever makes the circuit says where its parts and its wires are, in units of its
 * own, and how much current is in each of them. What it looks like is decided here, and only here.
 */
export type On = readonly [x: number, y: number];
export interface PlanPart {
  sign:
    | "battery"
    | "lamp"
    | "switch"
    | "bar"
    | "gap"
    | "mark"
    | "meter"
    | "thin"
    | "resistor"
    | "fuse"
    | "maybe";
  at: On;
  /** Which way it points, in radians. y goes down, as on a page. */
  turn: number;
  mirror: boolean;
  /** Away from the middle of the loop. The lamp is always on top of it. */
  out: On;
  /** How much of the wire it takes, from its middle to one end. */
  half: number;
  /** A battery that looks the other way, and a switch that is open. */
  turned?: boolean;
  open?: boolean;
  /** The letter by which a question speaks of it, and what is written on it. */
  mark?: string;
  name?: string;
  /** Only its letter, and nothing of glass: the name of a whole circuit. */
  bare?: true;
  /** Where on the way around it begins, in units. */
  from: number;
  /** Whether there is a current in it. */
  on: boolean;
  /** How fast the small lights go through it, to the street and back. */
  pace?: number;
  /** How strong a lamp shines: 1 is as it should. And a lamp or a fuse whose thread is torn, because it was too much. */
  much?: number;
  burnt?: boolean;
  /** A thin wire: how long it is, and how many of them lie side by side. */
  long?: number;
  strands?: number;
}
export interface PlanLine {
  points: readonly On[];
  /** Where on the way around it begins, in units. */
  from: number;
  on: boolean;
  /** Only a wire that may still be joined. */
  maybe?: boolean;
  /** So much flows in it that it glows with heat: a short circuit. */
  hot?: boolean;
  /** How fast the small lights run in it, and 1 is with one amp. More current is faster. */
  pace?: number;
}
export interface Plan {
  wide: number;
  high: number;
  /** How many metres a unit is. */
  size: number;
  /** In units, without the way to the street lamp. */
  around: number;
  lines: readonly PlanLine[];
  parts: readonly PlanPart[];
  /** Where on the way around the street lamp is, in units. */
  lamp: number;
  /** Some that are compared: none of them goes on to the street. */
  apart?: boolean;
  /** The current goes the other way around. */
  back?: boolean;
  /** What is new in it, and is told now: a ring of chalk goes around it. */
  shows?: PlanPart["sign"];
}

export const CYAN = "#3fd6f2";
export const PINK = "#ff4f93";
export const GOLD = "#ffb52e";
export const GREEN = "#62e84f";
export const WHITE = "#e9ecff";
/** How far the edge of a meter is from its middle, in units. */
export const DIAL = 0.44;
/** Where the wall with the circuit looks. */
const OUT = [1, 0, 0] as const;
const R = 0.048;
/** What a lamp looks like that gets too little, and one that gets more than it can bear. */
const WEAK = "#a5661c";
const TOO = "#ffe7a8";
/** The ohms of a part, a wire that is nearly as hot as a thread, and a thin one by what it is made of. */
export const VIOLET = "#b79bff";
export const RED = "#ff5436";
const WIRES: Readonly<Record<string, string>> = { נחושת: "#ff9666", ברזל: "#b9c2d2" };
/** How long one of the waves of a thin wire is, in units, and how high. */
const WAVE = [0.25, 0.13] as const;
/** The dashes of a wire that isn't joined yet, and the gaps between them, in units. */
const DASH = [0.13, 0.17] as const;
const X = WALL.x + 0.06;
/** What never lights up. */
const NEVER = 1e9;
/** The seconds from when a current flows until its lamp shines: so long one sees it pass in the post. */
export const SHINES = 1.2;

type Point = readonly [x: number, y: number, z: number];
/** The lamp over which nothing hangs. From there its two wires go on, and cross none of the others. */
export const highest = <P extends { sign: string; at: On }>(parts: readonly P[]): P | undefined =>
  parts.filter((p) => p.sign === "lamp").sort((a, b) => a.at[1] - b.at[1])[0];
const long = (points: readonly Point[]) =>
  points
    .slice(1)
    .reduce((s, p, i) => s + Math.hypot(...p.map((v, k) => v - ((points[i] as Point)[k] ?? 0))), 0);

const mean = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
const UP = [0, 1, 0] as const;
/** From where it leaves the circuit down the wall, along its foot and to the pavement. */
function downs(from: Point, high: number, k: 0 | 1): Point[] {
  const [z, y, out] = [DUCT.down[k], DUCT.foot[k], DUCT.out[k]];
  return [from, [X, high, from[2]], [X, high, z], [X, y, z], [X, y, out], [X, RISE + DUCT.lies, out]];
}
/** In the stone from the wall to the foot of a street lamp, past those of the same side that come before it. */
function toLamp(lamp: number, k: 0 | 1): Point[] {
  const [side, y] = [lamp % 2, RISE + DUCT.lies];
  const posts = LAMPS.filter((_, i) => i % 2 === side && i <= lamp);
  const out = DUCT.out[k];
  if (!side) {
    const off = DUCT.apart[k];
    const [first] = posts as [(typeof LAMPS)[number]];
    return [[X, y, out], [first.x + off, y, out], ...posts.map(({ x, z }): Point => [x + off, y, z])];
  }
  // Over the road, and then to the first post, which is a step back, or to the others.
  const on = lamp > 1 ? posts.slice(1) : posts;
  const off = DUCT.apart[k] * (lamp > 1 ? 1 : -1);
  const [first] = on as [(typeof LAMPS)[number]];
  return [
    [X, y, out],
    [-KERB, y, out],
    [-KERB, DUCT.lies, out],
    [KERB, DUCT.lies, out],
    [KERB, y, out],
    [first.x + off, y, out],
    ...on.map(({ x, z }): Point => [x + off, y, z]),
  ];
}
/** To the sign of a shop: along the foot of the houses, and up at its edge. */
function toShop(i: number, k: 0 | 1): Point[] {
  const shop = SHOPS[i] as (typeof SHOPS)[number];
  const [y, out] = [RISE + DUCT.lies, DUCT.out[k]];
  const face = signX(shop) + (shop.side * shop.wide) / 2;
  const off = DUCT.apart[k];
  const end = shop.z + 0.12;
  const high = shop.y + off * 3;
  const z = end + 0.1 + off * shop.side;
  if (shop.side < 0) {
    // Around the end of the wall, and to the house that stands further back.
    const by = WALL.x + 0.3 + off;
    return [
      [X, y, out],
      [by, y, out],
      [by, y, WALL.to - 0.25 - off],
      [face + 0.06, y, z],
      [face + 0.06, high, z],
      [face + 0.06, high, end],
    ];
  }
  return [
    [X, y, out],
    [-KERB, y, out],
    [-KERB, DUCT.lies, out],
    [KERB, DUCT.lies, out],
    [KERB, y, out],
    [face - 0.06, y, z],
    [face - 0.06, high, z],
    [face - 0.06, high, end],
  ];
}
/** What the circuit on the wall lights: one of the street lamps, or one of the shops. */
export type Goal = { lamp: number } | { shop: number };

export interface Drawn {
  tubes: Tube[];
  rounds: Round[];
  /** The two wires in the stone, and up at a shop. On the wet ground itself there is no mirror image of them. */
  free: Tube[];
  /** The middle of the channel that they lie in. */
  channel: Point[];
  /** The street lamp that they go into, and where on the way around the one that goes up begins at its foot, and the other at its top. */
  post?: { lamp: number; up: number; down: number; pace: number };
  /** The way around, in metres. */
  around: number;
  /** A point of the plan, in the world. */
  on(p: On): Point;
  /** The tubes that stand upright: the wet stones show them (way.ts, FLOOR). */
  stripes: { x: number; much: number; z: number; lo: number; hi: number; colour: string; on: boolean }[];
  /** The lever of the switch that is moved by hand: where it is held, which way it lies when it is closed and which way it opens. */
  lever?: { at: Point; dir: Point; side: Point; long: number; flow: number; back?: true };
  /** What is written on the wall: where, how high, and in what colour it stands. */
  words: { text: string; at: On; high: number }[];
  /** And the pieces of material that lie in the way, with their names on them. */
  bars: { name: string; at: On; upright: boolean }[];
  /** What the meters show, each on its own face. */
  dials: { text: string; at: On; on: boolean }[];
  /** The real things behind their signs. */
  things: Thing[];
  /** What a ring of chalk goes around. */
  rings: On[];
}
/** `goal`: where its two wires go to, when they go anywhere. */
export function draws(plan: Plan, goal: Goal | null, hand = false): Drawn {
  const { size: u } = plan;
  const left = (ROOM.from + ROOM.to) / 2 + (plan.wide * u) / 2;
  const top = (ROOM.low + ROOM.high) / 2 + (plan.high * u) / 2;
  const on = ([x, y]: On): Point => [X, top - y * u, left - x * u];
  const rounds: Round[] = [];
  const tubes: Tube[] = [];
  const free: Tube[] = [];
  const words: Drawn["words"] = [];
  const bars: Drawn["bars"] = [];
  const dials: Drawn["dials"] = [];
  let lever: Drawn["lever"];
  let post: Drawn["post"];
  const at = (flows: boolean) => (flows ? 0 : NEVER);

  // The wires of the lamp go out of its two sides, around what hangs there, and down beside the circuit.
  const bulb = goal && !plan.apart ? highest(plan.parts) : undefined;
  // What is written is never too small to be read, also where a circuit is small.
  const high = Math.max(0.4, 0.17 / u);
  const legs = ([-1, 1] as const).map((k): { wall: Point[]; air: Point[] } => {
    if (!bulb || !goal) return { wall: [], air: [] };
    const d: On = [Math.cos(bulb.turn), Math.sin(bulb.turn)];
    const from: On = [bulb.at[0] + d[0] * bulb.half * k, bulb.at[1] + d[1] * bulb.half * k];
    // The one that is nearer to the corner of the wall goes lower, so they never cross.
    const near = d[0] * k > 0;
    const a = on(from);
    const up = Math.min(a[1] + (near ? 0.78 : 1) * u, WALL.high - (near ? 0.42 : 0.24));
    const i = near ? 0 : 1;
    return { wall: downs(a, up, i), air: "lamp" in goal ? toLamp(goal.lamp, i) : toShop(goal.shop, i) };
  });
  const [there, back] = legs as [(typeof legs)[number], (typeof legs)[number]];
  const leg = (l: typeof there) => long(l.wall) + long(l.air);
  const climb = goal && "lamp" in goal ? CLIMB : 0;
  const extra = bulb ? leg(there) + leg(back) + 2 * climb : 0;
  const far = (units: number) => units * u + (units > plan.lamp ? extra : 0);
  const around = plan.around * u + extra;
  /** Without wires that go on, a lamp on the wall shines at once. */
  const shines = (p: PlanPart) => (p.on ? (bulb ? SHINES : 0.05) : NEVER);

  for (const l of plan.lines)
    if (l.maybe) dashes(l.points);
    else
      tubes.push({
        points: l.points.map(on),
        colour: l.hot ? RED : CYAN,
        at: at(l.on),
        flow: far(l.from),
        ...(l.pace && { pace: l.pace }),
        r: R,
        halo: l.hot ? 1.3 : 0.9,
      });
  if (bulb) {
    const go = (plan.lamp - bulb.half) * u;
    const wire = { colour: CYAN, at: at(bulb.on), r: 0.04, ...(bulb.pace && { pace: bulb.pace }) };
    const inStone = { ...wire, r: 0.034, halo: 0.5, wall: UP };
    const turn = go + leg(there) + 2 * climb;
    tubes.push({ ...wire, points: there.wall, flow: go, halo: 0.6 });
    free.push({ ...inStone, points: there.air, flow: go + long(there.wall) });
    free.push({ ...inStone, points: [...back.air].reverse(), flow: turn });
    tubes.push({ ...wire, points: [...back.wall].reverse(), flow: turn + long(back.air), halo: 0.6 });
    if (goal && "lamp" in goal)
      post = { lamp: goal.lamp, up: go + leg(there), down: go + leg(there) + climb, pace: bulb.pace ?? 1 };
  }

  for (const p of plan.parts) {
    // A point beside the middle of the part: along it, and across it.
    const [c, s] = [Math.cos(p.turn), Math.sin(p.turn)];
    const flip = p.mirror ? -1 : 1;
    const own = (x: number, y: number): Point => {
      const a = p.turned ? -x : x;
      const b = y * flip;
      return on([p.at[0] + a * c - b * s, p.at[1] + a * s + b * c]);
    };
    const line = (...points: [number, number][]) => points.map(([x, y]) => own(x, y));
    if (p.sign === "battery") {
      const plate = { colour: PINK, at: at(p.on), r: 0.05, halo: 0.8 };
      tubes.push({ ...plate, points: line([0.12, -0.46], [0.12, 0.46]) });
      tubes.push({ ...plate, points: line([-0.12, -0.23], [-0.12, 0.23]), r: 0.058 });
    } else if (p.sign === "lamp") {
      const r = 0.34;
      const ring = Array.from({ length: 25 }, (_, i) => {
        const t = (i / 24) * 2 * Math.PI;
        return own(r * Math.cos(t), r * Math.sin(t));
      });
      const d = r * 0.7;
      const { much = 1 } = p;
      const gold = { colour: much < 0.8 ? WEAK : much > 1.3 ? TOO : GOLD, at: shines(p) };
      tubes.push({ ...gold, points: ring, r: 0.042, halo: 0 });
      tubes.push({ ...gold, points: line([-d, -d], [d, d]), r: 0.034, halo: 0.1 });
      tubes.push({ ...gold, points: line([-d, d], [d, -d]), r: 0.034, halo: 0.1 });
      rounds.push({
        at: on(p.at),
        r: r * u,
        colour: gold.colour,
        when: shines(p),
        halo: 0.9 * Math.min(1.5, much),
      });
      for (const k of [-1, 1]) dot(own(p.half * k, 0), CYAN, at(p.on));
    } else if (p.sign === "switch") {
      const end: [number, number] = p.open ? [0.24, -0.5] : [p.half, 0];
      if (hand && !lever) {
        const [a, b] = [own(-p.half, 0), own(p.half, 0)];
        const [m, o] = [own(0, 0), own(0, -1)];
        const unit = (v: Point): Point => v.map((n) => n / Math.hypot(...v)) as unknown as Point;
        const from = (p: Point, q: Point): Point => [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
        // The hand takes its upper end, and its lower one is held.
        const [foot, head] = a[1] <= b[1] ? [a, b] : [b, a];
        lever = {
          at: [foot[0] + 0.03, foot[1], foot[2]],
          dir: unit(from(foot, head)),
          side: unit(from(m, o)),
          long: 2 * p.half * u + 0.04,
          flow: far(p.from),
          ...(foot === b && { back: true }),
        };
      } else
        tubes.push({
          points: line([-p.half, 0], end),
          colour: GREEN,
          at: at(p.on),
          flow: far(p.from),
          r: 0.042,
        });
      for (const k of [-1, 1]) {
        dot(own(p.half * k, 0), GREEN, at(p.on));
        rounds.push({ at: own(p.half * k, 0), r: 0.04, colour: GREEN, when: at(p.on), halo: 0.5 });
      }
    } else if (p.sign === "meter") {
      // A round face with its number on it, in the white of what only looks: it gives nothing and takes nothing.
      const ring = Array.from({ length: 29 }, (_, i) => {
        const t = (i / 28) * 2 * Math.PI;
        return own(DIAL * Math.cos(t), DIAL * Math.sin(t));
      });
      tubes.push({ points: ring, colour: WHITE, at: at(p.on), r: 0.034, halo: 0 });
      for (const k of [-1, 1]) dot(own(p.half * k, 0), CYAN, at(p.on));
      dials.push({ text: p.name ?? "", at: p.at, on: p.on });
    } else if (p.sign === "thin") {
      // One wave after another, and as many of them side by side as there are wires.
      const { long: many = 1, strands = 1 } = p;
      const [wave, high] = WAVE;
      const waves = many * 3;
      const half = (waves * wave) / 2;
      const colour = WIRES[p.name ?? ""] ?? VIOLET;
      for (let j = 0; j < strands; j++) {
        const y = (j - (strands - 1) / 2) * 0.27;
        const points: [number, number][] = [[-p.half, 0]];
        for (let i = 0; i <= waves * 8; i++)
          points.push([-half + (i / 8) * wave, y - high * Math.sin((i / 4) * Math.PI)]);
        points.push([p.half, 0]);
        tubes.push({ points: line(...points), colour, at: at(p.on), r: 0.024, halo: 0.12 });
      }
      for (const k of [-1, 1]) dot(own(p.half * k, 0), CYAN, at(p.on));
    } else if (p.sign === "resistor" || p.sign === "fuse") {
      const [x, y] = [p.half, p.sign === "fuse" ? 0.28 : 0.24];
      const box = { colour: p.sign === "fuse" ? RED : VIOLET, at: at(p.on), r: 0.036, halo: 0.35 };
      tubes.push({ ...box, points: line([-x, -y], [x, -y], [x, y], [-x, y], [-x, -y]) });
      // The thread of a fuse goes through its glass, until it melts.
      if (p.sign === "fuse")
        for (const points of p.burnt
          ? [line([-x, 0], [-0.17, 0], [-0.11, 0.08]), line([x, 0], [0.17, 0], [0.11, -0.07])]
          : [line([-x, 0], [x, 0])])
          tubes.push({ ...box, points, r: 0.024, halo: 0.2 });
    } else if (p.sign === "bar") bars.push({ name: p.name ?? "", at: p.at, upright: Math.abs(s) > 0.5 });
    else if (p.sign === "mark" && !p.bare) dot(on(p.at), CYAN, at(p.on));
    else if (p.sign === "gap")
      // Two bare ends, and nothing between them.
      for (const k of [-1, 1]) dot(own(p.half * k, 0), CYAN, NEVER);
    // How hard it pushes, how much it holds back or how much it takes stands beside it.
    if (p.name && p.sign === "battery")
      words.push({
        text: p.name,
        // Beside the plates it is as wide as it is high above them.
        at: [p.at[0] - p.out[0] * (0.48 + 1.1 * high), p.at[1] - p.out[1] * 0.76],
        high,
      });
    else if (p.name && p.sign === "lamp")
      words.push({
        text: p.name,
        // Beside its foot, or under it where there is no room for more.
        at: plan.apart
          ? [p.at[0] + 0.45, p.at[1] + 1.1 + high / 2]
          : [p.at[0] + 0.6 + high, p.at[1] + 0.34 + high / 2],
        high,
      });
    else if (p.name && (p.sign === "resistor" || p.sign === "fuse" || p.sign === "thin"))
      words.push({ text: p.name, at: [p.at[0] + p.out[0] * 0.86, p.at[1] + p.out[1] * 0.64], high });
    if (p.mark) {
      const by =
        p.sign === "mark" || p.sign === "maybe" ? 0.5 : p.sign === "meter" || p.sign === "fuse" ? 0.92 : 0.72;
      words.push({
        text: p.mark,
        // Beside a bulb, and never on its glass or on its foot.
        at:
          p.sign === "lamp"
            ? [p.at[0] - 0.86, p.at[1] - 0.56]
            : [p.at[0] - p.out[0] * by, p.at[1] - p.out[1] * by],
        high: p.bare ? 1.1 : 0.62,
      });
    }
  }
  /** Where a wire may still go. */
  function dashes(points: readonly On[]) {
    const [dash, gap] = DASH;
    points.slice(1).forEach((q, i) => {
      const p = points[i] as On;
      const far2 = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const many = Math.max(1, Math.round(far2 / (dash + gap)));
      const at2 = (t: number): On => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      for (let k = 0; k < many; k++) {
        const mid = (k + 0.5) / many;
        const half = dash / 2 / far2;
        tubes.push({
          points: [on(at2(mid - half)), on(at2(mid + half))],
          colour: WHITE,
          at: NEVER,
          r: 0.03,
          halo: 0,
        });
      }
    });
  }
  /** A drop of glass: as wide as a wire and a half. */
  function dot(p: Point, colour: string, when: number) {
    tubes.push({ points: [p, [p[0], p[1] + 0.002, p[2]]], colour, at: when, r: 0.066, halo: 0 });
  }

  const stripes: Drawn["stripes"] = [];
  for (const t of tubes)
    t.points.slice(1).forEach((q, i) => {
      const p = t.points[i] as Point;
      const [lo, hi] = [Math.min(p[1], q[1]), Math.max(p[1], q[1])];
      if (Math.abs(p[2] - q[2]) > 0.05 || hi - lo < 0.2 || t.colour === PINK || t.colour === GOLD) return;
      const same = stripes.find((s) => Math.abs(s.z - p[2]) < 0.03 && s.lo <= hi + 0.3 && s.hi >= lo - 0.3);
      if (same) {
        [same.lo, same.hi] = [Math.min(same.lo, lo), Math.max(same.hi, hi)];
        if (t.colour === GREEN) same.colour = GREEN;
      } else stripes.push({ x: X, much: 1, z: p[2], lo, hi, colour: t.colour, on: t.at < NEVER });
    });
  stripes.sort((a, b) => b.hi - b.lo - (a.hi - a.lo));
  // And the post of its lamp, where one sees into it.
  const at2 = post && LAMPS[post.lamp];
  if (at2) stripes.unshift({ ...at2, much: 0.55, lo: 0.3, hi: 4.9, colour: CYAN, on: !!bulb?.on });
  return {
    tubes: tubes.map((t) => ({ ...t, wall: OUT })),
    rounds: rounds.map((r) => ({ ...r, wall: OUT })),
    free,
    channel: there.air.map((p, i) => mean(p, back.air[i] ?? p)),
    ...(post && { post }),
    ...(lever && { lever }),
    around,
    on,
    stripes,
    words,
    bars,
    dials,
    things: plan.parts.flatMap(({ sign, at: where, turn, mirror, turned, much, burnt, on: flows }) =>
      sign === "battery" ||
      sign === "lamp" ||
      sign === "switch" ||
      sign === "meter" ||
      sign === "resistor" ||
      sign === "fuse"
        ? [{ kind: sign, at: where, turn, mirror, turned, much, burnt, dark: !flows }]
        : [],
    ),
    rings: plan.parts.filter((p) => p.sign === plan.shows).map((p) => p.at),
  };
}
