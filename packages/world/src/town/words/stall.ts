import * as T from "three";
import type { Player } from "../../characters";
import type { Task } from "../lab/data";
import { Goods, own, pictureOf } from "./goods";
import type { Language, Word } from "./pack";
import { Known, Round } from "./rounds";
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
 * after that. A wrong one says its own name, and what was asked for is said again.
 */
export class Stall implements Stage {
  readonly ground = new T.Group();
  readonly #hands: Hands;
  readonly #goods: T.Texture;
  readonly #spots: { spot: Choice; name: Words; thing: Goods }[];
  readonly #asks = new Words(20);
  #language: Language | null = null;
  #known: Known | null = null;
  #round: Round | null = null;
  #phase: "ask" | "miss" | "right" | "done" = "ask";
  #t = 0;
  /** What was asked now was said. */
  #said = false;
  #at = -1;
  #wrong: Word | null = null;
  #hints = 0;
  #here = false;
  /** Nobody was here since the language was chosen, so the stall calls. */
  #new = true;
  #guest: Player | null = null;
  #turn = 0;
  readonly #shade: T.Mesh;

  constructor(hands: Hands, goods: T.Texture, shade: T.Mesh) {
    this.#hands = hands;
    this.#goods = goods;
    this.#spots = X.map((x) => ({
      spot: new Choice(x, Z),
      name: new Words(19),
      thing: new Goods(goods, [x, Z]),
    }));
    for (const { spot } of this.#spots) spot.lies = true;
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
  #lay() {
    this.#round?.asked.choices.forEach((w, i) => {
      const it = this.#spots[i];
      if (!it) return;
      it.spot.paint(this.#goods, pictureOf(w));
      it.thing.lay(pictureOf(w));
      it.spot.off = false;
      it.spot.bare = false;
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
    if (!this.#round || this.#phase === "done") {
      this.#round = new Round(pack.words, this.#known);
      this.#lay();
    } else if (this.#phase === "right") this.#next();
    else {
      this.#t = 0;
      this.#said = false;
    }
  }
  leave() {
    this.#hands.say("");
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
    const word = round.now;
    const asks = {
      id: `${word.id}-${round.found.length}`,
      missed: round.missed.length > 0,
      hints: this.#hints,
    };
    if (this.#phase === "done") {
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
      return { name: own(word.word), text: `נכון, זה ${word.means}.`, act: "next", ready: this.#t > GOES };
    const inside = this.#at >= 0;
    const act = { act: inside ? "pick" : "hear", ready: true, heard: word.ask, asks } as const;
    if (this.#phase === "miss" && this.#wrong)
      return {
        name: own(this.#wrong.word),
        text: `זה ${this.#wrong.means}. מקשיבים שוב, ומחפשים ציור אחר.`,
        ...act,
        act: "hear",
      };
    return {
      name: "מה ביקשו ממך?",
      text:
        this.#hints > 1
          ? `${own(word.word)} זה ${word.means}. העיגול שלו מאיר.`
          : this.#hints
            ? `המילה החשובה היא ${own(word.word)}.`
            : "מקשיבים, והולכים אל הציור הנכון.",
      ...act,
    };
  }
  act() {
    const round = this.#round;
    if (!round) return;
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
      it.spot.bare = true;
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
    if (!round || this.#phase === "right" || this.#phase === "done") return;
    this.#phase = "ask";
    this.#hints++;
    this.#said = true;
    this.#hands.say(round.now.id);
  }
  circles() {
    return this.#here ? this.#spots.map((s) => s.spot).filter((s) => s.shown && !s.off) : [];
  }
  /** What is said comes a moment after what one did, so that both are heard. */
  #speak() {
    const round = this.#round;
    if (!round || this.#said || !this.#here) return;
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
    this.#at = -1;
    this.#spots.forEach(({ spot, name, thing }, i) => {
      const inside = this.#here && !spot.off && spot.has(her);
      if (inside) this.#at = i;
      spot.shown = near && this.#phase !== "done";
      const wanted = round?.asked.choices[i] === round?.now;
      // Before anyone was here the one in the middle calls from afar.
      spot.calls = this.#here ? this.#hints > 1 && this.#phase === "ask" && wanted : this.#new && i === 1;
      spot.step(dt, inside, calm);
      thing.step(dt, { shown: spot.shown && !!round, off: spot.off, inside }, calm);
      name.shown &&= this.#here;
      name.step(dt, new T.Vector3(spot.x, 0.02, spot.z + 1.1), cam, page, calm);
    });
    // Once somebody steps out of the circle the next thing is asked for, without the button.
    if (this.#here && this.#phase === "right" && this.#t > GOES && this.#at < 0) this.#next();
    // And once somebody stands at another picture it can be chosen, however fast they came.
    if (this.#phase === "miss" && (this.#at >= 0 || this.#t > 4)) this.#phase = "ask";
    this.#speak();
    this.#asks.write(round?.now.ask ?? "");
    this.#asks.shown =
      this.#here && !!round && now.look > 0.5 && this.#phase !== "done" && this.#phase !== "right";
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
    this.#guest?.dispose();
  }
}
