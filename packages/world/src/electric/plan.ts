import type { Thing } from "./things";
import type { Round, Tube } from "./tubes";
import { ARM, FITS, HELD, HOOKS, LAMPS, ORDER, ROOM, WALL } from "./way";

/**
 * Any circuit, as tubes on the wall. Whoever makes the circuit says where its parts and its wires are, in units of its
 * own, and how much current is in each of them. What it looks like is decided here, and only here.
 */
export type On = readonly [x: number, y: number];
export interface PlanPart {
  sign: "battery" | "lamp" | "switch" | "bar" | "gap" | "mark";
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
  /** Where on the way around it begins, in units. */
  from: number;
  /** Whether there is a current in it. */
  on: boolean;
}
export interface PlanLine {
  points: readonly On[];
  /** Where on the way around it begins, in units. */
  from: number;
  on: boolean;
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
  /** What is new in it, and is told now: a ring of chalk goes around it. */
  shows?: PlanPart["sign"];
}

export const CYAN = "#3fd6f2";
export const PINK = "#ff4f93";
export const GOLD = "#ffb52e";
export const GREEN = "#62e84f";
/** Where the wall with the circuit looks. */
const OUT = [1, 0, 0] as const;
const R = 0.048;
const X = WALL.x + 0.06;
/** What never lights up. */
const NEVER = 1e9;
/** The seconds from when a current flows until its lamp shines. */
export const SHINES = 0.32;

type Point = readonly [x: number, y: number, z: number];
const long = (points: readonly Point[]) =>
  points
    .slice(1)
    .reduce((s, p, i) => s + Math.hypot(...p.map((v, k) => v - ((points[i] as Point)[k] ?? 0))), 0);

/**
 * From the wall to the socket of one of the street lamps, and back: two lines side by side, straight from bracket to bracket
 * on the same side of the street, with a corner where they go up into the lamp.
 */
function way(lamp: number, k: 0 | 1): Point[] {
  const stops = Array.from(
    { length: Math.floor(lamp / 2) + 1 },
    (_, i) => (HELD[(lamp % 2) + 2 * i] as (typeof HELD)[number])[k],
  );
  const all = [HOOKS[k], ...stops].map(({ x, z }): Point => [x, ARM, z]);
  return [...all, ...goesIn(lamp, k).slice(1)];
}
/** From the bracket of a lamp up to its socket, under the glass, and into it. */
function goesIn(lamp: number, k: 0 | 1): Point[] {
  const { x, z } = (HELD[lamp] as (typeof HELD)[number])[k];
  const post = LAMPS[lamp] as (typeof LAMPS)[number];
  return [
    [x, ARM, z],
    [x, FITS, z],
    [post.x + (x - post.x) * 0.7, FITS, post.z + (z - post.z) * 0.7],
  ];
}
/** These two are on every lamp, whatever is on the wall, and light up with it: one lamp after the other, a second each. */
export const leads = (): Tube[] =>
  ORDER.flatMap((lamp, at) =>
    ([0, 1] as const).map((k) => ({ points: goesIn(lamp, k), colour: CYAN, at, r: 0.034, halo: 0.4 })),
  );

export interface Drawn {
  tubes: Tube[];
  rounds: Round[];
  /** The two wires to the street lamp, where they go through the air. */
  free: Tube[];
  /** The way around, in metres. */
  around: number;
  /** A point of the plan, in the world. */
  on(p: On): Point;
  /** The tubes that stand upright: the wet stones show them (way.ts, FLOOR). */
  stripes: { z: number; lo: number; hi: number; colour: string; on: boolean }[];
  /** The lever of the switch that is moved by hand: where it is held, which way it lies when it is closed and which way it opens. */
  lever?: { at: Point; dir: Point; side: Point; long: number; flow: number; back?: true };
  /** What is written on the wall: where, how high, and in what colour it stands. */
  words: { text: string; at: On; high: number }[];
  /** And the pieces of material that lie in the way, with their names on them. */
  bars: { name: string; at: On; upright: boolean }[];
  /** The real things behind their signs. */
  things: Thing[];
  /** What a ring of chalk goes around. */
  rings: On[];
}
/** `lamp`: which street lamp its two wires go to. */
export function draws(plan: Plan, lamp: number, hand = false): Drawn {
  const { size: u } = plan;
  const left = (ROOM.from + ROOM.to) / 2 + (plan.wide * u) / 2;
  const top = (ROOM.low + ROOM.high) / 2 + (plan.high * u) / 2;
  const on = ([x, y]: On): Point => [X, top - y * u, left - x * u];
  const rounds: Round[] = [];
  const tubes: Tube[] = [];
  const free: Tube[] = [];
  const words: Drawn["words"] = [];
  const bars: Drawn["bars"] = [];
  let lever: Drawn["lever"];
  const at = (flows: boolean) => (flows ? 0 : NEVER);

  // The wires of the lamp go out of its two sides, around what hangs there, and to the corner of the wall.
  const bulb = plan.parts.find((p) => p.sign === "lamp");
  const legs = ([-1, 1] as const).map((k): { wall: Point[]; air: Point[] } => {
    if (!bulb) return { wall: [], air: [] };
    const d: On = [Math.cos(bulb.turn), Math.sin(bulb.turn)];
    const from: On = [bulb.at[0] + d[0] * bulb.half * k, bulb.at[1] + d[1] * bulb.half * k];
    // The one that is nearer to the street lamp goes lower and stays near the wall, so they never cross.
    const near = d[0] * k > 0;
    const air = way(lamp, near ? 0 : 1);
    const [x, , z] = air[0] as Point;
    const a = on(from);
    const up = Math.min(a[1] + (near ? 0.78 : 1) * u, ARM - (near ? 0.3 : 0.12));
    const wall: Point[] = [a, [X, up, a[2]], [X, up, z], [X, ARM, z], [x, ARM, z]];
    return { wall, air };
  });
  const [there, back] = legs as [(typeof legs)[number], (typeof legs)[number]];
  const leg = (l: typeof there) => long(l.wall) + long(l.air);
  const extra = bulb ? leg(there) + leg(back) : 0;
  const far = (units: number) => units * u + (units > plan.lamp ? extra : 0);
  const around = plan.around * u + extra;
  const shines = bulb?.on ? SHINES : NEVER;

  for (const l of plan.lines)
    tubes.push({ points: l.points.map(on), colour: CYAN, at: at(l.on), flow: far(l.from), r: R, halo: 0.9 });
  if (bulb) {
    const begins = (plan.lamp - bulb.half) * u;
    const wire = { colour: CYAN, at: at(bulb.on), r: 0.04 };
    const go = begins;
    const turn = go + leg(there);
    tubes.push({ ...wire, points: there.wall, flow: go, halo: 0.6 });
    free.push({ ...wire, points: there.air, flow: go + long(there.wall), r: 0.034, halo: 0.5 });
    free.push({ ...wire, points: [...back.air].reverse(), flow: turn, r: 0.034, halo: 0.5 });
    tubes.push({ ...wire, points: [...back.wall].reverse(), flow: turn + long(back.air), halo: 0.6 });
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
      const gold = { colour: GOLD, at: shines };
      tubes.push({ ...gold, points: ring, r: 0.042, halo: 0 });
      tubes.push({ ...gold, points: line([-d, -d], [d, d]), r: 0.034, halo: 0.1 });
      tubes.push({ ...gold, points: line([-d, d], [d, -d]), r: 0.034, halo: 0.1 });
      rounds.push({ at: on(p.at), r: r * u, colour: GOLD, when: shines, halo: 0.9 });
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
    } else if (p.sign === "bar") bars.push({ name: p.name ?? "", at: p.at, upright: Math.abs(s) > 0.5 });
    else if (p.sign === "mark") dot(on(p.at), CYAN, at(p.on));
    else if (p.sign === "gap")
      // Two bare ends, and nothing between them.
      for (const k of [-1, 1]) dot(own(p.half * k, 0), CYAN, NEVER);
    if (p.mark) {
      const by = p.sign === "mark" ? 0.5 : 0.72;
      words.push({ text: p.mark, at: [p.at[0] - p.out[0] * by, p.at[1] - p.out[1] * by], high: 0.62 });
    }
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
      } else stripes.push({ z: p[2], lo, hi, colour: t.colour, on: t.at < NEVER });
    });
  stripes.sort((a, b) => b.hi - b.lo - (a.hi - a.lo));
  return {
    tubes: tubes.map((t) => ({ ...t, wall: OUT })),
    rounds: rounds.map((r) => ({ ...r, wall: OUT })),
    free,
    ...(lever && { lever }),
    around,
    on,
    stripes,
    words,
    bars,
    things: plan.parts.flatMap(({ sign, at: where, turn, mirror, turned }) =>
      sign === "battery" || sign === "lamp" || sign === "switch"
        ? [{ kind: sign, at: where, turn, mirror, turned }]
        : [],
    ),
    rings: plan.parts.filter((p) => p.sign === plan.shows).map((p) => p.at),
  };
}
