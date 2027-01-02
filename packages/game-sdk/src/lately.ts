import type { Keep } from "./index";

/**
 * What was there lately, remembered on the device, so that the next visit doesn't begin with the same exercise either.
 * Only names are kept. Where nothing keeps them they last as long as this one does.
 */
export class Lately {
  readonly #keep: Keep | undefined;
  readonly #many: number;
  #all: readonly string[];
  /** `many`: so many are remembered. */
  constructor(keep: Keep | undefined, many: number) {
    this.#keep = keep;
    this.#many = many;
    const old = (keep?.read() as { lately?: unknown } | null | undefined)?.lately;
    this.#all = Array.isArray(old) ? old.filter((x) => typeof x === "string").slice(-many) : [];
  }
  get all(): readonly string[] {
    return this.#all;
  }
  add(...ids: readonly string[]) {
    this.#all = [...this.#all, ...ids].slice(-this.#many);
    this.#keep?.write({ lately: this.#all });
  }
  /** One of these that wasn't there lately. When all of them were, one of those that were there the longest ago. */
  other<Item>(from: readonly Item[], name: (item: Item) => string, random: () => number): Item {
    const fresh = from.filter((i) => !this.#all.includes(name(i)));
    const ago = () =>
      [...from]
        .sort((a, b) => this.#all.lastIndexOf(name(a)) - this.#all.lastIndexOf(name(b)))
        .slice(0, Math.ceil(from.length / 3));
    const some = fresh.length ? fresh : ago();
    const one = some[Math.floor(random() * some.length)];
    if (one === undefined) throw new Error("There is nothing to choose from");
    return one;
  }
}
