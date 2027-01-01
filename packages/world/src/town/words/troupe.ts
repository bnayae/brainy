import * as T from "three";
import type { Player } from "../../characters";
import { Friend } from "./friends";
import { Shelves } from "./models";
import { Words } from "./spots";
import type { Station as Any } from "./station";

type Station = Pick<Any, "middle" | "takes">;

export interface Guest {
  who: Player;
  he: boolean;
  shade: T.Mesh;
}
/** From so near one of their places the friends come there, and from so near one sees them, in metres. */
const COMES = 26;
const SEES = 19;
/** Closer to the library than this one is on the way to its stories. */
const SOUTH = -16.5;

/** The friends of whoever plays. There are only three, and they go to the station that is closest. */
export class Troupe {
  readonly group = new T.Group();
  readonly #stations: readonly Station[];
  readonly #shelves: Shelves;
  readonly #bring: () => Promise<Guest[]>;
  #friends: readonly Friend[] = [];
  /** Nobody walks through them. */
  readonly posts: [x: number, z: number, round: number][] = Array.from({ length: 3 }, () => [0, 99, 0]);
  /** Under each of them is the word that a sentence has for them, so that nobody has to guess it. */
  readonly #names = Array.from({ length: 3 }, () => new Words(16));
  #called = false;
  #here = false;
  #gone = false;

  constructor(stations: readonly Station[], signal: AbortSignal, bring: () => Promise<Guest[]>) {
    this.#stations = stations;
    this.#shelves = new Shelves(signal);
    this.#bring = bring;
    this.group.add(...this.#names.map((n) => n.mesh));
  }
  async #come() {
    this.#called = true;
    try {
      const [all, things] = await Promise.all([this.#bring(), this.#shelves.bring("tenses")]);
      if (this.#gone) return;
      this.#friends = all.map(({ who, he, shade }) => {
        const friend = new Friend(who, he, shade);
        if (things) friend.gets(things);
        friend.away();
        this.group.add(friend.group);
        return friend;
      });
    } catch {
      // Without a net they come another time.
      setTimeout(() => {
        this.#called = false;
      }, 5000);
    }
  }
  /** The last of them has something else to do too, and goes there from here. */
  get last() {
    return this.#friends.at(-1) ?? null;
  }
  #leave() {
    for (const s of this.#stations) s.takes(this.#friends, false);
    for (const f of this.#friends) this.#see(f, false);
  }
  #see(f: Friend, seen: boolean) {
    const on = seen && f.shown;
    if (!seen) f.away();
    f.group.visible = on;
    // While they are at a station the last one is theirs too, and has nothing else to do.
    if (seen || f !== this.last) f.who.group.visible = on;
  }
  /** `at`: the station where somebody plays now. Answers whether the friends are at one of them. */
  step(
    dt: number,
    her: T.Vector3,
    {
      at,
      cam,
      page,
      calm,
    }: { at: unknown; cam: T.PerspectiveCamera; page: readonly [w: number, h: number]; calm: boolean },
  ): boolean {
    const up = cam.aspect < 1;
    const far = (s: Station) => Math.hypot(her.x - s.middle[0], her.z - s.middle[1]);
    const [near] = [...this.#stations].sort((a, b) => far(a) - far(b));
    const to = this.#stations.find((s) => s === at) ?? (!at && near && far(near) < COMES ? near : null);
    if (to && !this.#called) void this.#come();
    if (!this.#friends.length) return false;
    const seen = !!to && (to === at || (far(to) < SEES && her.z > SOUTH));
    this.posts.forEach((post, i) => {
      const f = this.#friends[i];
      if (f && seen && f.shown) post.splice(0, 3, ...f.at, 0.36);
      else post.splice(0, 3, 0, 99, 0);
    });
    this.#names.forEach((name, i) => {
      const f = this.#friends[i];
      if (!f) return;
      if (f.name) name.write(f.name);
      name.shown = seen && to === at && f.shown && !!f.name;
      name.step(dt, new T.Vector3(f.at[0], 0.02, f.at[1] + 0.5), cam, page, calm);
    });
    if (!seen) {
      if (this.#here) this.#leave();
      this.#here = false;
      return false;
    }
    this.#here = true;
    for (const s of this.#stations) if (s !== to) s.takes(this.#friends, false);
    to.takes(this.#friends, true);
    for (const f of this.#friends) {
      this.#see(f, true);
      f.step(dt, up, calm);
    }
    return true;
  }
  dispose() {
    this.#gone = true;
    // Whoever brought the last one lets go of them.
    for (const f of this.#friends.slice(0, -1)) f.who.dispose();
    this.#shelves.dispose();
    for (const n of this.#names) n.dispose();
  }
}
