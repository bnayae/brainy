/**
 * What a thumb means on the one button for running: held it runs, a short touch is a tap, and a quick move to a side is a
 * swipe. Only numbers, in pixels of the page and milliseconds, so that it can be tested without a screen.
 */
export type Swipe = "tap" | "up" | "down" | "aside";

/** So far and so quickly a thumb has to go. A thumb that only rests or slides on a running phone is slower. */
export const FAR = 26;
export const QUICK = 190;
/** A touch is a tap until so long, and while it stays so near. */
export const SHORT = 260;
const STILL = 13;
/** A thumb that moves tells of it all the time. After a silence this long it lay still until just now. */
const SILENT = { from: 40, now: 16 };
/** Here the thumb is on the button, and from wherever on it a swipe begins. */
const BUTTON = 30;
/** After a swipe the thumb has to slow down to this, over so long, before the next one counts. */
const SLOW = { far: 7, for: 70 };
/** Up is wide: a thumb turns round its own joint, and goes up in an arc. */
const UP = 52;
const DOWN = 45;

interface Point {
  x: number;
  y: number;
  t: number;
}

/** Which way that is, when x goes right and y goes down as on a page. */
export function wayOf(x: number, y: number): Exclude<Swipe, "tap"> {
  const off = (Math.atan2(Math.abs(x), Math.abs(y)) * 180) / Math.PI;
  return y < 0 && off <= UP ? "up" : y > 0 && off <= DOWN ? "down" : "aside";
}

export class Thumb {
  #trail: Point[] = [];
  #from: Point;
  /** It has gone away from where it came down, so it isn't a tap any more. */
  #moved = false;
  /** A swipe was there, and the thumb still goes on from it. */
  #waits = false;
  /** It comes back from beside the button. */
  #back = false;

  /** `x` and `y` are counted from the middle of the button. */
  constructor(x: number, y: number, t: number) {
    this.#from = { x, y, t };
    this.#trail = [this.#from];
  }
  /** The thumb is here now. Gives the swipe that this was, once. */
  move(x: number, y: number, t: number): Exclude<Swipe, "tap"> | null {
    const now = { x, y, t };
    const last = this.#trail.at(-1) ?? now;
    if (t - last.t > SILENT.from) this.#trail.push({ ...last, t: t - SILENT.now });
    if (Math.hypot(x - this.#from.x, y - this.#from.y) > STILL) this.#moved = true;
    // On the way back to the button, up to its middle, nothing is meant.
    const nearer = Math.hypot(x, y) < Math.hypot(last.x, last.y) - 0.5;
    this.#back = nearer && (this.#back || Math.hypot(last.x, last.y) > BUTTON);
    if (this.#back) this.#trail = [];
    this.#trail.push(now);
    if (this.#waits) {
      const then = this.#trail.findLast((p) => t - p.t >= SLOW.for);
      if (!then || Math.hypot(x - then.x, y - then.y) > SLOW.far) return null;
      this.#waits = false;
      this.#trail = [now];
      return null;
    }
    // The last one that is older stays, so that a slow phone with few points measures no less.
    while (this.#trail[1] && t - this.#trail[1].t > QUICK) this.#trail.shift();
    const begins = this.#trail.find((p) => t - p.t <= QUICK && Math.hypot(x - p.x, y - p.y) >= FAR);
    if (!begins) return null;
    this.#waits = true;
    return wayOf(x - begins.x, y - begins.y);
  }
  /** The thumb is gone. What it was, if it is only clear now. */
  lift(x: number, y: number, t: number): Swipe | null {
    const way = this.move(x, y, t);
    return way ?? (!this.#moved && t - this.#from.t <= SHORT ? "tap" : null);
  }
}
