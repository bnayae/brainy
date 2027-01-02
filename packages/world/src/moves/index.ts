import { before, Climb, place, type Wall } from "./climb";
import { Leap } from "./leap";

export { Climb, type Wall } from "./climb";
export { Leap } from "./leap";

/** Where somebody is now, and what the stick says. */
export interface Mover {
  x: number;
  z: number;
  turn: number;
  /** How high the floor is there. */
  floor: number;
  speed: number;
  /** The stick: to the right, and forward or up. */
  stick: { x: number; y: number };
}
/** What one asks for: a short touch does what fits here, and the others say it themselves. */
export type Ask = "tap" | "up" | "down" | "aside";
/** What came of it. */
export type Did = "jump" | "flip" | "rolls" | "climbs" | "off";
/** From how near one reaches for a wall, in metres before it, and how much one may look past it. */
const REACHES = 2;
const FACES = 0.5;
/** From the feet to the hips, and from the hips to where the hands are, of a body in the street. */
export const HIPS = 0.81;
const HANDS = 0.86;
/** The hips of whoever climbs are so far from the wall. */
export const FROM_WALL = 0.33;
/** How one leaves a wall: so fast up, and so far away from it. */
const OFF = { up: 2.6, out: 1.15 };
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * All that somebody does beyond walking. It is always one more way, and never the only one: whatever a jump or a climb
 * reaches is reached on foot too. Falling costs nothing, and one is never stuck on a wall: the button lets go.
 */
export class Moves {
  readonly leap = new Leap();
  climb: Climb | null = null;
  /** What can be climbed here. */
  walls: readonly Wall[] = [];
  /** The wall that one is on the way up to, and where one comes down after one has let go. */
  #to: { wall: Wall; u: number; high: number } | null = null;
  #down: { x: number; z: number } | null = null;
  #at: Mover = { x: 0, z: 0, turn: 0, floor: 0, speed: 0, stick: { x: 0, y: 0 } };

  /** Something other than walking is going on. */
  get busy() {
    return !!this.climb || this.leap.busy;
  }
  /** One is in the air or on a wall, so the place doesn't move the feet. */
  get leads() {
    return !!this.climb || !!this.#to || !!this.#down;
  }
  /** The wall that a jump would reach from here. */
  near({ x, z, turn }: Pick<Mover, "x" | "z" | "turn"> = this.#at): Wall | null {
    return (
      this.walls.find((w) => {
        const { u, out } = before(w, x, z);
        const off = out - w.out(u, w.edge + 0.1);
        return off > -1 && off < REACHES && u > w.from && u < w.to && Math.cos(turn - w.turn) < -FACES;
      }) ?? null
    );
  }
  /** What a touch would do here that isn't a jump: up a wall, or off it. */
  get can(): "climbs" | "off" | null {
    if (this.climb) return "off";
    return !this.leads && this.leap.phase !== "air" && this.near() ? "climbs" : null;
  }
  /** What was asked for, if it can be done now. */
  does(ask: Ask = "tap"): Did | null {
    const { climb, leap } = this;
    if (climb) {
      // Up is for the stick.
      if (ask === "up") return null;
      this.#leaves(climb);
      if (ask === "aside") leap.somersaults();
      return "off";
    }
    // On the way up one is already doing it.
    if (this.#to) return null;
    if (ask === "down") return leap.rolls();
    if (ask === "aside") return leap.somersaults();
    const wall = leap.phase === "air" || this.leads ? null : this.near();
    if (!wall) return ask === "up" ? leap.jumps() : (leap.press() as Did | null);
    const { u } = before(wall, this.#at.x, this.#at.z);
    const high = wall.edge - HANDS - HIPS + 0.12;
    // So high that the hands come over the edge.
    leap.drop(0, Math.sqrt(2 * 19 * (high + 0.1)));
    this.#to = { wall, u: Math.min(wall.to - 0.3, Math.max(wall.from + 0.3, u)), high };
    return "climbs";
  }
  #leaves(climb: Climb) {
    const { wall } = climb;
    const [x, , z] = place(wall.x, wall.z, wall.turn, climb.u, wall.out(0, wall.edge + 0.1) + OFF.out, 0);
    this.#down = { x, z };
    this.leap.drop(climb.v - HIPS - this.#at.floor, OFF.up);
    this.climb = null;
  }
  rest() {
    this.leap.rest();
    this.climb = this.#to = this.#down = null;
  }
  /** Moves everything on. Where one is now comes back, when that isn't up to walking. */
  step(dt: number, at: Mover): { x: number; z: number; turn: number; did: ReturnType<Leap["step"]> } {
    this.#at = at;
    const { leap, climb } = this;
    let { x, z, turn } = at;
    if (climb) {
      const { stick } = at;
      climb.step(dt, stick.x, stick.y);
      // Further down than the wall one lets go, and stands on the ground again.
      if (stick.y < -0.5 && !climb.wall.holds(climb.u, climb.v - 0.06) && climb.v < climb.wall.edge)
        this.#leaves(climb);
      const { wall } = climb;
      [x, , z] = place(wall.x, wall.z, wall.turn, climb.u, climb.out + FROM_WALL, 0);
      leap.high = climb.v - HIPS - at.floor;
      return { x, z, turn: turn + angle(wall.turn + Math.PI - turn) * (1 - Math.exp(-dt * 12)), did: null };
    }
    const to = this.#to;
    if (to) {
      const { wall } = to;
      const [gx, , gz] = place(
        wall.x,
        wall.z,
        wall.turn,
        to.u,
        wall.out(to.u, wall.edge + 0.1) + FROM_WALL,
        0,
      );
      const k = 1 - Math.exp(-dt * 7);
      x += (gx - x) * k;
      z += (gz - z) * k;
      turn += angle(wall.turn + Math.PI - turn) * (1 - Math.exp(-dt * 12));
      const did = leap.step(dt, at.floor, 0);
      if (leap.high >= to.high || (leap.up < 1 && leap.phase === "air")) {
        this.climb = new Climb(wall, to.u, at.floor + to.high + HIPS);
        this.#to = null;
      } else if (leap.phase !== "air") this.#to = null;
      return { x, z, turn, did };
    }
    const did = leap.step(dt, at.floor, at.speed);
    const down = this.#down;
    if (down) {
      const k = 1 - Math.exp(-dt * 5);
      x += (down.x - x) * k;
      z += (down.z - z) * k;
      if (leap.phase !== "air") this.#down = null;
    }
    return { x, z, turn, did };
  }
}
