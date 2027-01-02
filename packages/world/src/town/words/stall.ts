import { Example, type Showing, show } from "@brainy/game-sdk";
import * as T from "three";
import type { Player } from "../../characters";
import { allHere, apart, bringOne, isHere } from "../../later";
import type { Task } from "../lab/data";
import { own, Solid } from "./goods";
import { type Shelf as Models, Shelves } from "./models";
import type { Language, Pack, Shelf, Word } from "./pack";
import { type Asked, HARD, HINTS, Known, openOf, played, Round, STEPS, shelfOf } from "./rounds";
import { SOUNDS } from "./sounds";
import { Choice, Words } from "./spots";
import type { Hands, Now, Shot, Stage } from "./stage";

/** The three circles before the stall, from left to right, and where whoever asks stands: seen from behind a player in any of them. */
const X = [2.5, 4.35, 6.2] as const;
const Z = 3.7;
export const ASKS = [3.42, 1.5] as const;
/** Seconds: until something is asked once somebody has come, until the button goes on, and until it is asked again after a miss. */
const COMES = 0.7;
const GOES = 0.9;
const AGAIN = 1.5;

/**
 * The stall: somebody asks for a thing in the language, and one walks to its picture. The word is written under it only
 * after that. A wrong one says its own name, and what was asked for is said again. After a round the middle circle has
 * more words, from another shelf.
 */
export class Stall implements Stage {
  readonly ground = new T.Group();
  readonly #hands: Hands;
  readonly #spots: { spot: Choice; name: Words; thing: Solid }[];
  readonly #asks = new Words(20);
  #language: Language | null = null;
  #known: Known | null = null;
  #round: Round | null = null;
  readonly #shelves: Shelves;
  /** The models of this round. Without them it waits. */
  #models: Models | null = null;
  /** Where the next round comes from, and whether its models are here. */
  #then: Shelf | null = null;
  #more = false;
  #called = false;
  /** The shelves that aren't on this device yet. */
  readonly #far = new Set<string>();
  /** Somebody stepped out of the circles since the round was over. */
  #out = false;
  /** `wait`: the models are on their way. `none`: they can't come now. */
  #phase: "wait" | "none" | "ask" | "miss" | "right" | "done" = "ask";
  #t = 0;
  /** What was asked now was said. */
  #said = false;
  #at = -1;
  #wrong: Word | null = null;
  #hints = 0;
  /** Another word that one looks at step by step, while one's own waits. */
  readonly #example = new Example<{ asked: Asked; step: number }>();
  #looked = 0;
  #here = false;
  /** Nobody was here since the language was chosen, so the stall calls. */
  #new = true;
  #guest: Player | null = null;
  #turn = 0;
  readonly #shade: T.Mesh;

  constructor(hands: Hands, shade: T.Mesh, signal: AbortSignal) {
    this.#hands = hands;
    this.#shelves = new Shelves(signal);
    this.#spots = X.map((x) => ({
      spot: new Choice(x, Z),
      name: new Words(19),
      thing: new Solid([x, Z]),
    }));
    // The model itself lies down in the circle.
    for (const { spot } of this.#spots) spot.bare = true;
    this.#shade = shade;
    shade.position.set(ASKS[0], 0.02, ASKS[1]);
    shade.visible = false;
    this.ground.add(
      ...this.#spots.flatMap(({ spot, name, thing }) => [spot.mesh, name.mesh, thing.mesh]),
      this.#asks.mesh,
      shade,
    );
  }
  /** Who asks. Until they have come, the stall speaks for itself. */
  welcome(guest: Player) {
    this.#guest = guest;
  }
  speaks(language: Language) {
    if (language === this.#language) return;
    this.#language = language;
    this.#known = new Known(language.id);
    this.#round = null;
    this.#new = true;
    this.#far.clear();
    if (!allHere())
      for (const id of apart) {
        this.#far.add(id);
        void isHere(`shelf_${id}`).then((here) => here && this.#came(id));
      }
    this.#then = language.pack ? this.#choose(language.pack) : null;
  }
  /** One of the shelves that are here. */
  #choose(pack: Pack): Shelf {
    const here = pack.shelves.filter((s) => !this.#far.has(s.id));
    return shelfOf(here, this.#known as Known);
  }
  #came(id: string) {
    this.#far.delete(id);
    // Nobody began yet, so it may be the first one too.
    const pack = this.#language?.pack;
    if (pack && this.#then && !this.#round && !this.#called) this.#then = this.#choose(pack);
  }
  /** The next shelf comes to this device quietly, while the one before it is played. */
  #ahead() {
    const all = this.#language?.pack?.shelves ?? [];
    if (!this.#known || !this.#far.size) return;
    const next = all.slice(0, openOf(all, this.#known) + 1).find((s) => this.#far.has(s.id))?.id;
    const id = apart.find((a) => a === next);
    if (id) void bringOne(`shelf_${id}`).then((here) => here && this.#came(id));
  }
  /** A new round, once the models of its shelf are here. */
  #open() {
    const shelf = this.#then;
    const known = this.#known;
    if (!shelf || !known) return;
    played(shelf, known);
    this.#hands.more(shelf.id);
    const round = new Round(shelf.words, known);
    this.#round = round;
    this.#phase = "wait";
    this.#t = 0;
    this.#more = false;
    for (const { name } of this.#spots) name.shown = false;
    void this.#shelves.bring(shelf.id).then((models) => {
      if (this.#round !== round) return;
      this.#models = models;
      if (models) this.#lay();
      else this.#phase = "none";
      this.#ahead();
    });
  }
  /** What one may play after this round waits in the middle circle. */
  #offers() {
    const pack = this.#language?.pack;
    const known = this.#known;
    if (!pack || !known) return;
    const shelf = this.#choose(pack);
    this.#then = shelf;
    this.#out = false;
    this.#hands.more(shelf.id);
    void this.#shelves.bring(shelf.id).then((models) => {
      const it = this.#spots[1];
      const shape = models?.shapes.get(shelf.words[0]?.id ?? "");
      if (!it || !models || !shape || this.#then !== shelf || this.#phase !== "done") return;
      it.thing.lay(shape, models.painting);
      it.spot.off = false;
      it.name.write(`עוד: ${shelf.name}`, "rtl");
      this.#more = true;
    });
  }
  holds(x: number, z: number, was: boolean, still: boolean) {
    const more = was ? 0.6 : 0;
    const near = x > 0.9 - more && x < 7.9 + more && z > 1.9 - more && z < 7.4 + more;
    return near && (was || still || !this.#language);
  }
  view(up: boolean): Shot {
    if (!this.#language)
      return up ? { at: [0, 9, 24], to: [0, 2, 0], fov: 60 } : { at: [0, 9, 24], to: [0, 2, 0], fov: 50 };
    return up
      ? { at: [4.35, 3.7, 14.8], to: [4.35, 1.95, 0], fov: 56 }
      : { at: [4.35, 2.7, 11.6], to: [4.35, 2.15, 0], fov: 46 };
  }
  share() {
    return this.#language ? 1 : 0;
  }
  facing(x: number, z: number) {
    return Math.atan2(ASKS[0] - x, ASKS[1] - z);
  }
  /** What lies there now: one's own, or the example. */
  get #asked(): Asked | undefined {
    return this.#example.now?.asked ?? this.#round?.asked;
  }
  #lay() {
    this.#asked?.choices.forEach((w, i) => {
      const it = this.#spots[i];
      if (!it) return;
      const shape = this.#models?.shapes.get(w.id);
      if (shape && this.#models) it.thing.lay(shape, this.#models.painting);
      it.spot.off = false;
      it.name.write(w.word);
      it.name.shown = false;
    });
    this.#phase = "ask";
    this.#t = 0;
    this.#said = false;
    this.#wrong = null;
    this.#hints = 0;
  }
  begin() {
    const pack = this.#language?.pack;
    if (!pack || !this.#known) return;
    this.#new = false;
    // Whoever went away in the middle goes on with the same thing.
    if (!this.#round || this.#phase === "done" || this.#phase === "none") this.#open();
    else if (this.#phase === "wait") return;
    else if (this.#phase === "right") this.#next();
    else {
      this.#t = 0;
      this.#said = false;
    }
  }
  leave() {
    this.#hands.say("");
    this.example("close");
  }
  /** How one finds another word, step by step. */
  example(way: Showing) {
    const round = this.#round;
    const was = this.#example.on;
    if (!round || (!was && (way !== "open" || (this.#phase !== "ask" && this.#phase !== "miss")))) return;
    show(this.#example, way, () => {
      const asked = round.another(this.#looked++);
      return asked ? STEPS.map((step) => ({ asked, step })) : [];
    });
    const { now } = this.#example;
    if (!now && !was) return;
    if (!now || !was) {
      const hints = this.#hints;
      this.#lay();
      this.#hints = hints;
    }
    this.#t = 0;
    this.#said = false;
    if (!now) {
      // What was wrong in one's own is still known.
      this.#spots.forEach(({ spot, name }, i) => {
        spot.off = name.shown = round.missed.includes(round.asked.choices[i]?.id ?? "");
      });
      return;
    }
    this.#hands.sound(now.step === 2 ? "right" : "tap");
    this.#spots.forEach(({ name }, i) => {
      name.shown = now.step === 2 && now.asked.choices[i] === now.asked.word;
    });
  }
  /** Another word is asked for instead, one that was found before. */
  easier() {
    if (this.#example.on || !this.#round?.instead()) return;
    this.#lay();
    this.#hands.sound("tap");
  }
  #next() {
    const round = this.#round;
    if (!round) return;
    if (round.over) {
      this.#phase = "done";
      this.#t = 0;
      this.#hands.sound("right");
      this.#hands.glad();
      this.#guest?.glad();
      this.#offers();
      return;
    }
    round.next();
    this.#lay();
  }
  says(): Task {
    const round = this.#round;
    if (!this.#language || !round)
      return {
        name: "קודם בוחרים שפה",
        text: "הדפים תלויים על החבל, בכניסה לרחוב.",
        act: "pick",
        ready: false,
      };
    if (this.#phase === "wait" || this.#phase === "none")
      return {
        name: this.#phase === "wait" ? "מסדרים את הדוכן" : "הדוכן עוד ריק",
        text:
          this.#phase === "wait"
            ? "עוד רגע, והדברים כאן."
            : "הדברים לא הגיעו. בינתיים אפשר אל הצלילים, ולחזור אחר כך.",
        act: this.#phase === "wait" ? "hear" : "go",
        ...(this.#phase === "none" && { of: "אבני האותיות" }),
        ready: this.#phase === "none",
      };
    const { now, page } = this.#example;
    if (now) {
      const { word, ask, means } = now.asked.word;
      const all = [
        { name: "מה ביקשו כאן?", text: `המילה החשובה היא ${own(word)}.` },
        { name: own(word), text: `בעברית: ${means}.` },
        { name: "נכון!", text: "זה הציור של מה שביקשו." },
      ] as const;
      return { ...all[now.step as 0 | 1 | 2], act: "next", ready: true, heard: ask, example: page };
    }
    const word = round.now;
    const asks = {
      id: `${word.id}-${round.found.length}`,
      missed: round.missed.length > 0,
      hints: this.#hints,
      more: this.#hints < HINTS,
      example: true,
      easier: round.misses >= HARD && !!round.easier,
    };
    if (this.#phase === "done") {
      if (this.#again)
        return { name: this.#then?.name ?? "", text: "עוד סיבוב, עם דברים אחרים.", act: "pick", ready: true };
      const all = [...new Set(round.found)];
      return {
        name: "סיבוב שלם!",
        text: `${all.map((w) => own(w.word)).join(", ")}. עכשיו אל הצלילים שבאבני האותיות.`,
        act: "go",
        of: "אבני האותיות",
        ready: this.#t > GOES,
      };
    }
    if (this.#phase === "right")
      return {
        name: own(word.word),
        text: `נכון. בעברית: ${word.means}.`,
        act: "next",
        ready: this.#t > GOES,
      };
    const inside = this.#at >= 0;
    const act = { act: inside ? "pick" : "hear", ready: true, heard: word.ask, asks } as const;
    if (this.#phase === "miss" && this.#wrong)
      return {
        name: own(this.#wrong.word),
        text: `בעברית: ${this.#wrong.means}. מקשיבים שוב, ומחפשים ציור אחר.`,
        ...act,
        act: "hear",
      };
    return {
      name: "מה ביקשו ממך?",
      text:
        this.#hints > 1
          ? "עומדים ליד ציור, ושומעים את השם שלו. משווים."
          : this.#hints
            ? `המילה החשובה היא ${own(word.word)}.`
            : "מקשיבים, והולכים אל הציור הנכון.",
      ...act,
    };
  }
  /** Somebody came back to the middle circle after the round, for more. */
  get #again() {
    return this.#phase === "done" && this.#more && this.#out && this.#at === 1;
  }
  act() {
    const round = this.#round;
    if (!round) return;
    if (this.#example.on) return this.example("on");
    if (this.#phase === "wait") return;
    if (this.#phase === "none") return this.#hands.run(...SOUNDS);
    if (this.#again) return this.#open();
    if (this.#phase === "done") return this.#t > GOES ? this.#hands.run(...SOUNDS) : undefined;
    if (this.#phase === "right") return this.#t > GOES ? this.#next() : undefined;
    const it = this.#spots[this.#at];
    const word = round.asked.choices[this.#at];
    if (this.#phase === "miss" || !it || !word) {
      if (this.#phase === "miss") this.#phase = "ask";
      this.#said = true;
      return this.#hands.say(`${round.now.id}-ask`);
    }
    this.#t = 0;
    it.name.shown = true;
    if (round.pick(word)) {
      this.#phase = "right";
      it.thing.give([ASKS[0], 1.12, ASKS[1] + 0.55]);
      this.#hands.sound("right");
      this.#hands.glad();
      this.#guest?.glad();
      this.#said = false;
    } else {
      this.#phase = "miss";
      this.#wrong = word;
      it.spot.off = true;
      this.#hands.say(word.id);
      this.#said = false;
    }
  }
  hint() {
    const round = this.#round;
    if (!round || this.#example.on || this.#hints >= HINTS) return;
    if (this.#phase !== "ask" && this.#phase !== "miss") return;
    this.#phase = "ask";
    this.#hints++;
    this.#said = true;
    this.#hands.say(round.now.id);
  }
  circles() {
    return this.#here && !this.#example.on
      ? this.#spots.map((s) => s.spot).filter((s) => s.shown && !s.off)
      : [];
  }
  /** What is said comes a moment after what one did, so that both are heard. */
  #speak() {
    const round = this.#round;
    if (!round || this.#said || !this.#here) return;
    const shown = this.#example.now;
    if (shown) {
      if (this.#t < 0.3) return;
      this.#said = true;
      return this.#hands.say(shown.step ? shown.asked.word.id : `${shown.asked.word.id}-ask`);
    }
    const { id } = round.now;
    if (this.#phase === "ask" && this.#t > (this.#wrong ? AGAIN : COMES)) this.#hands.say(`${id}-ask`);
    else if (this.#phase === "right" && this.#t > 0.45) this.#hands.say(id);
    else if (this.#phase === "miss" && this.#t > AGAIN) this.#hands.say(`${id}-ask`);
    else return;
    this.#said = true;
  }
  step(now: Now) {
    const { dt, her, up, calm, here, cam, page } = now;
    this.#here = here && !!this.#language;
    this.#t += dt;
    const round = this.#round;
    const near = !!this.#language && Math.hypot(her.x - ASKS[0], her.z - ASKS[1]) < 26;
    // The first models come while one is still on the way.
    if (near && !round && this.#then && !this.#called) {
      this.#called = true;
      this.#hands.more(this.#then.id);
      void this.#shelves.bring(this.#then.id);
    }
    const was = this.#at;
    const shown = this.#example.now;
    this.#at = -1;
    this.#spots.forEach(({ spot, name, thing }, i) => {
      const inside = this.#here && !shown && !spot.off && spot.has(her);
      if (inside) this.#at = i;
      const over = this.#phase === "done";
      // While one plays somewhere else its circles are away.
      const open = near && (here || now.free) && this.#phase !== "none";
      spot.shown = open && (over ? i === 1 && this.#more : true);
      // Before anyone was here the one in the middle calls from afar.
      // Only an example shows which one it is.
      spot.calls = this.#here
        ? shown?.step === 2 && shown.asked.choices[i] === shown.asked.word
        : this.#new && i === 1;
      spot.step(dt, inside, calm);
      thing.step(dt, { shown: spot.shown && !!round && this.#phase !== "wait", off: spot.off, inside }, calm);
      name.shown = this.#here && (over ? i === 1 && this.#more : name.shown);
      name.step(dt, new T.Vector3(spot.x, 0.02, spot.z + 1.1), cam, page, calm);
    });
    if (this.#phase === "done" && this.#at < 0) this.#out = true;
    // Whoever was told to compare hears what each picture is called.
    const one =
      this.#phase === "ask" && this.#hints >= HINTS && this.#at !== was && round?.asked.choices[this.#at];
    if (one) {
      this.#said = true;
      this.#hands.say(one.id);
    }
    // Once somebody steps out of the circle the next thing is asked for, without the button.
    if (this.#here && this.#phase === "right" && this.#t > GOES && this.#at < 0) this.#next();
    // And once somebody stands at another picture it can be chosen, however fast they came.
    if (this.#phase === "miss" && (this.#at >= 0 || this.#t > 4)) this.#phase = "ask";
    this.#speak();
    this.#asks.write(this.#asked?.word.ask ?? "");
    this.#asks.shown =
      this.#here && !!round && now.look > 0.5 && (this.#phase === "ask" || this.#phase === "miss");
    this.#asks.step(dt, new T.Vector3(ASKS[0], up ? 2.15 : 2.1, ASKS[1]), cam, page, calm);
    this.#stands(dt, her, up, near);
  }
  /** Whoever asks looks at the player who comes. */
  #stands(dt: number, her: T.Vector3, up: boolean, near: boolean) {
    const guest = this.#guest;
    if (!guest) return;
    guest.group.visible = near;
    this.#shade.visible = near;
    if (!near) return;
    const [x, z] = ASKS;
    const to = Math.atan2(her.x - x, her.z - z);
    const turn = Math.abs(to) < 1.2 ? to * 0.8 : 0;
    this.#turn += (turn - this.#turn) * (1 - Math.exp(-dt * 3));
    guest.move(dt, { x, y: 0, z, facing: this.#turn, speed: 0, turn: 0 }, { upright: up });
  }
  dispose() {
    for (const { name } of this.#spots) name.dispose();
    this.#asks.dispose();
    this.#shelves.dispose();
    this.#guest?.dispose();
  }
}
