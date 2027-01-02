import { Example, type ExamplePage, type Showing, show } from "@brainy/game-sdk";
import type { Board } from "./board";
import { type Exercise, STAGES, type StageId, TOP } from "./exercise";
import { hints } from "./help";
import { alike, kindsOf } from "./make";
import { MEETS, type Meet, newIn } from "./meets";
import { able, after, draw, ground, next, type Rung } from "./way";

/** What is kept of somebody between visits: how far they are in each stage, and how many circuits they closed there. */
interface Been {
  rung: Rung;
  solved: number;
}
type Kept = Partial<Record<StageId, Been>> & { met?: readonly string[] };
const fresh: Been = { rung: ground, solved: 0 };

/** Reads what was kept, whatever is there. */
export function read(value: unknown): Kept {
  if (typeof value !== "object" || !value) return {};
  const { met } = value as { met?: unknown };
  const words = STAGES.flatMap((s) => MEETS[s].map((m) => m.word));
  const out: Kept = { met: Array.isArray(met) ? words.filter((w) => met.includes(w)) : [] };
  for (const stage of STAGES) {
    const v = (value as Record<string, Partial<Been> | undefined>)[stage];
    if (!v || typeof v !== "object") continue;
    const r = (v.rung ?? {}) as Partial<Rung>;
    const whole = (n: unknown, max: number) =>
      Number.isInteger(n) ? Math.min(max, Math.max(0, n as number)) : 0;
    const kinds = kindsOf(stage, TOP);
    out[stage] = {
      solved: whole(v.solved, 999),
      rung: {
        level: whole(r.level, TOP),
        run: whole(r.run, 9),
        knows: Array.isArray(r.knows) ? kinds.filter((k) => (r.knows as unknown[]).includes(k)) : [],
        fast: r.fast === true,
      },
    };
  }
  return out;
}

/** One step of the circuit that is solved together: what is done, and at the end the answer and why. */
export interface Shown {
  exercise: Exercise;
  says: string;
  /** The last one: the switch is closed there, and one sees that it is so. */
  end: boolean;
}
export type Phase =
  /** Something new stands by itself on the wall. */
  | "meet"
  /** A circuit waits for an answer. Every try is allowed. */
  | "ask"
  /** It works, and it is said why. */
  | "solved";

/**
 * How one goes through a stage. It only knows what was pressed and never how it looks. At every moment there is one
 * thing that leads on, and one can leave, turn back or go to another stage.
 */
export class Lesson {
  #kept: Kept;
  #stage: StageId;
  /** What is new in the circuit that waits, in the order in which it is shown. */
  #new: readonly Meet[] = [];
  #exercise!: Exercise;
  #lately: Exercise[] = [];
  #chosen: string | null = null;
  #missed = 0;
  #hints = 0;
  #helped = false;
  #solved = false;
  #turns = 0;
  #example = new Example<Shown>();
  /** A point at the side that is read now. What runs waits for it. */
  #point: number | null = null;
  readonly #seed: () => number;
  readonly #keep?: (kept: unknown) => void;

  readonly #ready: readonly StageId[];

  /** `ready`: the stages that one is led to. Without it all of them. */
  constructor({
    kept,
    seed,
    keep,
    ready = STAGES,
  }: {
    kept?: unknown;
    seed: () => number;
    keep?: (kept: unknown) => void;
    ready?: readonly StageId[];
  }) {
    this.#ready = ready;
    this.#kept = read(kept);
    this.#seed = seed;
    this.#keep = keep;
    this.#stage = this.leads ?? ready.at(-1) ?? "loop";
    this.#enter(this.#stage);
  }
  #been(stage: StageId): Been {
    return this.#kept[stage] ?? fresh;
  }
  #enter(stage: StageId) {
    this.#stage = stage;
    this.#lately = [];
    this.#draw();
  }
  #draw() {
    const { exercise, lately } = draw(this.#stage, this.#been(this.#stage).rung, this.#lately, this.#seed());
    this.#exercise = exercise;
    this.#new = newIn(exercise, this.#kept.met ?? []);
    this.#lately = lately;
    this.#chosen = null;
    this.#missed = 0;
    this.#hints = 0;
    this.#helped = false;
    this.#solved = false;
    this.#example.close();
    this.#point = null;
  }
  #save(more: Kept) {
    this.#kept = { ...this.#kept, ...more };
    this.#keep?.(this.#kept);
  }

  get stage() {
    return this.#stage;
  }
  get phase(): Phase {
    return this.#new.length ? "meet" : this.#solved ? "solved" : "ask";
  }
  get meet(): Meet | null {
    return this.#new[0] ?? null;
  }
  get exercise() {
    return this.#exercise;
  }
  /** What is on the wall, and whether the current may go: only after something was tried. */
  get wall(): { boards: readonly Board[]; live: boolean } {
    const shown = this.#example.now;
    const of = shown?.exercise ?? this.#exercise;
    const pick = shown ? (shown.end ? shown.exercise.answer : null) : this.#chosen;
    const board = of.choices.find((c) => c.id === pick)?.board;
    return { boards: board ? [board] : of.boards, live: pick !== null && this.#point === null };
  }
  /** What is said about the last try. */
  get says(): string | null {
    if (this.#solved) return this.#exercise.because;
    return this.#exercise.choices.find((c) => c.id === this.#chosen)?.tells ?? null;
  }
  get chosen() {
    return this.#chosen;
  }
  get missed() {
    return this.#missed;
  }
  get hint(): string | null {
    return this.#solved ? null : (hints(this.#exercise)[this.#hints - 1] ?? null);
  }
  /** Which help comes next: where to look, a step on the way, and only then another circuit that is solved together. */
  get help(): "look" | "step" | "example" | null {
    if (this.phase !== "ask" || this.#example.on) return null;
    return (["look", "step"] as const)[this.#hints] ?? "example";
  }
  get example(): (Shown & { page?: ExamplePage }) | null {
    const now = this.#example.now;
    return now && { ...now, page: this.#example.page };
  }
  get point() {
    return this.#point;
  }
  /** So many circuits were closed here. Each lights something more in the street. */
  solved(stage = this.#stage) {
    return this.#been(stage).solved;
  }
  able(stage = this.#stage) {
    return able(stage, this.#been(stage).rung);
  }
  /** The stage that is lit for the player. All the others are open too. */
  get leads(): StageId | null {
    const to = next(Object.fromEntries(STAGES.map((s) => [s, this.#been(s).rung])));
    return to && this.#ready.includes(to) ? to : null;
  }

  /** The one thing that leads on: past what is new, or to the next circuit. */
  on() {
    if (this.phase === "meet") {
      const [now, ...rest] = this.#new;
      this.#new = rest;
      this.#save({ met: [...(this.#kept.met ?? []), (now as Meet).word] });
    } else if (this.#solved) this.#draw();
  }
  choose(id: string) {
    if (this.phase !== "ask" || this.#example.on || !this.#exercise.choices.some((c) => c.id === id)) return;
    this.#point = null;
    if (id === this.#chosen) return;
    this.#chosen = id;
    if (id !== this.#exercise.answer) {
      this.#missed++;
      return;
    }
    this.#solved = true;
    const been = this.#been(this.#stage);
    const rung = after(been.rung, this.#exercise, this.#missed, this.#helped);
    this.#save({ [this.#stage]: { solved: been.solved + 1, rung } });
  }
  /** Asks for help: the next hint, or after the two of them the example. */
  ask() {
    const help = this.help;
    if (!help) return;
    this.#helped = true;
    if (help === "example") this.show("open");
    else this.#hints++;
  }
  show(way: Showing) {
    if (way === "open" && this.phase !== "ask") return;
    show(this.#example, way, () => {
      const other = alike(this.#exercise, this.#turns++);
      return [
        ...other.how.map((says) => ({ exercise: other, says, end: false })),
        { exercise: other, says: other.because, end: true },
      ];
    });
  }
  /** Opens a point at the side, or closes it. */
  look(point: number | null) {
    this.#point = point;
  }
  /** To another stage, or to the one that is lit. Nothing that was reached is lost. */
  go(stage = this.leads ?? this.#stage) {
    this.#enter(stage);
  }
}
