import * as T from "three";
import { BELL } from "./bell";
import { STORIES } from "./library";
import { MOMENT } from "./moment";
import { PAGES } from "./news";
import { opened } from "./open";
import { PRESS } from "./printer";
import { Known, LONG } from "./rounds";
import { DONE } from "./sofar";
import { SOUNDS } from "./sounds";
import { Choice, Words } from "./spots";
import type { Now } from "./stage";
import { THRICE } from "./thrice";
import { Trail } from "./trail";
import { WEEK } from "./week";

/** What one learns in the street, one after the other, where one comes to for it, and a line of it in a square of 24. */
const ORDER = [
  [
    "words",
    "מילים",
    [4.4, 6.5],
    "M4 4.500h16v11.500h-8.500l-4 4v-4H4zM9.300 13l2.700-6 2.700 6M10.200 11h3.600",
  ],
  [
    "sounds",
    "צלילים",
    SOUNDS,
    "M4 9.500v5h3.500l4.500 4v-13l-4.500 4zM15.300 9a4.200 4.200 0 0 1 0 6M17.800 6.500a7.800 7.800 0 0 1 0 11",
  ],
  ["now", "עכשיו", MOMENT, "M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M12 7.500v4.500"],
  [
    "days",
    "כל יום",
    WEEK,
    "M4 6h16v14H4zM4 10.500h16M8 3.500v4M16 3.500v4M8 15h.500M11.800 15h.500M15.600 15h.500",
  ],
  [
    "thrice",
    "שלושה זמנים",
    THRICE,
    "M7 12a2 2 0 1 0-4 0a2 2 0 1 0 4 0M14 12a2 2 0 1 0-4 0a2 2 0 1 0 4 0M21 12a2 2 0 1 0-4 0a2 2 0 1 0 4 0M7 12h3M14 12h3",
  ],
  ["bell", "הפעמון", BELL, "M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15zM10.500 21h3M12 5V3"],
  ["done", "כבר", DONE, "M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M8 12.500l3 3 5-6"],
  // There one mixes all of them, and its round is a newspaper.
  ["press", "העיתון", PRESS, "M6 3.500h12v17H6zM9 7h6M9 10.500h6v3.500h-6zM9 17h6"],
] as const;
const BOOK = "M12 6c-2-2-5-2.500-9-2v14c4-.500 7 0 9 2 2-2 5-2.500 9-2V4c-4-.500-7 0-9 2zM12 6v14";
/** From how far its circle and the arrows to it are seen, in metres. */
const SEES = 34;

/** What the stick and the button take of the page in its two lower corners, in its own dots, with a little air. */
const CONTROLS = { high: 172, stick: 152, button: 132 };

/** The place that comes next for whoever plays: the first one where a round wasn't found yet. In the end there are the stories. */
export function onward(language: string) {
  const next = ORDER.find(
    ([of], i) =>
      (i < 2 || of === "press" || opened(of)) &&
      new Known(language, of).many < (of === "press" ? PAGES : LONG),
  );
  return next
    ? { id: next[0] as string, name: next[1], at: next[2], drawing: next[3], first: next === ORDER[0] }
    : { id: "stories", name: "סיפורים", at: STORIES, drawing: BOOK, first: false };
}

/** In the street there is always one clear next step: arrows on the ground run to a circle that waits. */
export class Lead {
  readonly group = new T.Group();
  readonly #trail = new Trail();
  readonly words = new Words(18);
  /** Where its words stand, and the name of the place that is written there. */
  readonly at = new T.Vector3();
  name = "";
  readonly #seen = new T.Vector3();
  /** The place that it leads to now. */
  next: ReturnType<typeof onward> | null = null;
  #goal: Choice | null = null;
  #free = false;

  constructor() {
    this.group.add(this.#trail.mesh, this.words.mesh);
  }
  step({ dt, her, cam, page, calm, free }: Now, language: string | undefined) {
    if (free && !this.#free && language) {
      this.next = onward(language);
      const { name, at, first } = this.next;
      if (this.#goal?.x !== at[0] || this.#goal.z !== at[1]) {
        this.#drop();
        this.#goal = new Choice(at[0], at[1]);
        this.#goal.bare = true;
        this.#goal.calls = true;
        this.group.add(this.#goal.mesh);
      }
      this.words.write(`${first ? "מתחילים" : "ממשיכים"} כאן: ${name}`, "rtl");
      this.name = name;
      this.at.set(at[0], 0.02, at[1] + 1.15);
      this.#trail.to(at[0], at[1], 0.85);
    }
    this.#free = free && !!language;
    const goal = this.#goal;
    if (!goal) return;
    const far = Math.hypot(her.x - goal.x, her.z - goal.z);
    const on = this.#free && far < SEES;
    goal.shown = on;
    goal.step(dt, on && goal.has(her), calm);
    this.#trail.shown = on;
    this.#trail.step(dt, her, calm);
    this.words.shown = on && far > 1.2 && !this.#under(cam, page);
    this.words.step(dt, this.at, cam, page, calm);
  }
  /** They would come under the stick or the button: whoever is so close follows the arrows and the circle. */
  #under(cam: Now["cam"], page: Now["page"]) {
    const { x, y } = this.#seen.copy(this.at).project(cam);
    const [half] = this.words.half;
    const middle = ((x + 1) / 2) * page[0];
    const low = ((y + 1) / 2) * page[1] < CONTROLS.high;
    return low && (middle - half < CONTROLS.stick || middle + half > page[0] - CONTROLS.button);
  }
  #drop() {
    if (!this.#goal) return;
    this.group.remove(this.#goal.mesh);
    this.#goal.mesh.geometry.dispose();
    this.#goal.mesh.material.dispose();
  }
  dispose() {
    this.#drop();
    this.#trail.dispose();
    this.words.dispose();
  }
}
