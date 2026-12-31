import type { GameResult } from "@brainy/game-sdk";
import { answerOf, type Item, item, nameOf, type Shape } from "./item";
import { choose, correct, goOn, moveOn, newRound, PER_ROUND, type Round, type Stage, taskOf } from "./round";
import { type Together, tell, together } from "./together";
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

/**
 * The place where the three triangles stand, as the game knows it. The view brings one: the street in 3D now,
 * and anything else later. Nothing here says how it looks, how big it is or where things are.
 */
export interface Scene {
  /** Puts up the three triangles of a task, and brings the player to them. */
  show(task: Item, marks: Mark[]): void;
  mark(index: number, mark: Mark): void;
  /** Time to think, or time for action. */
  quiet(on: boolean): void;
  /** Goes to stand in the circle of one. This isn't an answer. */
  approach(index: number): void;
  /** The one whose circle the player stands in now, or -1. */
  readonly chosen: number;
  /** The one that an action belongs to: also when the player left its circle just now. */
  readonly within: number;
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
}

export interface SessionOptions {
  items: Item[];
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
  random?(): number;
  /** Waits this many seconds. */
  wait?(seconds: number): Promise<void>;
}
/** How long "saved" stays before the next task of a test. */
const SAVED_SECONDS = 0.9;

/** The whole game without a screen: what happens, what is allowed, and what the player is told. */
export class Session {
  state: State;
  #o: SessionOptions;
  #scene: Scene | null = null;
  #used = new Set<Item>();
  /** What was used before this round, for when it is left untouched. */
  #before = new Set<Item>();
  #started = 0;
  #listeners = new Set<() => void>();

  constructor(options: SessionOptions) {
    this.#o = options;
    this.state = {
      // One lands right in the game, and nothing has to be chosen before it.
      screen: "play",
      round: fitting(options.saved) ?? newRound(options.items, "practice", this.#used, options.random),
      how: options.how,
      menu: false,
      flat: options.flat,
      busy: false,
      hint: 0,
      lost: false,
      saved: false,
      together: null,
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
    const { screen, round, menu, busy } = this.state;
    return (
      screen === "play" && this.how === "do" && !!this.#scene && !menu && !busy && round.phase !== "together"
    );
  }
  /** Whether an answer can be given now. */
  get open(): boolean {
    const { screen, round, busy, menu } = this.state;
    return (
      screen === "play" && round.phase === "ask" && !busy && !menu && (this.how === "solve" || !!this.#scene)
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
    this.#set({ screen: "learn", menu: false });
  }
  begin(stage: Stage) {
    const { round } = this.state;
    // Nothing was done with it, so its tasks are still new.
    if (!round.index && !round.answers.length) this.#used = new Set(this.#before);
    this.#before = new Set(this.#used);
    this.#started = Date.now();
    this.#set({
      screen: "play",
      menu: false,
      round: newRound(this.#o.items, stage, this.#used, this.#o.random),
      busy: false,
      saved: false,
      together: null,
    });
    this.#show();
  }
  /** Something lies over the game, and going back closes it. */
  get deep(): boolean {
    return this.state.menu || this.state.screen === "learn";
  }
  /** One step back. The round waits where it was. */
  back() {
    if (this.state.menu) this.#set({ menu: false });
    else if (this.state.screen === "learn")
      this.#set({ screen: this.state.round.phase === "over" ? "over" : "play" });
    else this.#o.onLeave?.();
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
    this.#show();
  }
  /** This device can't show the scene. */
  goFlat() {
    this.#set({ flat: true });
  }
  #show() {
    const { screen, round } = this.state;
    if (screen === "over") return;
    this.#set({ hint: 0, lost: false });
    this.#scene?.show(taskOf(round), marksOf(round));
    this.#scene?.settle(round.phase === "right");
    this.#scene?.quiet(round.phase === "ask");
  }

  // ---- Playing

  /** A triangle or its circle was pressed: an answer, except where the player answers by doing. */
  press(index: number) {
    if (!this.#free(index)) return;
    if (this.how === "do") this.#scene?.approach(index);
    else void this.#answer(index);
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
    if (this.#free(within)) void this.#answer(within, "send");
    else {
      this.#set({ lost: true });
      this.#scene.beckon();
    }
  }
  /** The player ran up to a triangle and touched it. */
  touch(index: number) {
    this.#retry();
    if (this.how === "do" && this.#free(index)) void this.#answer(index, "touch");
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
    if (this.open) this.#set({ hint: Math.min(hints.length, this.state.hint + 1), lost: false });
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
    if (this.state.screen !== "play") return;
    const round = moveOn(this.state.round);
    if (round !== this.state.round) this.#change(round);
  }
  /** An answer while solving together. */
  tell(answer: number | Kind) {
    const { together: t } = this.state;
    if (t) this.#set({ together: tell(t, answer) });
  }

  #free(index: number): boolean {
    const { round } = this.state;
    return this.open && index in taskOf(round).things && !round.misses.includes(index);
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
    this.#set({
      round,
      busy: false,
      saved: false,
      together: round.phase === "together" ? together(likeIt(this.#o.items, taskOf(round))) : null,
      ...(round.phase === "over" && { screen: "over" as const }),
    });
    if (round.phase === "over") {
      this.#scene?.cheer();
      if (round.stage === "test")
        this.#o.onFinish({
          correct: correct(round),
          total: round.items.length,
          durationMs: Date.now() - this.#started,
        });
    } else if (before.index !== round.index) this.#show();
    else {
      marksOf(round).forEach((m, i) => {
        this.#scene?.mark(i, m);
      });
      this.#scene?.settle(round.phase === "right");
      this.#scene?.quiet(round.phase === "ask");
    }
  }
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
function likeIt(pool: Item[], task: Item): Angles {
  const own = task.things[answerOf(task)] as Shape;
  const other = pool
    .filter((t) => t.stage === "practice")
    .flatMap((t) => t.things)
    .find((t) => kindOf(t.angles) === task.ask && nameOf(t.angles) !== nameOf(own.angles));
  return (other ?? own).angles;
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
}
export function taskView({ state, open }: Pick<Session, "state" | "open">): TaskView | null {
  const { round, hint, saved, lost } = state;
  if (state.screen !== "play") return null;
  const task = taskOf(round);
  const marks = marksOf(round);
  const chosen = round.chosen === null ? undefined : task.things[round.chosen];
  const told = chosen && (round.phase === "right" || round.phase === "shown") ? round.phase : null;
  const last = round.index + 1 === round.items.length;
  const base = {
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
      kind: marks[i] === "wrong" ? kindName[kindOf(shape.angles)] : undefined,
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
