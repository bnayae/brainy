import type { Act } from "@brainy/world/town";
import {
  type Choice,
  Copying,
  type CopyPicture,
  GARDEN_LAB,
  labAt,
  lined,
  type Sent,
  TILES,
} from "@brainy/world/town/plays";
import { Copy, type CopyState, FOUR } from "../logic";
import { copy as street } from "./copy-street";
import { copyWords } from "./copy-words";
import type { Topic } from "./topic";

const PUT: Act = { name: "להכניס את האות", drawing: "M12 21V7M6.500 12.500L12 7l5.500 5.500M5 3h14" };
const ON: Act = { name: "הלאה", drawing: "M5 12h13M12.500 6l6 6-6 6" };
const LETTERS: readonly Choice[] = FOUR.map((l) => ({ draw: TILES[l] }));
const NEXT: readonly Choice[] = [{ draw: lined("M5 12h13M12.500 6l6 6-6 6") }];

/** The coil that makes another of itself, as one of the things to do in the laboratory. */
export class CopyTopic implements Topic {
  readonly sign: Choice = {
    draw: lined(
      "M8 3v5.500c0 2 2 2.500 2 4.500v8M8 8.500c0 2-3.500 2.500-3.500 4.500v8",
      "M16 3v5.500c0 2-2 2.500-2 4.500v8M16 8.500c0 2 3.500 2.500 3.500 4.500v8",
      "M8 5h8",
    ),
    under: "העתקה",
  };
  readonly #copy: Copy;
  readonly thing: Copying;
  on = false;

  constructor(calm: boolean) {
    const task = street.packs[0]?.items[0];
    if (!task) throw new Error("There is nothing to copy");
    this.#copy = new Copy(task);
    this.thing = new Copying(GARDEN_LAB, calm);
  }
  get covers() {
    return this.thing.covers;
  }
  get hints() {
    return this.#copy.state.hints;
  }
  get over() {
    return this.#copy.state.part === "family";
  }
  open() {
    this.on = true;
    this.#copy.open();
  }
  back() {
    this.on = false;
  }
  words() {
    return copyWords(this.#copy);
  }
  get circles() {
    return this.#copy.state.part === "copies" ? LETTERS : NEXT;
  }
  get act() {
    return this.#copy.state.part === "copies" ? PUT : ON;
  }
  ready(here: number) {
    return here >= 0 && !this.thing.goes;
  }
  press(here: number, sent: Sent, sound: (name: "right" | "place" | "tap") => void) {
    const { now } = this.#copy;
    if (this.#copy.state.part === "copies" && now) {
      const [x, z] = labAt(GARDEN_LAB, this.thing.xOf(now.at), 1.5);
      sent.go([x, 2.1, z], () => sound(this.#copy.put(here) ? "right" : "tap"));
      return null;
    }
    sound("place");
    // What came in there is the letter of the eyes.
    return this.#copy.next() ? "eyes" : null;
  }
  hint() {
    this.#copy.hint();
  }
  leave() {
    this.#copy.leave();
  }
  step(dt: number, { strip, low }: Parameters<Topic["step"]>[1]) {
    const { state } = this.#copy;
    const { strand, done, other } = state;
    this.thing.step(dt, {
      on: this.on,
      before: strip,
      picture: pictureOf(state),
      low,
      strand,
      done,
      other,
    });
  }
}
/** The cell on the glass is as far as the letters are. */
function pictureOf({ part, done, strand }: CopyState): CopyPicture {
  if (part === "copies") return strand.length - done > 2 ? "one" : "longer";
  return part === "copied" ? "two" : part;
}
