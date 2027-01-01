/** What opens after a country was found, one after the other. */
export const CHAIN = ["flag", "proud", "history"] as const;
/** How large it is next to others is there from the beginning, and it calls only when nothing else does any more. */
export type Part = (typeof CHAIN)[number] | "size";
/** Something that may be pressed now: a part that opens, or one thing of the part that is open. */
export interface Way {
  id: string;
  /** It is the one thing to do now. */
  next: boolean;
  /** It is the one whose words are said. */
  now: boolean;
}

/**
 * The way through what there is to know about a country. Only what the player opened is there, and never more than one
 * new thing calls: each part wakes the next one. One goes as deep as one likes, and always back.
 */
export class Path {
  readonly #has: readonly Part[];
  readonly #sized: boolean;
  /** What one can touch in a part, in its order. */
  readonly #things: Readonly<Partial<Record<Part, readonly string[]>>>;
  readonly #seen = new Set<string>();
  /** The part that is open. Null: only the country is there. */
  part: Part | null = null;
  /** What was touched in it. */
  thing: string | null = null;

  constructor(has: readonly Part[], things: Readonly<Partial<Record<Part, readonly string[]>>>) {
    this.#has = CHAIN.filter((p) => has.includes(p));
    this.#sized = has.includes("size");
    this.#things = things;
  }
  get #here(): readonly string[] {
    return (this.part && this.#things[this.part]) || [];
  }
  /** The part that comes now: the first one that nobody opened. */
  get #onward(): Part | undefined {
    return this.#has.find((p) => !this.#seen.has(p));
  }
  ways(): Way[] {
    const on = this.#onward;
    const next = on ? [{ id: on as string, next: true, now: false }] : [];
    // At the country: what was opened before, and the one that comes after it.
    if (!this.part)
      return [
        ...this.#has.filter((p) => this.#seen.has(p)).map((id) => ({ id, next: false, now: false })),
        ...next,
        ...(this.#sized ? [{ id: "size", next: !on && !this.#seen.has("size"), now: false }] : []),
      ];
    // There one plays, and nothing else calls.
    if (this.part === "size") return [];
    const things = this.#here;
    const touched = things.some((t) => this.#seen.has(t));
    const ways = things.map((id, i) => ({ id, next: !touched && !i, now: id === this.thing }));
    // First one sees what is here, and then something else calls.
    return things.length && !touched ? ways : [...ways, ...next];
  }
  /** False when that isn't there now. */
  open(id: string): boolean {
    if (!this.ways().some((w) => w.id === id)) return false;
    this.#seen.add(id);
    if (this.#here.includes(id)) this.thing = id;
    else {
      this.part = id as Part;
      this.thing = null;
    }
    return true;
  }
  /** Back to the country. False when one is there already, and it goes home. */
  back(): boolean {
    if (!this.part) return false;
    this.part = this.thing = null;
    return true;
  }
}
