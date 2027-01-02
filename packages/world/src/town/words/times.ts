import type * as T from "three";
import type { PlaceScene } from "../scene";
import { Bell } from "./bell";
import { Shelves } from "./models";
import { Moment } from "./moment";
import { OPEN } from "./open";
import type { Language } from "./pack";
import { SoFar } from "./sofar";
import type { Hands, Stage } from "./stage";
import { Station } from "./station";
import type { People } from "./talk";
import { Thrice } from "./thrice";
import { type Guest, Troupe } from "./troupe";
import { Week } from "./week";

/** The stations of the tenses, and the friends who go from one to another. It comes as a file of its own beside the street. */
export class Times {
  readonly all: readonly Station[];
  readonly friends: Troupe;
  /** What lies at the stations that share their scenes. */
  readonly #things: Shelves;
  /** At these no other stones lie around. */
  readonly #bare: readonly unknown[];

  constructor(o: {
    scene: PlaceScene;
    hands: Hands;
    signal: AbortSignal;
    people: People;
    bring: () => Promise<Guest[]>;
  }) {
    const { scene, hands, signal } = o;
    this.#things = new Shelves(signal);
    const [week, thrice, bell] = [
      new Week(scene, hands, o.people),
      new Thrice(hands, this.#things),
      new Bell(hands, this.#things),
    ];
    this.#bare = [week, thrice, bell];
    this.all = [new Moment(hands), week, thrice, bell, new SoFar(hands, this.#things)].filter((s) =>
      OPEN.includes(s.of),
    );
    this.friends = new Troupe(this.all, signal, o.bring);
  }
  speaks(language: Language) {
    for (const s of this.all) s.speaks(language);
  }
  has(stage: Stage | null) {
    return stage instanceof Station;
  }
  bare(stage: Stage | null) {
    return this.#bare.includes(stage);
  }
  /** Where the last of the friends is, while they are at a station. */
  step(dt: number, her: T.Vector3, now: Parameters<Troupe["step"]>[2]) {
    return this.friends.step(dt, her, now) ? (this.friends.last?.at ?? null) : null;
  }
  dispose() {
    this.friends.dispose();
    this.#things.dispose();
  }
}
