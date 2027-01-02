import * as T from "three";
import { BELL } from "./bell";
import { STORIES } from "./library";
import { MOMENT } from "./moment";
import { PAGES } from "./news";
import { opened } from "./open";
import { PRESS } from "./press";
import { Known, LONG } from "./rounds";
import { DONE } from "./sofar";
import { SOUNDS } from "./sounds";
import { Choice, Words } from "./spots";
import type { Now } from "./stage";
import { THRICE } from "./thrice";
import { Trail } from "./trail";
import { WEEK } from "./week";

/** What one learns in the street, one after the other, and where one comes to for it. */
const ORDER = [
  ["words", "מילים", [4.4, 6.5]],
  ["sounds", "צלילים", SOUNDS],
  ["now", "עכשיו", MOMENT],
  ["days", "כל יום", WEEK],
  ["thrice", "שלושה זמנים", THRICE],
  ["bell", "הפעמון", BELL],
  ["done", "כבר", DONE],
  // There one mixes all of them, and its round is a newspaper.
  ["press", "העיתון", PRESS],
] as const;
/** From how far its circle and the arrows to it are seen, in metres. */
const SEES = 34;

/** What the stick and the button take of the page in its two lower corners, in its own dots, with a little air. */
const CONTROLS = { high: 172, stick: 152, button: 132 };

/** The place that comes next for whoever plays: the first one where a round wasn't found yet. In the end there are the stories. */
export function onward(language: string) {
  const next = ORDER.find(([of], i) => (i < 2 || of === "press" || opened(of)) && new Known(language, of).many < (of === "press" ? PAGES : LONG));
  return next
    ? { name: next[1], at: next[2], first: next === ORDER[0] }
    : { name: "סיפורים", at: STORIES, first: false };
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
  #goal: Choice | null = null;
  #free = false;

  constructor() {
    this.group.add(this.#trail.mesh, this.words.mesh);
  }
  step({ dt, her, cam, page, calm, free }: Now, language: string | undefined) {
    if (free && !this.#free && language) {
      const { name, at, first } = onward(language);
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
