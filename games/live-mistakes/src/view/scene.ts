import { type Hall, type Said, type Side, Voice, type Wakes, wakes } from "@brainy/world/mirrors";
import type { Sound } from "@brainy/world/street";
import { at, keyTime, long, real, type Session, type State, slowly, type Word } from "../logic";

/** How long one hears the chosen mouth before one sees what came of it, in milliseconds. */
const SAYS = 1150;
/** How long the mirrors shine while a hint is heard. */
const SHINES = 2600;
/** And from what one of them says until the other one says its word. */
const NEXT = 1700;
/** A word as the mirrors say it. */
export const saidOf = (w: Word): Said => ({
  id: w.id,
  end: w.end,
  long: long(w),
  key: keyTime(w),
  spots: w.spots,
  at: (t) => at(w, t) as ReturnType<Said["at"]>,
  real: (s) => real(w, s),
  slowly: (t) => slowly(w, t),
});
const wake = (id: string): Wakes | null => wakes.find((w) => w === id) ?? null;

/**
 * What the hall shows for what is done. It only follows the session, and tells it when a word was said. Without the 3D the
 * same is heard, and nothing else.
 */
export class Scene {
  readonly #session: Session;
  readonly #sound: Sound;
  readonly #stop: () => void;
  readonly #bin = new AbortController();
  #hall: Hall | null = null;
  #alone: Voice | null = null;
  #was: State | null = null;
  #timers: ReturnType<typeof setTimeout>[] = [];

  constructor(session: Session, sound: Sound) {
    this.#session = session;
    this.#sound = sound;
    this.#stop = session.subscribe(() => this.#follow());
  }
  get #voice() {
    return this.#hall?.voice ?? this.#alone;
  }
  /** The hall is ready. Null: there is none, and only the voice is left. Whoever left in the middle comes back to it. */
  attach(hall: Hall | null) {
    this.#hall = hall;
    if (!hall && !this.#alone) {
      this.#alone = new Voice(this.#sound, this.#bin.signal);
      void this.#alone.load().catch(() => {});
    }
    this.#session.said();
    this.#was = null;
    this.#follow();
  }
  dispose() {
    this.#bin.abort();
    this.#clear();
    this.#stop();
    this.#voice?.hush();
  }
  #clear() {
    for (const t of this.#timers) clearTimeout(t);
    this.#timers = [];
  }
  #later(ms: number, f: () => void) {
    this.#timers.push(setTimeout(f, ms));
  }
  #word(side: Side): Word {
    const { pair, sides } = this.#session.state;
    return pair[sides[side]];
  }

  #follow() {
    const now = this.#session.state;
    const was = this.#was;
    this.#was = now;
    if (!this.#voice) return;
    const fresh = !was || was.pair !== now.pair || was.sides !== now.sides;
    if (fresh) this.#hall?.say(saidOf(this.#word(0)), saidOf(this.#word(1)));
    if (fresh || was.step !== now.step) this.#steps(now);
    else if (now.hint && !was.hint) this.#hint();
  }
  #steps({ step, pair, chosen, heard, sides }: State) {
    const hall = this.#hall;
    this.#clear();
    const sees = step === "see" || step === "yes" || step === "told";
    if (hall) {
      hall.clear = sees;
      hall.dark = step === "ear";
      hall.way = step === "ask" ? "turns" : step === "see" ? "compare" : "rest";
    }
    switch (step) {
      case "ask":
        hall?.quiet();
        hall?.wake(null, false);
        hall?.mood("idle");
        void this.#voice?.say(pair.want.id, { after: 0.35 });
        break;
      case "says":
        if (chosen !== null) this.#says(chosen);
        this.#later(SAYS, () => this.#session.said());
        break;
      case "oops":
        hall?.mood("oh");
        hall?.wake(wake(pair.got.id));
        break;
      case "see":
        hall?.quiet();
        hall?.wake(wake(pair.got.id), false);
        // Whoever sank has no hands to point with.
        hall?.mood(pair.got.id === "sink" ? "idle" : "point");
        break;
      case "yes":
        hall?.mood("glad", true);
        hall?.wake(null);
        hall?.glad();
        this.#sound.play("right");
        break;
      case "ear":
        hall?.quiet();
        hall?.wake(null, false);
        hall?.mood("idle");
        if (heard) void this.#voice?.say(pair[heard].id, { after: 0.5 });
        break;
      case "told": {
        const other = heard === "got";
        hall?.mood(other ? "oh" : "glad");
        hall?.wake(other ? wake(pair.got.id) : null);
        this.#says(heard === sides[0] ? 0 : 1, 0.2);
        break;
      }
      case "end":
        hall?.quiet();
        hall?.wake(null, false);
        hall?.mood("glad", true);
        hall?.glad();
        this.#sound.play("right");
    }
  }
  #says(side: Side, after = 0) {
    if (this.#hall) void this.#hall.speak(side, after);
    else void this.#voice?.say(this.#word(side).id, { after });
  }
  /** A touch on a mirror: its mouth says its word again. While one only listens, it is the word that was heard. */
  hear(side: Side) {
    const { step, pair, heard } = this.#session.state;
    if (step === "ear") {
      if (heard) void this.#voice?.say(pair[heard].id);
    } else this.#says(side);
  }
  /** What is to be heard now, once more: such as after the first touch, before which nothing can sound. */
  again() {
    const { step, pair, heard } = this.#session.state;
    void this.#voice?.say(pair[step === "ear" || step === "told" ? (heard ?? "want") : "want"].id);
  }
  woke() {
    if (this.#voice?.missed) this.again();
  }
  /** What she wants is heard again, and then what each mirror says, so that one compares. None of them is shown as the right one. */
  #hint() {
    this.again();
    const { step, chosen } = this.#session.state;
    const sides = step === "ear" ? [] : ([0, 1] as const).filter((side) => step !== "see" || side !== chosen);
    sides.forEach((side, i) => {
      this.#later(900 + i * NEXT, () => this.#says(side));
    });
    this.#later(SHINES + (sides.length > 1 ? NEXT : 0), () => this.#session.hinted());
  }
}
