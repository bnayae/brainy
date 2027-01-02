import { sentence } from "@brainy/language";
import {
  type Blows,
  fronts,
  type Mine,
  type Scene as Seen,
  STANDS,
  STILL,
  spots,
  type View,
  type ViewName,
  views,
} from "@brainy/world/mine";
import type { Sound } from "@brainy/world/street";
import type { Town } from "@brainy/world/town";
import {
  type Mine as Air,
  blows,
  floorOf,
  type Id,
  type Plan,
  type Session,
  type Show,
  type State,
  tunnels,
  windOf,
} from "../logic";

/** The lift of the upper hall leads up to the forge, as long as nobody rides further down in it. */
const FORGE = "forge";
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
/** One has come to where one chooses, or went away from it, in metres. */
const NEAR = 3.4;
const AWAY = 4.3;

/** Where one chooses in each round, and from where one sees it. */
const stageOf = (id: Id): keyof typeof STANDS =>
  id === "down" ? "lift" : id === "cage" ? "cage" : id === "listen" ? "tunnels" : ["half", "tired", "first", "wash"].includes(id) ? "song" : "air"; // biome-ignore format: in a line
const from: Record<keyof typeof STANDS, ViewName> = {
  air: "hall",
  lift: "toLift",
  cage: "table",
  tunnels: "tunnels",
  song: "song",
};
/** She is seen closer while it is hard for her, and of the tunnels one sees the two where one listens. */
const sees = (id: Id, { at }: Plan): ViewName =>
  id === "tired"
    ? "poor"
    : id !== "listen"
      ? from[stageOf(id)]
      : (["right", "sides", "tunnels"] as const)[at[2]];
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
const blowsOf = (m: Air, plan: Plan): Blows => {
  const { short, crews } = blows(m, plan);
  return m.fire
    ? { fire: m.fire, big: (m.big ?? 1) > 1, shut: !!m.shut, short, crews }
    : { ...STILL, shut: !!m.shut };
};
/** What is seen when nothing moves. */
function seen({ round: { id }, floor, done, show, point, opens, plan }: State): Seen {
  const over = done && !show;
  const [a, b, gas] = plan.at;
  const now = blowsOf(windOf(plan, id, over), plan);
  // Where it goes is what one is asked, so the fire burns and the wind isn't seen yet.
  const air = {
    hall: "air",
    blows: id === "turns" && !over ? { ...now, short: 0, crews: 0 } : now,
    idea: point,
  } as const;
  if (floor === "air") {
    if (id === "down" && over) return { hall: "song", blows: STILL, cage: "table", hides: gas };
    return { ...air, feather: id === "enters" ? !over : id === "feather" && over };
  }
  // She is carried from where one took her on. While it is hard for her she stands before one on the stone, so that nobody
  // misses it, and once she was tired one sees where the gas is.
  const hand = (id !== "cage" && id !== "tired") || over;
  return {
    hall: "song",
    blows: STILL,
    cage: hand && !opens ? "hand" : "table",
    tired: id === "tired" ? !over : id === "half" && over,
    gas: id === "wash",
    hides: gas,
    ...(id === "wash" && over ? { clean: true, doors: [a, b], blowsIn: [gas] } : {}),
    idea: point,
  };
}

/**
 * What the mine shows for what is done. It only follows the session, and tells it when something that takes time is over.
 * Without the 3D (`town` and `mine` are null) the same goes on, and only faster.
 */
export class Scene {
  #session: Session;
  #sound: Sound;
  #town: Town | null = null;
  #mine: Mine | null = null;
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
  attach(town: Town | null, mine: Mine | null) {
    this.#town = town;
    this.#mine = mine;
    this.#turn++;
    this.#changes = false;
    this.#session.shown();
    const now = this.#session.state;
    this.#was = now;
    this.#chooses = false;
    if (town && mine) {
      mine.every = () => this.#near();
      mine.where = () => town.at;
      mine.put = (x, z, turn, view) => town.put(x, z, turn, view);
      mine.look = (view) => town.look(view);
      town.over(mine.works);
      mine.set(seen(now));
      // Whoever comes back is already on the lower floor.
      if (now.floor === "song") town.put(1.3, 0.05, Math.PI, views.song);
      else town.put(0.28, 0.1, Math.PI, views.hall);
      if (now.opens) town.look(now.floor === "air" ? views.opens : views.songOpens);
      else this.#back();
    }
    this.#signs();
  }
  dispose() {
    this.#gone = true;
    this.#stop();
  }
  /** Stones for the forge come out of the rock. */
  finds() {
    const town = this.#town;
    if (town)
      void this.#mine?.finds(
        (o) => town.adds(o),
        () => this.#sound.play("thud"),
      );
  }
  /** Whoever wants to walk does, whatever is being shown. */
  walk() {
    const { opens, show } = this.#session.state;
    if (opens) this.#session.next();
    // In the lift, and with both hands on the door, one goes along to the end.
    if (show && (show.what === "ride" || show.what === "door")) return;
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
    const { round, opens, done, plan } = this.#session.state;
    this.#chooses = this.#close();
    if (this.#chooses) this.#town?.look(views[sees(round.id, plan)]);
    // What was solved is looked at as long as one wants to.
    else if (!done && !opens) this.#town?.look(null);
  }

  #follow() {
    const now = this.#session.state;
    const was = this.#was;
    this.#was = now;
    if (now.show && now.show !== was.show) void this.#play(now.show);
    else if (now.point !== was.point) this.#mine?.think(now.point);
    else if (now.round !== was.round || (was.done && !now.done) || now.opens !== was.opens)
      this.#begin(now, was);
    this.#signs();
  }
  #begin(now: State, was: State) {
    const turn = ++this.#turn;
    this.#chooses = false;
    const { floor } = now;
    const moves = floor !== was.floor && !(was.round.id === "down" && was.done);
    if (moves && floor === "air") this.#town?.put(0.28, 0.1, Math.PI, views.hall);
    else if (moves) this.#town?.put(1.3, 0.05, Math.PI, views.song);
    if (now.opens) this.#town?.look(floor === "air" ? views.opens : views.songOpens);
    else this.#back();
    if (!this.#mine) return;
    // The circles come once what was there before is gone.
    this.#changes = true;
    void this.#mine.to(seen(now)).then(() => {
      if (this.#gone || turn !== this.#turn) return;
      this.#changes = false;
      this.#signs();
    });
  }
  /** The circles of this round, and once it is solved there are none. */
  #signs() {
    const { round, done, show, opens } = this.#session.state;
    const over = opens || done || !!show || this.#changes;
    const stage = stageOf(round.id);
    this.#mine?.rings.show(
      stage,
      places(round).map((c) => (c && !over ? sentence(c.word) : null)),
    );
    // Only where there is a single one. Among several, the one that calls would be taken for the answer.
    const calls = !over && round.choices.length === 1 ? `${stage}-1` : null;
    this.#town?.beckon(calls);
    if (round.id === "down" || floorOf(round.id) !== "air" || show) this.#town?.lock(FORGE);
    else this.#town?.unlock(FORGE);
  }
  async #play(show: Show) {
    const turn = ++this.#turn;
    this.#changes = false;
    const on = () => !this.#gone && turn === this.#turn;
    const [town, mine] = [this.#town, this.#mine];
    if (town && mine) {
      // First one stands there and the camera too, so that nothing of it is missed.
      const goes = async (view: View) => {
        town.look(view);
        for (let i = 0; i < 70 && on() && !town.stands; i++) await wait(50);
        if (on()) await wait(350);
      };
      if (show.what === "away") {
        // One takes her up, and carries her out of the gas.
        await goes(views.take);
        if (on()) await mine.lifts();
      }
      if (show.what === "crews") mine.comes(show.many);
      if (on()) await goes(this.#viewOf(show, mine));
      if (on()) await this.#shows(mine, show);
    } else await wait(300);
    if (!on()) return;
    const { done, missed } = this.#session.state;
    if (done && !missed) {
      this.#sound.play("right");
      if (show.what !== "listen" && show.what !== "take") town?.glad();
    }
    // It is looked at for a moment, and then one chooses again.
    if (!done && town) await wait(700);
    if (!on()) return;
    this.#session.shown();
    const now = this.#session.state;
    if (now.done) return;
    this.#back();
    // What didn't help is as it was before, and one tries something else.
    this.#changes = true;
    void mine?.to(seen(now)).then(() => {
      if (!on()) return;
      this.#changes = false;
      this.#signs();
    });
    this.#signs();
  }
  #viewOf(show: Show, mine: Mine) {
    switch (show.what) {
      case "feather":
        return views.shaft;
      case "wind":
        // Where a fire was lit just now one sees it catch, and then where the wind goes.
        if (["turns", "door"].includes(this.#session.state.round.id)) return views.arches;
        return show.of.fire === "near" ? views.hearth : views.both;
      case "door": {
        const at = mine.byDoor;
        return { ...views.door, stand: { wide: at, tall: at } };
      }
      case "crews":
        return views.crew;
      case "ride":
        mine.boards();
        return views.liftAir;
      case "take":
        return views.take;
      case "seeds":
      case "sing":
        return views.helps;
      case "listen":
        return views[fronts[show.at]];
      case "wash":
        return this.#session.state.plan.at[2] ? views.doors : views.doorsLeft;
      default:
        return views.near;
    }
  }
  #shows(mine: Mine, show: Show): Promise<void> {
    const { plan } = this.#session.state;
    switch (show.what) {
      case "feather":
        return mine.feather();
      case "wind":
        return mine.wind(blowsOf(show.of, plan));
      case "door":
        this.#sound.play("thud");
        return mine.door(blowsOf(show.of, plan));
      case "crews":
        return mine.crews(show.many, show.feeds, show.each);
      case "ride":
        return mine.ride();
      case "take":
        return mine.take(show.notes);
      case "listen":
        return mine.listen(show.notes, show.gas ? "gas" : show.at === plan.at[0] ? "good" : "some");
      case "seeds":
        return mine.seeds();
      case "sing":
        return mine.sing();
      case "away":
        return mine.away(show.notes);
      case "breath":
        return mine.breath();
      case "wash":
        return mine.wash(show.shut, tunnels.filter((t) => !show.shut.includes(t)), show.clean, show.notes); // biome-ignore format: in a line
    }
  }
}
