import type { Sailing } from "@brainy/world/sea";
import type { Sound } from "@brainy/world/street";
import { boomOf, offOf, type Session, SHOWS, STEP, type State, type Step, windAt } from "../logic";

/** What comes of a guess is seen faster than it goes. */
const FASTER = 1.9;

/**
 * What the sea shows for what happens in the game: where the boat is, and how its sails stand. Without the 3D (`sea` is
 * null) the same goes on.
 */
export class Trip {
  readonly #session: Session;
  readonly #sound: Sound;
  readonly #stop: () => void;
  #sea: Sailing | null = null;
  #was: State;
  #pause = false;
  /** For how long one sees what comes of a guess by now, in its own seconds. */
  #shown = 0;

  constructor(session: Session, sound: Sound) {
    this.#session = session;
    this.#sound = sound;
    this.#was = session.state;
    this.#stop = session.subscribe(() => this.#follow());
  }
  dispose() {
    this.#stop();
  }
  attach(sea: Sailing | null) {
    this.#sea = sea;
    this.#place();
  }
  /** Something is read over the sea, so all of it waits. */
  set pause(on: boolean) {
    this.#pause = on;
    this.#waits();
  }
  /** Here and not in `tick`, which doesn't come any more once the sea waits. */
  #waits() {
    if (this.#sea) this.#sea.still = this.#pause || this.#session.still;
  }
  /** From where the wind blows now, in degrees. */
  get wind() {
    const { phase, round } = this.#session.state;
    return phase === "sails" ? this.#session.wind : windAt(round, 0);
  }
  /** Where the boat is seen now: on its way, or trying what was guessed. */
  get at(): Step {
    const { boat, state, push } = this.#session;
    const { shown, phase } = state;
    if (phase !== "shows" || !shown)
      return {
        x: boat.x,
        z: boat.z,
        turn: boat.turn,
        speed: boat.speed,
        shakes: push ? push.jib.shakes : 0.5,
      };
    const k = Math.min(shown.path.length - 1.001, this.#shown / STEP);
    const [a, b] = [shown.path[Math.floor(k)], shown.path[Math.ceil(k + 0.001)]];
    if (!a || !b) return { x: boat.x, z: boat.z, turn: boat.turn, speed: 0, shakes: 0 };
    const s = k - Math.floor(k);
    const mix = (key: keyof Step) => a[key] + (b[key] - a[key]) * s;
    const turn = a.turn + (((((b.turn - a.turn + 540) % 360) + 360) % 360) - 180) * s;
    return { x: mix("x"), z: mix("z"), turn, speed: mix("speed"), shakes: mix("shakes") };
  }
  /** What came of the guess has been seen to its end. */
  get seen() {
    const { phase } = this.#session.state;
    return phase !== "shows" || this.#shown >= SHOWS;
  }
  /** Everything as it is when nothing moves. */
  #place() {
    const sea = this.#sea;
    if (!sea) return;
    const { round, mark } = this.#session.state;
    const { start, goal, banks } = round;
    sea.goal(goal);
    sea.banks(banks, Math.max(start.z, goal.z) + 4, Math.min(start.z, goal.z) - 6);
    sea.mark(mark);
    const wide = Math.max(9, Math.abs(start.z - goal.z) * 0.58);
    const middle = (start.x + goal.x) / 2;
    sea.frame = [
      { x: Math.max(banks[0], middle - wide), z: start.z },
      { x: Math.min(banks[1], middle + wide), z: goal.z },
    ];
    this.#stand();
    this.#marks();
    this.#waits();
    sea.now();
  }
  #stand() {
    const sea = this.#sea;
    if (!sea) return;
    const { ropes, push, state } = this.#session;
    const { shown, phase } = state;
    const at = this.at;
    const trying = phase === "shows" && shown;
    const s = sea.stand;
    s.x = at.x;
    s.z = at.z;
    s.turn = at.turn;
    s.speed = at.speed;
    s.wind = this.wind;
    for (const k of ["jib", "main"] as const) {
      s[k].out = boomOf(trying ? trying.rope : ropes[k]);
      s[k].shakes = trying ? at.shakes : phase === "sails" && push ? push[k].shakes : 0.25;
    }
    const { mark } = state;
    // Whoever is there sees only the water, or the boat would sail through its float.
    sea.mark(mark && (phase !== "sails" || Math.hypot(mark.x - at.x, mark.z - at.z) > 3.5) ? mark : null);
    // Close to the wind it leans the most, and with the wind from behind it stands upright.
    const off = Math.abs(offOf(at.turn, s.wind));
    s.leans = Math.min(1, at.speed / 2.2) * Math.sin((Math.min(180, off) * Math.PI) / 180) * (1 - at.shakes);
  }
  /** What is drawn on the water. */
  #marks() {
    const sea = this.#sea;
    if (!sea) return;
    const { state } = this.#session;
    const { phase, round, mark, legs, shown, point, missed, done } = state;
    const turns = "turn" in (round.guess.choices[0] as object);
    sea.look = point
      ? "above"
      : phase === "plans"
        ? "over"
        : phase === "guess" || phase === "shows"
          ? "tries"
          : "behind";
    sea.never =
      point === "never" ||
      phase === "plans" ||
      (phase === "sails" && !done && round.signs && turns && (missed === "stuck" || round.id === "close"));
    sea.mark(mark);
    const { start, goal } = round;
    if (point) return sea.ways([]);
    if (phase === "plans" && mark)
      sea.ways([
        { way: [start, mark], good: !!legs[0] },
        { way: [mark, goal], good: !!legs[1] },
      ]);
    else if (phase === "shows" && shown) sea.ways([{ way: shown.path, good: true }]);
    else sea.ways([]);
    this.#leads();
  }
  /** On the water it is seen where one meant to go, or to where the way leads now. In a storm nobody shows it. */
  #leads() {
    const { phase, round, mark, done, auto, point } = this.#session.state;
    if (phase !== "sails" || point || done || !round.signs || !("turn" in (round.guess.choices[0] as object)))
      return;
    if (mark) {
      const way = [round.start, mark, round.goal];
      return this.#sea?.ways([{ way, good: true }]);
    }
    const { x, z } = this.#session.boat;
    const a = (this.#session.course * Math.PI) / 180;
    const at = (far: number) => ({ x: x - Math.sin(a) * far, z: z - Math.cos(a) * far });
    this.#sea?.ways(auto ? [] : [{ way: [at(3), at(9)], good: true }]);
  }

  // ---- Every moment

  tick(dt: number) {
    if (this.#pause || this.#session.still) return;
    this.#session.tick(dt);
    if (this.#session.state.phase === "shows") this.#shown = Math.min(SHOWS, this.#shown + dt * FASTER);
    this.#stand();
    if (!this.#session.state.mark) this.#leads();
  }
  #follow() {
    const now = this.#session.state;
    const was = this.#was;
    this.#was = now;
    this.#waits();
    if (now.shown !== was.shown) {
      this.#shown = 0;
      if (now.shown) this.#sound.play("wind");
    }
    const begins =
      now.at !== was.at || (was.done && !now.done) || (was.phase === "carried" && now.phase !== "carried");
    if (begins) return this.#place();
    if (now.phase !== was.phase || now.shown !== was.shown) {
      this.#stand();
      this.#marks();
      // Whatever was only tried is over, and the boat is where it was.
      if (now.phase === "shows" || was.phase === "shows") this.#sea?.now();
    } else if (
      now.mark !== was.mark ||
      now.point !== was.point ||
      now.missed !== was.missed ||
      now.auto !== was.auto ||
      now.done !== was.done
    )
      this.#marks();
    if (now.missed === "stuck" && now.misses !== was.misses) this.#sound.play("thud");
    if (now.phase === "carried" && was.phase !== "carried") this.#sound.play("pour");
    if (now.done && !was.done) {
      if (this.#sea) this.#sea.cheer();
      else this.#sound.play("right");
    }
  }
}
