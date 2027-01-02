import { type GameResult, type Keep, Lately } from "@brainy/game-sdk";
import { answerOf, type Item, item, nameOf, type Shape } from "./item";
import { roofs, type Stood, stoodIn } from "./lesson";
import { trianglesOf } from "./made";
import {
  cameTo,
  choose,
  correct,
  goOn,
  LEARNED,
  moveOn,
  namesIn,
  newRound,
  PER_ROUND,
  type Round,
  type Stage,
  taskOf,
} from "./round";
import { biggest, onFloor, stoodTogether, type Together, tell, together, wordsOf } from "./together";
import { type Angles, type Kind, kindOf } from "./triangle";
import { against, hints, howTo, kindName, marked, question, rule, seek, side, thingName } from "./words";

/**
 * do: run to a circle and act, or run up to a triangle and touch it. watch: choose, and it is done for you.
 * solve: the same tasks on paper. Nobody chooses it: it is only for a device that can't show the scene.
 */
export type How = "do" | "watch" | "solve";
export type Act = "send" | "touch";
export type Mark = "right" | "wrong" | null;
/** What the player should hear or feel. How it sounds is up to the view. */
export type Cue = "right" | "miss" | "saved";

/** The kind, written below the one that was mistaken for another. */
const below: Record<Kind, string> = { right: "ישר זווית", obtuse: "קהה זווית", acute: "חד זוויות" };

/**
 * The place where the three triangles stand, as the game knows it. The view brings one: the street in 3D now,
 * and anything else later. Nothing here says how it looks, how big it is or where things are.
 */
export interface Scene {
  /** Puts up three triangles, of a task or of an explanation, and brings the player to them. */
  show(things: Stood, marks: Mark[]): void;
  /** Words on the ground, one below each circle: then the circles are what one chooses from. An empty one has no circle. */
  floor(words: Floor | null): void;
  mark(index: number, mark: Mark): void;
  /** Time to think, or time for action. */
  quiet(on: boolean): void;
  /** Goes to stand in the circle of one. This isn't an answer. */
  approach(index: number): void;
  /** The one whose circle the player stands in now, or -1. */
  readonly chosen: number;
  /** The one that an action belongs to: also when the player left its circle just now. */
  readonly within: number;
  /** Comes along to the one that is explained and looks at it from closer. Null: at all of them again. */
  explain(index: number | null): Promise<void>;
  /** Shows where the circles are. */
  beckon(): void;
  /** Something was found, so the circles aren't needed until the next question. */
  settle(settled: boolean): void;
  /** Does the answer, and ends when it has reached the triangle. Without an act, the scene picks one. */
  perform(index: number, act?: Act): Promise<void>;
  /** x to the right, y forward, each from -1 to 1. */
  steer(x: number, y: number): void;
  cheer(): void;
}

/** What the circles on the ground stand for, and the one that is suggested. */
export interface Floor {
  words: readonly (string | null)[];
  next?: number;
}

export interface State {
  screen: "learn" | "play" | "over";
  round: Round;
  how: How;
  /** The settings are open over the game. */
  menu: boolean;
  /** This device has no scene, so everything is solved on paper. */
  flat: boolean;
  /** An answer is on its way. */
  busy: boolean;
  /** How many hints were asked for in this task. */
  hint: number;
  /** The action was tried outside of the circles, so it is told where to go. */
  lost: boolean;
  /** An answer of a test was just taken. */
  saved: boolean;
  together: Together | null;
  /** The step of how it is done, and at the end of a test the answer that is looked at: 0 is where one goes on from. */
  page: number;
}

export interface SessionOptions {
  how: How;
  flat: boolean;
  onHow(how: How): void;
  onCue(cue: Cue): void;
  /** Only a test is a score. Practice is for trying. */
  onFinish(result: GameResult): void;
  /** Without it the game is the first screen, and there is nowhere to go back to. */
  onLeave?(): void;
  /** What `saved` was the last time, perhaps long ago. What doesn't fit any more is left out. */
  saved?: unknown;
  /** What is remembered on the device, so that the next visit brings other triangles. */
  keep?: Keep;
  random?(): number;
  /** Waits this many seconds. */
  wait?(seconds: number): Promise<void>;
}
/** How long "saved" stays before the next task of a test. */
const SAVED_SECONDS = 0.9;
/** So many triangles are remembered: those of the last two rounds. */
const LATELY = 30;

/** The whole game without a screen: what happens, what is allowed, and what the player is told. */
export class Session {
  state: State;
  #o: SessionOptions;
  #scene: Scene | null = null;
  /** The triangles that were there. Those of a round that was left untouched are still new. */
  readonly #lately: Lately;
  /** The round whose triangles are remembered already. */
  #known: readonly Item[] | null = null;
  #started = 0;
  #listeners = new Set<() => void>();

  constructor(options: SessionOptions) {
    this.#o = options;
    this.#lately = new Lately(options.keep, LATELY);
    this.state = {
      // One lands right in the game, and nothing has to be chosen before it.
      screen: "play",
      round: fitting(options.saved) ?? newRound("practice", this.#lately, options.random),
      how: options.how,
      menu: false,
      flat: options.flat,
      busy: false,
      hint: 0,
      lost: false,
      saved: false,
      together: null,
      page: 0,
    };
  }
  readonly subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  };
  #set(change: Partial<State>) {
    this.state = { ...this.state, ...change };
    if (!this.walks) this.#hold();
    for (const l of this.#listeners) l();
  }

  // ---- What can be done now

  /** How it is really played: on paper when there is nothing else. */
  get how(): How {
    return this.state.flat ? "solve" : this.state.how;
  }
  /**
   * Whether the player can walk now, also while something is told: nobody is ever stuck. Only for the moment of an answer
   * the feet stand, and what covers the whole street hides the stick.
   */
  get walks(): boolean {
    const { menu, busy } = this.state;
    return this.how === "do" && !!this.#scene && !menu && !busy;
  }
  /** Whether an answer can be given now. */
  get open(): boolean {
    const { screen, round, busy, menu } = this.state;
    if (busy || menu) return false;
    if (this.how === "solve") return screen === "play" && round.phase === "ask";
    return !!this.#scene && (this.#asks || !!floorOf(this.state));
  }
  /** One of the triangles is the answer now. */
  get #asks(): boolean {
    const { screen, round, together: t } = this.state;
    return (
      screen === "play" && (round.phase === "ask" || (round.phase === "together" && t?.step === "where"))
    );
  }

  /**
   * What to keep for another day: null when nothing waits, and undefined when what was kept before still holds. A test is
   * done in one go, so it isn't kept.
   */
  get saved(): Saved | null | undefined {
    const { round, screen } = this.state;
    if (round.stage === "test") return screen === "over" ? null : undefined;
    const { items, index, answers, misses, phase } = round.phase === "ask" ? round : moveOn(round);
    if (phase === "over" || (!index && !answers.length)) return null;
    return { items, index, answers, misses };
  }

  // ---- Between the screens

  learn() {
    this.#set({ screen: "learn", menu: false, page: 0 });
    this.#show();
  }
  begin(stage: Stage) {
    this.#started = Date.now();
    this.#set({
      screen: "play",
      menu: false,
      round: newRound(stage, this.#lately, this.#o.random),
      busy: false,
      saved: false,
      together: null,
      page: 0,
    });
    this.#show();
  }
  /** A step on or back in what is explained, or in the answers of a test. After the last one it is the player's turn. */
  turn(by: 1 | -1) {
    const { screen, page, round } = this.state;
    const to = page + by;
    if (to < 0) return;
    if (screen === "learn" && to >= roofs.length) {
      if (round.phase === "over") this.begin("practice");
      else this.back();
      return;
    }
    this.#set({ page: screen === "over" && to > round.items.length ? 0 : to });
    this.#show();
  }
  /** Closes what is explained. The task waits as it was. */
  close() {
    if (this.state.round.phase === "together") this.goOn();
    else if (this.state.screen === "over") {
      this.#set({ page: 0 });
      this.#show();
    } else this.back();
  }
  /** Something lies over the game, and going back closes it. */
  get deep(): boolean {
    return this.state.menu || this.state.screen === "learn";
  }
  /** One step back. The round waits where it was. */
  back() {
    if (this.state.menu) this.#set({ menu: false });
    else if (this.state.screen === "learn") {
      this.#set({ screen: this.state.round.phase === "over" ? "over" : "play", page: 0 });
      this.#show();
    } else this.#o.onLeave?.();
  }
  toggleMenu() {
    this.#set({ menu: !this.state.menu });
  }
  setHow(how: How) {
    this.#set({ how, menu: false });
    this.#o.onHow(how);
  }

  // ---- The scene

  /** The scene is there, or went away. */
  attach(scene: Scene | null) {
    this.#scene = scene;
    this.#show(true);
  }
  /** This device can't show the scene. */
  goFlat() {
    this.#set({ flat: true });
  }
  /** What stands in the street now. The same things aren't put up again, only marked. */
  #stood = "";
  #told = "";
  #show(anew = false) {
    const scene = this.#scene;
    if (anew) this.#stood = this.#told = "";
    if (!scene) return;
    const { screen, round, together: t } = this.state;
    const [things, marks] = standing(this.state);
    const key = JSON.stringify(things);
    if (key !== this.#stood) scene.show(things, marks);
    else
      marks.forEach((m, i) => {
        scene.mark(i, m);
      });
    this.#stood = key;
    const floor = floorOf(this.state);
    scene.floor(floor);
    scene.settle(!floor && !this.#asks && !(screen === "play" && round.phase === "shown"));
    scene.quiet(this.#asks);
    const about = aboutOf(this.state);
    const told = `${key} ${about}`;
    if (told === this.#told) return;
    this.#told = told;
    void scene.explain(about).then(() => {
      if (t?.step === "done" && this.state.together === t) scene.cheer();
    });
  }

  // ---- Playing

  /** A triangle or its circle was pressed: an answer, except where the player answers by doing. */
  press(index: number) {
    if (!this.#free(index)) return;
    if (this.how === "do") this.#scene?.approach(index);
    else this.#pick(index);
  }
  /** One was chosen: a triangle, or what the circle in front of it stands for. */
  #pick(index: number, act?: Act) {
    const { screen, together: t } = this.state;
    if (screen === "over") {
      if (index === 1) this.turn(1);
      else this.begin(index ? "test" : "practice");
    } else if (t?.step === "where") void this.#point(t, index, act);
    else if (t) this.tell((onFloor[index] as (typeof onFloor)[number])[0]);
    else void this.#answer(index, act);
  }
  /** While solving together: the energy goes to the one whose marked corner is the largest. */
  async #point(t: Together, index: number, act?: Act) {
    this.#hold();
    this.#set({ busy: true, lost: false });
    await this.#scene?.perform(index, act);
    if (this.state.together !== t) return;
    this.#set({ busy: false });
    this.#o.onCue(index === biggest(t) ? "right" : "miss");
    this.tell(index === biggest(t) ? t.angles.indexOf(Math.max(...t.angles)) : -1);
  }
  /** Whether the action would answer now: the player stands in the circle of a triangle that is still open. */
  get ready(): boolean {
    return this.how === "do" && !!this.#scene && this.#free(this.#scene.chosen);
  }
  /** The player came into a circle, so there is no need to say where they are. After a miss it is another try. */
  enter() {
    this.#retry();
    if (this.state.lost) this.#set({ lost: false });
  }
  #retry() {
    if (this.state.round.phase === "shown" && this.#strolled) this.moveOn();
  }
  /** The action button. */
  act() {
    if (this.how !== "do" || !this.#scene || !this.open) return;
    const { within } = this.#scene;
    if (this.#free(within)) this.#pick(within, "send");
    else {
      this.#set({ lost: true });
      this.#scene.beckon();
    }
  }
  /** The player walked on to another part of the street. When something can be asked there, it is asked now. */
  cameTo(stand: Item["stand"]) {
    const { screen, round, busy, menu, hint } = this.state;
    // Whoever asked for help is in the middle of it, and finds it where it was.
    if (screen !== "play" || busy || menu || hint) return;
    const other = cameTo(round, stand);
    if (other !== round) this.#change(other);
  }
  /** The player ran up to a triangle and touched it. */
  touch(index: number) {
    this.#retry();
    if (this.how === "do" && this.#asks && this.#free(index)) this.#pick(index, "touch");
  }
  steer(x: number, y: number) {
    this.#pushed = !!(x || y);
    if (!this.#pushed) this.#held = false;
    if (!this.walks || this.#held) return;
    if (this.#pushed) this.#strolled = true;
    this.#scene?.steer(x, y);
  }
  /** The stick is pushed now. */
  #pushed = false;
  /** It was pushed before something else took over, so it counts again only after it was let go. */
  #held = false;
  /** The player walked since the last answer. */
  #strolled = false;
  #hold() {
    this.#scene?.steer(0, 0);
    this.#held = this.#pushed;
  }
  hint() {
    if (this.open && this.state.round.phase === "ask")
      this.#set({ hint: Math.min(hints.length, this.state.hint + 1), lost: false });
  }
  /** On from what was just told. */
  goOn() {
    this.#change(goOn(this.state.round));
  }
  /**
   * The player went to another place. What was told closes by itself, what was reached stays, and whoever comes back finds
   * the next thing to do.
   */
  moveOn() {
    if (this.state.screen === "learn" && !this.state.menu) this.back();
    if (this.state.screen !== "play") return;
    const round = moveOn(this.state.round);
    if (round !== this.state.round) this.#change(round);
  }
  /** An answer while solving together. */
  tell(answer: number | Kind) {
    const { together: t } = this.state;
    if (!t) return;
    this.#set({ together: tell(t, answer), lost: false });
    this.#show();
  }

  #free(index: number): boolean {
    const { round } = this.state;
    if (!this.open || !(index in taskOf(round).things)) return false;
    const floor = floorOf(this.state);
    if (floor) return !!floor.words[index];
    return round.phase === "together" || !round.misses.includes(index);
  }
  async #answer(index: number, act?: Act) {
    const { round } = this.state;
    this.#strolled = false;
    this.#hold();
    this.#set({ busy: true, lost: false });
    await this.#scene?.perform(index, act);
    // The player may have left in the meantime.
    if (this.state.round !== round) return;
    const after = choose(round, index);
    if (after.phase === "right" || after.phase === "shown") {
      this.#o.onCue(after.phase === "right" ? "right" : "miss");
    } else {
      this.#set({ saved: true });
      this.#o.onCue("saved");
      await (this.#o.wait ?? wait)(SAVED_SECONDS);
      if (this.state.round !== round) return;
    }
    this.#change(after);
  }
  #change(round: Round) {
    const before = this.state.round;
    if (round.answers.length && !this.#known?.includes(round.items[0] as Item)) {
      this.#known = round.items;
      this.#lately.add(...namesIn(round.items));
    }
    this.#set({
      round,
      busy: false,
      saved: false,
      together:
        round.phase === "together" ? together(likeIt(taskOf(round), this.#lately, this.#o.random)) : null,
      hint: before.index === round.index ? this.state.hint : 0,
      lost: false,
      page: 0,
      ...(round.phase === "over" && { screen: "over" as const }),
    });
    this.#show();
    if (round.phase === "over") {
      this.#scene?.cheer();
      if (round.stage === "test")
        this.#o.onFinish({
          correct: correct(round),
          total: round.items.length,
          durationMs: Date.now() - this.#started,
        });
    }
  }
}

/** An answer of a test as it is looked at afterwards: what was chosen, and what was asked for. */
function seenIn(round: Round, page: number) {
  const item = round.items[page - 1] as Item;
  const { first = 0, right = false } = round.answers[page - 1] ?? {};
  return { item, first, right, answer: answerOf(item) };
}
/** What stands in the street now, and how each of them is marked. */
function standing(state: State): [Stood, Mark[]] {
  const { screen, round, page, together: t } = state;
  const none: Mark[] = [null, null, null];
  if (screen === "learn") return [stoodIn(roofs[page] as (typeof roofs)[number]), none];
  if (screen === "over" && page) {
    const { item, first, answer } = seenIn(round, page);
    return [
      { stand: item.stand, things: item.things },
      none.map((_, i) => (i === answer ? "right" : i === first ? "wrong" : null)),
    ];
  }
  if (screen === "play" && t)
    return [stoodTogether(t), none.map((_, i) => (t.step !== "where" && i === biggest(t) ? "right" : null))];
  const { stand, things } = taskOf(round);
  return [{ stand, things }, screen === "over" ? none : marksOf(round)];
}
/** The one that is explained now, if it is about one of them. */
function aboutOf({ screen, round, page, together: t }: State): number | null {
  if (screen === "learn") return roofs[page]?.on ?? null;
  if (screen === "over") return page ? seenIn(round, page).answer : null;
  return t?.step === "done" ? biggest(t) : null;
}
/** What the circles stand for, when they aren't in front of an answer. */
function floorOf({ screen, round, page, together: t }: State): Floor | null {
  if (screen === "play" && t?.step === "compare") return { words: onFloor.map(([, words]) => words) };
  if (screen !== "over" || page) return null;
  if (round.stage === "practice") return { words: ["עוד אימון", null, "למבחן"], next: 2 };
  return {
    words: ["עוד אימון", "מה היה במבחן", "מבחן חדש"],
    next: correct(round) >= LEARNED ? 2 : 1,
  };
}

type Saved = Pick<Round, "items" | "index" | "answers" | "misses">;
/** What was kept, when all of it still fits. */
function fitting(saved: unknown): Round | undefined {
  const { items, index, answers, misses } = (saved ?? {}) as Partial<Saved>;
  const all = item.array().length(PER_ROUND).safeParse(items);
  const count = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0;
  if (!all.success || !count(index) || index >= PER_ROUND) return;
  if (!Array.isArray(answers) || answers.length > PER_ROUND || !answers.every((a) => count(a?.first))) return;
  if (!Array.isArray(misses) || !misses.every((m) => count(m) && m < 3)) return;
  return { stage: "practice", items: all.data, index, answers, misses, phase: "ask", chosen: null };
}
const wait = (seconds: number) => new Promise<void>((done) => setTimeout(done, seconds * 1000));
const marksOf = (r: Round): Mark[] =>
  taskOf(r).things.map((_, i) =>
    r.misses.includes(i) ? "wrong" : r.phase === "right" && r.chosen === i ? "right" : null,
  );
/** Like the one that was asked for, and never the same one. */
function likeIt(task: Item, lately: Lately, random: () => number = Math.random): Angles {
  const own = nameOf((task.things[answerOf(task)] as Shape).angles);
  const others = trianglesOf("practice", task.ask).filter((a) => nameOf(a) !== own);
  return lately.other(others, nameOf, random);
}

/** What the player sees of a task. The view only has to draw it. */
export interface TaskView {
  stand: Item["stand"];
  /** How far the round is. */
  done: number;
  total: number;
  title: string;
  text?: string;
  /** What was just told about the one that was chosen, or null while the question stands. */
  told: "right" | "shown" | null;
  /** Where going on leads, once something was told. */
  next: "again" | "together" | "task" | "summary" | null;
  /** For whoever can't see it: the largest angle of every triangle is marked. */
  marked: string;
  /** How to play now, for whoever wants it on the screen: before a circle, and in one. */
  howTo: { go: Record<"touch" | "keys", string>; act: Record<"touch" | "keys", string> } | null;
  /** The triangle that the corner of a square is laid on, to show its kind. */
  proven: number | null;
  /** Practice only: whether a hint can be asked for, and how many were. */
  hints: number | null;
  /** What the button of help offers now: a hint, the steps of how one tells the kinds apart, or a word about a test. */
  help: { hint: boolean; steps: boolean; alone: boolean; missed: boolean };
  things: { shape: Shape; name: string; mark: Mark; kind?: string; free: boolean }[];
  /** What the circles on the ground stand for, when it isn't what stands behind them. */
  floor: Floor | null;
  /** Something is explained here: which step it is, and what closes it. */
  steps: { step: number; of: number; last: "start" | "back" | "again" | null; close: string } | null;
  /** The end of a test: which answers were right. */
  answers: boolean[] | null;
}
export function taskView({ state, open }: Pick<Session, "state" | "open">): TaskView | null {
  const { round, hint, saved, lost } = state;
  if (!state.flat && state.how !== "solve") {
    const told = explained(state, open);
    if (told) return told;
  }
  if (state.screen !== "play") return null;
  const task = taskOf(round);
  const marks = marksOf(round);
  const chosen = round.chosen === null ? undefined : task.things[round.chosen];
  const told = chosen && (round.phase === "right" || round.phase === "shown") ? round.phase : null;
  const last = round.index + 1 === round.items.length;
  const base = {
    ...plain,
    stand: task.stand,
    done: round.index + (round.phase === "right" ? 1 : 0),
    total: round.items.length,
    marked: marked(task.stand),
    howTo: !told && state.how !== "solve" && !state.flat ? howTo[state.how] : null,
    hints: round.stage === "practice" && !told ? hint : null,
    help: {
      hint: round.stage === "practice" && round.phase === "ask" && hint < hints.length,
      steps: round.stage === "practice" && round.phase !== "together",
      alone: round.stage === "test",
      missed: round.stage === "practice" && round.misses.length > 0,
    },
    things: task.things.map((shape, i) => ({
      shape,
      name: `ה${thingName[task.stand]} ${side[i]}`,
      mark: marks[i] ?? null,
      kind: marks[i] === "wrong" ? below[kindOf(shape.angles)] : undefined,
      free: open && marks[i] !== "wrong",
    })),
  };
  if (told && chosen) {
    const kind = kindOf(chosen.angles);
    return {
      ...base,
      title: `${told === "right" ? "נכון!" : "לא הפעם."} זה משולש ${kindName[kind]}`,
      text: against[kind],
      told,
      next: told === "shown" ? (round.misses.length > 1 ? "together" : "again") : last ? "summary" : "task",
      proven: round.chosen,
    };
  }
  return {
    ...base,
    title: question(task),
    text: saved
      ? "התשובה נשמרה"
      : lost
        ? seek
        : hint
          ? hints[hint - 1]
          : round.stage === "practice"
            ? rule[task.ask]
            : undefined,
    told: null,
    next: null,
    proven: null,
  };
}

const plain = { floor: null, steps: null, answers: null };

/** What is told where nothing is asked for a score: how it is done, solving together, and the end of a round. */
function explained(state: State, open: boolean): TaskView | null {
  const { screen, round, page, lost, together: t } = state;
  if (screen === "play" && !t) return null;
  const [{ stand, things }, marks] = standing(state);
  const floor = floorOf(state);
  const kind = (i: number) => kindName[kindOf((things[i] as Shape).angles)];
  const make = (o: Pick<TaskView, "title"> & Partial<TaskView>, signs: readonly number[] = []): TaskView => ({
    ...plain,
    stand,
    floor,
    done: 0,
    total: round.items.length,
    told: null,
    next: null,
    marked: "",
    howTo: null,
    proven: null,
    hints: null,
    help: { hint: false, steps: false, alone: false, missed: false },
    ...o,
    ...(lost && { text: seek }),
    things: things.map((shape, i) => ({
      shape,
      name: floor ? (floor.words[i] ?? "") : `ה${thingName[stand]} ${side[i]}`,
      mark: marks[i] ?? null,
      kind: signs.includes(i) ? kind(i) : undefined,
      free: open && (!floor || !!floor.words[i]),
    })),
  });
  if (screen === "learn") {
    const s = roofs[page] as (typeof roofs)[number];
    const last = page === roofs.length - 1;
    return make(
      {
        title: s.title,
        text: s.text,
        proven: s.on,
        steps: { step: page, of: roofs.length, last: last ? "start" : null, close: "לדלג" },
      },
      roofs.slice(0, page + 1).map((r) => r.on),
    );
  }
  if (screen === "play" && t) {
    const on = biggest(t);
    const step = { where: 0, compare: 1, done: 2 }[t.step];
    const steps = { step, of: 3, last: t.step === "done" ? ("back" as const) : null, close: "בחזרה למשימה" };
    if (t.step === "where")
      return make({
        title: "איפה הזווית הגדולה ביותר?",
        text: t.again
          ? "יש זווית גדולה יותר. מחפשים איפה המשולש נפתח הכי הרבה."
          : "אותו משולש שלוש פעמים, ובכל אחד מסומנת זווית אחרת.",
        steps,
      });
    const { title, text } = wordsOf(t);
    // Its kind is what the title says, so nothing is written on it: whoever plays stands in front of it.
    return make({ title, text, proven: on, steps });
  }
  if (!page) {
    const good = correct(round);
    const all = round.items.length;
    if (round.stage === "practice")
      return make({
        title: "חמש המשימות נפתרו",
        text: good === all ? "כולן כבר בניסיון הראשון." : `${good} מהן כבר בניסיון הראשון.`,
        done: all,
      });
    return make({
      title: `${good} מתוך ${all} במבחן`,
      text:
        good >= LEARNED
          ? "הנושא נלמד: ההבדל בין המשולשים ברור."
          : "חלק מהסוגים עוד מתבלבלים. אפשר לראות איפה.",
      done: all,
      answers: round.answers.map((a) => a.right),
    });
  }
  const { item, first, right, answer } = seenIn(round, page);
  return make(
    {
      title: question(item),
      text: `${right ? "" : "לא הפעם. "}ה${thingName[item.stand]} ${side[first]} הוא ${kind(first)}.`,
      told: right ? "right" : "shown",
      proven: answer,
      steps: {
        step: page - 1,
        of: round.items.length,
        last: page === round.items.length ? "again" : null,
        close: "לסגור",
      },
    },
    right ? [answer] : [answer, first],
  );
}
