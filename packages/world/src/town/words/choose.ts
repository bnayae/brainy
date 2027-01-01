import * as T from "three";
import type { Task } from "../lab/data";
import type { PlaceScene } from "../scene";
import { ASIDE, Line } from "./line";
import { type Language, languages } from "./pack";
import { Choice, letters, Words } from "./spots";
import type { Hands, Now, Shot, Stage } from "./stage";

/** Where the circles are, before the line. */
const Z = 14.2;
/** The entrance goes as far as this. */
const INSIDE = 10;
/** Whoever wants another language steps here, at the side, and comes before the line again. */
const DOOR = [-4.7, 15.2] as const;
const BEFORE = [-0.3, 16.2] as const;
/** Where somebody stops before the stall. */
const STALL = [4.35, 5.5] as const;

/** At the entrance: which language is learned here. Until it is chosen nothing is written in the street. */
export class Choose implements Stage {
  readonly ground = new T.Group();
  readonly line: Line;
  readonly #open = languages.filter((l) => l.pack);
  readonly #spots: { of: Language; spot: Choice; name: Words }[];
  readonly #hands: Hands;
  readonly #letters: ReturnType<typeof letters>;
  readonly #onChosen: (language: Language, from: [number, number]) => void;
  readonly #door = new Choice(...DOOR);
  readonly #sign = new Words(18);
  #language: Language | null;
  #at: Language | null = null;
  /** Seconds since it was chosen. Below 0 it wasn't yet. */
  #since = -1;
  #hints = 0;
  /** A page that was touched, and is still closed. */
  #closed: Language | null = null;

  constructor(
    scene: PlaceScene,
    hands: Hands,
    language: Language | null,
    onChosen: (language: Language, from: [number, number]) => void,
  ) {
    this.#hands = hands;
    this.#language = language;
    this.#onChosen = onChosen;
    this.line = new Line(scene, !language);
    this.#letters = letters(this.#open.map((l) => l.letter));
    this.#spots = this.#open.map((of, i) => {
      const spot = new Choice(languages.indexOf(of) ? ASIDE : -ASIDE, Z);
      spot.paint(this.#letters.map, this.#letters.at(i));
      const name = new Words(19);
      name.write(of.name, "rtl");
      this.ground.add(spot.mesh, name.mesh);
      return { of, spot, name };
    });
    this.#door.paint(this.#letters.map, this.#letters.at(0));
    this.#sign.write("שפה", "rtl");
    this.ground.add(this.#door.mesh, this.#sign.mesh);
  }
  /** It asks: nothing was chosen yet, or somebody came back to choose again. */
  get #asks() {
    return this.#since < 0;
  }
  holds(x: number, z: number, was: boolean) {
    if (!this.#language || (was && !this.#asks)) return z > INSIDE && Math.abs(x) < 9;
    // Later one comes back to it, and whoever only walks by isn't asked.
    if (was) return this.#spots.some(({ spot }) => Math.hypot(x - spot.x, z - spot.z) < 2.2);
    return Math.hypot(x - DOOR[0], z - DOOR[1]) < 0.7;
  }
  view(up: boolean): Shot {
    return up
      ? { at: [0, 3.7, 24.3], to: [0, 2.5, 10.3], fov: 57 }
      : { at: [0, 3.1, 23.6], to: [0, 2.5, 10.3], fov: 43 };
  }
  share(_: number, z: number) {
    // Whoever comes out of the gate is beside the camera, so it waits until they are before it.
    return 1 - T.MathUtils.smoothstep(z, 17.4, 20);
  }
  facing(x: number, z: number) {
    return Math.atan2((this.#at ? -ASIDE : 0) - x, 11 - z);
  }
  begin() {
    this.#since = -1;
    if (this.#language) this.#hands.run(...BEFORE);
  }
  leave() {
    this.#since = -1;
    this.#hints = 0;
    this.#closed = null;
  }
  says(): Task {
    const { pack, name } = this.#language ?? {};
    if (!this.#asks && pack)
      return {
        name: pack.hello,
        text: `הרחוב עבר ל${name}. בדוכן כבר מחכות מילים.`,
        act: "go",
        of: "הדוכן",
        ready: this.#since > 1.2,
      };
    return {
      name: "איזו שפה לומדים?",
      text: this.#closed
        ? `${this.#closed.name} עוד לא נפתחה. בינתיים לומדים אנגלית.`
        : this.#hints
          ? "הולכים אל העיגול שלפני הדף הפתוח, ולוחצים. דף מגולגל הוא שפה שעוד לא נפתחה."
          : "עומדים בעיגול ולוחצים, והרחוב נפתח.",
      act: "pick",
      of: this.#at?.name,
      ready: !!this.#at,
      asks: { id: "language", missed: false, hints: this.#hints },
    };
  }
  act() {
    if (!this.#asks) return this.#since > 1.2 ? this.#hands.run(...STALL) : undefined;
    const it = this.#spots.find((s) => s.of === this.#at);
    if (!it) return;
    this.#language = it.of;
    this.#since = 0;
    this.#hands.sound("right");
    this.#hands.glad();
    this.#onChosen(it.of, [it.spot.x, it.spot.z]);
  }
  /** Somebody touched a page that is still rolled up. */
  tells(page: Language) {
    if (!this.#asks) return;
    this.#closed = page;
    this.#hands.sound("tap");
  }
  hint() {
    this.#closed = null;
    this.#hints++;
    this.#hands.sound("tap");
  }
  circles() {
    return this.#spots.map((s) => s.spot).filter((s) => s.shown);
  }
  step(now: Now) {
    const { dt, her, up, calm, here, cam, page, free } = now;
    if (this.#since >= 0) this.#since += dt;
    this.#at = null;
    this.line.down = !this.#language || (here && (this.#asks || this.#since < 0.8));
    this.line.step(dt, up, calm);
    const near = her.z > 8;
    const back = !!this.#language && free;
    this.#door.shown = this.#sign.shown = near && back;
    this.#door.step(dt, false, calm);
    this.#sign.step(dt, new T.Vector3(DOOR[0], 0.02, DOOR[1] + 1.25), cam, page, calm);
    for (const { of, spot, name } of this.#spots) {
      const inside = here && this.#asks && spot.has(her);
      if (inside) {
        this.#at = of;
        this.#closed = null;
      }
      spot.shown = near && (here || !this.#language);
      spot.calls = near && !this.#language && !inside;
      spot.step(dt, inside || (here && !this.#asks && of === this.#language), calm);
      name.shown = near && (here || !this.#language);
      name.step(dt, new T.Vector3(spot.x, 0.02, spot.z + 1.25), cam, page, calm);
    }
  }
  dispose() {
    this.line.dispose();
    this.#letters.map.dispose();
    this.#sign.dispose();
    for (const { name } of this.#spots) name.dispose();
  }
}
