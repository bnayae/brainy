import type { Act } from "@brainy/world/town";
import { type Choice, GARDEN_LAB, lined, Melanin, type Sent } from "@brainy/world/town/plays";
import { Shade } from "../logic";
import { sun as street } from "./sun-street";
import { sunWords } from "./sun-words";
import type { Topic } from "./topic";

const SET: Act = {
  name: "לשנות את הכמות",
  drawing: "M4 12a8 8 0 1 1 2.500 5.800M4 12l-2-2.500M4 12l2.800-1.800M12 8.500v7M8.500 12h7",
};
const DONE: Act = { name: "זהו, סיימתי לשנות", drawing: "M4.500 12.500l5 5L19.500 7" };
const SUN = "M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8";
const LOOKS: readonly Choice[] = [
  {
    draw: lined(
      "M2.500 12s3.500-6 9.500-6 9.500 6 9.500 6-3.500 6-9.500 6-9.500-6-9.500-6z",
      "M12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6",
    ),
    under: "עין",
  },
  {
    draw: lined(
      SUN,
      "M12 2v3M12 19v3M2 12h3M19 12h3M4.900 4.900l2.100 2.100M17 17l2.100 2.100M19.100 4.900L17 7M7 17l-2.100 2.100",
    ),
    under: "שמש חזקה",
  },
  { draw: lined(SUN, "M12 4v1M12 19v1M4 12h1M19 12h1"), under: "שמש חלשה" },
];
/** While one sets the amount its dial lies where the words are, and nobody goes anywhere, so they wait. */
const QUIET: readonly Choice[] = LOOKS.map(({ draw }) => ({ draw }));
/** The two building blocks of melanin. It has no single formula. */
const MADE = ["C8H7NO2", "C9H7NO4"];

/** How much of one material there is, and what comes of it, as one of the things to do in the laboratory. */
export class SunTopic implements Topic {
  readonly sign: Choice = {
    draw: lined("M3 12h18", "M7 9v6M17 9v6", "M12 6.500a2.500 5.500 0 1 0 0 11a2.500 5.500 0 0 0 0-11"),
    under: "כמה מלנין",
  };
  readonly #shade: Shade;
  readonly thing: Melanin;
  /** Where one stood when this was opened: there one hasn't chosen anything yet. */
  #stood: number | null = null;
  on = false;
  /** One found an amount in the sun that is enough for both needs, and let go of the dial there. */
  over = false;

  constructor(calm: boolean) {
    const task = street.packs[0]?.items[0];
    if (!task) throw new Error("There is no sun");
    this.#shade = new Shade(task);
    this.thing = new Melanin(GARDEN_LAB, calm);
  }
  get covers() {
    return this.thing.covers;
  }
  get hints() {
    return this.#shade.state.hints;
  }
  get circles() {
    return this.#shade.state.sets ? QUIET : LOOKS;
  }
  get amount() {
    const { sets, amount } = this.#shade.state;
    return sets ? { name: "כמה מלנין", value: amount } : undefined;
  }
  turn(by: number) {
    return this.#shade.turn(by);
  }
  open() {
    this.on = true;
    this.#shade.open();
    this.over = false;
    this.#stood = null;
  }
  back() {
    this.on = false;
    this.#shade.leave();
  }
  words() {
    return sunWords(this.#shade);
  }
  get act() {
    return this.#shade.state.sets ? DONE : SET;
  }
  ready() {
    return true;
  }
  press(_: number, __: Sent, sound: (name: "place") => void) {
    sound("place");
    this.#shade.press();
    const { view, sets } = this.#shade.state;
    this.over ||= !sets && view !== "eye" && this.#shade.says === "both";
    return null;
  }
  hint() {
    this.#shade.hint();
  }
  leave() {
    this.#shade.leave();
  }
  step(dt: number, { on, strip, low, here }: Parameters<Topic["step"]>[1]) {
    if (this.on && on) {
      this.#stood ??= here;
      if (here !== this.#stood) {
        this.#stood = -2;
        this.#shade.look(here);
      }
    }
    const { state, needs, through } = this.#shade;
    const eye = state.view === "eye";
    this.thing.step(dt, {
      on: this.on,
      before: strip,
      low,
      shown: {
        view: state.view,
        amount: state.amount / 100,
        through,
        name: "מלנין",
        made: MADE,
        needs: eye
          ? []
          : [
              { name: "ויטמין D", formula: "C27H44O", much: needs.vitamin },
              { name: "חומצה פולית", formula: "C19H19N7O6", much: needs.folic },
            ],
      },
    });
  }
}
