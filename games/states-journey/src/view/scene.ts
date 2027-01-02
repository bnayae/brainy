import { type Scene as Seen, type States, spots, views } from "@brainy/world/states";
import type { Sound } from "@brainy/world/street";
import type { Town } from "@brainy/world/town";
import { counts, type Round, type Session, type State, type Station } from "../logic";

/** The stations that one can walk in already. The others wait for their own place. */
export const built: readonly Station[] = ["wall"];
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
/** The snow of the valley as it is this time, also for the rounds that ask nothing about it in numbers. */
const snowOf = (rounds: readonly Round[]) => {
  const asks = rounds.find((r) => r.asks.what === "sees")?.asks;
  return asks?.what === "sees" ? asks : { blocks: 12, holds: 3, top: 6 };
};

/** The points that are told with the snow seen from near. */
const NEAR = ["grains", "ball", "drinks"];

/** What is in this circle now, if anything. */
export function choiceAt({ round, opens, done, show, reads }: State, spot: string | null) {
  const i = spots.findIndex((s) => s.id === spot);
  return opens || done || show || reads ? null : (round.choices[i] ?? null);
}
/** Whoever stands before the wheel may turn it. */
export const atWheel = ({ round, opens, done, show }: State, spot: string | null) =>
  spot === "wheel" && counts(round.asks) && !opens && !done && !show;

/** What is seen when nothing moves. */
function seen({ round: { asks }, tried, done, turned, heat }: State, rounds: readonly Round[]): Seen {
  const { blocks, holds, top } = snowOf(rounds);
  if (asks.what === "heat")
    return { ...asks, heat: done ? turned : 0, turned, left: done ? asks.has - turned : heat, held: false };
  const was = asks.what === "sees" ? (tried.length || done ? asks.heat : 0) : holds;
  return { blocks, holds, top, heat: was, turned: was, left: 12 - was, held: false };
}

/**
 * What the valley shows for what is done. It only follows the session, and tells it when something that takes time is
 * over. Without the 3D (`town` and `valley` are null) the same goes on, and only faster.
 */
export class Scene {
  readonly #session: Session;
  readonly #sound: Sound;
  #town: Town | null = null;
  #valley: States | null = null;
  readonly #stop: () => void;
  #was: State;
  #gone = false;
  /** Counts what was begun, so that what is over already says nothing. */
  #turn = 0;
  #holds = false;

  constructor(session: Session, sound: Sound) {
    this.#session = session;
    this.#sound = sound;
    this.#was = session.state;
    this.#stop = session.subscribe(() => this.#follow());
  }
  /** The place is ready, or gone. Whoever left in the middle of something finds it as it is afterwards. */
  attach(town: Town | null, valley: States | null) {
    [this.#town, this.#valley] = [town, valley];
    this.#turn++;
    this.#holds = false;
    this.#session.shown();
    this.#was = this.#session.state;
    valley?.set(seen(this.#was, this.#session.rounds));
    if (valley) town?.over(valley.turns);
    town?.look(views.ledge);
    this.#signs();
  }
  dispose() {
    this.#gone = true;
    this.#stop();
  }
  /** Somebody takes the wheel, or goes away from it. */
  hold(on: boolean) {
    if (on === this.#holds) return;
    this.#holds = on;
    this.#valley?.hold(on);
    this.#town?.look(on ? views.wheel : views.ledge);
    this.#signs();
  }

  #follow() {
    const [now, was] = [this.#session.state, this.#was];
    this.#was = now;
    if (now.show && now.show !== was.show) void this.#play();
    else if (now.turned !== was.turned && now.round === was.round) {
      this.#valley?.turn(now.turned);
      this.#sound.play("tap");
    } else if (now.round !== was.round || (was.done && !now.done)) void this.#begin();
    this.#signs();
  }
  async #begin() {
    const turn = ++this.#turn;
    this.hold(false);
    const to = seen(this.#session.state, this.#session.rounds);
    // Another slope of snow comes only with a night, when what had melted freezes again.
    if (this.#valley && to.heat < this.#valley.heat) await this.#valley.freeze(to);
    else this.#valley?.set(to);
    if (turn !== this.#turn) return;
    this.#signs();
    // Whoever still stands where the last answer was goes back a little, and sees all three.
    if (!this.#session.state.round.choices.length) return;
    this.#town?.look(views.ledge);
    this.#town?.look(views.choices);
  }
  /** The circles of this round, and once it is solved there are none. */
  #signs() {
    const { round, done, show, opens } = this.#session.state;
    const over = opens || done || !!show;
    const wheel = counts(round.asks) && !over && !this.#holds;
    this.#valley?.rings.show(
      round.choices.map((c) => (over ? null : c.word)),
      wheel,
    );
    this.#town?.beckon(wheel ? "wheel" : null);
    // From near one sees what fills the room between the grains: to find out where the water is, and for the points on it.
    const { reads } = this.#session.state;
    this.#valley?.near((round.asks.what === "why" && !opens) || (!!reads && NEAR.includes(reads)));
  }
  async #play() {
    const turn = ++this.#turn;
    const on = () => !this.#gone && turn === this.#turn;
    const { round, turned, done } = this.#session.state;
    const { asks } = round;
    const [town, valley] = [this.#town, this.#valley];
    if (!town || !valley) await wait(300);
    else if (asks.what === "sees" || asks.what === "heat") {
      const heat = asks.what === "heat" ? turned : asks.heat;
      const has = asks.what === "heat" ? asks.has : 12;
      const to = {
        ...snowOf(this.#session.rounds),
        ...asks,
        heat,
        turned: heat,
        left: has - heat,
        held: this.#holds,
      };
      await valley.warm(to, (what) => {
        if (what === "breaks") this.#sound.play("thud");
      });
      // What didn't work out freezes again at night, so that one tries from the beginning.
      if (on() && asks.what === "heat" && !done) {
        await wait(1200);
        if (on()) await valley.freeze({ ...to, heat: 0, turned, left: has });
      }
    } else await wait(500);
    if (!on()) return;
    this.#session.shown();
    if (done) {
      this.#sound.play("right");
      this.hold(false);
      town?.glad();
    } else this.#signs();
  }
}
