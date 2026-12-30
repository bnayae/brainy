import type { GameResult } from "@brainy/game-sdk";
import {
  type Course,
  enter,
  type Help,
  helped,
  helpOf,
  LEARNED,
  missed,
  needsHelp,
  noHelp,
  pick,
  pickTest,
  type Stage,
  type Subject,
  solved,
  stages,
} from "./course";
import { area, type Cell, cells, cellsOf, type Floor, isOn, parts, type Split } from "./floor";
import type { Item } from "./item";
import { type Pour, pour } from "./miss";
import { type Together, tell, together } from "./together";
import {
  counted,
  described,
  divided,
  empty,
  first,
  hints,
  kept,
  lined,
  missTitle,
  question,
  right,
  rule,
  seek,
  showing,
  stageName,
  told,
} from "./words";

/**
 * The places where one can do something. aim: set how much light, and send it. line: a line of light over one more row.
 * split: a line that divides the floor.
 */
export type Spot = "aim" | "line" | "split";
/** What the player should hear or feel. How it sounds is up to the view. */
export type Cue = "right" | "miss" | "saved" | "count" | "turn";
/** The most that can be set. */
export const MOST = 99;

/** What is on the floor now. The scene draws it as it likes: a yard, a stage or a field. */
export interface Ground {
  /** Another number is another floor. */
  id: number;
  floor: Floor;
  help: Help;
  /** The tiles that were counted by walking or by a line of light, and the ones that a hint points at. */
  counted: Cell[];
  shown: Cell[];
  split: Split | null;
  poured: Pour | null;
  /** How much light is set, and whether it is being set now. How that looks is up to whoever plays. */
  amount: number;
  aiming: boolean;
  spots: Spot[];
}
/**
 * The place where the game happens, as the game knows it. The view brings one. Nothing here says how it looks, how big
 * it is or where things are.
 */
export interface Scene {
  /** Shows the ground as it is now. A new id is a new floor, and the player is brought to it. */
  show(ground: Ground): void;
  /** Time to think, or time for action. */
  quiet(on: boolean): void;
  /** Goes to stand at one of the places. This does nothing else. */
  approach(spot: Spot): void;
  /** The place where the player stands now. */
  readonly at: Spot | null;
  /** Shows where the places are. */
  beckon(): void;
  /** A line of light over the next row, or one that divides the floor. It ends when it is drawn, and only then the ground changes. */
  perform(move: "line" | "split"): Promise<void>;
  /** The player sends the light, and it fills tile after tile. It ends when all of it is on the ground. */
  pour(poured: Pour): Promise<void>;
  /** The floor comes to life. */
  celebrate(): Promise<void>;
  /** x to the right, y forward, each from -1 to 1. */
  steer(x: number, y: number): void;
}

export interface State {
  screen: "play" | "over";
  /** ask: thinking and loading. right and missed: it was poured. together: one like it is solved together. review: the end of a test. */
  phase: "ask" | "right" | "missed" | "together" | "review";
  course: Course;
  /** In a test: its subject, its floors and what was sent to each. */
  test: { subject: Subject; items: Item[]; sent: number[]; index: number } | null;
  item: Item;
  id: number;
  /** How much light is set now. */
  amount: number;
  /** It is being set, so nobody runs meanwhile. */
  aiming: boolean;
  counted: Cell[];
  lines: number;
  split: Split | null;
  hint: number;
  poured: Pour | null;
  together: Together | null;
  /** The next stage, when this floor was the last one here. */
  after: Course | "over" | null;
  busy: boolean;
  menu: boolean;
  /** This device has no scene, so the floor is drawn on paper. */
  flat: boolean;
  /** A word about something that couldn't be done. */
  note: string | null;
  /** Nothing was poured on this device yet, so it is also told how to play. */
  fresh: boolean;
}

export interface SessionOptions {
  items: Item[];
  flat: boolean;
  fresh?: boolean;
  /** The first floor ever on this device was poured. */
  onStarted?(): void;
  onCue(cue: Cue): void;
  /** Only a test is a score. Practice is for trying. */
  onFinish(result: GameResult): void;
  /** Without it the game is the first screen, and there is nowhere to go back to. */
  onLeave?(): void;
  random?(): number;
  /** Waits this many seconds. */
  wait?(seconds: number): Promise<void>;
}
const KEPT_SECONDS = 0.9;
const REVIEW_SECONDS = 1.6;
const wait = (seconds: number) => new Promise<void>((done) => setTimeout(done, seconds * 1000));

/** The whole game without a screen: what happens, what is allowed, and what the player is told. */
export class Session {
  state: State;
  #o: SessionOptions;
  #scene: Scene | null = null;
  #used = new Set<string>();
  #started = 0;
  /** Counts the rounds, so that what was started in an old one doesn't go on in a new one. */
  #round = 0;
  #listeners = new Set<() => void>();

  constructor(options: SessionOptions) {
    this.#o = options;
    const course = enter("count");
    this.state = {
      screen: "play",
      phase: "ask",
      course,
      test: null,
      item: pick(options.items, course.stage, this.#used, options.random, true),
      id: 1,
      ...clean,
      busy: false,
      menu: false,
      flat: options.flat,
      note: null,
      fresh: !!options.fresh,
    };
  }
  readonly subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  };
  #set(change: Partial<State>) {
    this.state = { ...this.state, ...change };
    if (!this.open) this.#scene?.steer(0, 0);
    this.#scene?.show(this.ground);
    for (const l of this.#listeners) l();
  }

  // ---- What can be done now

  /** Whether the player can do something now. */
  get open(): boolean {
    const { screen, phase, busy, menu, flat } = this.state;
    return screen === "play" && phase === "ask" && !busy && !menu && (flat || !!this.#scene);
  }
  get help(): Help {
    return this.state.test ? noHelp : helpOf(this.state.course);
  }
  get spots(): Spot[] {
    const { line, split } = this.help;
    return ["aim", ...(line ? ["line" as const] : []), ...(split ? ["split" as const] : [])];
  }
  get ground(): Ground {
    const { id, item, counted, lines, split, poured, hint, phase, amount, aiming } = this.state;
    const seen = lines ? cells(item).filter(([, y]) => y < lines) : counted;
    return {
      id,
      floor: item,
      help: this.help,
      counted: poured ? [] : seen,
      shown: hint && phase === "ask" ? this.#pointed() : [],
      split,
      poured,
      amount,
      aiming,
      spots: this.spots,
    };
  }
  /** What a hint lights up. */
  #pointed(): Cell[] {
    const { item, counted, course, split, hint } = this.state;
    const all = cells(item);
    if (course.stage === "count") return all.filter((c) => !counted.some((d) => same(c, d)));
    if (course.stage === "rows") return all.filter(([, y]) => y === 0);
    if (course.stage === "lengths") return all.filter(([x, y]) => !x || !y);
    return cellsOf(
      (parts(item, split ?? "across") as NonNullable<ReturnType<typeof parts>>)[hint === 1 ? 0 : 1],
    );
  }

  // ---- Between the screens

  practice(stage: Stage) {
    this.#round++;
    this.#set({ screen: "play", menu: false, test: null });
    this.#floor(enter(stage));
  }
  examine(subject: Subject) {
    this.#round++;
    this.#started = Date.now();
    const items = pickTest(this.#o.items, subject, this.#used, this.#o.random);
    this.#set({
      ...clean,
      screen: "play",
      phase: "ask",
      menu: false,
      busy: false,
      note: null,
      test: { subject, items, sent: [], index: 0 },
      item: items[0] as Item,
      id: this.state.id + 1,
    });
    this.#scene?.quiet(true);
  }
  toggleMenu() {
    this.#set({ menu: !this.state.menu });
  }
  /** Something lies over the game, and going back closes it. */
  get deep(): boolean {
    return this.state.menu || this.state.aiming;
  }
  back() {
    if (this.state.menu) this.#set({ menu: false });
    else if (this.state.aiming) this.#set({ aiming: false, note: null });
    else this.#o.onLeave?.();
  }

  // ---- The scene

  /** The scene is there, or went away. */
  attach(scene: Scene | null) {
    this.#scene = scene;
    this.#set({});
    scene?.quiet(true);
  }
  /** This device can't show the scene. */
  goFlat() {
    this.#set({ flat: true });
  }

  // ---- Playing

  /** A place was pressed: the player goes there. On paper there is no way to go, so it is done at once. */
  press(spot: Spot) {
    if (!this.open || !this.spots.includes(spot)) return;
    if (this.state.aiming) this.#set({ aiming: false });
    if (this.state.flat) void this.#do(spot);
    else this.#scene?.approach(spot);
  }
  /** Whether the action would do something now. */
  get ready(): boolean {
    return this.open && (this.state.aiming ? this.state.amount > 0 : !!this.#scene?.at);
  }
  /** The action button. */
  act() {
    if (!this.open || !this.#scene) return;
    const { at } = this.#scene;
    if (this.state.aiming) this.send();
    else if (at) void this.#do(at);
    else {
      this.#set({ note: seek });
      this.#scene.beckon();
    }
  }
  /** More light or less. */
  turn(by: number) {
    const { aiming, amount, flat } = this.state;
    if (!this.open || !(aiming || flat)) return;
    const next = Math.min(MOST, Math.max(0, amount + by));
    if (next === amount) return;
    this.#set({ amount: next, note: null });
    this.#o.onCue("turn");
  }
  /** Sends everything that was set. */
  send() {
    if (!this.open) return;
    if (this.state.amount) void this.#pour();
    else this.#set({ note: empty });
  }
  /** The player came to a place, so there is no need to say where they are. */
  arrive() {
    if (this.state.note) this.#set({ note: null });
  }
  /** The player walks over a tile. */
  step(x: number, y: number) {
    const { item, counted } = this.state;
    if (
      !this.open ||
      this.state.aiming ||
      !this.help.step ||
      !isOn(item, x, y) ||
      counted.some((c) => same(c, [x, y]))
    )
      return;
    this.#set({ counted: [...counted, [x, y]], note: null });
    this.#o.onCue("count");
  }
  steer(x: number, y: number) {
    if (this.open && !this.state.aiming) this.#scene?.steer(x, y);
  }
  hint() {
    if (this.open && !this.state.test) this.#set({ hint: Math.min(2, this.state.hint + 1), note: null });
  }

  async #do(spot: Spot) {
    if (spot === "aim") return this.#set({ aiming: true, note: null });
    const { lines, split, item } = this.state;
    const round = this.#round;
    this.#set({ busy: true, note: null });
    await this.#scene?.perform(spot);
    if (round !== this.#round) return;
    this.#set({
      busy: false,
      ...(spot === "line"
        ? { lines: lines === item.h ? 1 : lines + 1 }
        : { split: split === "across" ? "down" : "across" }),
    });
    this.#o.onCue("count");
  }

  async #pour() {
    const { item, test, fresh, course, hint, counted, lines, amount } = this.state;
    const round = this.#round;
    if (fresh) this.#o.onStarted?.();
    if (test) return this.#keep();
    this.#set({ busy: true, aiming: false, note: null, fresh: false });
    this.#scene?.quiet(false);
    const poured = pour(item, amount, this.help.lengths);
    await this.#scene?.pour(poured);
    if (round !== this.#round) return;
    this.#o.onCue(poured.miss ? "miss" : "right");
    if (poured.miss) {
      this.#set({ busy: false, poured, phase: "missed", course: missed(course) });
      return;
    }
    const quick = !counted.length && !lines;
    this.#set({ busy: false, poured, phase: "right", after: solved(course, { alone: !hint, quick }) });
    void this.#scene?.celebrate();
  }

  /** In a test nothing is told until its end. */
  async #keep() {
    const { test } = this.state;
    if (!test) return;
    const round = this.#round;
    this.#set({ busy: true, aiming: false, note: kept, fresh: false });
    this.#o.onCue("saved");
    await this.#wait(KEPT_SECONDS);
    if (round !== this.#round) return;
    const done = { ...test, sent: [...test.sent, this.state.amount], index: test.index + 1 };
    if (done.index < test.items.length)
      return this.#set({
        ...clean,
        busy: false,
        note: null,
        test: done,
        item: test.items[done.index] as Item,
        id: this.state.id + 1,
      });
    await this.#review(done, round);
  }
  /** All of them are poured, one after another. */
  async #review(test: NonNullable<State["test"]>, round: number) {
    const durationMs = Date.now() - this.#started;
    this.#o.onFinish({ correct: goodOf(test), total: test.items.length, durationMs });
    this.#scene?.quiet(false);
    for (const [index, item] of test.items.entries()) {
      this.#set({
        ...clean,
        phase: "review",
        busy: true,
        note: null,
        test: { ...test, index },
        item,
        id: this.state.id + 1,
      });
      await this.#wait(REVIEW_SECONDS / 2);
      if (round !== this.#round) return;
      const poured = pour(item, test.sent[index] as number);
      await this.#scene?.pour(poured);
      if (round !== this.#round) return;
      this.#o.onCue(poured.miss ? "miss" : "right");
      this.#set({ poured });
      await this.#wait(REVIEW_SECONDS);
      if (round !== this.#round) return;
    }
    this.#over(test);
  }
  #over(test: State["test"]) {
    this.#round++;
    this.#set({ screen: "over", busy: false, test });
    void this.#scene?.celebrate();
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
      else this.#floor(after);
    } else if (phase === "missed" && needsHelp(course)) {
      const like = this.#o.items.find((i) => i.use === course.stage && i !== item && area(i) < 40) ?? item;
      this.#set({ phase: "together", together: together(like), poured: null });
    } else if (phase === "missed") this.#again(course);
    else if (phase === "together" && t) this.#again(helped(course));
  }
  /** The same floor again. What was set stays, so one can add what is missing. */
  #again(course: Course) {
    this.#set({ phase: "ask", poured: null, together: null, course });
    this.#scene?.quiet(true);
  }
  #floor(course: Course) {
    this.#set({
      ...clean,
      phase: "ask",
      busy: false,
      note: null,
      course,
      item: pick(this.#o.items, course.stage, this.#used, this.#o.random, !course.solved),
      id: this.state.id + 1,
    });
    this.#scene?.quiet(true);
  }
  /** An answer while solving together. */
  tell(answer: number) {
    const { together: t } = this.state;
    if (t) this.#set({ together: tell(t, answer) });
  }
  #wait(seconds: number) {
    return (this.#o.wait ?? wait)(seconds);
  }
}
/** A floor that nothing was done on. */
const clean = {
  amount: 0,
  aiming: false,
  counted: [],
  lines: 0,
  split: null,
  hint: 0,
  poured: null,
  together: null,
  after: null,
} satisfies Partial<State>;
const same = (a: Cell, b: Cell) => a[0] === b[0] && a[1] === b[1];
const goodOf = (t: NonNullable<State["test"]>) =>
  t.items.filter((item, i) => area(item) === t.sent[i]).length;

/** What the player reads about the floor. The view only has to draw it. */
export interface TaskView {
  title: string;
  /** The floor in words. */
  heard: string;
  text?: string;
  told: "right" | "missed" | null;
  /** Where going on leads, once something was told. */
  next: "again" | "together" | "floor" | "stage" | "summary" | null;
  /** How far one is: a stage after a stage in practice, a floor after a floor in a test. */
  done: number;
  total: number;
  hints: number | null;
  /** The first time it is also told how to play: before a circle, in one, and while the light is set. */
  first: typeof first | null;
  test: boolean;
}
export function taskView({ state: s }: Pick<Session, "state">): TaskView | null {
  if (s.screen !== "play") return null;
  const { course, item, test, poured } = s;
  const base = {
    heard: described(item),
    done: test ? test.index : stages.indexOf(course.stage),
    total: test ? test.items.length : stages.length,
    hints: !test && s.phase === "ask" ? s.hint : null,
    // Until there is something more important to say in its place.
    first: s.fresh && s.phase === "ask" && !s.flat && !saidOf(s) ? first : null,
    test: !!test,
    told: null,
    next: null,
  };
  if (s.phase === "review")
    return {
      ...base,
      title: poured ? (poured.miss ? told(poured.miss) : right(item, "test")) : showing,
      told: poured ? (poured.miss ? "missed" : "right") : null,
      next: "summary",
    };
  if (s.phase === "right") {
    const { after } = s;
    const stage = after && after !== "over" && after.stage !== course.stage ? after.stage : null;
    return {
      ...base,
      title: right(item, course.stage),
      text: stage ? `השלב הבא: ${stageName[stage]}` : undefined,
      told: "right",
      next: after === "over" ? "summary" : stage ? "stage" : "floor",
    };
  }
  if (s.phase === "missed" && poured?.miss)
    return {
      ...base,
      title: missTitle,
      text: told(poured.miss),
      told: "missed",
      next: needsHelp(course) ? "together" : "again",
    };
  return { ...base, title: question, text: textOf(s) };
}
/** Under the question: a hint, what was counted, or what there is to do here. */
function textOf(s: State): string | undefined {
  return saidOf(s) ?? (s.test ? undefined : rule[s.course.stage]);
}
/** What the player just did or asked for, in words. */
function saidOf({ test, hint, course, item, lines, counted: seen, split, note }: State): string | undefined {
  if (note || test) return note ?? undefined;
  if (hint) return hints[course.stage](item)[hint - 1];
  if (lines) return lined(lines, item.w);
  if (seen.length) return counted(seen.length);
  if (split) return divided(item, split);
  return undefined;
}

/** What is told at the end. */
export interface Summary {
  title: string;
  text: string;
  /** Only after a test: every floor, what was sent to it and what it needs. */
  answers: { floor: Floor; right: boolean; sent: number; area: number; how: string }[];
  learned: boolean;
  subject: Subject;
}
export function summaryOf({ test, course }: Pick<State, "test" | "course">): Summary {
  if (!test)
    return {
      title: "כל הרחבות מוארות",
      text: "עברתם מספירה של אריחים עד רחבה עם פינה חסרה. אפשר לנסות מבחן: חמש רחבות חדשות, בלי עזרה.",
      answers: [],
      learned: false,
      subject: course.stage === "corner" ? "corner" : "rect",
    };
  const good = goodOf(test);
  const learned = good >= LEARNED;
  return {
    title: `${good} מתוך ${test.items.length} במבחן`,
    text: learned ? "הנושא נלמד: אתם יודעים לחשב שטח בלי לספור." : "עוד קצת אימון, ואז מבחן חדש.",
    answers: test.items.map((floor, i) => ({
      floor,
      right: area(floor) === test.sent[i],
      sent: test.sent[i] as number,
      area: area(floor),
      how: right(floor, "test").replace("בול! ", ""),
    })),
    learned,
    subject: test.subject,
  };
}
