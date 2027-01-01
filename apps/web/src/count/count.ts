import { read, write } from "./store";
import type { Said } from "./tell";
import { AGAIN, begin, type Going, STILL, type Visit, visitOf } from "./visit";

/** The day here, in days since 1970. The hour isn't kept. */
export const today = (now = new Date()) =>
  Math.floor((now.getTime() - now.getTimezoneOffset() * 60_000) / 86_400_000);

/**
 * Counts the visits on this device, and nothing else: how long one really played, and how it ended. It keeps them when one
 * leaves a place or puts the app away, and never while one plays.
 */
export class Count {
  /** What was here before the app opened, and what happened since. */
  #old: Visit[];
  #mine: { going: Going; left: number }[] = [];
  /** How many things lie over the game now. */
  #aside = 0;
  #away = false;
  /** Until when the time is counted, or null: nobody plays until the next touch. And when that was. */
  #mark: number | null = null;
  #touched = 0;
  #day: () => number;

  constructor(day = today) {
    this.#day = day;
    this.#old = read(day());
  }
  get #now() {
    const last = this.#mine.at(-1);
    return last?.left === Number.POSITIVE_INFINITY ? last : undefined;
  }
  hear = ([ms, what, at, game]: Said) => {
    if (what === "in") return this.#in(ms, at as string, !!game);
    if (what === "aside" || what === "back") {
      this.#stop(ms);
      this.#aside = Math.max(0, this.#aside + (what === "aside" ? 1 : -1));
      return;
    }
    const v = this.#now?.going;
    if (!v) return;
    if (what === "near") v.near = true;
    if (what === "hint" || what === "steps") {
      v.help = true;
      v.steps = what === "steps";
    }
    if (what === "over") v.over = true;
    if (what === "right" || what === "wrong") {
      const right = what === "right";
      Object.assign(v, { tried: true, over: false, steps: false });
      v.right = right ? v.right + 1 : 0;
      v.wrong = right ? 0 : v.wrong + 1;
    }
    if (at) v.stage = at.slice(0, 24);
  };
  /** A finger or a key. It comes very often, so most of the time it only remembers when. */
  touch(ms: number) {
    if (this.#away || this.#aside) return;
    if (this.#mark === null) this.#mark = ms;
    else if (ms - this.#touched > STILL / 2) this.#flow(ms);
    this.#touched = ms;
  }
  /** Adds the time until now, but not what came long after the last touch. */
  #flow(ms: number) {
    const v = this.#now?.going;
    if (this.#mark === null || !v) return;
    v.played += Math.max(0, Math.min(ms, this.#touched + STILL) - this.#mark);
    this.#mark = ms;
  }
  #stop(ms: number) {
    this.#flow(ms);
    this.#mark = null;
  }
  #in(ms: number, at: string, game: boolean) {
    const now = this.#now;
    if (now?.going.at === at) return;
    this.#stop(ms);
    if (now) {
      now.left = ms;
      now.going.next = at;
    }
    const back = this.#mine.findIndex((v) => v.going.at === at && ms - v.left < AGAIN);
    const old = this.#mine[back];
    if (old) {
      this.#mine.splice(back, 1);
      old.going.next = undefined;
      this.#mine.push({ going: old.going, left: Number.POSITIVE_INFINITY });
    } else
      this.#mine.push({
        going: begin(at, game, this.#day(), now?.going.at),
        left: Number.POSITIVE_INFINITY,
      });
    this.#keep();
  }
  /** The app was put away. It may never come back, so what there is, is kept now. */
  away(ms: number) {
    this.#stop(ms);
    this.#away = true;
    this.#keep();
  }
  here() {
    this.#away = false;
  }
  /** All the visits, the one that goes on now too. */
  get visits(): Visit[] {
    const mine = this.#mine.map(({ going, left }) => visitOf(going, left === Number.POSITIVE_INFINITY));
    return [...this.#old, ...mine.filter((v) => v !== null)];
  }
  #keep() {
    write(this.visits, this.#day());
  }
  /** Everything goes, and what is played now begins from nothing. */
  forget() {
    this.#old = [];
    this.#mine = this.#mine
      .slice(-1)
      .map((v) => ({ ...v, going: begin(v.going.at, v.going.game, this.#day()) }));
    this.#mark = null;
    this.#keep();
  }
}

export const count = new Count();
const touch = (e: Event) => count.touch(e.timeStamp);
for (const kind of ["pointerdown", "pointermove", "keydown"])
  addEventListener(kind, touch, { capture: true, passive: true });
document.addEventListener("visibilitychange", () =>
  document.hidden ? count.away(performance.now()) : count.here(),
);
