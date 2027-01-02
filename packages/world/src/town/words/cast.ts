import * as T from "three";
import type { Friend } from "./friends";
import type { Happens, Stand } from "./happens";
import type { Whose } from "./seen";
import type { Shot } from "./stage";

const soft = (dt: number, k: number) => 1 - Math.exp(-dt * k);

/** Whoever a sentence tells about: they come, do it, and the others leave. */
export class Cast {
  who: Whose = "it";
  #friends: readonly Friend[] = [];
  readonly #off: readonly [x: number, z: number];
  readonly #reach = [new T.Vector3(), new T.Vector3()] as const;

  /** `off`: from where they come. */
  constructor(off: readonly [x: number, z: number]) {
    this.#off = off;
  }
  /** They are here now, and nobody is seen yet. */
  takes(friends: readonly Friend[]) {
    this.#friends = friends;
    for (const f of friends) f.away();
  }
  get all(): Friend[] {
    if (this.who === "it") return [];
    const she = this.#friends.findLast((f) => !f.he);
    const he = this.#friends.find((f) => f.he);
    return (this.who === "she" ? [she] : this.who === "he" ? [he] : [she, he]).filter((f) => f !== undefined);
  }
  /** They come, or go over to another place: `stands` from there. */
  come(who: Whose, [x, z]: readonly [x: number, z: number], stands: (many: number) => readonly Stand[]) {
    this.who = who;
    const cast = this.all;
    const places = stands(cast.length);
    for (const f of this.#friends) {
      const i = cast.indexOf(f);
      const stand = places[i];
      if (!stand) {
        if (f.shown) f.goes(...this.#off);
        f.name = "";
        continue;
      }
      if (!f.shown) f.put(this.#off[0] + i * 0.7, this.#off[1]);
      f.name = who === "they" ? (i ? "" : "they") : who;
      const [dx, dz, looks] = stand;
      f.goes(x + dx, z + dz, looks);
    }
  }
  /** All of them are where they should be. */
  get there() {
    return this.all.every((f) => f.shown && !f.going);
  }
  /** They have a hand on it, or nobody has. */
  holds(s: Happens | null) {
    const cast = this.all;
    for (const f of this.#friends) {
      const i = cast.indexOf(f);
      f.reaches(s && i >= 0 && f.shown ? s.hand(i, this.#reach[i ? 1 : 0]) : null);
      if (i < 0 && f.shown && !f.going) f.away();
    }
  }
  /** Where their mouths are, for what they eat. */
  mouths(s: Happens) {
    const cast = this.all;
    s.many = Math.max(1, cast.length);
    cast.forEach((f, n) => {
      f.mouth(s.mouths[n ? 1 : 0]);
    });
  }
}

/** A camera that goes over softly from one picture to another. */
export class Eye {
  readonly #at = new T.Vector3();
  readonly #to = new T.Vector3();
  #fov = 0;

  sees(shot: Shot): Shot {
    return this.#fov ? { at: this.#at.toArray(), to: this.#to.toArray(), fov: this.#fov } : shot;
  }
  /** `cut`: at once, because nobody looks through it yet. */
  step(dt: number, { at, to, fov }: Shot, cut: boolean) {
    const k = cut || !this.#fov ? 1 : soft(dt, 3.4);
    this.#at.lerp(new T.Vector3(...at), k);
    this.#to.lerp(new T.Vector3(...to), k);
    this.#fov = T.MathUtils.lerp(this.#fov || fov, fov, k);
  }
}
