import type { GameResult, Keep } from "@brainy/game-sdk";
import type { Cell } from "./floor";
import { type Course, type How, helped, LEARNED, missed, needsHelp } from "./ladder";
import { comesTo, drawnOf, type Token, type Trace, tokensOf } from "./marks";
import type { Beat, Demo, Point, Reason, Seen } from "./teach";
import { type Step, type Steps, seenOf, stepOf, tell } from "./together";

/** What the player should hear or feel. How it sounds is up to the view. */
export type Cue = "right" | "miss" | "saved" | "count" | "turn";
/**
 * An effort that is worth something, whatever it leads to: another way was tried and it worked, one like it was solved
 * without the hint that was needed before, or the right way to calculate was known at once.
 */
export type Effort = "other-way" | "without-hint" | "knows-why";
/** Whoever sends more wrong numbers than this to one task is only trying numbers. */
const TRIES = 3;
/** The most that can be set. */
export const MOST = 99;

/** What is different from place to place: the stage has floors and light, the fields have beds and water. */
export interface Kind {
  item: { use: string; w: number; h: number };
  stage: string;
  subject: string;
  /** The circles. In "aim" one sets how much, and sends it. */
  spot: string;
  help: object;
  /** What the player did on the ground before setting the number. */
  did: object;
  poured: { miss: unknown };
  together: Steps;
}
/** One of the things to choose from: a word or a number under its circle. */
export interface Choice {
  text: string;
  /** It was chosen already, and it isn't this one. */
  wrong: boolean;
}
/** What is on the ground now, for every place. */
export interface GroundOf<K extends Kind> {
  /** Another number is another task. */
  id: number;
  help: K["help"];
  /** What a hint, a demonstration or an explanation points at. */
  shown: Cell[];
  /** All of each bed that is shown, and where one metre less is counted. */
  whole: boolean;
  less: { w: boolean; h: boolean };
  /** The lines that lead the eye from number to number. */
  trace: Trace | null;
  /** The ways to calculate that one chooses from, and those that were chosen and aren't right. */
  ways: { reasons: Reason[]; wrong: number[] } | null;
  /** What the circles stand for, from the left, when one chooses by standing in one of them. Null: there is none. */
  choices: (Choice | null)[] | null;
  /** The circle that comes first now, for whoever is new here. */
  next: K["spot"] | null;
  poured: K["poured"] | null;
  /** How much is set, and whether it is being set now. How that looks is up to whoever plays. */
  amount: number;
  aiming: boolean;
  spots: K["spot"][];
}
/**
 * The place where the game happens, as the game knows it. The view brings one. Nothing here says how it looks, how big
 * it is or where things are.
 */
export interface SceneOf<K extends Kind, G = GroundOf<K>> {
  /** Shows the ground as it is now. A new id is a new task, and the player is brought to it. */
  show(ground: G): void;
  /** Time to think, or time for action. Whoever thinks doesn't have a show going on behind. */
  quiet(on: boolean): void;
  /** Goes to stand at one of the places. This does nothing else. */
  approach(spot: K["spot"]): void;
  /** The place where the player stands now. */
  readonly at: K["spot"] | null;
  /** The place that an action belongs to: also one that the player left just now. */
  readonly within: K["spot"] | null;
  /** Goes to stand at one of the ways to calculate. */
  toWay(index: number): void;
  /** The way where the player stands, also one that they left just now. */
  readonly way: number | null;
  /** Shows where the places are. */
  beckon(): void;
  /** What a circle does. It ends when it is seen, and only then the ground changes. */
  perform(move: Exclude<K["spot"], "aim">): Promise<void>;
  /** The player sends everything, and it comes one after another. It ends when all of it is on the ground. */
  pour(poured: K["poured"]): Promise<void>;
  /** The place comes to life. */
  celebrate(): Promise<void>;
  /** x to the right, y forward, each from -1 to 1. */
  steer(x: number, y: number): void;
}

interface Both<K extends Kind> {
  screen: "play" | "over";
  /**
   * ask: thinking and setting. right and missed: it was poured. why: how one knows it. together: one like it is solved
   * together. review: the end of a test. demo: the explorer solves one alone.
   */
  phase: "ask" | "right" | "missed" | "why" | "together" | "review" | "demo";
  course: Course<K["stage"]>;
  /** In a test: its subject, its tasks and what was sent to each. */
  test: { subject: K["subject"]; items: K["item"][]; sent: number[]; index: number; whys: boolean[] } | null;
  item: K["item"];
  id: number;
  /** How much is set now. */
  amount: number;
  /** It is being set, so nobody runs meanwhile. */
  aiming: boolean;
  hint: number;
  poured: K["poured"] | null;
  together: K["together"] | null;
  /** The task that waits as it is, while one like it is solved together on the same ground. */
  waits: { item: K["item"]; amount: number; did: K["did"] } | null;
  /** The next stage, when this task was the last one here. */
  after: Course<K["stage"]> | "over" | null;
  /** It was played again after it was right. What was reached then stays. */
  earned: Course<K["stage"]> | "over" | null;
  /** The ways to calculate that one chooses from, which were tried, and which one the ground shows. */
  why: {
    reasons: Reason[];
    wrong: number[];
    picked: number | null;
    /** The one that is seen on the ground: where the player stands, or what was chosen. */
    seen: number | null;
  } | null;
  /** How often the lines on the ground were asked for again. */
  again: number;
  /** It is right, and how one knows it wasn't told yet. */
  untold: boolean;
  /** The stages where the player told at once how one knows it. */
  clear: K["stage"][];
  /** `back` is the task as it was, with everything that was done on it. */
  demo: { beats: Beat<K>[]; index: number; done: boolean; back: Partial<StateOf<K>> } | null;
  busy: boolean;
  /** It is being poured now, so the ground is as it really is. */
  pouring: boolean;
  menu: boolean;
  /** This device has no scene, so everything is drawn on paper. */
  flat: boolean;
  /** A word about something that couldn't be done. */
  note: string | null;
}
export type StateOf<K extends Kind> = Both<K> & K["did"];

export interface Options<K extends Kind> {
  items: K["item"][];
  flat: boolean;
  onCue(cue: Cue): void;
  /** Only a test is a score. Practice is for trying. */
  onFinish(result: GameResult): void;
  /** Only in a practice. In a test nothing but the test counts. */
  onEffort?(effort: Effort): void;
  /** Without it the game is the first screen, and there is nowhere to go back to. */
  onLeave?(): void;
  /** Something may be found at the end of a round, so after it there is only another one, or enough for today. */
  rounds?(): boolean;
  random?(): number;
  /** With it, the first task of each stage comes after a demonstration, once. */
  seen?: Seen;
  /** What `saved` was the last time, perhaps long ago. What doesn't fit any more is left out. */
  saved?: unknown;
  /** What was there lately is remembered on the device, so that the next visit brings something else. */
  keep?: Keep;
  /** Waits this many seconds. */
  wait?(seconds: number): Promise<void>;
}
/** What is kept of a practice while the app is closed: how far one is, and the task that waits. */
interface Saved<K extends Kind> {
  course: Course<K["stage"]>;
  clear: K["stage"][];
  item?: K["item"];
}

/** What one learns in a place, and how it is told. */
export interface Lesson<K extends Kind> {
  stages: readonly K["stage"][];
  /** Stages that belong together, when there are several kinds of them. How far one is, is told about one's own. */
  chapters?: readonly (readonly K["stage"][])[];
  /** The first task of all. */
  first: Course<K["stage"]>;
  enter(stage: K["stage"]): Course<K["stage"]>;
  pick(
    pool: K["item"][],
    stage: K["stage"],
    used: Set<string>,
    random?: () => number,
    small?: boolean,
  ): K["item"];
  pickTest(pool: K["item"][], subject: K["subject"], used: Set<string>, random?: () => number): K["item"][];
  solved(course: Course<K["stage"]>, how: How): Course<K["stage"]> | "over";
  helpOf(course: Course<K["stage"]>): K["help"];
  noHelp: K["help"];
  /** The same help with everything that can be counted on the ground. */
  seen(help: K["help"]): K["help"];
  spotsOf(help: K["help"]): K["spot"][];
  area(item: K["item"]): number;
  pour(item: K["item"], amount: number, help: K["help"]): K["poured"];
  together(item: K["item"]): K["together"];
  /** What takes the ground while one like it is solved together, when it isn't another one of the tasks. */
  alike?(item: K["item"]): K["item"];
  /** There is no test, so the end leads only to another practice. */
  untested?: true;
  /** Nothing was done yet. */
  fresh: K["did"];
  /** Some of the help was used. */
  tried(did: K["did"]): boolean;
  /** A task of this stage that is solved from start to end by the explorer. */
  demo?(stage: K["stage"]): Demo<K>;
  /** The ways to calculate that one may think of, with the right one among them. None where that isn't asked. */
  why?(item: K["item"]): Reason[] | undefined;
  words: Words<K>;
}
export interface Words<K extends Kind> {
  question: string | ((item: K["item"]) => string);
  seek: string;
  empty: string;
  kept: string;
  showing: string;
  /** For whoever wants it on the screen. */
  howTo: Record<"go" | "act" | "set", Record<"touch" | "keys", string>>;
  rule: Record<K["stage"], string>;
  stageName: Record<K["stage"], string>;
  described(item: K["item"]): string;
  right(item: K["item"], stage: K["stage"] | "test"): string;
  /** That it is right, before it was told how one knows it, and the question about that. */
  exact?(item: K["item"]): string;
  why?(item: K["item"], test: boolean, flat: boolean): string;
  /** Only for a number that wasn't right. */
  told(item: K["item"], poured: K["poured"]): string;
  hints(item: K["item"], stage: K["stage"]): [string, string];
  /** How it is calculated, in digits, once that was told. */
  math?(item: K["item"]): string | undefined;
  /** What else one sees once it is right, under the calculation. */
  also?(item: K["item"]): string | undefined;
  /** What the player just did, in words. */
  done(item: K["item"], did: K["did"]): string | undefined;
  /** What is told at the end: after a practice, and after a test that was learned or not. */
  over: { title: string; text: string; learned: string; more: string };
  subjectOf(stage: K["stage"]): K["subject"];
}

const KEPT_SECONDS = 0.9;
/** So many names of what was there are remembered on the device. */
const LATELY = 60;
const REVIEW_SECONDS = 1.6;
/** In a test one tells how after some of the tasks, and not after each. */
const TOLD_IN_TEST = [1, 3];
const wait = (seconds: number) => new Promise<void>((done) => setTimeout(done, seconds * 1000));

/**
 * A whole game without a screen: what happens, what is allowed, and what the player is told. What is asked and what
 * can be done on the ground belongs to the place, and the place says it in its lesson.
 */
export abstract class Round<K extends Kind, G extends GroundOf<K> = GroundOf<K>> {
  state: StateOf<K>;
  readonly lesson: Lesson<K>;
  #o: Options<K>;
  protected scene: SceneOf<K, G> | null = null;
  /** What was there, the longest ago first. */
  readonly #used: Set<string>;
  #started = 0;
  /** The wrong numbers that were sent to this task, and the kinds of tasks where a hint was needed the last time. */
  #wrong: { item: K["item"] | null; sent: Set<number> } = { item: null, sent: new Set() };
  #hinted = new Set<string>();
  /** Counts the rounds, so that what was started in an old one doesn't go on in a new one. */
  #round = 0;
  #listeners = new Set<() => void>();

  constructor(options: Options<K>, lesson: Lesson<K>) {
    this.#o = options;
    this.lesson = lesson;
    this.#used = new Set(usedIn(options.keep));
    const saved = fitting(options.saved, lesson, options.items);
    const course = saved?.course ?? lesson.first;
    const state: Both<K> = {
      screen: "play",
      phase: "ask",
      course,
      test: null,
      item:
        saved?.item ?? lesson.pick(options.items, course.stage, this.#used, options.random, !course.solved),
      id: 1,
      ...clean,
      clear: saved?.clear ?? [],
      busy: false,
      menu: false,
      flat: options.flat,
      note: null,
    };
    this.state = { ...state, ...lesson.fresh } as StateOf<K>;
    this.#remember();
    if (options.flat) queueMicrotask(() => this.#meet());
  }
  readonly subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  };
  protected set(change: Partial<Both<K>> | Partial<K["did"]>) {
    this.state = { ...this.state, ...change };
    if (!this.walks) this.#hold();
    this.scene?.show(this.ground);
    for (const l of this.#listeners) l();
  }
  /** A task that nothing was done on. */
  get #clean() {
    return { ...clean, ...this.lesson.fresh } as Partial<Both<K>>;
  }

  // ---- What belongs to the place

  abstract get ground(): G;
  /** What a hint lights up. */
  protected abstract pointed(): Cell[];
  /** What a circle changed on the ground. */
  protected abstract moved(spot: Exclude<K["spot"], "aim">): Partial<K["did"]>;
  /** Where a hint writes one metre less. */
  protected lessByHint(): Point["less"] {
    return undefined;
  }
  /** The circle that comes first now. */
  protected first(): K["spot"] | null {
    return null;
  }

  // ---- What can be done now

  /**
   * Whether the player can walk now. Always, also while something is told, shown or celebrated: nobody is ever stuck. Only
   * the dial takes the stick for itself, and what covers the whole place hides it.
   */
  get walks(): boolean {
    const { aiming, menu, flat } = this.state;
    return !!this.scene && !flat && !menu && !aiming;
  }
  /** Whether the player can do something now. */
  get open(): boolean {
    const { screen, phase, busy, menu, flat } = this.state;
    return screen === "play" && phase === "ask" && !busy && !menu && (flat || !!this.scene);
  }
  get help(): K["help"] {
    if (this.state.phase === "demo")
      return this.lesson.helpOf({ ...this.lesson.enter(this.state.course.stage), eased: true });
    return this.state.test ? this.lesson.noHelp : this.lesson.helpOf(this.state.course);
  }
  get spots(): K["spot"][] {
    return this.lesson.spotsOf(this.help);
  }
  /** What the ground shows while one like the task is solved together. */
  protected get told(): Step | undefined {
    const { phase, together, flat } = this.state;
    return phase === "together" && together && !flat ? seenOf(together) : undefined;
  }
  protected get base(): GroundOf<K> {
    const { id, poured, pouring, hint, phase, amount, aiming, demo, why, again } = this.state;
    const { told } = this;
    const hinted = !!hint && phase === "ask" && !pouring;
    const seen = why?.seen != null ? why.reasons[why.seen] : undefined;
    const reason = seen?.point;
    const marks = demo ? demo.beats[demo.index]?.marks : seen?.marks;
    const point: Point =
      demo?.beats[demo.index]?.point ??
      reason ??
      (told
        ? { cells: told.shows, whole: told.whole }
        : hinted
          ? { cells: this.pointed(), less: this.lessByHint() }
          : {});
    return {
      id,
      // After an answer, and with the second hint, one can count again and see why.
      help: poured || told || (hinted && hint > 1) ? this.lesson.seen(this.help) : this.help,
      shown: pouring ? [] : (point.cells ?? []),
      whole: !!point.whole,
      less: { w: !!point.less?.w, h: !!point.less?.h },
      trace: marks && !pouring ? { marks: drawnOf(marks), again } : null,
      ways: phase === "why" && why ? { reasons: why.reasons, wrong: why.wrong } : null,
      choices: this.choices,
      next: phase === "ask" && !this.state.test && !aiming ? this.first() : null,
      poured,
      amount,
      aiming,
      // Nothing can be done in them now, so they aren't there.
      spots:
        phase === "right" || phase === "why" || phase === "review" || told || this.choices ? [] : this.spots,
    };
  }
  /** What one stands on to choose it: the answers of a small question, and at the end where to go on. */
  get choices(): (Choice | null)[] | null {
    const { screen, phase, test, together, flat, busy } = this.state;
    // While the place celebrates one looks at it, and then come the circles.
    if (flat || busy) return null;
    if (screen === "over") {
      const on = this.lesson.untested
        ? [null, "עוד אימון", null]
        : test
          ? ["עוד אימון", "מה היה במבחן", "מבחן חדש"]
          : this.#o.rounds?.()
            ? ["עוד סיבוב", null, "מספיק להיום"]
            : ["עוד אימון", null, "למבחן"];
      return on.map((text) => (text ? { text, wrong: false } : null));
    }
    const step = phase === "together" && together ? stepOf(together) : null;
    return step?.options.map((n) => ({ text: `${n}`, wrong: !!together?.wrong?.includes(n) })) ?? null;
  }

  /**
   * What to keep for another day: null when nothing waits, and undefined when what was kept before still holds. A test is
   * done in one go, so it isn't kept.
   */
  get saved(): Saved<K> | null | undefined {
    const { screen, phase, course, after, earned, test, clear, demo, item, waits } = this.state;
    if (test) return screen === "over" ? null : undefined;
    const on = earned ?? (phase === "right" || phase === "why" ? after : null);
    if (screen === "over" || on === "over") return null;
    if (on) return { course: on, clear };
    const { first } = this.lesson;
    const begun = course.stage !== first.stage || course.solved || course.wrong || course.streak;
    if (!begun && !clear.length) return null;
    return { course, clear, item: demo?.back.item ?? waits?.item ?? item };
  }

  // ---- Between the screens

  practice(stage: K["stage"]) {
    this.#round++;
    this.set({ screen: "play", menu: false, test: null } as Partial<Both<K>>);
    this.#task(this.lesson.enter(stage));
  }
  examine(subject: K["subject"]) {
    this.#round++;
    this.#started = Date.now();
    const items = this.lesson.pickTest(this.#o.items, subject, this.#used, this.#o.random);
    this.#remember();
    this.set({
      ...this.#clean,
      screen: "play",
      phase: "ask",
      menu: false,
      busy: false,
      note: null,
      test: { subject, items, sent: [], index: 0, whys: [] },
      item: items[0] as K["item"],
      id: this.state.id + 1,
    } as Partial<Both<K>>);
    this.scene?.quiet(true);
  }
  toggleMenu() {
    this.set({ menu: !this.state.menu } as Partial<Both<K>>);
  }
  /** Something lies over the game, and going back closes it. */
  get deep(): boolean {
    return this.state.menu || this.state.aiming || !!this.state.demo;
  }
  back() {
    if (this.state.menu) this.set({ menu: false } as Partial<Both<K>>);
    else if (this.state.demo) this.start();
    else if (this.state.aiming) this.set({ aiming: false, note: null } as Partial<Both<K>>);
    else this.#o.onLeave?.();
  }

  // ---- The scene

  /** The scene is there, or went away. */
  attach(scene: SceneOf<K, G> | null) {
    this.scene = scene;
    // The place went away in the middle of a demonstration, so it begins again with the next one.
    if (!scene && this.state.demo) this.#leaveDemo();
    this.set({});
    scene?.quiet(true);
    this.#meet();
  }
  /** This device can't show the scene. */
  goFlat() {
    this.set({ flat: true } as Partial<Both<K>>);
    this.#meet();
  }

  // ---- The demonstration

  /** Whether the explorer can show now how it is done. */
  get canWatch(): boolean {
    const { screen, test, busy, menu, flat, phase } = this.state;
    return (
      !!this.lesson.demo &&
      screen === "play" &&
      !test &&
      !busy &&
      !menu &&
      guided(phase) &&
      (flat || !!this.scene)
    );
  }
  /**
   * The explorer solves one like it, one step after another. Each step stays until the player goes on. The task waits as it
   * is, also when it was asked for in the middle of it.
   */
  watch() {
    if (!this.canWatch) return;
    const { course } = this.state;
    const show = this.lesson.demo?.(course.stage);
    if (!show) return;
    this.#wanted = null;
    const kept = [
      ...Object.keys(clean),
      ...Object.keys(this.lesson.fresh),
      "item",
      "phase",
    ] as (keyof StateOf<K>)[];
    const back = Object.fromEntries(kept.map((k) => [k, this.state[k]])) as unknown as Partial<StateOf<K>>;
    void this.#step({ beats: show.beats, index: 0, done: false, back }, show.item);
  }
  /** Somebody new to this stage sees it once. */
  #meet() {
    const { course, id } = this.state;
    const { seen } = this.#o;
    if (!seen || !this.open || !this.canWatch || seen.has(course.stage)) return;
    if (course.solved || course.streak || course.wrong || this.state.amount || this.state.hint) return;
    if (this.#met !== id) this.watch();
  }
  /** The task that waits after a demonstration, so that it isn't shown again before the same one. */
  #met = 0;
  /** The step that was asked for while another one still moved. It comes when that one is seen. */
  #wanted: number | null = null;
  #moving = false;
  /** Another step of the demonstration: 1 for the next one, and -1 for the one before, which is shown again. */
  turnPage(by: 1 | -1) {
    const { demo, item } = this.state;
    if (!demo) return;
    const index = (this.#wanted ?? demo.index) + by;
    if (!demo.beats[index]) return;
    if (this.#moving) this.#wanted = index;
    else void this.#step({ ...demo, index }, item);
  }
  /** Shows one step, on the ground as the steps before it left it. */
  async #step(demo: NonNullable<Both<K>["demo"]>, item: K["item"]) {
    const round = ++this.#round;
    const gone = () => round !== this.#round;
    const { beats, index } = demo;
    const beat = beats[index] as Beat<K>;
    const before = beats.slice(0, index);
    // What was poured stays until another ground comes, so going back from it begins with a new one.
    const fresh = this.state.phase !== "demo" || !!this.state.poured;
    if (fresh) this.set({ ...this.#clean, item, id: this.state.id + 1 } as Partial<Both<K>>);
    this.set({ ...this.lesson.fresh, amount: 0, aiming: false } as Partial<Both<K>>);
    for (const { act } of before) if (act) this.set(this.moved(act));
    const done = index === beats.length - 1;
    this.set({ phase: "demo", busy: false, note: null, demo: { ...demo, done } } as Partial<Both<K>>);
    this.scene?.quiet(true);
    this.#moving = true;
    this.#strolled = false;
    this.#hold();
    if (beat.go && this.scene) {
      this.scene.approach(beat.go);
      for (let i = 0; i < 60 && this.scene?.at !== beat.go && !this.#strolled && !gone(); i++)
        await this.#wait(0.1);
    }
    if (beat.act && !gone()) {
      await this.scene?.perform(beat.act);
      if (!gone()) this.set(this.moved(beat.act));
    }
    if (beat.send && !gone()) await this.#sendAlone(item, beat.send, gone);
    if (gone()) return;
    this.#moving = false;
    if (done) this.#o.seen?.add(this.state.course.stage);
    const wanted = this.#wanted;
    this.#wanted = null;
    if (wanted !== null && wanted !== index) void this.#step({ ...demo, index: wanted }, item);
  }
  /** Opens the watch, turns it as a finger would, and sends. */
  async #sendAlone(item: K["item"], amount: number, gone: () => boolean) {
    this.set({ aiming: true } as Partial<Both<K>>);
    await this.#wait(0.5);
    while (this.state.amount < amount && !gone()) {
      const by = amount - this.state.amount >= 10 ? 10 : 1;
      this.set({ amount: this.state.amount + by } as Partial<Both<K>>);
      this.#o.onCue("turn");
      await this.#wait(by === 10 ? 0.45 : 0.22);
    }
    await this.#wait(0.7);
    if (gone()) return;
    this.set({ aiming: false, pouring: true } as Partial<Both<K>>);
    const poured = this.lesson.pour(item, amount, this.help);
    await this.scene?.pour(poured);
    if (gone()) return;
    this.#o.onCue("right");
    this.set({ pouring: false, poured } as Partial<Both<K>>);
    void this.scene?.celebrate();
  }
  #leaveDemo() {
    const { demo, id } = this.state;
    if (!demo) return;
    this.#round++;
    this.#moving = false;
    this.#wanted = null;
    this.set({
      ...demo.back,
      demo: null,
      aiming: false,
      busy: false,
      id: id + 1,
    } as Partial<Both<K>>);
  }
  /** From the demonstration to the player's own task, also before it ended. */
  start() {
    if (!this.state.demo) return;
    this.#o.seen?.add(this.state.course.stage);
    this.#leaveDemo();
    this.#met = this.state.id;
    this.scene?.quiet(this.state.phase === "ask");
  }

  // ---- Playing

  /** A place was pressed: the player goes there. On paper there is no way to go, so it is done at once. */
  press(spot: K["spot"]) {
    if (!this.open || !this.spots.includes(spot)) return;
    if (this.state.aiming) this.set({ aiming: false } as Partial<Both<K>>);
    if (this.state.flat) void this.#do(spot);
    else this.scene?.approach(spot);
  }
  /** Whether the action would do something now. */
  get ready(): boolean {
    if (this.#choosing) return this.#free(this.scene?.way);
    return this.open && (this.state.aiming ? this.state.amount > 0 : !!this.scene?.at);
  }
  get #choosing(): boolean {
    return !this.state.menu && (this.state.phase === "why" || !!this.choices);
  }
  /** One chooses now by going to a circle. */
  get choosing(): boolean {
    return this.#choosing && !this.state.flat;
  }
  #free(way: number | null | undefined): way is number {
    if (way == null) return false;
    const { choices } = this;
    if (choices) return !!choices[way] && !choices[way].wrong;
    return !this.state.why?.wrong.includes(way);
  }
  /** What the circle that one stands in stands for. */
  #pick(way: number) {
    const { screen, test, course, together: t } = this.state;
    if (screen === "over") {
      const subject = test?.subject ?? this.lesson.words.subjectOf(course.stage);
      if (way === 1 && test) return void this.#review(test, ++this.#round, true);
      if (way && !test && this.#o.rounds?.()) return this.back();
      if (way && !this.lesson.untested) return this.examine(subject);
      return this.practice(this.#stageOf(subject));
    }
    const answer = t && stepOf(t)?.options[way];
    if (answer !== undefined && answer !== null) this.tell(answer);
    else this.explain(way);
  }
  /** Where a subject is practiced from its beginning. */
  #stageOf(subject: K["subject"]): K["stage"] {
    const { stages, words } = this.lesson;
    return stages.find((s) => words.subjectOf(s) === subject) as K["stage"];
  }
  /** One of the ways was pressed: the player goes there. On paper it is chosen at once. */
  choose(way: number) {
    if (!this.#choosing) return;
    if (this.state.flat) this.explain(way);
    else this.scene?.toWay(way);
  }
  /** The action button. */
  act() {
    if (this.#choosing && this.scene) {
      const { way } = this.scene;
      return this.#free(way) ? this.#pick(way) : this.scene.beckon();
    }
    if (!this.open || !this.scene) return;
    const at = this.scene.within;
    if (this.state.aiming) this.send();
    else if (at) void this.#do(at);
    else {
      this.note(this.lesson.words.seek);
      this.scene.beckon();
    }
  }
  /** More or less. Answers how much really changed. */
  turn(by: number): number {
    const { aiming, amount, flat } = this.state;
    if (!this.open || !(aiming || flat)) return 0;
    const next = Math.min(MOST, Math.max(0, amount + by));
    if (next === amount) return 0;
    this.set({ amount: next, note: null } as Partial<Both<K>>);
    this.#o.onCue("turn");
    return next - amount;
  }
  /** Sends everything that was set. */
  send() {
    if (!this.open) return;
    if (this.state.amount) void this.#pour();
    else this.note(this.lesson.words.empty);
  }
  /** The player came to a place, so there is no need to say where they are. After a miss it is another try. */
  arrive() {
    const { why } = this.state;
    const way = this.#choosing ? this.scene?.way : null;
    // Where one stands is seen on the ground: what it measures, and in which order.
    if (why && way != null && way !== why.seen)
      return this.set({ why: { ...why, seen: way } } as Partial<Both<K>>);
    if (this.state.phase === "missed" && this.#strolled) this.#again(this.state.course);
    else if (this.state.note) this.note(null);
  }
  protected note(note: string | null) {
    this.set({ note } as Partial<Both<K>>);
  }
  protected cue(cue: Cue) {
    this.#o.onCue(cue);
  }
  steer(x: number, y: number) {
    this.#pushed = !!(x || y);
    if (!this.#pushed) this.#held = false;
    if (!this.walks || this.#held) return;
    if (this.#pushed) this.#stroll();
    this.scene?.steer(x, y);
  }
  /** The stick is pushed now. */
  #pushed = false;
  /** It was pushed before something else took over, so it counts again only after it was let go. */
  #held = false;
  /** The player walked since the last thing that was sent, or since this step of a demonstration began. */
  #strolled = false;
  /** Stands still, and a finger that still lies on the stick doesn't end what comes now. */
  #hold() {
    this.scene?.steer(0, 0);
    this.#held = this.#pushed;
  }
  /** Whoever walks doesn't watch the show any more. */
  #stroll() {
    if (this.#strolled) return;
    this.#strolled = true;
    if (this.state.phase !== "ask") this.scene?.quiet(true);
  }
  /**
   * The player went to another place. What was told or shown closes by itself, what was reached stays, and whoever comes
   * back finds the next thing to do.
   */
  moveOn() {
    const { phase, test, course, after, screen } = this.state;
    if (screen !== "play") return;
    if (this.state.menu) this.set({ menu: false } as Partial<Both<K>>);
    if (this.state.demo) return this.start();
    if (phase === "review") this.#over(test);
    else if (phase === "right" || (phase === "why" && !test))
      after === "over" || !after ? this.#over(null) : this.#task(after);
    else if (phase === "missed") this.#again(course);
    else if (phase === "together") this.#again(helped(course));
    else if (this.state.aiming) this.set({ aiming: false } as Partial<Both<K>>);
  }
  hint() {
    if (this.open && !this.state.test)
      this.set({ hint: Math.min(2, this.state.hint + 1), note: null } as Partial<Both<K>>);
  }

  async #do(spot: K["spot"]) {
    if (spot === "aim") return this.set({ aiming: true, note: null } as Partial<Both<K>>);
    const move = spot as Exclude<K["spot"], "aim">;
    const round = this.#round;
    this.#hold();
    this.set({ busy: true, note: null } as Partial<Both<K>>);
    await this.scene?.perform(move);
    if (round !== this.#round) return;
    this.set({ busy: false, ...this.moved(move) } as Partial<Both<K>>);
    this.#o.onCue("count");
  }

  async #pour() {
    const { item, test, course, hint, amount, earned, clear } = this.state;
    const { lesson } = this;
    const round = this.#round;
    if (test) return this.#keep();
    const quick = !lesson.tried(this.state);
    this.#strolled = false;
    this.#hold();
    this.set({ busy: true, pouring: true, aiming: false, note: null } as Partial<Both<K>>);
    this.scene?.quiet(false);
    const poured = lesson.pour(item, amount, this.help);
    await this.scene?.pour(poured);
    if (round !== this.#round) return;
    this.#o.onCue(poured.miss ? "miss" : "right");
    // What was right already and is played again only because it is fun is no new effort.
    if (!earned) this.#tried(item, amount, !!poured.miss, hint > 0 || course.eased);
    if (poured.miss) {
      this.set({ busy: false, pouring: false, poured, phase: "missed", course: missed(course) } as Partial<
        Both<K>
      >);
      return;
    }
    const after = earned ?? lesson.solved(course, { alone: !hint, quick });
    const untold = !!lesson.why?.(item) && !earned && !clear.includes(course.stage);
    this.set({ busy: false, pouring: false, poured, phase: "right", after, untold } as Partial<Both<K>>);
    const { id } = this.state;
    // Who walks already sees it bloom on the way, without a show that takes the picture away.
    this.#strolled = this.#pushed && !this.#held;
    if (!this.#strolled) await this.scene?.celebrate();
    // First one sees it bloom, and then tells how one knows it. Whoever walks is asked only when they go on.
    if (this.#strolled) return;
    if (round === this.#round && this.scene && this.state.id === id && this.state.untold) this.#ask();
  }

  /** Whether this answer took an effort. How fast it came is never looked at. */
  #tried(item: K["item"], amount: number, miss: boolean, helped: boolean) {
    if (this.#wrong.item !== item) this.#wrong = { item, sent: new Set() };
    const { sent } = this.#wrong;
    if (miss) return void sent.add(amount);
    const before = this.#hinted.has(item.use);
    if (helped) this.#hinted.add(item.use);
    else this.#hinted.delete(item.use);
    if (sent.size > TRIES) return;
    if (sent.size) this.#o.onEffort?.("other-way");
    else if (before && !helped) this.#o.onEffort?.("without-hint");
  }

  // ---- How one knows it

  #ask() {
    const { item, phase, test } = this.state;
    const reasons = this.lesson.why?.(item);
    if (!reasons || !(phase === "right" || test)) return;
    this.scene?.quiet(true);
    this.set({
      phase: "why",
      busy: false,
      note: null,
      why: { reasons, wrong: [], picked: null, seen: null },
    } as Partial<Both<K>>);
  }
  /**
   * One of the ways to calculate. A wrong one is seen on the ground, and another can be chosen. Who knew it at once isn't
   * asked again in this stage. In a test nothing is told.
   */
  explain(picked: number) {
    const { why, phase, test, course, clear, again } = this.state;
    const reason = why?.reasons[picked];
    if (phase !== "why" || !why || !reason || why.wrong.includes(picked)) return;
    const right = reason.tell === null;
    if (test) {
      this.set({ why: null } as Partial<Both<K>>);
      this.#o.onCue("saved");
      return void this.#next({ ...test, whys: [...test.whys, right] }, this.#round);
    }
    this.#o.onCue(right ? "right" : "miss");
    if (!right)
      return this.set({
        why: { ...why, wrong: [...why.wrong, picked], picked, seen: picked },
        again: again + 1,
      } as Partial<Both<K>>);
    const known = !why.wrong.length;
    if (known) this.#o.onEffort?.("knows-why");
    this.set({
      phase: "right",
      untold: false,
      why: { ...why, picked, seen: picked },
      again: again + 1,
      clear: known ? [...clear, course.stage] : clear,
    } as Partial<Both<K>>);
  }

  /** The lines on the ground once more, from the first one. */
  retrace() {
    this.set({ again: this.state.again + 1 } as Partial<Both<K>>);
  }

  /** In a test nothing is told until its end. */
  async #keep() {
    const { test } = this.state;
    if (!test) return;
    const round = this.#round;
    this.set({ busy: true, aiming: false, note: this.lesson.words.kept } as Partial<Both<K>>);
    this.#o.onCue("saved");
    await this.#wait(KEPT_SECONDS);
    if (round !== this.#round) return;
    const done = { ...test, sent: [...test.sent, this.state.amount], index: test.index + 1 };
    if (this.lesson.why?.(this.state.item) && TOLD_IN_TEST.includes(test.index)) {
      this.set({ test: done } as Partial<Both<K>>);
      return this.#ask();
    }
    await this.#next(done, round);
  }
  async #next(done: NonNullable<Both<K>["test"]>, round: number) {
    if (done.index < done.items.length)
      return this.set({
        ...this.#clean,
        phase: "ask",
        busy: false,
        note: null,
        test: done,
        item: done.items[done.index] as K["item"],
        id: this.state.id + 1,
      } as Partial<Both<K>>);
    await this.#review(done, round);
  }
  /** All of them are poured, one after another. */
  async #review(test: NonNullable<Both<K>["test"]>, round: number, again = false) {
    const durationMs = Date.now() - this.#started;
    if (!again)
      this.#o.onFinish({ correct: goodOf(this.lesson, test), total: test.items.length, durationMs });
    this.scene?.quiet(false);
    for (const [index, item] of test.items.entries()) {
      this.set({
        ...this.#clean,
        screen: "play",
        phase: "review",
        busy: true,
        note: null,
        test: { ...test, index },
        item,
        id: this.state.id + 1,
      } as Partial<Both<K>>);
      await this.#wait(REVIEW_SECONDS / 2);
      if (round !== this.#round) return;
      const poured = this.lesson.pour(item, test.sent[index] as number, this.lesson.noHelp);
      await this.scene?.pour(poured);
      if (round !== this.#round) return;
      this.#o.onCue(poured.miss ? "miss" : "right");
      this.set({ poured } as Partial<Both<K>>);
      await this.#wait(REVIEW_SECONDS);
      if (round !== this.#round) return;
    }
    this.#over(test);
  }
  #over(test: Both<K>["test"]) {
    const round = ++this.#round;
    this.#strolled = false;
    this.set({ screen: "over", busy: !!this.scene, test } as Partial<Both<K>>);
    void this.scene?.celebrate().then(() => {
      if (round === this.#round) this.set({ busy: false } as Partial<Both<K>>);
    });
  }
  /** Straight to the end, without seeing all of them. */
  skip() {
    const { phase, test } = this.state;
    if (phase === "review" && test) this.#over(test);
  }

  /** On from what was just told. */
  goOn() {
    const { phase, course, after, item, together: t } = this.state;
    if (this.state.screen === "over") return this.scene?.quiet(true);
    if (phase === "right") {
      if (this.state.untold) this.#ask();
      else if (after === "over" || !after) this.#over(null);
      else this.#task(after);
    } else if (phase === "missed" && needsHelp(course)) {
      const { area, together, alike } = this.lesson;
      const others = this.#o.items.filter((i) => i.use === course.stage && area(i) !== area(item));
      const small = others.filter((i) => area(i) < 40);
      const from = small.length ? small : others;
      const like = from[Math.floor((this.#o.random ?? Math.random)() * from.length)] ?? item;
      const { amount, flat, id } = this.state;
      const did = Object.fromEntries(
        Object.keys(this.lesson.fresh).map((k) => [k, this.state[k as keyof StateOf<K>]]),
      ) as K["did"];
      this.set({ phase: "together", together: together(like), poured: null } as Partial<Both<K>>);
      // On paper it has a drawing of its own. In the world it takes the ground until it is solved.
      if (!flat)
        this.set({
          ...this.lesson.fresh,
          item: alike?.(like) ?? like,
          amount: 0,
          waits: { item, amount, did },
          id: id + 1,
        } as Partial<Both<K>>);
      this.scene?.quiet(true);
    } else if (phase === "missed") this.#again(course);
    else if (phase === "together" && t) this.#again(helped(course));
  }
  /** The same one from the start, after it was right, only because it is fun. */
  replay() {
    const { phase, after, untold, id } = this.state;
    if (phase !== "right" || untold) return;
    this.#round++;
    this.set({ ...this.#clean, phase: "ask", id: id + 1, earned: after } as Partial<Both<K>>);
    this.scene?.quiet(true);
  }
  /** The same task again. What was set stays, so one can add what is missing. */
  #again(course: Course<K["stage"]>) {
    const { waits, id } = this.state;
    this.set({
      phase: "ask",
      poured: null,
      together: null,
      course,
      ...(waits && { ...waits.did, item: waits.item, amount: waits.amount, waits: null, id: id + 1 }),
    } as Partial<Both<K>>);
    this.scene?.quiet(true);
  }
  #task(course: Course<K["stage"]>) {
    this.set({
      ...this.#clean,
      phase: "ask",
      busy: false,
      note: null,
      course,
      item: this.lesson.pick(this.#o.items, course.stage, this.#used, this.#o.random, !course.solved),
      id: this.state.id + 1,
    } as Partial<Both<K>>);
    this.#remember();
    this.scene?.quiet(true);
    this.#meet();
  }
  #remember() {
    this.#o.keep?.write({ lately: [...this.#used].slice(-LATELY) });
  }
  /** An answer while solving together. */
  tell(answer: number) {
    const { together: t } = this.state;
    if (!t || t.wrong?.includes(answer)) return;
    const next = tell(t, answer);
    this.#o.onCue(next.again ? "miss" : "count");
    this.set({ together: next } as Partial<Both<K>>);
  }
  #wait(seconds: number) {
    return (this.#o.wait ?? wait)(seconds);
  }
}
function usedIn(keep: Keep | undefined): string[] {
  const all = (keep?.read() as { lately?: unknown } | null | undefined)?.lately;
  return Array.isArray(all) ? all.filter((x) => typeof x === "string").slice(-LATELY) : [];
}
/** What was kept, when all of it still fits this place. */
function fitting<K extends Kind>(
  saved: unknown,
  { stages }: Lesson<K>,
  items: K["item"][],
): Saved<K> | undefined {
  const { course, clear, item } = (saved ?? {}) as Partial<Saved<K>>;
  const count = (n: unknown) => Number.isInteger(n) && (n as number) >= 0;
  if (!course || !stages.includes(course.stage) || !Array.isArray(clear)) return;
  if (!count(course.streak) || !count(course.wrong) || !count(course.solved)) return;
  const same = JSON.stringify(item);
  return {
    course: { ...course, eased: !!course.eased },
    clear: clear.filter((s) => stages.includes(s)),
    item: items.find((i) => i.use === course.stage && JSON.stringify(i) === same),
  };
}
const clean = {
  amount: 0,
  aiming: false,
  hint: 0,
  poured: null,
  pouring: false,
  together: null,
  waits: null,
  after: null,
  earned: null,
  why: null,
  again: 0,
  untold: false,
  demo: null,
};
/** The way to calculate that was pressed last. */
const chosenOf = (why: Both<Kind>["why"]) => (why?.picked != null ? why.reasons[why.picked] : undefined);
/** While one thinks, and right after an answer. Solving together is help by itself. */
const guided = (phase: Both<Kind>["phase"]) =>
  phase === "ask" || phase === "missed" || phase === "right" || phase === "why";
const goodOf = <K extends Kind>({ area }: Lesson<K>, t: NonNullable<Both<K>["test"]>) =>
  t.items.filter((item, i) => area(item) === t.sent[i]).length;

/** How it goes, for whoever listens around the game. In a test it is told only here: who plays hears it at the end. */
export function soFar<K extends Kind>(s: StateOf<K>, lesson: Lesson<K>) {
  const { phase, why, test, course, screen } = s as Both<K>;
  const good = test ? goodOf(lesson, test) : 0;
  return {
    wrong: Number(phase === "missed") + (why?.wrong.length ?? 0) + (test ? test.sent.length - good : 0),
    right: good + Number(!test && (phase === "right" || phase === "why")),
    over: screen === "over",
    at: test ? "test" : course.stage,
  };
}

/** What the player reads about the task. The view only has to draw it. */
export interface TaskView {
  title: string;
  /** The ground in words. */
  heard: string;
  text?: string;
  told: "right" | "missed" | null;
  /** Where going on leads, once something was told. */
  next:
    | "again"
    | "together"
    | "floor"
    | "stage"
    | "summary"
    | "why"
    | "start"
    | "step"
    | "back"
    | "ways"
    | null;
  /** The calculation, in digits, and which line on the ground belongs to each number. */
  math?: Token[];
  /** The stage that comes next, when it is another one. */
  stage?: string;
  /** What there is to do here. The ground shows it too, so only who wants words gets it on the screen. */
  rule?: string;
  /** It can be played again as it is. */
  replay: boolean;
  /** The explorer shows now how it is done: which step it is, from 0, and how many there are. */
  demo: { step: number; of: number } | null;
  /** One like it is solved together: which question it is, from 0, how many moments there are, and what came out. */
  together: { step: number; of: number; found: number | null; again: boolean } | null;
  /** The end: after a test, which answers were right. */
  over: { answers: boolean[] } | null;
  /** How far one is: a stage after a stage in practice, a task after a task in a test. */
  done: number;
  total: number;
  hints: number | null;
  /** What the button of help offers now. */
  help: {
    hint: boolean;
    /** The steps of how it is calculated. */
    steps: boolean;
    /** In a test one is alone, and is told so. */
    alone: boolean;
    /** Something went wrong here, so the button lights up. */
    missed: boolean;
  };
  /** How to play now, for whoever wants it on the screen: before a circle, in one, and while the number is set. */
  howTo: Words<Kind>["howTo"] | null;
  test: boolean;
}
export function viewOf<K extends Kind>(s: StateOf<K>, lesson: Lesson<K>): TaskView | null {
  const { words: w, stages: all, chapters, demo: steps } = lesson;
  if (s.screen !== "play" && s.flat) return null;
  const { course, item, test, poured, phase, why } = s as Both<K>;
  const stages = chapters?.find((c) => c.includes(course.stage)) ?? all;
  const math = w.math?.(item);
  const base = {
    heard: w.described(item),
    done: test ? test.index : stages.indexOf(course.stage),
    total: test ? test.items.length : stages.length,
    hints: !test && phase === "ask" ? s.hint : null,
    help: {
      hint: !test && phase === "ask" && s.hint < 2,
      steps: !test && !!steps && guided(phase),
      alone: !!test && guided(phase),
      missed: !test && (phase === "missed" || (phase === "ask" && course.wrong > 0) || !!why?.wrong.length),
    },
    howTo: s.phase === "ask" && !s.flat ? w.howTo : null,
    test: !!test,
    told: null,
    next: null,
    replay: false,
    demo: null,
    together: null,
    over: null,
  };
  if (s.screen === "over") {
    const { title, text, answers } = endOf(s as Both<K>, lesson);
    return {
      ...base,
      title,
      text,
      help: { hint: false, steps: false, alone: false, missed: false },
      hints: null,
      howTo: null,
      // Whoever saw enough of the celebration goes on to the circles.
      next: s.busy ? "ways" : null,
      over: { answers: answers.map((a) => a.right) },
    };
  }
  const { together: t } = s as Both<K>;
  if (s.phase === "together" && t && !s.flat) {
    const step = stepOf(t);
    return {
      ...base,
      title: step?.title ?? "",
      text: step && t.again ? step.help : undefined,
      next: step ? null : "back",
      together: {
        step: t.index,
        of: t.steps.length + 1,
        found: step ? null : (t.steps.at(-1)?.answer ?? 0),
        again: t.again,
      },
    };
  }
  const asks = typeof w.question === "string" ? w.question : w.question(item);
  if (s.phase === "demo") {
    const { demo } = s as Both<K>;
    const beat = demo?.beats[demo.index];
    return {
      ...base,
      title: beat?.say ?? "",
      math: beat?.math ? tokensOf(beat.math, beat.marks) : undefined,
      next: demo?.done ? "start" : "step",
      demo: demo && { step: demo.index, of: demo.beats.length },
    };
  }
  if (s.phase === "why") {
    // What the wrong one comes to, and what it measures.
    const wrong = test || why?.seen !== why?.picked ? undefined : chosenOf(why);
    return {
      ...base,
      title: w.why?.(item, !!test, s.flat) ?? asks,
      math: wrong && tokensOf(`${wrong.math} = ${comesTo(wrong.math)}`, wrong.marks),
      text: wrong?.tell ?? undefined,
    };
  }
  if (s.phase === "review")
    return {
      ...base,
      title: poured ? (poured.miss ? w.told(item, poured) : w.right(item, "test")) : w.showing,
      told: poured ? (poured.miss ? "missed" : "right") : null,
      next: "summary",
    };
  if (s.phase === "right") {
    const { after, untold } = s as Both<K>;
    const text = w.also?.(item);
    if (untold) return { ...base, title: w.exact?.(item) ?? asks, text, told: "right", next: "why" };
    const stage = after && after !== "over" && after.stage !== course.stage ? after.stage : null;
    return {
      ...base,
      title: math ? "בול!" : w.right(item, course.stage),
      text,
      math: math ? tokensOf(math, chosenOf(why)?.marks) : undefined,
      stage: stage ? w.stageName[stage as K["stage"]] : undefined,
      told: "right",
      next: after === "over" ? "summary" : stage ? "stage" : "floor",
      replay: true,
    };
  }
  if (s.phase === "missed" && poured?.miss)
    return {
      ...base,
      title: w.told(item, poured),
      told: "missed",
      next: needsHelp(course) ? "together" : "again",
    };
  return { ...base, title: asks, text: textOf(s, w), rule: w.rule[course.stage] };
}
/** Under the question: a hint, or what was just done or asked for. */
function textOf<K extends Kind>(s: StateOf<K>, w: Words<K>): string | undefined {
  const { note, test, hint, item, course } = s as Both<K>;
  if (note || test) return note ?? undefined;
  if (hint) return w.hints(item, course.stage)[hint - 1];
  return w.done(item, s);
}

/** What is told at the end. */
export interface SummaryOf<K extends Kind> {
  title: string;
  text: string;
  /** Only after a test: every task, what was sent to it and what it needs. */
  answers: { item: K["item"]; right: boolean; sent: number; area: number; how: string }[];
  learned: boolean;
  subject: K["subject"];
}
export function endOf<K extends Kind>(
  { test, course }: Pick<Both<K>, "test" | "course">,
  lesson: Lesson<K>,
): SummaryOf<K> {
  const { words: w, area } = lesson;
  if (!test)
    return {
      title: w.over.title,
      text: w.over.text,
      answers: [],
      learned: false,
      subject: w.subjectOf(course.stage),
    };
  const good = goodOf(lesson, test);
  const told = test.whys.filter(Boolean).length;
  const learned = good >= LEARNED && told === test.whys.length;
  return {
    title: `${good} מתוך ${test.items.length} במבחן`,
    text: [
      learned ? w.over.learned : w.over.more,
      ...(test.whys.length ? [`הסברים נכונים: ${told} מתוך ${test.whys.length}.`] : []),
    ].join(" "),
    answers: test.items.map((item, i) => ({
      item,
      right: area(item) === test.sent[i],
      sent: test.sent[i] as number,
      area: area(item),
      how: w.right(item, "test").replace("בול! ", ""),
    })),
    learned,
    subject: test.subject,
  };
}
