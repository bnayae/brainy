import type { Act } from "@brainy/world/town";
import { Cell, type Choice, GARDEN_LAB, lined, type Sent, TILES } from "@brainy/world/town/plays";
import { FOUR, Journey } from "../logic";
import { cell as street } from "./cell-street";
import { BASES, cellWords } from "./cell-words";
import type { Topic } from "./topic";

const IN: Act = {
  name: "להיכנס פנימה",
  drawing:
    "M10.500 4a6.500 6.500 0 1 0 0 13a6.500 6.500 0 0 0 0-13M15.500 15.500L20.500 20.500M10.500 7.700v5.600M7.700 10.500h5.600",
};
const ON: Act = { name: "אל האות", drawing: "M5 12h13M12.500 6l6 6-6 6" };
const DEEPER: readonly Choice[] = [
  {
    draw: lined(
      "M10.500 4a6.500 6.500 0 1 0 0 13a6.500 6.500 0 0 0 0-13",
      "M15.500 15.500L20.500 20.500",
      "M10.500 7.700v5.600M7.700 10.500h5.600",
    ),
  },
];
const LETTERS: readonly Choice[] = FOUR.map((l) => ({ draw: TILES[l] }));

/** The way from a cell to the letters, as one of the things to do in the laboratory. */
export class CellTopic implements Topic {
  readonly sign: Choice = {
    draw: lined(
      "M12 3c5 0 9 3.500 9 8.500S17.500 21 12 21 3 17 3 12 7 3 12 3z",
      "M12.500 8.500a3.500 3.500 0 1 0 0 7a3.500 3.500 0 0 0 0-7",
      "M7 8.500l1-.800M17.500 16.500l.800-1",
    ),
    under: "תא",
  };
  readonly #way: Journey;
  readonly thing: Cell;
  #pairs: readonly Choice[] = [];
  #here = -1;
  on = false;

  constructor(calm: boolean) {
    const task = street.packs[0]?.items[0];
    if (!task) throw new Error("There is no cell");
    this.#way = new Journey(task);
    this.thing = new Cell(GARDEN_LAB, calm);
  }
  get covers() {
    return this.thing.covers;
  }
  get hints() {
    return this.#way.state.hints;
  }
  get over() {
    return this.#way.state.read.length === FOUR.length;
  }
  open() {
    this.on = true;
    this.#way.open();
    const numbers = this.#way.three.map((c) => c.number);
    this.thing.choose(numbers);
    this.#pairs = numbers.map((n) => ({ text: `${n}` }));
  }
  back() {
    this.on = false;
  }
  words() {
    return cellWords(this.#way, this.#here);
  }
  get circles() {
    const { depth } = this.#way.state;
    return depth === "pairs" ? this.#pairs : depth === "letters" ? LETTERS : DEEPER;
  }
  get act() {
    return this.#way.state.depth === "letters" ? ON : IN;
  }
  ready(here: number) {
    return here >= 0 && !this.thing.goes;
  }
  press(here: number, _: Sent, sound: (name: "place") => void) {
    sound("place");
    return this.#way.deeper(here);
  }
  hint() {
    this.#way.hint();
  }
  leave() {
    this.#way.leave();
  }
  step(dt: number, { on, strip, low, here }: Parameters<Topic["step"]>[1]) {
    const way = this.#way;
    this.#here = here;
    if (this.on && on && !this.thing.goes) way.reads(here);
    const { depth, chosen, read } = way.state;
    const last = read.at(-1);
    const number = depth === "pairs" ? way.three[here]?.number : chosen?.number;
    this.thing.step(dt, {
      on: this.on,
      strip,
      low,
      depth,
      meant: number ?? null,
      told: depth === "letters" && last ? BASES[last] : null,
    });
  }
}
