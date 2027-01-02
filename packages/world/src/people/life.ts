import type { Person } from "./person";
import type { Who } from "./rigs";

/** What goes on around somebody now. */
export interface Around {
  /** Where the child is, in metres from them: to our right, and towards us. */
  child: readonly [x: number, z: number];
  /** They do their own work. Otherwise they look on. */
  works: boolean;
  /** What they look at while they don't work, or show: the child, what stands beside them, or the sky. */
  to: "child" | "beside" | "sky";
}
/** Where the head and the arms are to go. */
interface Goal {
  turn: number;
  nod: number;
  lean: number;
  look: readonly [x: number, y: number];
  lid: number;
  joints: Record<string, number>;
  /** For how many seconds already the last blow is done, and which round of work it is. */
  since?: number;
  round?: number;
}
const TURN = Math.PI / 180;
const luck = (n: number) => Math.abs(Math.sin(n * 91.3 + 2.1) * 4375.8) % 1;
const soft = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
type Arm = Readonly<Record<string, number>>;
const mix = (a: Arm, b: Arm, k: number): Record<string, number> => {
  const o: Record<string, number> = {};
  for (const n of new Set([...Object.keys(a), ...Object.keys(b)]))
    o[n] = (a[n] ?? 0) * (1 - k) + (b[n] ?? 0) * k;
  return o;
};
const arm = (shoulder: number, elbow: number, wrist: number): Arm => ({
  shoulder: shoulder * TURN,
  elbow: elbow * TURN,
  wrist: wrist * TURN,
});

// ---- The man who cuts paper: a few blows with the mallet on his chisel, and then he looks how it is, or at the child.

/** The mallet on the chisel, as high as it goes before a blow, and held low between them. */
const ON = arm(-56.5, -70.5, 75);
const UP = arm(-43, -90, 39);
const LOW = arm(-8, -30, 6);
const ROUND = 5.6;
const BLOW = 0.82;
/** The second of a round at which each of its blows comes down. */
export function blowsAt(round: number): number[] {
  const many = 2 + Math.floor(luck(round) * 3);
  return Array.from({ length: many }, (_, i) => 0.95 + i * BLOW);
}
function cuts(t: number): Goal {
  const round = Math.floor(t / ROUND);
  const s = t - round * ROUND;
  const blows = blowsAt(round);
  const last = blows[blows.length - 1] as number;
  let joints: Record<string, number> = { ...LOW };
  let jolt = 0;
  blows.forEach((b, i) => {
    const from = i ? (blows[i - 1] as number) + 0.1 : b - 0.85;
    if (s < from || s > b + (i === blows.length - 1 ? 0.75 : BLOW)) return;
    const k = soft(from, b - 0.16, s);
    // It goes up slowly, and comes down ever faster, by its own weight.
    const fall = Math.max(0, Math.min(1, (s - b + 0.14) / 0.14)) ** 2;
    joints = mix(mix(i ? ON : LOW, UP, k), ON, fall);
    const after = s - b;
    if (after >= 0) {
      jolt = Math.exp(-after * 16) * Math.cos(after * 60);
      // It jumps back a little, and after the last one it is let down.
      joints = mix(ON, UP, 0.1 * Math.sin(Math.min(1, after / 0.2) * Math.PI));
      if (i === blows.length - 1) joints = mix(joints, LOW, soft(0.2, 0.75, after));
    }
  });
  // His hand holds the chisel all the time. When he stops he lifts it a little off the paper, to see what it cut.
  const lifts = soft(last + 0.7, last + 1.2, s) * soft(ROUND - 0.1, ROUND - 0.7, s);
  joints.left = -0.07 * lifts + 0.006 * jolt;
  joints.chisel = 0.02 * jolt + 0.05 * lifts;
  const works = soft(last + 0.9, last + 0.5, s) + soft(ROUND - 0.5, ROUND, s);
  const since = Math.min(...blows.map((b) => (s >= b ? s - b : 99)));
  return {
    since,
    round: round + soft(ROUND - 0.9, ROUND - 0.2, s),
    turn: 0.75 * works,
    nod: -0.95 * works - 0.16 * jolt,
    lean: 0.035 * works,
    look: [0.7 * works, -0.8 * works],
    lid: 0.34 * works,
    joints,
  };
}

// ---- The ranger: she tells something with her hand, and shows where to look

const tells = (t: number, a: Around): Goal => {
  const round = Math.floor(t / 7.4);
  const s = t - round * 7.4;
  const shows = a.to === "child" ? soft(3.2, 3.9, s) * soft(6.4, 5.7, s) : 1;
  const talks = (1 - shows) * soft(0.2, 0.9, s) * soft(3.2, 2.5, s);
  const sky = a.to === "sky" ? 1 : 0;
  return {
    turn: 0.95 * shows,
    nod: shows * (0.3 + 0.7 * sky),
    lean: 0.03 * shows - 0.02 * talks * Math.sin(s * 2.4),
    look: [0.85 * shows, shows * (0.15 + 0.6 * sky)],
    lid: 0,
    joints: {
      elbow: -(
        0.05 +
        talks * (0.16 + 0.09 * Math.sin(s * 4.2)) +
        shows * (0.5 + 0.24 * sky + 0.03 * Math.sin(t * 2.6))
      ),
      other: -0.02 - 0.05 * Math.sin(t * 0.8) - 0.16 * talks * luck(round + 7),
    },
  };
};

// ---- The woman at the canoe: her open hand shows it, and the tongs in the other one close now and then

const shows = (t: number, a: Around): Goal => {
  const round = Math.floor(t / 6.8);
  const s = t - round * 6.8;
  const looks = a.to === "child" ? soft(2.6, 3.2, s) * soft(6.2, 5.6, s) : 1;
  const talks = (1 - looks) * soft(0.2, 0.9, s) * soft(2.9, 2.3, s);
  const sky = a.to === "sky" ? 1 : 0;
  return {
    turn: 0.9 * looks,
    nod: looks * (0.5 * sky - 0.45 * (1 - sky)),
    lean: 0.03 * looks - 0.02 * talks * Math.sin(s * 2.2),
    look: [0.8 * looks, looks * (0.5 * sky - 0.5 * (1 - sky))],
    lid: 0.12 * looks * (1 - sky),
    joints: {
      other:
        0.03 -
        talks * (0.16 + 0.12 * Math.sin(s * 4)) -
        looks * (0.12 + 0.3 * sky - 0.06 * Math.sin(t * 2.3)),
      elbow: -0.03 - 0.03 * Math.sin(t * 0.7) - (0.1 + 0.28 * luck(round + 3)) * looks,
    },
  };
};

const acts: Record<Who, (t: number, a: Around) => Goal> = { craftsman: cuts, ranger: tells, builder: shows };
/** How somebody stands who only looks on. */
const rest: Record<Who, Arm> = {
  craftsman: LOW,
  ranger: { elbow: -0.04, other: -0.02 },
  builder: { elbow: -0.03, other: 0.03 },
};

/** What makes a painted person live. */
export class Life {
  readonly person: Person;
  readonly #who: Who;
  /** How far they are in their own work, from 0 to 1, and for how long already. */
  #on = 1;
  #time = 0;
  #blink = 1.4;
  #now: Goal = { turn: 0, nod: 0, lean: 0, look: [0, 0], lid: 0, joints: {} };
  #new = true;
  /** What their work does to what they work on: for how long already the last blow is done, and how many rounds of it. */
  work = { since: 99, round: 0 };

  constructor(who: Who, person: Person) {
    this.#who = who;
    this.person = person;
  }
  step(dt: number, time: number, around: Around, calm: boolean) {
    const still = calm || this.#new;
    const on = around.works ? 1 : 0;
    this.#on = still ? on : this.#on + Math.max(-dt * 2.2, Math.min(dt * 2.2, on - this.#on));
    if (this.#on > 0.5 && !calm) this.#time += dt;
    const own = acts[this.#who](calm ? 0 : this.#time, around);
    const much = soft(0, 1, this.#on);
    this.work = { since: much > 0.9 && !calm ? (own.since ?? 99) : 99, round: own.round ?? 0 };
    // Where the child is, seen from them.
    const [x, z] = around.child;
    const side = Math.max(-1, Math.min(1, Math.atan2(x, Math.max(0.2, z + 0.6)) / 0.9));
    const sees: Goal = {
      turn: side,
      nod: -0.12,
      lean: 0.02 * side,
      look: [0.7 * side, -0.1],
      lid: 0,
      joints: { ...rest[this.#who] },
    };
    const looks = around.to === "child" ? sees : acts[this.#who](this.#time, around);
    const head = (name: "turn" | "nod" | "lean" | "lid") => {
      // Between two pieces of work they look at the child too.
      const free = name === "lid" ? 0 : 1 - Math.min(1, Math.abs(own.look[0]) / 0.7);
      const mine = own[name] + free * sees[name];
      return mine * much + looks[name] * (1 - much);
    };
    const free = 1 - Math.min(1, Math.abs(own.look[0]) / 0.7);
    const eye = (i: 0 | 1) => (own.look[i] + free * sees.look[i]) * much + looks.look[i] * (1 - much);
    const k = still ? 1 : 1 - Math.exp(-dt * 6.5);
    const q = still ? 1 : 1 - Math.exp(-dt * 16);
    const n = this.#now;
    const to = (a: number, b: number, by = k) => a + (b - a) * by;
    this.#now = {
      turn: to(n.turn, head("turn")),
      nod: to(n.nod, head("nod")),
      lean: to(n.lean, head("lean")),
      // The eyes are there before the head.
      look: [to(n.look[0], eye(0), q), to(n.look[1], eye(1), q)],
      lid: to(n.lid, head("lid"), q),
      joints: mix(around.to === "child" ? sees.joints : looks.joints, own.joints, much),
    };
    this.#new = false;
    this.#blink -= calm ? 0 : dt;
    if (this.#blink < -0.24) this.#blink = Math.random() < 0.16 ? 0.12 : 1.8 + Math.random() * 3.4;
    const shut = this.#blink < 0 ? Math.sin(Math.min(1, -this.#blink / 0.24) ** 0.7 * Math.PI) : 0;
    const t = calm ? 0 : time;
    this.person.pose = {
      ...this.#now,
      lid: Math.max(this.#now.lid, shut),
      // In takes less long than out.
      breath: calm ? 0 : 0.5 - 0.5 * Math.cos(t * 1.55 + 0.45 * Math.sin(t * 1.55)),
      weight: calm ? 0 : Math.sin(t * 0.37) * 0.8 + Math.sin(t * 0.83 + 1) * 0.3,
    };
    this.person.bends();
  }
}
