import { type Exercise, LADDER, Lesson, type Meet, type Point, type StageId } from "./lesson";
import {
  amps,
  type Board,
  cells,
  fuse,
  type Leaf,
  lamp,
  leaves,
  meter,
  reads,
  resistor,
  rest,
  run,
  thin,
} from "./lesson/board";
import type { Round } from "./round";

export interface Result {
  correct: number;
  total: number;
  durationMs: number;
}
export interface Options {
  rounds: readonly Round[];
  onFinish(result: Result): void;
  onMoment(name: string): void;
  /** What was kept of this player, and where to keep it. */
  kept?: unknown;
  keep?(kept: unknown): void;
  seed?(): number;
  now?(): number;
}

/** The stages that already stand on the wall of the street. The others wait, and the way isn't lit to them. */
export const READY = [
  "loop",
  "source",
  "same",
  "volts",
  "ohms",
  "ways",
  "law",
  "power",
  "fuse",
] as const satisfies readonly StageId[];
type Ready = (typeof READY)[number];
const isReady = (s: StageId): s is Ready => (READY as readonly StageId[]).includes(s);

/** The circuit that is there when one comes: a battery, a lamp and the switch, in one loop. */
export const opening = (shut: boolean): Board => ({
  cells: cells(1),
  load: { row: [lamp("lamp"), { id: "switch", kind: "switch", shut }] },
});
/** One where a material lies in the way: it is shown before one has to choose between some. */
const withBar: Board = {
  cells: cells(1),
  load: { row: [lamp("lamp"), { id: "bar", kind: "wire", as: "bar", name: "נחושת" }] },
};
/** A lamp, and beside it what counts the current: with one battery, and then with two. */
const withMeter = (many: number): Board =>
  reads({ cells: cells(many), load: { row: [lamp("lamp"), meter("meter", "")] } });
/** What is new, by itself on the wall: the word, or its sign, and a circuit in which one sees it. */
const NEW: Readonly<Record<string, () => Board>> = {
  התנגדות: () => ({ cells: cells(1), load: { row: [lamp("lamp"), thin("wire", 2, 1)] } }),
  נגד: () => ({ cells: cells(2), load: { row: [lamp("lamp"), resistor("guard", 3)] } }),
  בטור: () => ({ cells: cells(2), load: { row: [lamp("lamp"), lamp("lamp2")] } }),
  במקביל: () => ({ cells: cells(1), load: { side: [lamp("lamp"), lamp("lamp2")] } }),
  // 6 volts, 3 ohms and 2 amps: the three numbers stand on the wall together.
  "חוק אוהם": () => reads({ cells: cells(2), load: { row: [resistor("guard", 3), meter("meter", "")] } }),
  הספק: () => ({ cells: cells(1), load: { ...lamp("lamp"), name: "3W" } as Leaf }),
  קצר: () => ({ cells: cells(1), load: { side: [lamp("lamp"), { id: "past", kind: "wire" }] } }),
  נתיך: () => ({ cells: cells(1), load: { row: [fuse("fuse", "2"), lamp("lamp")] } }),
};
/** Does a lamp shine, or flow what is asked about where there is none? It isn't written anywhere: the circuit is solved. */
export function shines(board: Board) {
  const now = run(board);
  const lamps = leaves(board.load).filter((p) => p.kind === "lamp");
  return !now.short && (lamps.length ? lamps.some((p) => amps(now, p.id) > 0.1) : amps(now, "cell0") > 0.1);
}
/** What can't bear it: a lamp whose thread tears, or a fuse that melts. */
export function tears(board: Board): string | null {
  const now = run(board);
  const fuses = leaves(board.load).filter((p) => p.as === "fuse" && Number(p.name) > 0);
  return fuses.find((p) => amps(now, p.id) > Number(p.name))?.id ?? rest(board)[0]?.burnt[0] ?? null;
}
/** Nothing that one chooses changes the circuit: one looks at it, and finds what is asked. The current may flow already. */
export const flows = (e: Exercise) =>
  e.stage === "same" ||
  (e.boards.length === 1 &&
    !e.choices.some((c) => c.board) &&
    !leaves((e.boards[0] as Board).load).some((p) => p.kind === "lamp"));

/**
 * The circuit of an exercise as it shines at last. Sometimes the answer itself is what stops it, such as the one material
 * that lets nothing through: then that is seen first, and after it one that works.
 */
export function works(e: Exercise): Board {
  if (e.after) return e.after;
  // Here the current flows while one is asked, and the answer is what the meters show.
  if (e.stage === "same") return reads(e.boards[0] as Board);
  const own = e.choices.find((c) => c.id === e.answer)?.board;
  const all = [own, ...e.choices.map((c) => c.board), ...e.boards];
  // Batteries that hold each other back: one of them is turned.
  const flipped = e.boards.flatMap((b) =>
    b.cells.map((c) => ({ ...b, cells: b.cells.map((o) => (o === c ? { ...c, turned: !c.turned } : o)) })),
  );
  const good = [...all, ...flipped].find((b) => b && shines(b) && !tears(b));
  if (!good) throw new Error(`nothing makes it shine: ${e.id}`);
  return good;
}

/** A point at the side, as it is now. */
export interface SidePoint extends Point {
  id: string;
  open: boolean;
  seen: boolean;
  /** It is the one that helps now. */
  next: boolean;
}

/** Where one is. */
export type Scene =
  /** The first circuit, with the switch that one moves by hand. */
  | "first"
  /** Another stage begins: what is made in it, and why. */
  | "opens"
  /** Something new is shown on a circuit that works. */
  | "meet"
  | "ask"
  | "solved"
  /** Another circuit is solved together, a step at a time. */
  | "example"
  /** All that belongs to the stage is light again. */
  | "street";

/**
 * The street from the blackout to the light: the first circuit, and then the lesson. The first stage is all about one lamp, and every other one lights
 * something else in the street, more of it with every circuit. It never knows how anything looks. What takes time is told from outside when it is over.
 */
export class Street {
  readonly lesson: Lesson;
  readonly #o: Options;
  readonly #heard = new Set<() => void>();
  #turn = 0;
  #first = true;
  #closed = false;
  /** The lamp of the first circuit shines, and it did at least once. */
  #lit = false;
  #done = false;
  #hint = false;
  /** What is read last: the hint that was asked for, or what came of a try. */
  #asked = false;
  /** The points at the sides that were opened. What runs on the wall waits while one is open. */
  readonly #seen = new Set<string>();
  /** The stages whose light came back, and whether that is seen just now. */
  readonly #came = new Set<StageId>();
  #back = false;
  #opens = false;
  /** What the circuit that was solved lights is light. Until then one looks, and nothing is said that isn't there yet. */
  #bright = false;
  #since: number;
  #clean = 0;
  #made = 0;

  constructor(o: Options) {
    this.#o = o;
    this.#since = this.#now();
    let seeds = this.#now();
    this.lesson = new Lesson({
      kept: o.kept,
      keep: o.keep,
      seed: o.seed ?? (() => (seeds = (seeds * 48271 + 11) % 2147483647)),
      ready: READY,
    });
    // Whoever lit something once finds it lit.
    for (const s of READY) if (this.lesson.able(s)) this.#came.add(s);
    if (this.lesson.solved("loop")) this.#first = false;
    this.#enters();
  }
  #now() {
    return this.#o.now?.() ?? Date.now();
  }
  /** A stage that is new begins with what is made in it. The first one begins with its switch. */
  #enters() {
    this.#opens = this.lesson.stage !== "loop" && !this.lesson.solved();
  }
  #tell() {
    this.#turn++;
    for (const on of this.#heard) on();
  }
  readonly subscribe = (on: () => void) => {
    this.#heard.add(on);
    return () => void this.#heard.delete(on);
  };
  /** Another number whenever something changed. */
  readonly turn = () => this.#turn;

  get round(): Round {
    const [round] = this.#o.rounds;
    if (!round) throw new Error("there is nothing to play");
    return round;
  }
  get scene(): Scene {
    if (this.#first) return "first";
    if (this.#back) return "street";
    if (this.#opens) return "opens";
    if (this.lesson.example) return "example";
    return this.lesson.phase;
  }
  /** The circuit is solved, and what it lights is light. */
  get bright() {
    return this.scene === "solved" && this.#bright;
  }
  get closed() {
    return this.#closed;
  }
  get lit() {
    return this.#lit;
  }
  get stage(): Ready {
    const { stage } = this.lesson;
    return isReady(stage) ? stage : "loop";
  }
  /** So much of what belongs to a stage stays lit, whatever is on the wall now: one more for every circuit, and all of it at its end. */
  kept(stage: Ready = this.stage): number {
    if (this.#first) return 0;
    if (this.#came.has(stage)) return Number.POSITIVE_INFINITY;
    const now = stage === this.stage && this.lesson.phase === "solved";
    return this.lesson.solved(stage) - Number(now);
  }
  /** The first lamp is lit for good once its stage is over. Until then every circuit is its own, and it waits for it in the dark. */
  get lamp() {
    return !this.#first && (this.lesson.stage !== "loop" || this.#back);
  }
  /** Everything that stands in the street is lit. */
  get whole() {
    return READY.every((s) => this.#came.has(s));
  }
  get meet(): Meet | null {
    return this.scene === "meet" ? this.lesson.meet : null;
  }
  /** What is on the wall, when it isn't the circuit of an exercise. */
  get shown(): Board {
    const { sign, word } = this.meet ?? {};
    const own = NEW[word ?? ""];
    if (own) return own();
    return sign === "bar"
      ? withBar
      : sign === "meter"
        ? withMeter(this.meet?.word === "אמפר" ? 2 : 1)
        : opening(true);
  }

  /** Somebody moves the switch. Both ways are free at any time: that is how one finds out what it does. */
  press() {
    if (!this.#first) return;
    this.#closed = !this.#closed;
    this.#lit = false;
    this.#hint = false;
    this.#tell();
  }
  /** The lamp of the first circuit has lit up. */
  arrived() {
    if (!this.#first || this.#lit || !this.#closed || !shines(opening(true))) return;
    this.#lit = true;
    if (!this.#done) this.#o.onMoment(this.round.id);
    this.#done = true;
    this.#tell();
  }
  /** The one thing that leads on. */
  on() {
    if (this.#first) {
      if (!this.#lit) return;
      this.#first = false;
    } else if (this.scene === "street") {
      this.#back = false;
      // On to the next stage, and after the last one there are more circuits of it.
      if (this.lesson.leads) {
        this.lesson.go();
        this.#enters();
      } else this.lesson.on();
    } else if (this.scene === "opens") this.#opens = false;
    else if (this.lesson.example) this.lesson.show(this.lesson.example.end ? "close" : "on");
    else this.lesson.on();
    this.#tell();
  }
  /** The points at the sides, while a circuit waits for an answer. They are never the answer, and nobody has to open them. */
  get points(): readonly SidePoint[] {
    if (this.scene !== "ask") return [];
    const { stage } = this.lesson.exercise;
    const all = (LADDER.find((s) => s.id === stage)?.points ?? []).map((p, i) => ({
      ...p,
      id: `${stage}-${i}`,
    }));
    // After something went wrong the first one that wasn't read yet calls, and no other.
    const { point, missed } = this.lesson;
    const next = missed && point === null ? all.find((p) => !this.#seen.has(p.id)) : undefined;
    return all.map((p, i) => ({
      ...p,
      open: i === point,
      seen: this.#seen.has(p.id),
      next: p === next,
    }));
  }
  get open() {
    return this.points.find((p) => p.open) ?? null;
  }
  /** Opens a point, or closes the one that is open. */
  look(id: string | null) {
    const at = this.points.findIndex((p) => p.id === id);
    const to = at < 0 || at === this.lesson.point ? null : at;
    if (to === this.lesson.point) return;
    this.lesson.look(to);
    if (to !== null && id) this.#seen.add(id);
    this.#tell();
  }
  choose(id: string) {
    const { lesson } = this;
    if (this.scene !== "ask" || lesson.chosen === id) return;
    lesson.choose(id);
    this.#bright = false;
    this.#asked = false;
    if (lesson.phase === "solved") {
      this.#made++;
      if (!lesson.missed) this.#clean++;
    }
    this.#tell();
  }
  /** The light of this circuit has come, and only now is it told. When it was the last one that was needed, all that belongs to the stage comes back. */
  shone() {
    const { stage } = this;
    if (this.scene !== "solved" || this.#bright) return;
    this.#bright = true;
    if (this.#came.has(stage) || !this.lesson.able(stage)) return this.#tell();
    this.#came.add(stage);
    this.#back = true;
    this.#o.onMoment(stage);
    this.#o.onFinish({ correct: this.#clean, total: this.#made, durationMs: this.#now() - this.#since });
    [this.#clean, this.#made, this.#since] = [0, 0, this.#now()];
    this.#tell();
  }
  /** Back in an example, or out of it. */
  back() {
    this.lesson.show("back");
    this.#tell();
  }
  close() {
    this.lesson.show("close");
    this.#tell();
  }
  /** What help there is now: a hint, or another circuit that is solved together. */
  get help(): "hint" | "more" | "example" | null {
    if (this.#first) return this.#closed || this.#hint ? null : "hint";
    const help = this.lesson.help;
    return this.scene !== "ask" || !help ? null : help === "look" ? "hint" : help === "step" ? "more" : help;
  }
  ask() {
    this.lesson.look(null);
    this.#asked = true;
    if (this.#first) this.#hint = true;
    else this.lesson.ask();
    this.#tell();
  }

  /** What one reads now: what is made and why it doesn't work yet, or what was made and why it works. */
  get told(): { title: string; more: string } {
    const { round, lesson } = this;
    if (this.#first) {
      if (this.#lit) return { title: round.done, more: round.because };
      if (this.#closed) return { title: round.title, more: round.runs };
      return { title: round.title, more: this.#hint ? round.hint : this.#done ? round.again : round.open };
    }
    const { scene, meet } = this;
    const { open } = this;
    if (open) return { title: open.asks, more: open.says };
    if (meet) return { title: meet.word, more: meet.says };
    const e = lesson.example;
    if (e) return { title: e.exercise.ask, more: e.says };
    const { waits, next, street } = round.stages[this.stage];
    const about = LADDER.find((s) => s.id === this.stage);
    if (scene === "opens") return { title: about?.makes ?? "", more: about?.why ?? "" };
    if (scene === "street") return { title: street, more: about?.truth ?? "" };
    if (scene === "solved")
      return this.#bright
        ? { title: next, more: lesson.says ?? "" }
        : { title: lesson.exercise.ask, more: round.tries };
    return { title: lesson.exercise.ask, more: (this.#asked && lesson.hint) || lesson.says || waits };
  }
}

/** How it goes, for whoever listens. */
export const soFar = (s: Street) => ({
  wrong: s.scene === "first" ? 0 : s.lesson.missed,
  right: READY.reduce((n, id) => n + s.lesson.solved(id), Number(s.scene !== "first")),
  over: s.whole,
  at: s.scene === "first" ? "switch" : s.lesson.exercise.kind,
});
