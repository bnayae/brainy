import type { Act } from "@brainy/world/town";
import {
  type Choice,
  GARDEN_LAB,
  Jelly,
  type Laboratory,
  labAt,
  lined,
  type Sent,
  threeOf,
} from "@brainy/world/town/plays";
import { buildOf, Glow, type GlowState } from "../logic";
import { jelly as street } from "./jelly-street";
import { jellyWords, LINKS } from "./jelly-words";
import type { Topic } from "./topic";

const PUT: Act = { name: "להוסיף את האותיות", drawing: "M12 21V7M6.500 12.500L12 7l5.500 5.500M5 3h14" };
export const SWAP: Act = {
  name: "להחליף את האות",
  drawing: "M8 4v14M4.500 14.500L8 18l3.500-3.500M16 20V6M12.500 9.500L16 6l3.500 3.500",
};
/** How wide the light is behind three letters, and behind one. */
const THREE = 2.9;
const ONE = 1.5;

/** The jellyfish that gives light, as one of the things to do in the laboratory. */
export class JellyTopic implements Topic {
  readonly sign: Choice = {
    draw: lined(
      "M3.500 12.500c0-5.500 3.700-9 8.500-9s8.500 3.500 8.500 9c-2.800 1.700-14.200 1.700-17 0z",
      "M7 14.500c1.200 2-1.200 3.500 0 6M12 15v6.500M17 14.500c1.200 2-1.200 3.500 0 6",
    ),
    under: "מדוזה",
  };
  readonly #glow: Glow;
  readonly #lab: Laboratory;
  readonly thing: Jelly;
  #shown: GlowState | null = null;
  #circles: { of: string; all: readonly Choice[] } = { of: "", all: [] };
  on = false;

  constructor(lab: Laboratory, calm: boolean) {
    const task = street.packs[0]?.items[0];
    if (!task) throw new Error("There is no jellyfish");
    this.#glow = new Glow(task);
    this.#lab = lab;
    this.thing = new Jelly(GARDEN_LAB, calm);
  }
  get covers() {
    return this.thing.covers;
  }
  get hints() {
    return this.#glow.state.hints;
  }
  open() {
    this.on = true;
    this.#glow.open();
  }
  back() {
    this.on = false;
  }
  words() {
    return jellyWords(this.#glow);
  }
  get act() {
    return this.#glow.next ? PUT : SWAP;
  }
  ready(here: number) {
    const { next, state } = this.#glow;
    return !this.#lab.rises && here >= 0 && !(next && state.tried.includes(state.choices[here] ?? ""));
  }
  /** What lies in the circles now. It stays the same thing until something of it changes. */
  get circles(): readonly Choice[] {
    const { next, state, task } = this.#glow;
    const of = next ? `${state.choices} ${state.tried}` : state.letters;
    if (of !== this.#circles.of) {
      const all = next
        ? state.choices.map((c): Choice => ({ draw: drawnOnce(c), off: state.tried.includes(c) }))
        : task.changes.map(
            ({ at }): Choice => ({
              draw: drawnOnce(state.letters.slice(at - (at % 3), at - (at % 3) + 3), at % 3),
            }),
          );
      this.#circles = { of, all };
    }
    return this.#circles.all;
  }
  /** Which of the nine letters a choice is about: for three of them the one in the middle. */
  #at(here: number) {
    const { next, state, task } = this.#glow;
    return next ? state.letters.length + 1 : (task.changes[here]?.at ?? 4);
  }
  #aim(here: number): [x: number, y: number, z: number] {
    const [x, z] = labAt(GARDEN_LAB, this.thing.xOf(this.#at(here)), 1.5);
    return [x, 2.05, z];
  }
  press(here: number, sent: Sent, sound: (name: "right" | "tap") => void) {
    sent.go(this.#aim(here), () => sound(this.#does(here) ? "right" : "tap"));
    return null;
  }
  /** Does what was chosen. Says whether it came out as it was meant. */
  #does(here: number): boolean {
    const x = this.thing.xOf(this.#at(here));
    if (this.#glow.next) {
      if (!this.#glow.build(here)) return false;
      // Nine letters are a whole, and the light goes up.
      if (!this.#glow.next) this.#lab.send(0);
      return true;
    }
    this.#glow.change(here);
    this.#lab.send(x);
    return true;
  }
  hint() {
    this.#glow.hint();
  }
  leave() {
    this.#glow.leave();
  }
  step(dt: number, { on, strip, low, here }: Parameters<Topic["step"]>[1]) {
    const { state, next, links, light, task } = this.#glow;
    const { rises } = this.#lab;
    if (this.on && state !== this.#shown && !(rises && !next && !state.last)) {
      this.#shown = state;
      const wrong = next ? state.tried.at(-1) : undefined;
      const tried = wrong ? buildOf(wrong) : null;
      const at = next
        ? wrong
          ? links.length
          : links.length - 1
        : state.last
          ? Math.floor(state.last.at / 3)
          : -1;
      const named = LINKS[tried ?? links[at] ?? ""];
      this.thing.show({
        letters: state.letters,
        links,
        tried,
        named: named && at >= 0 ? { at, name: named[0], formula: named[1] } : null,
        light,
      });
    }
    const hot =
      !on || (!next && here < 0) || here >= task.changes.length + (next ? 1 : 0) ? null : this.#at(here);
    this.thing.step(dt, {
      on: this.on,
      strip,
      hot: hot === null ? null : this.thing.xOf(hot),
      wide: next ? THREE : ONE,
      wave: this.#lab.wave,
      low,
    });
  }
}
const pictures = new Map<string, NonNullable<Choice["draw"]>>();
/** The same three letters are the same picture, or the circle would be painted again each time. */
function drawnOnce(three: string, meant?: number) {
  const key = `${three}${meant ?? ""}`;
  const old = pictures.get(key) ?? threeOf(three, meant);
  pictures.set(key, old);
  return old;
}
