/**
 * A jump, a somersault in the air and a roll on the ground. Only numbers, like town/walk.ts: how it looks is
 * characters/acrobat.ts. All lengths are metres and all times seconds.
 */

/** One falls faster than one rises, which is what makes a jump feel light and quick. */
const [RISES, FALLS] = [19, 27];
/** How quickly one leaves the ground: running, and standing. */
export const PUSH = { run: 6.5, stand: 6.1 } as const;
/** A somersault gives a little more height, so that there is room for it wherever it begins. */
const LIFT = 4.5;
/** Nobody comes down faster than this, from however high. */
const MOST = 11;
/** From this speed on it is a run, in metres a second. */
export const RUNS = 2.6;
/** A press so short before the ground counts when one is there. */
const EARLY = 0.16;
/** From how high one rolls also without a somersault. */
const DEEP = 2.3;
/** How long a landing and a roll take. */
export const LANDS = 0.34;
export const ROLLS = 0.62;
/** So long after leaving the ground a somersault begins that was meant from the start. */
const OPENS = 0.09;
/** How fast a roll goes over the ground, for whoever stood. */
export const ROLLING = 3.1;
/** The somersault is over a little before the ground, so that the legs are there first. */
const READY = 0.88;
/** What is less deep than this is a step, and one walks down it. */
const STEP = 0.5;

export type Phase = "ground" | "air" | "lands" | "rolls";
export interface Flip {
  /** How long it has been going, and how long all of it is. */
  t: number;
  long: number;
  back: boolean;
}
/** How long it takes from here to the ground. */
export function untilGround(high: number, up: number): number {
  const rise = Math.max(0, up) / RISES;
  const top = high + (up > 0 ? (up * up) / (2 * RISES) : 0);
  const down = up < 0 ? -up : 0;
  const all = (Math.sqrt(down * down + 2 * FALLS * Math.max(0, top)) - down) / FALLS;
  return rise + all;
}

export class Leap {
  phase: Phase = "ground";
  /** How long the phase has been going. */
  t = 0;
  /** How high above the floor one is, and how fast one goes up. */
  high = 0;
  up = 0;
  flip: Flip | null = null;
  /** It began at a run. */
  ran = false;
  /** Something else carries one through the air, and this much of the way is behind one. Null: nobody does. */
  carried: number | null = null;
  /** How hard one came down, from 0 to 1. */
  hard = 0;
  /** Counts the jumps, so that they take turns with the legs. */
  count = 0;
  #floor: number | null = null;
  #flipped = false;
  #top = 0;
  /** How long ago a press was that is still waiting. */
  #waits = 9;
  #speed = 0;
  /** What was asked for and comes as soon as it can: a somersault in the air, or a roll on the ground. */
  #then: "flip" | "rolls" | null = null;

  /** A short touch: a jump, and in the air a somersault. What it did, or null when it waits for the ground. */
  press(): "jump" | "flip" | null {
    if (this.phase === "air") {
      if (!this.#flipped && untilGround(this.high, this.up) > EARLY) return this.#turns();
      this.#waits = 0;
      return null;
    }
    // Nobody waits for a landing to be over. Only a roll is finished first.
    if (this.phase === "rolls" && this.t < ROLLS * 0.8) {
      this.#waits = 0;
      return null;
    }
    this.#jumps();
    return "jump";
  }
  /** A jump, and nothing else: in the air it waits for the ground. */
  jumps(): "jump" | null {
    if (this.phase !== "air") return this.press() as "jump" | null;
    this.#waits = 0;
    return null;
  }
  /** A somersault, from the ground too. */
  somersaults(): "flip" | null {
    if (this.phase === "air")
      return this.#flipped || untilGround(this.high, this.up) < EARLY ? null : this.#turns();
    if (this.phase === "rolls" && this.t < ROLLS * 0.8) return null;
    this.#jumps();
    this.#then = "flip";
    return "flip";
  }
  /** A roll over the shoulder. In the air it comes with the landing. */
  rolls(): "rolls" | null {
    if (this.phase === "rolls") return null;
    if (this.phase === "air") {
      this.#then = "rolls";
      return null;
    }
    this.count++;
    return this.lands(true) as "rolls";
  }
  /** How fast one goes over the ground at least, because of what one does. */
  get pushes() {
    return this.phase === "rolls" && this.t < ROLLS * 0.85 ? ROLLING : 0;
  }
  #jumps() {
    this.ran = this.#speed > RUNS;
    this.up = this.ran ? PUSH.run : PUSH.stand;
    this.count++;
    this.#leaves();
  }
  #leaves() {
    this.phase = "air";
    this.t = 0;
    this.#flipped = false;
    this.#top = this.high;
    this.#waits = 9;
    this.#then = null;
  }
  #turns(): "flip" {
    this.up = Math.max(this.up, LIFT);
    this.#flipped = true;
    const long = untilGround(this.high, this.up) * READY;
    this.flip = { t: 0, long, back: this.#speed < 0.8 };
    return "flip";
  }
  /** Lets go of something high up, such as a wall, with so much speed. */
  drop(high: number, up = 0) {
    this.high = high;
    this.up = up;
    this.count++;
    this.ran = false;
    this.#leaves();
  }
  /** One is carried through the air by something that isn't a jump. First the knees bend: then `way` is null. */
  rides(dt: number, high: number, way: number | null) {
    if (way === null) {
      if (this.phase === "ground") {
        this.up = -MOST;
        this.lands();
      } else this.t = Math.min(LANDS * 0.24, this.t + dt * 0.5);
      return;
    }
    if (this.phase !== "air") this.drop(0);
    this.carried = way;
    if (dt > 0) this.up = (high - this.high) / dt;
    this.high = high;
    this.t += dt;
  }
  /** And it lets go of one, on the ground. */
  rode() {
    if (this.carried === null) return;
    this.carried = null;
    this.up = -MOST * 0.6;
    this.lands();
  }
  /** Nothing of it is left: one was taken somewhere else. */
  rest() {
    this.carried = null;
    this.phase = "ground";
    this.t = this.high = this.up = 0;
    this.flip = null;
    this.#floor = null;
    this.#then = null;
    this.#waits = 9;
  }
  /** `floor`: how high the ground is where one is now. `speed`: how fast one goes over it. What has just happened comes back. */
  step(dt: number, floor: number, speed: number): "lands" | "rolls" | "jumps" | null {
    this.#speed = speed;
    this.#waits += dt;
    const under = this.#floor === null ? 0 : floor - this.#floor;
    this.#floor = floor;
    this.t += dt;
    if (this.phase !== "air") {
      // Over an edge one falls, and isn't suddenly below.
      if (-under > STEP) {
        this.high = -under;
        this.up = 0;
        this.ran = speed > RUNS;
        this.#leaves();
      } else {
        const over = this.phase === "rolls" ? ROLLS : LANDS;
        if (this.phase !== "ground" && this.t >= over) {
          this.phase = "ground";
          this.t = 0;
        }
        if (this.#waits < EARLY + ROLLS && this.phase !== "rolls") {
          this.#jumps();
          return "jumps";
        }
        return null;
      }
    }
    // The ground may have changed under somebody in the air.
    if (this.t > 0) this.high -= under;
    const was = this.up;
    this.up = Math.max(-MOST, this.up - (this.up > 0 ? RISES : FALLS) * dt);
    this.high += ((was + this.up) / 2) * dt;
    this.#top = Math.max(this.#top, this.high);
    if (this.#then === "flip" && this.t >= OPENS) {
      this.#then = null;
      this.#turns();
    }
    if (this.flip) {
      this.flip.t += dt;
      if (this.flip.t >= this.flip.long) this.flip = null;
    }
    if (this.high > 0 || this.up > 0) return null;
    return this.lands(this.#then === "rolls" || (speed > RUNS && (this.#flipped || this.#top > DEEP)));
  }
  /** One is on the ground again. */
  lands(rolls = false): "lands" | "rolls" {
    this.high = 0;
    // A press that came too early was for nothing.
    if (this.#waits > EARLY) this.#waits = 9;
    this.hard = Math.min(1, -this.up / MOST);
    this.up = 0;
    this.flip = null;
    this.#then = null;
    this.phase = rolls ? "rolls" : "lands";
    this.t = 0;
    return this.phase;
  }
  /** Somebody is in the middle of something, and not just on their feet. */
  get busy() {
    return this.phase !== "ground";
  }
  /** How much of the way through the air is behind one, from 0 to 1. */
  get way() {
    if (this.carried !== null) return this.carried;
    return this.t / Math.max(1e-3, this.t + untilGround(this.high, this.up));
  }
}
