import { sentence } from "@brainy/language";
import type { Act, Task } from "@brainy/world/town";
import {
  beingOnGround,
  type Choice,
  GARDEN_LAB,
  type KinPicture,
  type Lesson,
  Lessons,
  lined,
  paintKin,
  type Sent,
  type Shape,
} from "@brainy/world/town/plays";
import { KIN_POINTS, Kin, type KinPoint, type KinState } from "../logic";
import { ON } from "./jelly";
import { KIN_SIGN } from "./kin-sign";
import { kin as street } from "./kin-street";
import { kinWords, nameOf } from "./kin-words";
import type { Topic } from "./topic";

const GUESS: Act = { name: "לנחש", drawing: "M4.500 12.500l5 5L19.500 7" };
const COMPARE: Act = {
  name: "להשוות",
  drawing: "M10.500 4a6.500 6.500 0 1 0 0 13a6.500 6.500 0 0 0 0-13M15.500 15.500L20.500 20.500",
};
const NEXT: readonly Choice[] = [{ draw: lined(ON.drawing) }];
const POINTS: Readonly<Record<KinPoint, readonly [name: string, drawing: string, side: "left" | "right"]>> = {
  protein: [
    "חלבון",
    "M6.500 8a2.800 2.800 0 1 0 .01 0M12.500 11.500a2.800 2.800 0 1 0 .01 0M18 6a2.800 2.800 0 1 0 .01 0M8.800 12.300l1.200.800M14.500 12.300l2-1.700",
    "left",
  ],
  sure: ["בטוח?", "M12 3.500a8.500 8.500 0 1 0 .01 0M8 12.200l2.800 2.800L16 9.500", "left"],
  time: [
    "זמן",
    "M12 21v-5M12 16c0-5-6-4-6-12M12 16c0-5 6-4 6-12M15.300 11.500c-1.800-1.500-2.300-3.500-2.300-6",
    "right",
  ],
};
/** So many ways the small lights rise when one found out. */
const LIGHTS = 3;

/** Who is close to whom, as one of the things to do in the laboratory. */
export class KinTopic implements Topic {
  readonly sign = KIN_SIGN;
  readonly #kin: Kin;
  readonly #lessons: Lessons;
  #of: KinState | null = null;
  #lesson: Lesson | null = null;
  #picture = "";
  #points: Task["points"];
  #circles: { of: string; all: readonly Choice[] } = { of: "", all: [] };
  on = false;

  constructor(calm: boolean) {
    const task = street.packs[0]?.items[0];
    if (!task) throw new Error("There is nobody to compare");
    this.#kin = new Kin(task);
    this.#lessons = new Lessons(GARDEN_LAB, calm);
  }
  get thing() {
    return this.#lessons;
  }
  get covers() {
    return this.#lessons.covers;
  }
  get hints() {
    return this.#kin.state.hints;
  }
  /** Both were compared, and one sees who is the closer one. */
  get over() {
    return this.#kin.state.part === "tree";
  }
  /** Whoever comes back finds it as it was left. */
  open() {
    this.on = true;
  }
  back() {
    this.on = false;
    this.#kin.leave();
  }
  words() {
    return kinWords(this.#kin);
  }
  /** What is on the glass and at its sides, made anew only when something changed. */
  #read() {
    const { state } = this.#kin;
    if (state === this.#of) return;
    const { point, page, opened } = state;
    // The same picture is the same thing, or it would be painted again.
    const picture = this.#pictureOf(state);
    const now = JSON.stringify(picture);
    if (now !== this.#picture) this.#lesson = { id: "own", paint: (c, r) => paintKin(c, r, picture) };
    this.#picture = now;
    this.#of = state;
    this.#points = KIN_POINTS.map((id) => {
      const [name, drawing, side] = POINTS[id];
      const more = page + 1 < this.#kin.pages(id);
      return {
        id,
        name,
        drawing,
        side,
        open: id !== point ? undefined : more ? ("more" as const) : ("last" as const),
        seen: opened.includes(id) || undefined,
      };
    });
  }
  #pictureOf({ part, three, two, guess, shown, point, page, found }: KinState): KinPicture {
    const kin = this.#kin;
    const [who, near, far] = [three.who, three.near, three.far] as [Shape, Shape, Shape];
    const count = (other: string): KinPicture => ({
      see: "count",
      who,
      other: other as Shape,
      many: kin.between(who, other),
      of: kin.places,
      says: "חרוזים אחרים",
    });
    if (point === "protein") {
      // The number of the one that one asked about, so that the ring there says nothing new of who is close.
      const other = two[shown ?? -1];
      if (page && other) return count(other);
      return { see: "protein", who, of: kin.being(who)?.beads ?? kin.places, says: "חרוזים בשרשרת" };
    }
    if (point) return { see: point };
    if (part === "ask") return { see: "ask", who, two: two as readonly [Shape, Shape] };
    if (part === "tree") {
      const many = [kin.between(who, near), kin.between(who, far)] as const;
      return { see: "tree", who, near, far, many, lights: found % LIGHTS };
    }
    const other = two[shown ?? -1];
    return other ? count(other) : { see: "near", who, other: (two[guess ?? 0] ?? near) as Shape };
  }
  get points() {
    this.#read();
    return this.#points;
  }
  point(id: string) {
    this.#kin.press(id as KinPoint);
  }
  get #goesOn() {
    return this.#kin.done || this.#kin.state.part === "tree";
  }
  /** The two that one chooses from, and one arrow where both were compared. */
  get circles() {
    if (this.#goesOn) return NEXT;
    const { two } = this.#kin.state;
    if (this.#circles.of !== `${two}`)
      this.#circles = {
        of: `${two}`,
        all: two.map((id) => ({ draw: beingOnGround(id as Shape), under: sentence(nameOf(id)) })),
      };
    return this.#circles.all;
  }
  get act() {
    if (this.#goesOn) return ON;
    return this.#kin.state.part === "ask" ? GUESS : COMPARE;
  }
  ready(here: number) {
    if (here < 0) return false;
    const { part, shown, point } = this.#kin.state;
    return part !== "look" || this.#goesOn || !!point || shown !== here;
  }
  press(here: number, _: Sent, sound: (name: "right" | "place" | "tap") => void) {
    const kin = this.#kin;
    if (this.#goesOn) {
      const found = kin.done;
      kin.on();
      sound(found ? "right" : "place");
    } else if (kin.state.part === "ask") {
      kin.guess(here);
      sound("place");
    } else {
      kin.look(here);
      sound("tap");
    }
    return null;
  }
  hint() {
    this.#kin.hint();
  }
  leave() {
    this.#kin.leave();
  }
  step(dt: number, { low }: Parameters<Topic["step"]>[1]) {
    this.#read();
    this.#lessons.show(this.on ? this.#lesson : null);
    this.#lessons.step(dt, this.on, low);
  }
}
