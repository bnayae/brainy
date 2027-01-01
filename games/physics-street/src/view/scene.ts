import {
  type Hangs,
  type Physics,
  type Scene as Seen,
  STANDS,
  type StageName,
  spots,
  views,
} from "@brainy/world/physics";
import type { Sound } from "@brainy/world/street";
import type { Town } from "@brainy/world/town";
import type { Act, Id, Session, Show, State } from "../logic";

/** Metres from the middle of the circles: nearer than the first one chooses, and further than the second one went away. */
const NEAR = 2.9;
const AWAY = 3.6;
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const stageOf = (id: Id): StageName =>
  id === "around" ? "earth" : id === "float" || id === "same" ? "water" : "tree";
const hangs: Partial<Record<Id, Hangs>> = { first: "iron", twins: "twins", next: "apple" };
/** From the camera for a round of each place. */
const from = { tree: views.tree, water: views.water, earth: views.hill };
/** From right to left. One alone is in the middle, and two have the middle between them. */
const places = ({ choices: [a, b, c] }: State["round"]) =>
  (c ? [a, b, c] : b ? [a, null, b] : [null, a, null]).map((it) => it ?? null);
/** What is in this circle now, if anything. */
export function choiceAt(state: State, spot: string | null) {
  const i = spots.findIndex((s) => s.id === spot);
  const s = spots[i];
  if (!s || state.opens || state.done || s.stage !== stageOf(state.round.id)) return null;
  return places(state.round)[i % 3] ?? null;
}
/** What is seen when nothing moves. */
const seen = ({ round: { id }, done, tried, picked, point }: State): Seen => ({
  night: id === "around",
  hangs: id === "story" && !done ? null : (hangs[id] ?? null),
  fell: id === "next" ? (done ? 4 : 3) : done && hangs[id] ? 4 : 0,
  guess: id === "next" && !done && tried.length ? Number(picked ?? tried.at(-1)) : null,
  water: id === "float" ? "pair" : id === "same" ? "cubes" : null,
  wet: done,
  idea: point,
  speeds: id === "around" ? [...tried, ...(done ? (["8"] as Act[]) : [])].map(Number) : [],
});

/**
 * What the orchard shows for what is done. It only follows the session, and tells it when something that takes time is
 * over. Without the 3D (`town` and `orchard` are null) the same goes on, and only faster.
 */
export class Scene {
  #session: Session;
  #sound: Sound;
  #town: Town | null = null;
  #orchard: Physics | null = null;
  #stop: () => void;
  #was: State;
  #gone = false;
  /** Counts what was begun, so that what is over already says nothing. */
  #turn = 0;
  #changes = false;
  /** The camera stands where one sees the circles. */
  #chooses = false;

  constructor(session: Session, sound: Sound) {
    this.#session = session;
    this.#sound = sound;
    this.#was = session.state;
    this.#stop = session.subscribe(() => this.#follow());
  }
  /** The place is ready, or gone. Whoever left in the middle of something finds it as it is afterwards. */
  attach(town: Town | null, orchard: Physics | null) {
    this.#town = town;
    this.#orchard = orchard;
    this.#turn++;
    this.#changes = false;
    this.#session.shown();
    const now = this.#session.state;
    this.#was = now;
    orchard?.set(seen(now));
    this.#chooses = false;
    if (orchard) orchard.every = () => this.#near();
    if (orchard) town?.over(orchard.wonders);
    if (now.opens) town?.look(views.way);
    this.#signs();
  }
  dispose() {
    this.#gone = true;
    this.#stop();
  }
  /** Whoever wants to walk does, whatever is being shown. */
  walk() {
    if (this.#session.state.opens) this.#session.next();
    if (!this.#chooses) this.#town?.look(null);
  }
  /** Whether one chooses now, and stands by the circles. Then one sees all of them, and what they are about. */
  #close(): boolean {
    const { round, opens, done, show } = this.#session.state;
    if (!this.#town || opens || done || show) return false;
    const { x, z } = this.#town.at;
    const at = STANDS[stageOf(round.id)];
    return Math.hypot(x - at.x, z - at.z) < (this.#chooses ? AWAY : NEAR);
  }
  #near() {
    if (this.#close() !== this.#chooses && !this.#session.state.show) this.#back();
  }
  /** The camera goes to where one chooses, or back to the player. */
  #back() {
    const { round, opens, done } = this.#session.state;
    this.#chooses = this.#close();
    if (this.#chooses) this.#town?.look(from[stageOf(round.id)]);
    // What was solved is looked at as long as one wants to.
    else if (!done && !opens) this.#town?.look(null);
  }

  #follow() {
    const now = this.#session.state;
    const was = this.#was;
    this.#was = now;
    if (now.show && now.show !== was.show) void this.#play(now.show);
    else if (now.point !== was.point) this.#orchard?.water.think(now.point);
    else if (now.round !== was.round || (was.done && !now.done) || now.opens !== was.opens) this.#begin(now);
    this.#signs();
  }
  #begin(now: State) {
    const turn = ++this.#turn;
    this.#chooses = false;
    if (now.opens) this.#town?.look(views.way);
    else this.#back();
    if (!this.#orchard) return;
    // The circles come once what was there before is gone.
    this.#changes = true;
    void this.#orchard.to(seen(now)).then(() => {
      if (this.#gone || turn !== this.#turn) return;
      this.#changes = false;
      this.#signs();
    });
  }
  /** The circles of this round, and once it is solved there are none. */
  #signs() {
    const { round, done, show, opens } = this.#session.state;
    const over = opens || done || !!show || this.#changes;
    this.#orchard?.rings.show(
      stageOf(round.id),
      places(round).map((c) => (c && !over ? c.word : null)),
    );
    // Only where there is a single one. Among several, the one that calls would be taken for the answer.
    const calls = !over && round.choices.length === 1 ? `${stageOf(round.id)}-1` : null;
    this.#town?.beckon(calls);
  }
  async #play(show: Show) {
    const turn = ++this.#turn;
    this.#changes = false;
    const on = () => !this.#gone && turn === this.#turn;
    const [town, orchard] = [this.#town, this.#orchard];
    if (town && orchard) {
      const view =
        show.what === "story"
          ? views.legend
          : show.what === "throw"
            ? views.earth
            : show.what === "drop"
              ? views.drop
              : views.fall;
      town.look(view);
      // First one stands there and the camera too, so that nothing of it is missed.
      for (let i = 0; i < 40 && on() && !town.stands; i++) await wait(50);
      if (on()) await wait(450);
      if (on()) await this.#shows(orchard, show);
    } else await wait(300);
    if (!on()) return;
    const { done, missed, round } = this.#session.state;
    if (done && !missed) {
      this.#sound.play("right");
      if (round.id !== "story") town?.glad();
    }
    // It is looked at for a moment, and then one chooses again.
    if (!done && town) await wait(900);
    if (!on()) return;
    this.#session.shown();
    if (!done) this.#back();
  }
  async #shows(orchard: Physics, show: Show) {
    switch (show.what) {
      case "story": {
        const over = orchard.legend();
        await wait(820);
        this.#sound.play("thud");
        return over;
      }
      case "fall":
        this.#sound.play("throw");
        return orchard.fall();
      case "next":
        this.#sound.play("throw");
        return orchard.fall(4);
      case "mark":
        return orchard.guess(show.units);
      case "drop": {
        const over = orchard.water.drop();
        await wait(480);
        this.#sound.play("thud");
        return over;
      }
      case "throw":
        this.#sound.play("throw");
        return orchard.throwAt(show.speed);
    }
  }
}
