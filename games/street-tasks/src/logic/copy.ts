import { FOUR } from "./cell";
import type { CopyTask } from "./copy-item";
import { shuffled } from "./ladder";

type Letter = (typeof FOUR)[number];
const FITS: Readonly<Record<Letter, Letter>> = { A: "T", T: "A", G: "C", C: "G" };
export interface CopyState {
  /** One copies, sees that it is done, sees a new letter come in, and then what becomes of it. */
  part: "copies" | "copied" | "fresh" | "family";
  strand: string;
  /** How many letters, from the right, have both copies. */
  done: number;
  /** What was tried last and doesn't fit there, or null. */
  missed: Letter | null;
  /** The letter that is another one in one of the copies. */
  other: { at: number; letter: Letter } | null;
  hints: number;
}
export const COPY_HINTS = 3;

/**
 * A new strand. One needs each of the four letters for what one puts there, and no letter is there three times in a row.
 */
export function strandOf({ long, puts }: CopyTask, random: () => number): string {
  const any = (from: readonly Letter[]) => from[Math.floor(random() * from.length)] as Letter;
  const strand = shuffled([...FOUR, ...Array.from({ length: puts - FOUR.length }, () => any(FOUR))], random);
  while (strand.length < long) {
    const [a, b] = strand.slice(-2);
    strand.push(any(a === b ? FOUR.filter((l) => l !== b) : FOUR));
  }
  return strand.join("");
}

/** The coil opens, and each side builds the other one anew. Once in a while another letter comes in, and it goes on. */
export class Copy {
  readonly task: CopyTask;
  readonly #random: () => number;
  state: CopyState;
  constructor(task: CopyTask, random: () => number = Math.random) {
    this.task = task;
    this.#random = random;
    this.state = this.#start("");
  }
  #start(not: string): CopyState {
    let strand = strandOf(this.task, this.#random);
    for (let i = 0; i < 9 && strand === not; i++) strand = strandOf(this.task, this.#random);
    return {
      part: "copies",
      strand,
      done: strand.length - this.task.puts,
      missed: null,
      other: null,
      hints: 0,
    };
  }
  #set(now: Partial<CopyState>) {
    this.state = { ...this.state, ...now };
  }
  /** Another strand than last time. */
  open() {
    this.state = this.#start(this.state.strand);
  }
  /** The letter that waits for its other half now, and where it is, or null when all have theirs. */
  get now(): { at: number; letter: Letter } | null {
    const at = this.state.strand.length - 1 - this.state.done;
    const letter = this.state.strand[at] as Letter | undefined;
    return letter ? { at, letter } : null;
  }
  get needs(): Letter | null {
    return this.now && FITS[this.now.letter];
  }
  /** This letter comes to the one that waits. The other side builds its own at the same time. */
  put(i: number): boolean {
    const letter = FOUR[i];
    if (this.state.part !== "copies" || !letter || !this.needs) return false;
    if (letter !== this.needs) {
      this.#set({ missed: letter });
      return false;
    }
    this.#set({ done: this.state.done + 1, missed: null, hints: 0 });
    if (!this.now) this.#set({ part: "copied" });
    return true;
  }
  /** What comes next. True: this is where it ends. */
  next(): boolean {
    const { part, strand } = this.state;
    if (part === "family") return true;
    if (part === "copied") {
      const at = strand.indexOf("A");
      this.#set({ part: "fresh", other: { at, letter: "G" }, hints: 0 });
    } else if (part === "fresh") this.#set({ part: "family", hints: 0 });
    return false;
  }
  hint() {
    this.#set({ hints: this.state.hints >= COPY_HINTS ? 1 : this.state.hints + 1 });
  }
  leave() {
    if (this.state.hints) this.#set({ hints: 0 });
  }
}
