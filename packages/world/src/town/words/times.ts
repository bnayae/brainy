import type * as T from "three";
import type { PlaceScene } from "../scene";
import { Ahead } from "./ahead";
import { Before } from "./before";
import { Bell } from "./bell";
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
    const [week, before, thrice, bell] = [
      new Week(scene, hands, o.people),
      new Before(hands, signal),
      new Thrice(hands, signal),
      new Bell(scene, hands, signal),
    ];
    this.#bare = [week, before, thrice, bell];
    this.all = [
      new Moment(hands),
      week,
      before,
      thrice,
      new Ahead(hands, signal),
      bell,
      new SoFar(hands, signal),
    ].filter((s) => OPEN.includes(s.of));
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
  }
}
