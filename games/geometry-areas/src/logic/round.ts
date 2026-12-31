import type { GameResult } from "@brainy/game-sdk";
import type { Cell } from "./floor";
import { type Course, type How, helped, LEARNED, missed, needsHelp } from "./ladder";
import { type Steps, tell } from "./together";

/** What the player should hear or feel. How it sounds is up to the view. */
export type Cue = "right" | "miss" | "saved" | "count" | "turn";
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
/** What is on the ground now, for every place. */
export interface GroundOf<K extends Kind> {
  /** Another number is another task. */
  id: number;
  help: K["help"];
  /** What a hint points at. */
  shown: Cell[];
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
  /** Time to think, or time for action. */
  quiet(on: boolean): void;
  /** Goes to stand at one of the places. This does nothing else. */
  approach(spot: K["spot"]): void;
  /** The place where the player stands now. */
  readonly at: K["spot"] | null;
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
  /** ask: thinking and setting. right and missed: it was poured. together: one like it is solved together. review: the end of a test. */
  phase: "ask" | "right" | "missed" | "together" | "review";
  course: Course<K["stage"]>;
  /** In a test: its subject, its tasks and what was sent to each. */
  test: { subject: K["subject"]; items: K["item"][]; sent: number[]; index: number } | null;
  item: K["item"];
  id: number;
  /** How much is set now. */
  amount: number;
  /** It is being set, so nobody runs meanwhile. */
  aiming: boolean;
  hint: number;
  poured: K["poured"] | null;
  together: K["together"] | null;
  /** The next stage, when this task was the last one here. */
  after: Course<K["stage"]> | "over" | null;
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
  /** Without it the game is the first screen, and there is nowhere to go back to. */
  onLeave?(): void;
  random?(): number;
  /** Waits this many seconds. */
  wait?(seconds: number): Promise<void>;
}

/** What one learns in a place, and how it is told. */
export interface Lesson<K extends Kind> {
  stages: readonly K["stage"][];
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
  spotsOf(help: K["help"]): K["spot"][];
  area(item: K["item"]): number;
  pour(item: K["item"], amount: number, help: K["help"]): K["poured"];
  together(item: K["item"]): K["together"];
  /** Nothing was done yet. */
  fresh: K["did"];
  /** Some of the help was used. */
  tried(did: K["did"]): boolean;
  words: Words<K>;
}
export interface Words<K extends Kind> {
  question: string;
  seek: string;
  empty: string;
  kept: string;
  showing: string;
  missTitle: string;
  /** For whoever wants it on the screen. */
  howTo: Record<"go" | "act" | "set", Record<"touch" | "keys", string>>;
  rule: Record<K["stage"], string>;
  stageName: Record<K["stage"], string>;
  described(item: K["item"]): string;
  right(item: K["item"], stage: K["stage"] | "test"): string;
  /** Only for a number that wasn't right. */
  told(item: K["item"], poured: K["poured"]): string;
  hints(item: K["item"], stage: K["stage"]): [string, string];
  /** What the player just did, in words. */
  done(item: K["item"], did: K["did"]): string | undefined;
  /** What is told at the end: after a practice, and after a test that was learned or not. */
  over: { title: string; text: string; learned: string; more: string };
  subjectOf(stage: K["stage"]): K["subject"];
}

const KEPT_SECONDS = 0.9;
const REVIEW_SECONDS = 1.6;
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
  #used = new Set<string>();
  #started = 0;
  /** Counts the rounds, so that what was started in an old one doesn't go on in a new one. */
  #round = 0;
  #listeners = new Set<() => void>();

  constructor(options: Options<K>, lesson: Lesson<K>) {
    this.#o = options;
    this.lesson = lesson;
    const course = lesson.first;
    const state: Both<K> = {
      screen: "play",
      phase: "ask",
      course,
      test: null,
      item: lesson.pick(options.items, course.stage, this.#used, options.random, true),
      id: 1,
      ...clean,
      busy: false,
      menu: false,
      flat: options.flat,
      note: null,
    };
    this.state = { ...state, ...lesson.fresh } as StateOf<K>;
  }
  readonly subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  };
  protected set(change: Partial<Both<K>> | Partial<K["did"]>) {
    this.state = { ...this.state, ...change };
    if (!this.open) this.scene?.steer(0, 0);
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

  // ---- What can be done now

  /** Whether the player can do something now. */
  get open(): boolean {
    const { screen, phase, busy, menu, flat } = this.state;
    return screen === "play" && phase === "ask" && !busy && !menu && (flat || !!this.scene);
  }
  get help(): K["help"] {
    return this.state.test ? this.lesson.noHelp : this.lesson.helpOf(this.state.course);
  }
  get spots(): K["spot"][] {
    return this.lesson.spotsOf(this.help);
  }
  protected get base(): GroundOf<K> {
    const { id, poured, pouring, hint, phase, amount, aiming } = this.state;
    const shown = hint && phase === "ask" && !pouring ? this.pointed() : [];
    return { id, help: this.help, shown, poured, amount, aiming, spots: this.spots };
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
    this.set({
      ...this.#clean,
      screen: "play",
      phase: "ask",
      menu: false,
      busy: false,
      note: null,
      test: { subject, items, sent: [], index: 0 },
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
    return this.state.menu || this.state.aiming;
  }
  back() {
    if (this.state.menu) this.set({ menu: false } as Partial<Both<K>>);
    else if (this.state.aiming) this.set({ aiming: false, note: null } as Partial<Both<K>>);
    else this.#o.onLeave?.();
  }

  // ---- The scene

  /** The scene is there, or went away. */
  attach(scene: SceneOf<K, G> | null) {
    this.scene = scene;
    this.set({});
    scene?.quiet(true);
  }
  /** This device can't show the scene. */
  goFlat() {
    this.set({ flat: true } as Partial<Both<K>>);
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
    return this.open && (this.state.aiming ? this.state.amount > 0 : !!this.scene?.at);
  }
  /** The action button. */
  act() {
    if (!this.open || !this.scene) return;
    const { at } = this.scene;
    if (this.state.aiming) this.send();
    else if (at) void this.#do(at);
    else {
      this.note(this.lesson.words.seek);
      this.scene.beckon();
    }
  }
  /** More or less. */
  turn(by: number) {
    const { aiming, amount, flat } = this.state;
    if (!this.open || !(aiming || flat)) return;
    const next = Math.min(MOST, Math.max(0, amount + by));
    if (next === amount) return;
    this.set({ amount: next, note: null } as Partial<Both<K>>);
    this.#o.onCue("turn");
  }
  /** Sends everything that was set. */
  send() {
    if (!this.open) return;
    if (this.state.amount) void this.#pour();
    else this.note(this.lesson.words.empty);
  }
  /** The player came to a place, so there is no need to say where they are. */
  arrive() {
    if (this.state.note) this.note(null);
  }
  protected note(note: string | null) {
    this.set({ note } as Partial<Both<K>>);
  }
  protected cue(cue: Cue) {
    this.#o.onCue(cue);
  }
  steer(x: number, y: number) {
    if (this.open && !this.state.aiming) this.scene?.steer(x, y);
  }
  hint() {
    if (this.open && !this.state.test)
      this.set({ hint: Math.min(2, this.state.hint + 1), note: null } as Partial<Both<K>>);
  }

  async #do(spot: K["spot"]) {
    if (spot === "aim") return this.set({ aiming: true, note: null } as Partial<Both<K>>);
    const move = spot as Exclude<K["spot"], "aim">;
    const round = this.#round;
    this.set({ busy: true, note: null } as Partial<Both<K>>);
    await this.scene?.perform(move);
    if (round !== this.#round) return;
    this.set({ busy: false, ...this.moved(move) } as Partial<Both<K>>);
    this.#o.onCue("count");
  }

  async #pour() {
    const { item, test, course, hint, amount } = this.state;
    const { lesson } = this;
    const round = this.#round;
    if (test) return this.#keep();
    const quick = !lesson.tried(this.state);
    this.set({ busy: true, pouring: true, aiming: false, note: null } as Partial<Both<K>>);
    this.scene?.quiet(false);
    const poured = lesson.pour(item, amount, this.help);
    await this.scene?.pour(poured);
    if (round !== this.#round) return;
    this.#o.onCue(poured.miss ? "miss" : "right");
    if (poured.miss) {
      this.set({ busy: false, pouring: false, poured, phase: "missed", course: missed(course) } as Partial<
        Both<K>
      >);
      return;
    }
    const after = lesson.solved(course, { alone: !hint, quick });
    this.set({ busy: false, pouring: false, poured, phase: "right", after } as Partial<Both<K>>);
    void this.scene?.celebrate();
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
    if (done.index < test.items.length)
      return this.set({
        ...this.#clean,
        busy: false,
        note: null,
        test: done,
        item: test.items[done.index] as K["item"],
        id: this.state.id + 1,
      } as Partial<Both<K>>);
    await this.#review(done, round);
  }
  /** All of them are poured, one after another. */
  async #review(test: NonNullable<Both<K>["test"]>, round: number) {
    const durationMs = Date.now() - this.#started;
    this.#o.onFinish({ correct: goodOf(this.lesson, test), total: test.items.length, durationMs });
    this.scene?.quiet(false);
    for (const [index, item] of test.items.entries()) {
      this.set({
        ...this.#clean,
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
    this.#round++;
    this.set({ screen: "over", busy: false, test } as Partial<Both<K>>);
    void this.scene?.celebrate();
  }
  /** Straight to the end, without seeing all of them. */
  skip() {
    const { phase, test } = this.state;
    if (phase === "review" && test) this.#over(test);
  }

  /** On from what was just told. */
  goOn() {
    const { phase, course, after, item, together: t } = this.state;
    if (phase === "right") {
      if (after === "over" || !after) this.#over(null);
      else this.#task(after);
    } else if (phase === "missed" && needsHelp(course)) {
      const { area, together } = this.lesson;
      const like = this.#o.items.find((i) => i.use === course.stage && i !== item && area(i) < 40) ?? item;
      this.set({ phase: "together", together: together(like), poured: null } as Partial<Both<K>>);
    } else if (phase === "missed") this.#again(course);
    else if (phase === "together" && t) this.#again(helped(course));
  }
  /** The same task again. What was set stays, so one can add what is missing. */
  #again(course: Course<K["stage"]>) {
    this.set({ phase: "ask", poured: null, together: null, course } as Partial<Both<K>>);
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
    this.scene?.quiet(true);
  }
  /** An answer while solving together. */
  tell(answer: number) {
    const { together: t } = this.state;
    if (t) this.set({ together: tell(t, answer) } as Partial<Both<K>>);
  }
  #wait(seconds: number) {
    return (this.#o.wait ?? wait)(seconds);
  }
}
const clean = {
  amount: 0,
  aiming: false,
  hint: 0,
  poured: null,
  pouring: false,
  together: null,
  after: null,
};
const goodOf = <K extends Kind>({ area }: Lesson<K>, t: NonNullable<Both<K>["test"]>) =>
  t.items.filter((item, i) => area(item) === t.sent[i]).length;

/** What the player reads about the task. The view only has to draw it. */
export interface TaskView {
  title: string;
  /** The ground in words. */
  heard: string;
  text?: string;
  told: "right" | "missed" | null;
  /** Where going on leads, once something was told. */
  next: "again" | "together" | "floor" | "stage" | "summary" | null;
  /** How far one is: a stage after a stage in practice, a task after a task in a test. */
  done: number;
  total: number;
  hints: number | null;
  /** How to play now, for whoever wants it on the screen: before a circle, in one, and while the number is set. */
  howTo: Words<Kind>["howTo"] | null;
  test: boolean;
}
export function viewOf<K extends Kind>(s: StateOf<K>, { words: w, stages }: Lesson<K>): TaskView | null {
  if (s.screen !== "play") return null;
  const { course, item, test, poured } = s as Both<K>;
  const base = {
    heard: w.described(item),
    done: test ? test.index : stages.indexOf(course.stage),
    total: test ? test.items.length : stages.length,
    hints: !test && s.phase === "ask" ? s.hint : null,
    howTo: s.phase === "ask" && !s.flat ? w.howTo : null,
    test: !!test,
    told: null,
    next: null,
  };
  if (s.phase === "review")
    return {
      ...base,
      title: poured ? (poured.miss ? w.told(item, poured) : w.right(item, "test")) : w.showing,
      told: poured ? (poured.miss ? "missed" : "right") : null,
      next: "summary",
    };
  if (s.phase === "right") {
    const { after } = s as Both<K>;
    const stage = after && after !== "over" && after.stage !== course.stage ? after.stage : null;
    return {
      ...base,
      title: w.right(item, course.stage),
      text: stage ? `השלב הבא: ${w.stageName[stage as K["stage"]]}` : undefined,
      told: "right",
      next: after === "over" ? "summary" : stage ? "stage" : "floor",
    };
  }
  if (s.phase === "missed" && poured?.miss)
    return {
      ...base,
      title: w.missTitle,
      text: w.told(item, poured),
      told: "missed",
      next: needsHelp(course) ? "together" : "again",
    };
  return { ...base, title: w.question, text: textOf(s, w) };
}
/** Under the question: a hint, what was just done or asked for, or what there is to do here. */
function textOf<K extends Kind>(s: StateOf<K>, w: Words<K>): string | undefined {
  const { note, test, hint, item, course } = s as Both<K>;
  if (note || test) return note ?? undefined;
  if (hint) return w.hints(item, course.stage)[hint - 1];
  return w.done(item, s) ?? w.rule[course.stage as K["stage"]];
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
  const learned = good >= LEARNED;
  return {
    title: `${good} מתוך ${test.items.length} במבחן`,
    text: learned ? w.over.learned : w.over.more,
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
