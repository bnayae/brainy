/**
 * Whoever walks in a street of the world always knows where to go: the place where one learns is in the picture, or a small
 * sign at the side leads to it. And whoever doesn't get there is called, gently and with pauses. Here is only when that is so.
 * How it looks belongs to the street (docs/game-patterns.md).
 */
export interface Goal {
  id: string;
  /** How far it is from whoever walks, in metres. */
  far: number;
  /** One sees it now, and if not, on which side of the picture it lies. */
  seen: boolean;
  side: "left" | "right";
}
export interface Around {
  goals: readonly Goal[];
  /** Somebody is at one of them now. */
  at: boolean;
  /** Something else has the picture or the way now, such as a gate or a run that was asked for. Everything waits. */
  busy: boolean;
}
export interface Calls {
  /** The one that is meant: the nearest of those that one sees, or of all of them while one sees none. */
  id: string;
  /** None of them is seen, so a sign stands at this side. Null: one sees it, and needs no sign. */
  sign: "left" | "right" | null;
  /** It calls now: the sign when there is one, and otherwise the place itself. Never both. */
  calls: boolean;
}

/** All in seconds and metres. */
export const ARRIVE = {
  /** So long one walks about before it calls for the first time, and so long close to it without going in. */
  walks: 9,
  lingers: 4,
  close: 7,
  /** It calls for so long, and then it is quiet. */
  calls: 5,
  rests: 10,
  /** Whoever was there for a while knows it, and is left alone for so long. Who only ran through it doesn't. */
  stayed: 4,
  knows: 45,
  /** What is seen or not seen has to stay so for a moment, so that nothing flickers. */
  steady: 0.3,
  /** Another one is meant only once it is nearer by so much. */
  nearer: 2,
} as const;

export class Arrive {
  #meant: string | null = null;
  #sign: Calls["sign"] = null;
  /** For how long the side was another one than the sign shows. */
  #other = 0;
  /** Until it calls: less than zero is how long it is calling already. */
  #until: number = ARRIVE.walks;
  #near = 0;
  /** For how long somebody is there. */
  #there = 0;

  step(dt: number, { goals, at, busy }: Around): Calls | null {
    if (at) {
      this.#there += dt;
      if (this.#there >= ARRIVE.stayed) {
        this.#until = ARRIVE.knows;
        this.#knows = true;
      } else this.#until = Math.max(this.#until, ARRIVE.rests);
      this.#near = 0;
      this.#sign = null;
      this.#meant = null;
      return null;
    }
    this.#there = 0;
    // Whoever is called looks around, so nothing behind them calls while there is something before them.
    const seen = goals.filter((g) => g.seen);
    const all = seen.length ? seen : goals;
    const first = all.reduce<Goal | null>((a, g) => (!a || g.far < a.far ? g : a), null);
    if (!first) return null;
    const was = all.find((g) => g.id === this.#meant);
    const goal = was && was.far - first.far < ARRIVE.nearer ? was : first;
    this.#meant = goal.id;
    if (busy) {
      this.#sign = null;
      this.#other = 0;
      // What was calling is over, and what was waited for goes on waiting.
      if (this.#until <= 0) this.#until = ARRIVE.rests;
      return null;
    }
    const side = seen.length ? null : goal.side;
    this.#other = side === this.#sign ? 0 : this.#other + dt;
    if (this.#other >= ARRIVE.steady) {
      this.#sign = side;
      this.#other = 0;
    }
    this.#near = goal.far < ARRIVE.close ? this.#near + dt : 0;
    // Who is so close for the first time and doesn't go in is called sooner.
    this.#until = this.#near >= ARRIVE.lingers && !this.#knows ? 0 : this.#until - dt;
    if (this.#until <= 0) this.#knows = true;
    if (this.#until <= -ARRIVE.calls) this.#until = ARRIVE.rests;
    return { id: goal.id, sign: this.#sign, calls: this.#until <= 0 };
  }
  /** One was there or was called already, so coming close is nothing new. */
  #knows = false;
}
