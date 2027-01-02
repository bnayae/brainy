import { mixed } from "../words/rounds";

const KEY = "brainy.globe.asked";

/**
 * In which order the countries are asked for. `asked` is what was asked for before, the latest one last. Whatever was never
 * asked for comes first, and what was asked for lately comes at the end, so no two visits begin with the same country.
 */
export function orderOf(ids: readonly string[], asked: readonly string[], random = Math.random): string[] {
  const old = [...new Set([...asked].reverse())].reverse().filter((id) => ids.includes(id));
  const half = Math.ceil(old.length / 2);
  return [ids.filter((id) => !old.includes(id)), old.slice(0, half), old.slice(half)].flatMap((some) =>
    mixed(some, random),
  );
}

/** Which country the globe asks for now. It remembers on this device what it asked for, and only that. */
export class Turns {
  readonly #ids: readonly string[];
  #order: string[] = [];
  #at = 0;

  constructor(ids: readonly string[]) {
    this.#ids = ids;
    this.again();
  }
  /** Nothing after the last one: then everyone looks around as they like. */
  get now(): string | undefined {
    return this.#order[this.#at];
  }
  /** It was found, and the next one is asked for. */
  next() {
    this.#at++;
  }
  /** Those that come after this one. */
  get rest(): readonly string[] {
    return this.#order.slice(this.#at + 1);
  }
  /** This one is asked for instead, and what was asked for now comes after all the others. */
  instead(id: string) {
    const { now } = this;
    if (!now || !this.rest.includes(id)) return;
    this.#order = [...this.#order.slice(0, this.#at), id, ...this.rest.filter((r) => r !== id), now];
  }
  again() {
    this.#order = orderOf(this.#ids, before());
    this.#at = 0;
  }
  /** Someone sees the question, so another visit begins with another one. */
  seen() {
    const { now } = this;
    if (!now) return;
    try {
      localStorage.setItem(KEY, [...before().filter((id) => id !== now), now].join(" "));
    } catch {
      // Without a memory the order is still another one every time.
    }
  }
}
function before(): string[] {
  try {
    return (localStorage.getItem(KEY) ?? "").split(" ").filter(Boolean);
  } catch {
    return [];
  }
}
