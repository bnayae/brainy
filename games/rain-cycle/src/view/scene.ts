import { places, type Rain, type Scene as Seen } from "@brainy/world/rain";
import type { Sound } from "@brainy/world/street";
import type { Town } from "@brainy/world/town";
import type { Session, Show, State } from "../logic";
import { lines } from "./signs";

/** Where whoever plays sends power to, by what is done: over the sea, up into the sky, and along with the wind. */
const aims: Partial<Record<Show["what"], [x: number, y: number, z: number]>> = {
  heat: [-10.4, 0.5, -19],
  lift: [-8.5, 5.5, -22],
  wind: [0, 6.5, -22],
  pour: [-8.5, 7, -24],
};
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
/** What is seen when nothing moves. */
const seen = ({ round, air, done }: State): Seen => ({
  vapour: air.vapour,
  cloud: air.cloud ? "sea" : null,
  after: done || round.kind === "where",
  way: done && round.kind !== "where",
  drop: round.kind === "where" && !done,
});

/**
 * What the bay shows for what is done. It only follows the session, and tells it when something that takes time is over.
 * Without the 3D (`town` and `rain` are null) the same goes on, and only faster.
 */
export class Scene {
  #session: Session;
  #sound: Sound;
  #town: Town | null = null;
  #rain: Rain | null = null;
  #stop: () => void;
  #was: State;
  #gone = false;
  /** Counts what was begun, so that what is over already says nothing. */
  #turn = 0;
  /** What was there before is still on its way out. Whoever is quick does something already, and it is shown right after. */
  #comes: Promise<void> | null = null;

  constructor(session: Session, sound: Sound) {
    this.#session = session;
    this.#sound = sound;
    this.#was = session.state;
    this.#stop = session.subscribe(() => this.#follow());
  }
  /** The place is ready, or gone. What was begun is shown as it stands. */
  attach(town: Town | null, rain: Rain | null) {
    this.#town = town;
    this.#rain = rain;
    this.#turn++;
    this.#comes = null;
    if (this.#session.state.show?.what === "fall" && rain) {
      rain.set({ ...seen(this.#session.state), drop: false });
      this.#signs();
      return void this.#play(this.#session.state.show);
    }
    // Whoever left in the middle of it finds it as it is afterwards.
    this.#session.shown();
    rain?.set(seen(this.#session.state));
    this.#was = this.#session.state;
    this.#signs();
  }
  dispose() {
    this.#gone = true;
    this.#stop();
  }

  #follow() {
    const now = this.#session.state;
    const was = this.#was;
    this.#was = now;
    this.#signs();
    // Another beginning: there nothing came out yet.
    const begins = now.came === null && !now.hint && (was.came !== null || was.round !== now.round);
    if (begins) void this.#begin(now);
    else if (now.show && now.show !== was.show) void this.#play(now.show);
  }
  async #begin(now: State) {
    const turn = ++this.#turn;
    this.#comes = this.#rain?.to({ ...seen(now), drop: false }) ?? null;
    await this.#comes;
    if (this.#gone || turn !== this.#turn) return;
    if (now.show) await this.#play(now.show);
  }
  /** The stones show what can be chosen, and once it is solved they are only stones. */
  #signs() {
    const rain = this.#rain;
    if (!rain) return;
    const { round, done, show, found, hint } = this.#session.state;
    const solved = done && !show;
    rain.rings.show(
      round.choices.map(({ act, word }) =>
        solved ? null : { id: `${round.id} ${act}`, lines: lines[act], word, near: round.kind === "bring" },
      ),
    );
    rain.rings.done = round.choices.map((c) => !solved && found.includes(c.act));
    const at = round.choices.findIndex((c) => c.act === hint);
    this.#town?.beckon(places[at] ?? null);
  }
  async #play(show: Show) {
    const turn = ++this.#turn;
    const still = () => !this.#gone && turn === this.#turn;
    const rain = this.#rain;
    if (rain) {
      const aim = aims[show.what];
      if (aim) {
        this.#sound.play("throw");
        // Whoever plays does it, each in its own way.
        await Promise.race([this.#town?.power(aim, 0.35), wait(1300)]);
      }
      // The end of it would stop what begins now, and then nobody could go on.
      await this.#comes;
      for (const one of [show, ...(show.after ?? [])]) if (still()) await this.#shows(rain, one, still);
    } else await wait(300);
    if (!still()) return;
    const { done } = this.#session.state;
    if (done) {
      this.#sound.play("right");
      this.#town?.glad();
    }
    this.#session.shown();
    if (done && rain && this.#session.state.round.kind !== "where") void rain.way();
  }
  async #shows(rain: Rain, show: Show, still: () => boolean) {
    switch (show.what) {
      case "heat":
        return rain.heat();
      case "lift":
        return rain.lift(show.enough);
      case "pour":
        this.#sound.play("rain");
        return rain.pour();
      case "wind":
        this.#sound.play("wind");
        await rain.blow(show.cloud);
        if (!show.cloud || !still()) return;
        this.#sound.play("rain");
        return rain.rain();
      case "fall":
        await rain.fall();
        return;
      case "follow":
        if (show.to === "river") this.#sound.play("pour");
        await rain.follow(show.to);
        if (still() && !this.#session.state.done) await rain.again();
    }
  }
}
