import { GARDEN_LAB, type Lesson, Lessons, lined, type Sent } from "@brainy/world/town/plays";
import { BEFORE, BOTH, FIRST, ON } from "./jelly";
import type { Topic } from "./topic";

/** What one has to know before changing a letter on somebody, for whoever never heard of DNA. */
export const OPENING: readonly { name: string; text: string; help: string; lesson: Lesson }[] = [
  {
    name: "כמעט בכל תא בגוף יש DNA",
    text: "הוראות בנייה, כתובות ב-4 אותיות",
    help: "ממשיכים עם החץ, בקצב שלך",
    lesson: { id: "cell" },
  },
  {
    name: "אות אחת יכולה לשנות משהו",
    text: "מחליפים אות, ורואים מה משתנה",
    help: "אפשר גם לחזור צעד אחורה",
    lesson: { id: "swap", from: "A", to: "G" },
  },
];

/** Two short steps on the glass, the first time that one chooses somebody in the laboratory. */
export class Opening implements Topic {
  readonly sign = { draw: lined(ON.drawing), under: "opening" };
  readonly #lessons: Lessons;
  #step = 0;
  #here = -1;
  hints = 0;
  on = false;
  /** One went through it. */
  over = false;

  constructor(calm: boolean) {
    this.#lessons = new Lessons(GARDEN_LAB, calm);
  }
  get thing() {
    return this.#lessons;
  }
  get covers() {
    return this.#lessons.covers;
  }
  open() {
    this.on = true;
    this.#step = 0;
  }
  back() {
    this.on = false;
  }
  words() {
    const { name, text, help } = OPENING[this.#step] ?? { name: "", text: "", help: "" };
    return { name, text: this.hints ? help : text };
  }
  get steps() {
    return { step: this.#step, of: OPENING.length };
  }
  get circles() {
    return this.#step ? BOTH : FIRST;
  }
  get act() {
    return this.#here === 1 ? BEFORE : ON;
  }
  ready(here: number) {
    return here >= 0;
  }
  press(here: number, _: Sent, sound: (name: "right" | "place" | "tap") => void) {
    this.hints = 0;
    if (here === 1) this.#step--;
    else if (this.#step < OPENING.length - 1) this.#step++;
    else {
      this.over = true;
      this.on = false;
    }
    sound("place");
    return null;
  }
  hint() {
    this.hints = 1;
  }
  leave() {
    this.hints = 0;
  }
  step(dt: number, { low, here }: Parameters<Topic["step"]>[1]) {
    this.#here = here;
    this.#lessons.show((this.on && OPENING[this.#step]?.lesson) || null);
    this.#lessons.step(dt, this.on, low);
  }
}
