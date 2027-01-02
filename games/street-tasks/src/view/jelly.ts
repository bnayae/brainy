import { dir } from "@brainy/language";
import type { Act, Task } from "@brainy/world/town";
import {
  type Choice,
  GARDEN_LAB,
  Jelly,
  type Laboratory,
  type Lesson,
  Lessons,
  labAt,
  lined,
  type Material,
  oneOf,
  type Sent,
  threeOf,
} from "@brainy/world/town/plays";
import { CLUES, Glow, type GlowState, INTRO, PAGES, type PointId, rewritten } from "../logic";
import { BASES } from "./cell-words";
import { jelly as street } from "./jelly-street";
import { jellyWords, LIGHT, LINKS } from "./jelly-words";
import type { Topic } from "./topic";

const PUT: Act = { name: "להוסיף את האותיות", drawing: "M12 21V7M6.500 12.500L12 7l5.500 5.500M5 3h14" };
export const SWAP: Act = {
  name: "להחליף את האות",
  drawing: "M8 4v14M4.500 14.500L8 18l3.500-3.500M16 20V6M12.500 9.500L16 6l3.500 3.500",
};
const LAMP = [
  "M9.500 17.500h5M10.500 20.500h3",
  "M12 3.500a5.500 5.500 0 0 0-3.300 9.900c.800.700 1.300 1.500 1.300 2.400h4c0-.900.500-1.700 1.300-2.400a5.500 5.500 0 0 0-3.300-9.900z",
] as const;
const LIGHTS: Act = { name: "להאיר", drawing: LAMP.join("") };
const [LEFT, RIGHT] = ["M19 12H6M11.500 6l-6 6 6 6", "M5 12h13M12.500 6l6 6-6 6"];
/** On is where one reads to. */
export const ON: Act = { name: "הלאה", drawing: dir === "ltr" ? RIGHT : LEFT };
export const BEFORE: Act = { name: "צעד אחורה", drawing: dir === "ltr" ? LEFT : RIGHT };
const on: Choice = { draw: lined(ON.drawing) };
const before: Choice = { draw: lined(BEFORE.drawing) };
const lamp: Choice = { draw: lined(...LAMP), under: "להאיר" };
export const FIRST: readonly Choice[] = [on];
export const BOTH: readonly Choice[] = [on, before];
/** How wide the light is behind three letters. */
const THREE = 2.9;

const POINTS: Record<PointId, readonly [name: string, drawing: string]> = {
  dna: [
    "DNA",
    "M8 3c0 6 8 6 8 9s-8 3-8 9M16 3c0 6-8 6-8 9s8 3 8 9M9 5.500h6M9 18.500h6M10.500 8.700h3M10.500 15.300h3",
  ],
  chain: [
    "חלבון",
    "M6.500 8a2.800 2.800 0 1 0 .010 0M12.500 11.500a2.800 2.800 0 1 0 .010 0M18 6a2.800 2.800 0 1 0 .010 0M8.800 12.300l1.200.800M14.500 12.300l2-1.700",
  ],
  light: ["אור", LAMP.join("")],
  place: [
    "מקום",
    "M4.500 11.500a2.500 2.500 0 1 0 .010 0M19.500 11.500a2.500 2.500 0 1 0 .010 0M12 11a3 3 0 1 0 .010 0M12 3.500v4.500M10 6l2 2 2-2M7 14h2M15 14h2",
  ],
  colour: [
    "צבע",
    "M12 3.500c3.500 4.300 5.500 7.200 5.500 10a5.500 5.500 0 0 1-11 0c0-2.800 2-5.700 5.500-10zM9.500 14a2.700 2.700 0 0 0 2.500 2.800",
  ],
  letters: ["אותיות", "M3 7.500h5v8H3zM9.500 7.500h5v8h-5zM16 7.500h5v8h-5zM5.500 19h13"],
};
const material = (link: string): Material => [link, ...(LINKS[link] ?? ["", ""])];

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
  readonly #lessons: Lessons;
  /** The same explanation is the same thing, or it would be painted again in every picture. */
  readonly #told = new Map<string, Lesson>();
  #shown: GlowState | null = null;
  #circles: { of: string; all: readonly Choice[] } = { of: "", all: [] };
  #points: { of: GlowState | null; all: Task["points"] } = { of: null, all: undefined };
  #here = -1;
  on = false;

  constructor(lab: Laboratory, calm: boolean) {
    const task = street.packs[0]?.items[0];
    if (!task) throw new Error("There is no jellyfish");
    this.#glow = new Glow(rewritten(task, Math.random));
    this.#lab = lab;
    this.thing = new Jelly(GARDEN_LAB, calm);
    this.#lessons = new Lessons(GARDEN_LAB, calm);
    this.thing.group.add(this.#lessons.group);
  }
  get covers() {
    return this.thing.covers;
  }
  /** One went through what DNA is, and needn't hear it again. */
  get knows() {
    return this.#glow.state.part !== "intro";
  }
  get hints() {
    return this.#glow.state.hints;
  }
  get over() {
    return this.#glow.state.part === "free";
  }
  /** Whoever comes back finds it as it was left. */
  open() {
    this.on = true;
  }
  back() {
    this.on = false;
    this.#glow.leave();
  }
  words() {
    return jellyWords(this.#glow, this.#here);
  }
  get steps() {
    const { part, step } = this.#glow.state;
    return part === "intro" ? { step, of: INTRO } : undefined;
  }
  get points(): Task["points"] {
    const { state, points, nextPoint } = this.#glow;
    if (state !== this.#points.of) {
      const { point, page, seen } = state;
      const all = points.map((id) => ({
        id,
        name: POINTS[id][0],
        drawing: POINTS[id][1],
        side: (CLUES as readonly string[]).includes(id) ? ("right" as const) : ("left" as const),
        open: id !== point ? undefined : page + 1 < (PAGES[id] ?? 1) ? ("more" as const) : ("last" as const),
        seen: seen.includes(id) || undefined,
        next: id === nextPoint || undefined,
      }));
      this.#points = { of: state, all: all.length ? all : undefined };
    }
    return this.#points.all;
  }
  point(id: string) {
    this.#glow.press(id as PointId);
  }
  /** Whoever stands at the lamp once it gave what was asked for goes on from there. */
  get #goesOn() {
    return this.#glow.done && this.#here === 3;
  }
  get act() {
    const { part } = this.#glow.state;
    if (part === "intro") return this.#here === 1 ? BEFORE : ON;
    if (part === "build") return PUT;
    if (part === "lit" || this.#goesOn) return ON;
    return this.#here === 3 ? LIGHTS : SWAP;
  }
  ready(here: number) {
    const { state, done } = this.#glow;
    if (this.#lab.rises || here < 0) return false;
    if (state.part === "build") return !state.tried.includes(state.choices[here] ?? "");
    return !this.#glow.changes || here < 3 || done || !state.tested;
  }
  /** What lies in the circles now. It stays the same thing until something of it changes. */
  get circles(): readonly Choice[] {
    const { state, middle } = this.#glow;
    const { part, step, choices, tried } = state;
    if (part === "lit" || (part === "intro" && !step)) return FIRST;
    if (part === "intro") return BOTH;
    const of = part === "build" ? `${choices} ${tried}` : middle;
    if (of !== this.#circles.of) {
      const all =
        part === "build"
          ? choices.map((c): Choice => ({ draw: drawnOnce(c), off: tried.includes(c) }))
          : [...[...middle].map((l): Choice => ({ draw: drawnOnce(l) })), lamp];
      this.#circles = { of, all };
    }
    return this.#circles.all;
  }
  /** Where the letters are that one is about to put there or to try. */
  #aim(at: number): [x: number, y: number, z: number] {
    const [x, z] = labAt(GARDEN_LAB, this.thing.xOf(at), 1.5);
    return [x, 2.05, z];
  }
  press(here: number, sent: Sent, sound: (name: "right" | "place" | "tap") => void) {
    const glow = this.#glow;
    const { part, letters } = glow.state;
    if (part === "intro" || part === "lit" || this.#goesOn) {
      if (part === "intro" && here === 1) glow.before();
      else glow.on();
      sound("place");
    } else if (part === "build") {
      sent.go(this.#aim(letters.length + 1), () => {
        const right = glow.build(here);
        // Nine letters are a whole, and the light goes up.
        if (right && !glow.next) this.#lab.send(0);
        sound(right ? "right" : "tap");
      });
    } else if (here < 3) {
      glow.turn(here);
      sound("tap");
    } else
      sent.go(this.#aim(4), () => {
        const right = glow.test();
        this.#lab.send(this.thing.xOf(4));
        sound(right ? "right" : "tap");
      });
    return null;
  }
  hint() {
    this.#glow.hint();
  }
  leave() {
    this.#glow.leave();
  }
  /** What is explained now, and nothing when the jellyfish itself is what one looks at. */
  #lesson(): Lesson | null {
    const { state, task } = this.#glow;
    const { part, step, point, page } = state;
    const key = part === "intro" ? `step${step}` : point ? `${point}${page}` : "";
    if (!key || key === "step0") return null;
    const old = this.#told.get(key);
    if (old) return old;
    const lit = Object.entries(task.lights).filter(([, light]) => light !== "faint");
    const first = task.links[0]?.letters ?? "";
    const make = (): Lesson => {
      switch (key) {
        case "step1":
        case "dna0":
          return { id: "cell" };
        case "dna1":
          return {
            id: "bases",
            all: (["A", "T", "G", "C"] as const).map((l) => [l, BASES[l].name, BASES[l].formula] as const),
          };
        case "step2":
          return { id: "three", letters: first, link: material(this.#glow.linkOf(first)) };
        case "light0":
          return { id: "ring", link: material("Y") };
        case "light1":
          return { id: "more", yellow: "צהוב", red: "אדום" };
        case "place0":
          return { id: "place" };
        case "colour0":
          return {
            id: "colours",
            rows: lit.map(([l, light]) => ({ link: material(l), light, says: LIGHT[light] })),
          };
        case "letters0":
          return {
            id: "letters",
            rows: lit.map(([l]) => ({ link: material(l), threes: this.#glow.threes(l) })),
          };
        default:
          return { id: "chain" };
      }
    };
    const made = make();
    this.#told.set(key, made);
    return made;
  }
  step(dt: number, { on, strip, low, here }: Parameters<Topic["step"]>[1]) {
    this.#here = here;
    const glow = this.#glow;
    const { state, next, links, light, task, changes } = glow;
    const { part, step, letters, tested, fresh } = state;
    const { rises } = this.#lab;
    // What was built or tried is seen when the light comes up to the glass.
    if (this.on && state !== this.#shown && !(rises && tested)) {
      this.#shown = state;
      const wrong = next ? state.tried.at(-1) : undefined;
      const tried = wrong ? glow.linkOf(wrong) : null;
      const at = next ? (wrong ? links.length : links.length - 1) : changes && tested && !fresh ? 1 : -1;
      const named = LINKS[tried ?? links[at] ?? ""];
      const first = task.links[0]?.letters ?? "";
      const begins = part === "intro";
      this.thing.show({
        letters: begins ? (step === 2 ? first : "") : letters,
        links: begins ? [] : links,
        tried,
        named: named && at >= 0 ? { at, name: named[0], formula: named[1] } : null,
        light: begins ? "green" : light,
        frame: changes,
      });
    }
    this.#lessons.show(this.#lesson());
    this.#lessons.step(dt, this.on, low);
    const hot = on && next && here >= 0 ? letters.length + 1 : null;
    this.thing.step(dt, {
      on: this.on,
      strip: part === "intro" && step !== 2 ? 0 : strip,
      hot: hot === null ? null : this.thing.xOf(hot),
      wide: THREE,
      wave: this.#lab.wave,
      low,
      behind: this.#lessons.covers,
    });
  }
  dispose() {
    // It hangs on the jellyfish, which knows how to let go only of what is its own.
    this.#lessons.group.removeFromParent();
    this.#lessons.dispose();
    this.thing.dispose();
  }
}
const pictures = new Map<string, NonNullable<Choice["draw"]>>();
/** The same letters are the same picture, or the circle would be painted again each time. */
function drawnOnce(letters: string) {
  const old = pictures.get(letters) ?? (letters.length > 1 ? threeOf(letters) : oneOf(letters));
  pictures.set(letters, old);
  return old;
}
