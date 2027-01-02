import * as T from "three";

// What the monkey has in its hand when it has nothing else to do. Before it does something with that hand it throws it into
// its basket, and afterwards it throws it back to itself.

/** It lowers its hand, and throws. */
const DIPS = 0.17;
const LETS = 0.13;
const FLIES = 0.5;
/** So long it waits before it wants it again. */
const WAITS = 0.5;
const upto1 = (k: number) => Math.min(1, Math.max(0, k));

export class Treat {
  #t = 0;
  #now: "has" | "gives" | "gone" | "gets" = "has";
  /** `uses`: what it does now it does with the one that it has. */
  step(dt: number, idle: boolean, calm: boolean, uses = false) {
    this.#t += dt;
    if (calm) this.#now = idle ? "has" : "gone";
    else if (this.#now === "has" && !idle) {
      this.#uses = uses;
      this.#goes("gives");
    } else if (this.#now === "gives" && this.#t > DIPS + (this.#uses ? 0 : LETS + FLIES)) this.#goes("gone");
    else if (this.#now === "gone" && idle && this.#t > WAITS) this.#goes("gets");
    // Something else came while it was on its way back: then it stays in the basket.
    else if (this.#now === "gets" && !idle) this.#goes("gone");
    else if (this.#now === "gets" && this.#t > FLIES) this.#goes("has");
    if (!idle && this.#now === "gone") this.#t = 0;
  }
  #uses = false;
  #goes(to: "has" | "gives" | "gone" | "gets") {
    this.#now = to;
    this.#t = 0;
  }
  /** It lies still in its hand, and since so long. */
  get lies(): number | null {
    return this.#now === "has" ? this.#t : null;
  }
  /** The hand that throws it: how far it is down, and then up. Null: it is free for something else. */
  get throws(): { dips: number; lets: number } | null {
    if (this.#now !== "gives" || this.#t > DIPS + LETS) return null;
    return { dips: upto1(this.#t / DIPS), lets: upto1((this.#t - DIPS) / LETS) };
  }
  /** Where it is between its hand (0) and the basket (1), or null when it is in neither of them to be seen. */
  get flown(): number | null {
    if (this.#now === "has") return 0;
    if (this.#now === "gives" && this.#uses) return null;
    if (this.#now === "gives") return upto1((this.#t - DIPS - LETS) / FLIES);
    return this.#now === "gets" ? 1 - upto1(this.#t / FLIES) : null;
  }
  /** Over its head, from its hand into the basket. */
  static way(hand: T.Vector3, basket: T.Vector3, k: number) {
    return new T.Vector3()
      .lerpVectors(hand, basket, k)
      .add(new T.Vector3(0, Math.sin(Math.PI * k) * 0.62, 0.1 * Math.sin(Math.PI * k)));
  }
}
