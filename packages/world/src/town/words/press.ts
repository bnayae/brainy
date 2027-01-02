import { Example, type Showing, show } from "@brainy/game-sdk";
import * as T from "three";
import type { Task } from "../lab/data";
import type { PlaceScene } from "../scene";
import type { Walk } from "../walk";
import { Eye } from "./cast";
import { own } from "./goods";
import { pressed } from "./helps";
import { Kit } from "./kit";
import { STORIES } from "./library";
import {
  type Asked,
  another,
  ask,
  clipsOf,
  counted,
  type Form,
  first,
  issue,
  known,
  line,
  means,
  PAGES,
  photos,
  type Story,
  simpler,
  verb,
} from "./news";
import { FRONT, Plates, printBeside, printFront, printSheet, SHARP, SHEET } from "./newsprint";
import type { Language, Pack } from "./pack";
import { HARD, HINTS, Known, STEPS } from "./rounds";
import { Choice, plain, Words } from "./spots";
import type { Hands, Now, Shot, Stage } from "./stage";
import { recordingOf } from "./voice";

/** The printing press, and how it is turned. The sheet hangs before it, and the circles are before the sheet. */
const AT = [-4.8, -6] as const;
const TURN = 0.42;
const [SIN, COS] = [Math.sin(TURN), Math.cos(TURN)];
const SHEET_AT = 4.78;
const ROW = 8.7;
const NEXT = 1.72;
/** The sheet: how wide and how high it is, and where its middle is. */
const [WIDE, TALL, MIDDLE] = [4.18, 3.8, 2.72];
const TOP = MIDDLE + TALL / 2 + 0.06;
/** So far to the side of the press, and so far before it. */
const from = (u: number, v: number) => [AT[0] + u * COS + v * SIN, AT[1] - u * SIN + v * COS] as const;
/** Where somebody stops before the circles: between two of them, so that they hide no words. */
export const PRESS = from(0.86, 10.1);
/** Seconds until the button goes on, until something is said, how long a new picture is looked at from close by, how long the press prints, and how long a new sheet rolls down. */
const GOES = 1.2;
const COMES = 0.5;
const LOOKS = 2.4;
const PRINTS = 0.8;
const ROLLS = 0.35;
/** The ways in which a sentence is printed. Never the same one twice in a row. */
const WAYS = 3;
/** So often the sentence is drawn while it is printed. */
const DRAWN = 12;

/**
 * The press prints the newspaper of the street. Each picture tells when something happens, its sentence has no verb yet,
 * and one finds the one that is true of the picture. Four of them make a newspaper, and each one is another.
 */
export class Press implements Stage {
  readonly ground = new T.Group();
  readonly #hands: Hands;
  readonly #kit: Kit;
  readonly #plates: Plates;
  readonly #c: CanvasRenderingContext2D;
  readonly #map: T.Texture;
  readonly #sheet: T.Mesh;
  readonly #spots: { spot: Choice; name: Words; under: T.Vector3 }[];
  readonly #eye = new Eye();
  #pack: Pack | null = null;
  #language = "";
  #known: Known | null = null;
  #may: readonly Form[] = [];
  /** The newspaper, which of its pictures is asked about, and the number of the issue. */
  #all: Story[] = [];
  #on = 0;
  #number = 0;
  #asked: Asked | null = null;
  #missed = new Set<Form>();
  #misses = 0;
  /** `waits`: the pictures aren't here yet. */
  #phase: "waits" | "ask" | "miss" | "right" | "done" = "waits";
  #t = 0;
  #said = true;
  #at = -1;
  #hints = 0;
  /** One looks at the sheet from close by, until somebody goes somewhere. */
  #near = false;
  #way = 0;
  /** How much of the sentence is on the paper, in steps, and for how long the sheet has hung there. */
  #drawn = DRAWN;
  #hangs = 9;
  /** The whole newspaper as a picture. */
  #front = "";
  /** Another picture that one looks at step by step, while one's own waits. */
  readonly #example = new Example<{ story: Story; step: number }>();
  #looked = 0;
  #here = false;
  readonly #was = new T.Vector3();
  #gone = false;

  constructor(scene: PlaceScene, hands: Hands, walk: Walk, signal: AbortSignal) {
    this.#hands = hands;
    this.#kit = new Kit(scene);
    this.#plates = new Plates(signal);
    const canvas = Object.assign(document.createElement("canvas"), {
      width: SHEET[0] * SHARP,
      height: SHEET[1] * SHARP,
    });
    this.#c = canvas.getContext("2d") as CanvasRenderingContext2D;
    printSheet(this.#c, new Map(), null, "");
    const printed = this.#kit.painted(canvas);
    this.#map = printed.uniforms.map?.value as T.Texture;
    const hang = (shape: T.BufferGeometry, m: T.ShaderMaterial) => {
      const o = this.#kit.mesh(shape, m);
      o.position.set(AT[0], 0, AT[1]);
      o.rotation.y = TURN;
      this.ground.add(o);
      return o;
    };
    this.#sheet = hang(new T.PlaneGeometry(WIDE, TALL).translate(0, MIDDLE, SHEET_AT + 0.02), printed);
    const wood = this.#kit.flat("#6b4a30");
    for (const [w, h, x, y] of [
      [WIDE + 0.4, 0.14, 0, TOP],
      [0.13, TOP, -WIDE / 2 - 0.11, TOP / 2],
      [0.13, TOP, WIDE / 2 + 0.11, TOP / 2],
    ] as const)
      hang(new T.BoxGeometry(w, h, 0.13).translate(x, y, SHEET_AT - 0.06), wood);
    hang(
      new T.PlaneGeometry(WIDE, TALL).rotateY(Math.PI).translate(0, MIDDLE, SHEET_AT),
      this.#kit.flat("#d9cba8"),
    );
    const [bx, bz] = from(0, SHEET_AT);
    walk.boxes.push([bx, bz, TURN, WIDE / 2 + 0.2, 0.12]);
    walk.solids.push([bx, bz, TURN, WIDE / 2 + 0.2, 0.12, 0, TOP + 0.07]);
    this.#spots = [-1, 0, 1].map((i) => {
      const spot = new Choice(...from(i * NEXT, ROW), TURN);
      // Its words are under it, and there is nothing to be painted in it.
      spot.bare = true;
      const [x, z] = from(i * NEXT, ROW + 1.2);
      const name = new Words(18, 2);
      this.ground.add(spot.mesh, name.mesh);
      return { spot, name, under: new T.Vector3(x, 0.02, z) };
    });
  }
  speaks({ id, pack }: Language) {
    if (!pack || pack === this.#pack) return;
    this.#pack = pack;
    this.#language = id;
    this.#known = new Known(id, "press");
    this.#all = [];
  }
  holds(x: number, z: number, was: boolean, still: boolean) {
    const more = was ? 0.6 : 0;
    const [dx, dz] = [x - AT[0], z - AT[1]];
    const u = dx * COS - dz * SIN;
    const v = dx * SIN + dz * COS;
    return !!this.#pack && Math.abs(u) < 2.6 + more && v > 6.4 - more && v < 11.2 + more && (was || still);
  }
  #shot(up: boolean): Shot {
    if (this.#near) {
      // Over the head of whoever plays, straight at the sheet.
      const [x, z] = from(0, SHEET_AT + (up ? 14.4 : 9.6));
      const [tx, tz] = from(0, SHEET_AT);
      return { at: [x, up ? 5.2 : 4.3, z], to: [tx, up ? 2.3 : 2.8, tz], fov: up ? 40 : 32 };
    }
    return up
      ? { at: [3.1, 3.8, 11.7], to: [-2.7, 2.05, -1.3], fov: 56 }
      : { at: [1.73, 3.7, 8.9], to: [-2.7, 1.95, -1.3], fov: 51 };
  }
  view(up: boolean): Shot {
    return this.#eye.sees(this.#shot(up));
  }
  share() {
    return 1;
  }
  facing(x: number, z: number) {
    const [bx, bz] = from(0, SHEET_AT);
    return Math.atan2(bx - x, bz - z);
  }
  /** The picture that hangs there now: one's own, or the example. */
  get #story(): Story | undefined {
    return this.#example.now?.story ?? this.#all[this.#on];
  }
  #changed() {
    this.#map.needsUpdate = true;
  }
  /** Prints the picture: with its gap, or with all of its sentence or a part of it. */
  #print(whole: boolean, much = 1) {
    const now = this.#story;
    if (!now) return;
    const text = whole ? line(now).text : this.#example.on ? ask(now, this.#may).text : this.#asked?.text;
    printSheet(this.#c, this.#plates.pictures, now, text ?? "", much, this.#way);
    this.#changed();
  }
  /** Asks about the picture whose turn it is. */
  #lay() {
    const now = this.#all[this.#on];
    if (!now || !this.#known) return;
    const asked = ask(now, this.#may, { knows: (f) => this.#many(f) > 1 });
    this.#asked = asked;
    this.#missed.clear();
    this.#misses = 0;
    this.#hints = 0;
    this.#writes();
    this.#hangs = 0;
    this.#asks(true);
  }
  #writes() {
    const { choices, story } = this.#asked as Asked;
    this.#spots.forEach(({ spot, name }, i) => {
      const form = choices[i] as Form;
      spot.off = this.#missed.has(form);
      // In two lines, so that three of them stand beside each other.
      name.write(verb({ ...story, form }).replace(/ (\w+)$/, "\n$1"));
    });
  }
  /** One tries, or tries once more. `close`: first one looks at the picture. */
  #asks(close: boolean) {
    this.#phase = "ask";
    this.#t = 0;
    this.#said = true;
    this.#near = close;
    this.#print(false);
  }
  /** How many pictures with this form one has found. */
  #many(form: Form) {
    return this.#known ? this.#known.count((id) => id.startsWith(`${form}-`)) : 0;
  }
  begin() {
    if (!this.#pack || !this.#known) return;
    this.#was.set(0, -99, 0);
    if (!this.#all.length || this.#phase === "done") void this.#starts();
    else if (this.#phase === "right") this.#next();
    else if (this.#phase === "ask" || this.#phase === "miss") this.#asks(true);
  }
  /** A new newspaper, as soon as its pictures are here. */
  async #starts() {
    const language = this.#language;
    this.#may = known((of) => new Known(language, of as "bell").many);
    this.#all = [...issue(this.#may, { count: (f) => this.#many(f), last: first(language) })];
    this.#on = 0;
    this.#phase = "waits";
    this.#asked = null;
    this.#drops();
    this.#number = counted(language, this.#all[0]?.id ?? "");
    for (const clip of clipsOf(this.#all, this.#may)) this.#hands.more(recordingOf(language, clip));
    const mine = this.#all;
    const here = await this.#plates.bring([...new Set(mine.map((s) => s.turn))]);
    if (this.#gone || mine !== this.#all) return;
    if (here) this.#lay();
    // Without a net they may come another time.
    else if (this.#here) setTimeout(() => mine === this.#all && !this.#gone && void this.#starts(), 4000);
    else this.#all = [];
  }
  leave() {
    this.#example.close();
    this.#hands.say("");
    this.#near = false;
  }
  /** How one finds the verb of another picture, step by step. */
  example(way: Showing) {
    const mine = this.#all[this.#on];
    const was = this.#example.on;
    if (!mine || !this.#pack) return;
    if (!was && (way !== "open" || (this.#phase !== "ask" && this.#phase !== "miss"))) return;
    show(this.#example, way, () => {
      const story = another(this.#all, this.#on, this.#may, this.#looked++);
      return STEPS.map((step) => ({ story, step }));
    });
    const { now } = this.#example;
    if (!now && !was) return;
    this.#t = 0;
    this.#hands.say("");
    if (!now) return this.#asks(true);
    this.#phase = "ask";
    this.#near = true;
    this.#print(now.step === 2);
    this.#hands.sound(now.step === 2 ? "right" : "tap");
    if (now.step === 2) this.#hear(now.story);
  }
  /** Another picture instead, one that is easier. Nothing is counted. */
  easier() {
    const mine = this.#all[this.#on];
    const easy = mine && simpler(mine, this.#all);
    if (this.#example.on || !easy) return;
    this.#all[this.#on] = easy;
    this.#lay();
    this.#hands.sound("tap");
  }
  #next() {
    if (this.#on + 1 < this.#all.length) {
      this.#on++;
      return this.#lay();
    }
    this.#phase = "done";
    this.#t = 0;
    this.#said = false;
    this.#near = false;
    this.#hands.sound("right");
    this.#hands.glad();
    const [width, height] = FRONT;
    const canvas = Object.assign(document.createElement("canvas"), { width, height });
    printFront(
      canvas.getContext("2d") as CanvasRenderingContext2D,
      this.#plates.pictures,
      this.#all,
      this.#number,
    );
    const mine = this.#all;
    canvas.toBlob((blob) => {
      if (!blob || this.#gone || mine !== this.#all || this.#phase !== "done") return;
      this.#drops();
      this.#front = URL.createObjectURL(blob);
    });
  }
  #drops() {
    if (this.#front) URL.revokeObjectURL(this.#front);
    this.#front = "";
  }
  #hear(...all: Omit<Story, "id">[]) {
    this.#hands.say(all.map((s) => line(s).clip).join(" "));
  }
  says(): Task {
    const story = this.#story;
    const { page } = this.#example;
    // It breaks only after the colon.
    const part = `מדפיסים את עיתון הרחוב:|תמונה ${this.#on + 1} מתוך ${PAGES}`
      .replaceAll(" ", "\u00a0")
      .replace("|", " ");
    if (!story || this.#phase === "waits")
      return { name: "עיתון הרחוב", text: "המכונה מכינה את התמונות.", act: "hear", ready: false };
    if (page) {
      const all = [
        { name: "איזה משפט מתאים לתמונה?", text: pressed.hints[0] },
        { name: pressed.when[photos[story.form].when], text: pressed.state[photos[story.form].state] },
        { name: own(plain(line(story).text)), text: `${means(story)}.` },
      ] as const;
      return { ...all[page.step as 0 | 1 | 2], act: "next", ready: true, example: page };
    }
    if (this.#phase === "done")
      return {
        name: "העיתון מוכן!",
        text: `${PAGES === 4 ? "ארבע" : PAGES} תמונות, וכל אחת בזמן שלה`,
        act: "go",
        of: "הספרייה",
        ready: this.#t > GOES,
        aside: true,
        ...(this.#front && {
          paper: { src: this.#front, says: this.#all.map((s) => plain(line(s).text)).join(" ") },
        }),
      };
    if (this.#phase === "right")
      return {
        name: own(plain(line(story).text)),
        text: `${means(story)}.`,
        act: "next",
        ready: this.#t > GOES,
      };
    const { choices } = this.#asked as Asked;
    const task = {
      act: this.#at >= 0 ? ("pick" as const) : ("hear" as const),
      ready: true,
      heard: choices.map((f) => verb({ ...story, form: f })).join(", "),
      asks: {
        id: `${this.#number}-${this.#on}-${story.id}`,
        missed: this.#missed.size > 0,
        hints: this.#hints,
        more: this.#hints < HINTS,
        example: true,
        easier: this.#misses >= HARD && !!simpler(story, this.#all),
      },
    };
    const wrong = [...this.#missed].at(-1);
    if (this.#phase === "miss" && wrong)
      return {
        ...task,
        name: own(plain(line({ ...story, form: wrong }).text)),
        text: `${means({ ...story, form: wrong })}. ומה רואים בתמונה של העיתון?`,
        act: "next",
      };
    return {
      ...task,
      name: "איזה משפט מתאים לתמונה?",
      text: pressed.hints[this.#hints - 1] ?? part,
    };
  }
  act() {
    if (this.#phase === "waits") return;
    if (this.#example.on) return this.example("on");
    if (this.#phase === "done") return this.#t > GOES ? this.#hands.run(...STORIES) : undefined;
    if (this.#phase === "right") return this.#t > GOES ? this.#next() : undefined;
    if (this.#phase === "miss") return this.#asks(false);
    const { story, choices, right } = this.#asked as Asked;
    const form = choices[this.#at];
    if (!form) return this.#hear(...choices.map((f) => ({ ...story, form: f })));
    this.#t = 0;
    this.#said = false;
    this.#near = true;
    this.#hands.sound("place");
    if (this.#at === right) {
      this.#phase = "right";
      this.#known?.tell(story.id, !this.#missed.size);
      // Each time another way, and with little motion it is there at once.
      this.#way = (this.#way + 1 + Math.floor(Math.random() * (WAYS - 1))) % WAYS;
      this.#drawn = 0;
      this.#print(true, 0);
      this.#hands.sound("right");
      this.#hands.glad();
      return;
    }
    this.#phase = "miss";
    this.#missed.add(form);
    this.#misses++;
    this.#writes();
    printBeside(this.#c, this.#plates.pictures, story, form);
    this.#changed();
  }
  hint() {
    if (this.#example.on || this.#hints >= HINTS) return;
    if (this.#phase !== "ask" && this.#phase !== "miss") return;
    this.#asks(true);
    this.#hints++;
    this.#hands.sound("tap");
  }
  circles() {
    return this.#here && this.#phase === "ask" && !this.#example.on
      ? this.#spots.map((s) => s.spot).filter((s) => s.shown && !s.off)
      : [];
  }
  step({ dt, her, calm, here, cam, page, free, up, look }: Now) {
    this.#here = here;
    this.#t += dt;
    const was = this.#at;
    const shown = this.#example.on;
    const asks = this.#phase === "ask";
    this.#at = -1;
    const far = Math.hypot(her.x - PRESS[0], her.z - PRESS[1]);
    this.#spots.forEach(({ spot, name, under }, i) => {
      const inside = here && !shown && asks && !spot.off && spot.has(her);
      if (inside) this.#at = i;
      spot.shown = far < 22 && (here ? this.#phase !== "done" && this.#phase !== "waits" : free);
      spot.step(dt, inside, calm);
      name.shown = here && asks && !shown && !this.#near;
      name.much = spot.off ? 0.45 : 1;
      name.step(dt, under, cam, page, calm);
    });
    // A new sheet rolls down.
    this.#hangs += dt;
    const k = calm ? 1 : Math.min(1, this.#hangs / ROLLS);
    this.#sheet.scale.y = Math.max(0.02, k * (2 - k));
    this.#sheet.position.y = (MIDDLE + TALL / 2) * (1 - this.#sheet.scale.y);
    if (this.#drawn < DRAWN && this.#phase === "right") {
      const to = calm ? DRAWN : Math.min(DRAWN, Math.ceil((this.#t / PRINTS) * DRAWN));
      if (to !== this.#drawn) {
        this.#drawn = to;
        this.#print(true, to / DRAWN);
      }
    }
    const moves = this.#was.y > -9 && Math.hypot(her.x - this.#was.x, her.z - this.#was.z) > 0.35;
    if (!here || this.#was.y < -9) this.#was.copy(here ? her : this.#was.setY(-99));
    if (here && !shown && look > 0.9) {
      // Whoever goes somewhere sees the circles again, and a wrong one waits until then.
      if (moves && this.#near && this.#phase !== "right") {
        if (this.#phase === "miss") this.#asks(false);
        this.#near = false;
      }
      if (asks && this.#near && this.#t > LOOKS) this.#near = false;
      if (this.#near) {
        if (moves) this.#was.copy(her);
      } else this.#was.copy(her);
    }
    this.#eye.step(dt, this.#shot(up), calm || look === 0);
    if (!here || shown) return;
    if (!this.#said && this.#t > (this.#phase === "right" ? PRINTS : COMES)) {
      this.#said = true;
      const story = this.#all[this.#on] as Story;
      const wrong = [...this.#missed].at(-1);
      if (this.#phase === "done") this.#hear(...this.#all);
      else if (this.#phase === "right") this.#hear(story);
      else if (wrong) this.#hear({ ...story, form: wrong });
    }
    // Whoever steps into a circle hears what it says.
    else if (asks && this.#at >= 0 && this.#at !== was) {
      const { story, choices } = this.#asked as Asked;
      this.#hear({ ...story, form: choices[this.#at] as Form });
    }
  }
  dispose() {
    this.#gone = true;
    this.#drops();
    this.#plates.dispose();
    this.#kit.dispose();
    for (const { name } of this.#spots) name.dispose();
  }
}
