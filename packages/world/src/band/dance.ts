import type { Clip } from "../music";
import type { Member, Spots } from ".";

// What the band does with its feet and its body, besides playing: a small dance for every part of a clip, another one
// each time. It is all computed from beats, so it fits any music. Everything here is numbers, and the bodies follow.

/** What one of them does at a moment. All but the first five are from 0 to 1. */
export interface Step {
  /** Metres away from the own place, and degrees away from where one looks there. */
  x: number;
  z: number;
  turn: number;
  /** How fast one walks, in metres a second. */
  speed: number;
  /** A step to the side: from -1, on the right foot, to 1. */
  side: number;
  /** Leans back with bent knees, as in a solo, and the neck of the guitar goes up. */
  lean: number;
  /** The head goes with the beat, hard. */
  bang: number;
  /** One leg goes up to the front. */
  kick: number;
  /** The playing arm goes around in a wide circle. */
  mill: number;
  /** The hands leave the instrument and clap above the head, and a drummer strikes the sticks together. */
  clap: number;
  /** Off the ground, besides the jumps of the music. */
  hop: number;
}
export const STILL: Readonly<Step> = {
  x: 0,
  z: 0,
  turn: 0,
  speed: 0,
  side: 0,
  lean: 0,
  bang: 0,
  kick: 0,
  mill: 0,
  clap: 0,
  hop: 0,
};
/** A move lasts eight beats. `b` goes from 0 to 8. */
export const LONG = 8;
type Move = (b: number) => Partial<Step>;

const soft = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Comes in and goes away again, inside of a move. */
const hold = (b: number, from: number, to: number, edge = 0.7) =>
  soft(from, from + edge, b) * (1 - soft(to - edge, to, b));
/** From one side to the other, two beats for each step. */
const sway = (b: number) => Math.sin((b * Math.PI) / 2);

const step: Move = (b) => {
  const k = hold(b, 0, 8, 1);
  return { side: sway(b) * k, x: 0.2 * sway(b - 0.25) * k };
};
const bang: Move = (b) => ({ bang: hold(b, 0, 8), side: 0.3 * sway(b) * hold(b, 0, 8, 1) });
const solo: Move = (b) => ({ lean: hold(b, 0.5, 7.5, 1.2), side: 0.35 * sway(b / 2) * hold(b, 0.5, 7.5, 1) });
/** Once around, with a small hop, and then on in place. */
const spin =
  (way: 1 | -1): Move =>
  (b) => {
    const x = (b - 2) / 2;
    return {
      ...step(b),
      x: 0,
      turn: 360 * way * soft(2, 4, b),
      hop: x > 0 && x < 1 ? 0.12 * 4 * x * (1 - x) : 0,
    };
  };
const kicks: Move = (b) => {
  const once = (at: number) => soft(at - 0.45, at, b) * (1 - soft(at + 0.1, at + 0.8, b));
  return {
    kick: Math.max(once(3), once(7)),
    side: 0.4 * sway(b) * (1 - once(3)) * (1 - once(7)) * hold(b, 0, 8),
  };
};
const mill: Move = (b) => ({ mill: hold(b, 1.6, 6.4, 0.4), lean: 0.25 * hold(b, 1, 7) });
const clap: Move = (b) => ({ clap: hold(b, 0.5, 7.5, 0.8), side: 0.6 * sway(b) * hold(b, 0.5, 7.5, 1) });

/** Walks somewhere, stays there for a while, and comes back. The feet go where the body looks. */
const walk =
  (to: readonly [x: number, z: number], there: number, meanwhile: Move = () => ({})): Move =>
  (b) => {
    const [out, back] = [soft(0, 2, b), soft(6, 8, b)];
    const k = out * (1 - back);
    const far = Math.hypot(...to);
    const look = (Math.atan2(to[0], to[1]) * 180) / Math.PI;
    // Going forward one looks ahead. To the side and back only half of the way, so the face is never lost for long.
    const aside = Math.abs(look) > 100 ? Math.sign(look || 1) * 62 : look * 0.6;
    const going = hold(b, 0, 2, 0.4);
    const coming = hold(b, 6, 8, 0.4);
    return {
      ...meanwhile(b),
      x: to[0] * k,
      z: to[1] * k,
      speed:
        (6 *
          far *
          ((b / 2) * (1 - b / 2) * (b < 2 ? 1 : 0) + ((b - 6) / 2) * (1 - (b - 6) / 2) * (b > 6 ? 1 : 0))) /
        2,
      turn: aside * going - aside * coming + there * soft(1.6, 2.4, b) * (1 - soft(5.6, 6.4, b)),
    };
  };

/** What all of them do in one part. Who isn't named goes on with a small step. */
type Part = Partial<Record<Member, Move>>;
/** Two guitars back to back in the middle. */
const together = (a: "runner" | "surfer", spots: Spots): Part => {
  const w = spots[a].x < spots.decoder.x ? -1 : 1;
  const half = Math.abs(spots.decoder.x - spots[a].x) / 2 - 0.42;
  const front = spots.decoder.z - spots[a].z;
  return {
    decoder: walk([w * half, 0.35], w * -78, (b) => ({ lean: 0.55 * hold(b, 2, 6) })),
    [a]: walk([-w * half, front + 0.35], w * 78 - (spots[a].facing * 180) / Math.PI, (b) => ({
      lean: 0.55 * hold(b, 2, 6),
    })),
    android: bang,
    builder: bang,
  };
};
const parts = (spots: Spots): Record<string, Part> => ({
  // Everybody steps from side to side, as one.
  line: { decoder: step, runner: step, surfer: step, android: step },
  back: together("runner", spots),
  back2: together("surfer", spots),
  // One is in front, and the others make room.
  solo: { decoder: walk([0, 1.3], 0, solo), runner: step, surfer: step, android: bang },
  solo2: { surfer: walk([-0.5, 1.7], 0, solo), decoder: kicks, runner: step, android: step },
  solo3: { runner: walk([0.5, 1.7], 0, mill), decoder: step, surfer: kicks, android: bang },
  spins: { decoder: mill, runner: spin(1), surfer: spin(-1), android: clap },
  kicks: { decoder: spin(1), runner: kicks, surfer: kicks, android: bang, builder: bang },
  heads: { decoder: bang, runner: bang, surfer: bang, android: bang, builder: bang },
  hands: { decoder: solo, runner: step, surfer: step, android: clap, builder: clap },
});

/** The parts in which everybody stays in place. */
const ENDS = ["heads", "hands", "kicks"];

export class Dance {
  /** The parts, one for every eight beats. */
  readonly order: readonly string[];
  #parts: Record<string, Part>;
  #quick: number;

  constructor({ beats, seconds }: Clip, spots: Spots, before = "", random = Math.random) {
    this.#parts = parts(spots);
    this.#quick = (beats.length > 1 ? beats.length - 1 : seconds * 2) / seconds;
    const names = Object.keys(this.#parts);
    const order: string[] = ["line"];
    let left: string[] = [];
    while (order.length * LONG < beats.length) {
      // The end comes in the middle of the last part, and nobody should be on the way then.
      if (order.length * LONG + LONG > beats.length - 1) {
        const ends = ENDS.filter((n) => n !== order.at(-1));
        order.push(ends[Math.floor(random() * ends.length)] as string);
        break;
      }
      if (!left.length) left = names.filter((n) => n !== order.at(-1));
      // Neither the opening of the dance before nor two of one kind in a row.
      const kind = (n: string) => n.replace(/\d$/, "");
      const last = kind(order.at(-1) as string);
      const good = left.filter((n) => kind(n) !== last && !(order.length === 1 && n === before));
      const from = good.length ? good : left;
      const next = from[Math.floor(random() * from.length)] as string;
      left = left.filter((n) => n !== next);
      order.push(next);
    }
    this.order = order;
  }
  /** What the first part after the opening was, for the dance after this one. */
  get mark() {
    return this.order[1] ?? "";
  }
  /** `much` is how loud it is: in a quiet part they stay small, but whoever walks still arrives. */
  at(who: Member, beat: number, much = 1): Step {
    const i = Math.floor(beat / LONG);
    const part = this.#parts[this.order[i] ?? ""];
    if (beat < 0 || !part) return { ...STILL };
    const move = part[who] ?? (who === "builder" ? undefined : step);
    const s: Step = { ...STILL, ...move?.(beat - i * LONG) };
    const k = 0.45 + 0.55 * much;
    for (const name of ["side", "bang", "kick", "lean"] as const) s[name] *= k;
    // From metres in a beat to metres in a second.
    s.speed *= this.#quick;
    return s;
  }
}
