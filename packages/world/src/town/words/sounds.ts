import { Example, type Showing, show } from "@brainy/game-sdk";
import * as T from "three";
import type { Task } from "../lab/data";
import type { PlaceScene } from "../scene";
import { Goods, own, pictureOf } from "./goods";
import { otherOf } from "./helps";
import { Kit } from "./kit";
import { MOMENT } from "./moment";
import type { Change, Language, Pack, Thing } from "./pack";
import { HARD, HINTS, Known, mixed, STEPS, Turns } from "./rounds";
import { Choice, letters, Words } from "./spots";
import type { Hands, Now, Shot, Stage } from "./stage";
import { Stones } from "./stones";

/** The circles with the letters, the stones before them, and the two pictures behind: what it was, and what it will be. */
const X = [-1.64, 0, 1.64] as const;
const Z = 14.6;
const STONES = 12.1;
const PICTURES = 9.6;
const ASIDE = 2.1;
/** Where somebody stops before the circles. */
export const SOUNDS = [0.8, 15.9] as const;
const COMES = 0.9;
const GOES = 1.2;
const AGAIN = 2;

/** In which part of the word it changed, and how one hears what it is. */
export function soundsOf({ at, step }: Change, from: string): [where: string, hint: string] {
  const where = at === 0 ? "בהתחלה" : at < from.length ? "באמצע" : "בסוף";
  return [
    where,
    step === 2
      ? "האות החדשה שותקת. היא משנה את הצליל שלפניה."
      : `אומרים את שתי המילים לאט, ומקשיבים ${at === 0 ? "להתחלה" : "לאמצע"}.`,
  ];
}
/**
 * The letter stones: a word lies there with its picture, and one hears it and another word after it. One letter makes the
 * other word of it. What changed is heard, seen on the stones and seen in the picture.
 */
export class Sounds implements Stage {
  readonly ground = new T.Group();
  readonly #hands: Hands;
  readonly #kit: Kit;
  readonly #stones: Stones;
  readonly #spots = X.map((x) => new Choice(x, Z));
  readonly #was: Goods;
  readonly #will: Goods;
  readonly #name = new Words(19);
  #map: T.Texture | null = null;
  #pack: Pack | null = null;
  #known: Known | null = null;
  #round: Turns<Change> | null = null;
  #letters: readonly string[] = [];
  #phase: "ask" | "miss" | "right" | "done" = "ask";
  #t = 0;
  #said = false;
  #at = -1;
  #wrong = "";
  #hints = 0;
  /** Another word that one looks at step by step, while one's own waits. */
  readonly #example = new Example<{ change: Change; step: number }>();
  #looked = 0;
  /** In which order the letters of one's own lie. */
  #own: readonly string[] = [];
  #here = false;
  #new = true;

  constructor(scene: PlaceScene, hands: Hands, goods: T.Texture) {
    this.#hands = hands;
    this.#kit = new Kit(scene);
    const { table } = scene.ground.material.uniforms as { table: { value: T.Texture } };
    const tile = table.value.image as ImageBitmap;
    this.#stones = new Stones(this.#kit, tile, STONES);
    this.#was = new Goods(goods, [-ASIDE, PICTURES]);
    this.#will = new Goods(goods, [ASIDE, PICTURES]);
    for (const g of [this.#was, this.#will]) {
      g.size = 1.9;
      g.dim = 0.62;
      g.high = 1.02;
    }
    this.ground.add(
      ...this.#stones.parts,
      ...this.#spots.map((s) => s.mesh),
      this.#was.mesh,
      this.#will.mesh,
      this.#name.mesh,
    );
  }
  speaks(language: Language) {
    if (!language.pack || language.pack === this.#pack) return;
    this.#pack = language.pack;
    this.#known = new Known(language.id, "sounds");
    this.#round = null;
    this.#new = true;
  }
  #thing(id: string) {
    const { words = [], things = [] } = this.#pack ?? {};
    return [...words, ...things].find((w) => w.id === id) as Thing;
  }
  holds(x: number, z: number, was: boolean, still: boolean) {
    const more = was ? 0.7 : 0;
    const near = Math.abs(x) < 3.3 + more && z > 13.2 - more && z < 17 + more;
    return !!this.#pack && near && (was || still);
  }
  view(up: boolean): Shot {
    return up
      ? { at: [0, 4.4, 23.5], to: [0, 1.75, 8.7], fov: 60 }
      : { at: [0, 3.5, 23], to: [0, 1.95, 8.7], fov: 44 };
  }
  share(_: number, z: number) {
    return 1 - T.MathUtils.smoothstep(z, 17.4, 20);
  }
  facing(x: number, z: number) {
    return Math.atan2(-x * 0.4, STONES - z);
  }
  /** What lies there now: one's own, or the example. */
  get #change(): Change | undefined {
    return this.#example.now?.change ?? this.#round?.now;
  }
  #lay() {
    const now = this.#change;
    if (!now) return;
    const [from, to] = [this.#thing(now.from), this.#thing(now.to)];
    const back = now === this.#round?.now && now.letters.every((l) => this.#own.includes(l));
    this.#letters = back ? this.#own : mixed(now.letters, Math.random);
    if (!this.#example.on) this.#own = this.#letters;
    this.#map?.dispose();
    const { map, at } = letters(this.#letters.map((l) => l.toUpperCase()));
    this.#map = map;
    this.#spots.forEach((s, i) => {
      s.paint(map, at(i));
      s.off = false;
    });
    this.#stones.write(from.word, now.at, to.word.length);
    this.#was.lay(pictureOf(from));
    this.#will.lay(pictureOf(to));
    this.#phase = "ask";
    this.#t = 0;
    this.#said = false;
    this.#wrong = "";
    this.#hints = 0;
  }
  begin() {
    if (!this.#pack || !this.#known) return;
    this.#new = false;
    if (!this.#round || this.#phase === "done") {
      this.#round = new Turns(this.#pack.changes, this.#known);
      this.#lay();
    } else if (this.#phase === "right") this.#next();
    else this.#lay();
  }
  leave() {
    this.#example.close();
    this.#hands.say("");
    this.#stones.clear();
  }
  /** How one hears what changed in another word, step by step. */
  example(way: Showing) {
    const round = this.#round;
    const was = this.#example.on;
    if (!round || !this.#pack) return;
    if (!was && (way !== "open" || this.#phase === "right" || this.#phase === "done")) return;
    const { changes } = this.#pack;
    show(this.#example, way, () => {
      const change = otherOf.sounds(changes, round.now, this.#looked++);
      return change ? STEPS.map((step) => ({ change, step })) : [];
    });
    const { now } = this.#example;
    if (!now && !was) return;
    const hints = this.#hints;
    if (!now || !was) this.#lay();
    this.#hints = hints;
    this.#t = 0;
    if (!now) {
      this.#spots.forEach((s, i) => {
        s.off = round.missed.includes(this.#letters[i] ?? "");
      });
      return;
    }
    const { from, to, at } = now.change;
    const [a, b] = [this.#thing(from).word, this.#thing(to).word];
    this.#stones.write(now.step === 2 ? b : a, at, b.length);
    this.#said = true;
    this.#hands.sound(now.step === 2 ? "right" : "tap");
    this.#hear();
  }
  /** Another word instead, one that is easier to hear. */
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
      this.#stones.clear();
      this.#hands.sound("right");
      this.#hands.glad();
      return;
    }
    round.next();
    this.#lay();
  }
  /** What the word would be with this letter. */
  #with(letter: string) {
    const { from, at } = (this.#round as Turns<Change>).now;
    const { word } = this.#thing(from);
    return word.slice(0, at) + letter + word.slice(at + 1);
  }
  says(): Task {
    const round = this.#round as Turns<Change>;
    const now = this.#change as Change;
    const [from, to] = [this.#thing(now.from), this.#thing(now.to)];
    const { page } = this.#example;
    const [where, hint] = soundsOf(now, from.word);
    if (page) {
      const all = [
        { name: own(`${from.word} → ?`), text: `איזו אות הופכת אותה ל${to.means}? מקשיבים.` },
        { name: `השתנה משהו ${where} של המילה`, text: hint },
        { name: own(`${from.word} → ${to.word}`), text: now.why },
      ] as const;
      return {
        ...all[page.step as 0 | 1 | 2],
        act: "next",
        ready: true,
        heard: `${from.word}, ${to.word}`,
        example: page,
      };
    }
    if (this.#phase === "done")
      return {
        name: "סיבוב שלם!",
        text: `${[...new Set(round.found)].map((c) => own(this.#thing(c.to).word)).join(", ")}. עכשיו אל החברים שברחבה: מי עושה מה.`,
        act: "go",
        of: "מכונת הדפוס",
        ready: this.#t > GOES,
      };
    if (this.#phase === "right")
      return { name: own(`${from.word} → ${to.word}`), text: now.why, act: "next", ready: this.#t > GOES };
    const task = {
      act: this.#at >= 0 ? ("pick" as const) : ("hear" as const),
      ready: true,
      heard: `${from.word}, ${to.word}`,
      asks: {
        id: `${now.id}-${round.found.length}`,
        missed: round.missed.length > 0,
        hints: this.#hints,
        more: this.#hints < HINTS,
        example: true,
        easier: round.misses >= HARD && !!round.easier,
      },
    };
    if (this.#phase === "miss")
      return {
        ...task,
        name: own(this.#wrong),
        text: "זאת לא המילה ששמענו. מקשיבים שוב, ומנסים אות אחרת.",
        act: "hear",
      };
    return {
      ...task,
      name: own(`${from.word} → ?`),
      text:
        this.#hints > 1
          ? hint
          : this.#hints
            ? `רק אות אחת משתנה, ${where} של המילה.`
            : `מקשיבים, והולכים אל האות שהופכת אותה ל${to.means}.`,
    };
  }
  #hear() {
    const now = this.#change;
    if (now) this.#hands.say(`${now.from} ${now.to}`);
  }
  act() {
    const round = this.#round;
    if (!round) return;
    if (this.#example.on) return this.example("on");
    if (this.#phase === "done") return this.#t > GOES ? this.#hands.run(...MOMENT) : undefined;
    if (this.#phase === "right") return this.#t > GOES ? this.#next() : undefined;
    const spot = this.#spots[this.#at];
    const letter = this.#letters[this.#at];
    if (this.#phase === "miss" || !spot || !letter) {
      this.#phase = "ask";
      this.#said = true;
      return this.#hear();
    }
    this.#t = 0;
    this.#said = false;
    const word = this.#with(letter);
    this.#stones.write(word, round.now.at);
    this.#hands.sound("place");
    if (letter === round.now.letters[0]) {
      round.hit();
      this.#phase = "right";
      this.#hands.sound("right");
      this.#hands.glad();
    } else {
      round.miss(letter);
      this.#phase = "miss";
      this.#wrong = word;
      spot.off = true;
    }
  }
  hint() {
    const round = this.#round;
    if (!round || this.#phase === "right" || this.#phase === "done") return;
    if (this.#example.on || this.#hints >= HINTS) return;
    this.#phase = "ask";
    this.#hints++;
    this.#said = true;
    this.#hear();
  }
  circles() {
    return this.#here && this.#phase !== "done" && !this.#example.on
      ? this.#spots.filter((s) => s.shown && !s.off)
      : [];
  }
  step({ dt, her, up, calm, here, cam, page, free }: Now) {
    this.#here = here;
    this.#t += dt;
    const round = this.#round;
    const near = !!this.#pack && her.z > 5;
    const shown = this.#example.now;
    this.#at = -1;
    this.#spots.forEach((s, i) => {
      const inside = here && !shown && this.#phase !== "done" && !s.off && s.has(her);
      if (inside) this.#at = i;
      s.shown = near && (here ? this.#phase !== "done" : free);
      s.bare = !here;
      // Only an example shows which one it is.
      s.calls = here
        ? shown?.step === 2 && this.#letters[i] === shown.change.letters[0]
        : this.#new && i === 1;
      s.step(dt, inside, calm);
    });
    if (here) {
      if (this.#phase === "right" && this.#t > GOES && this.#at < 0) this.#next();
      if (this.#phase === "miss" && (this.#at >= 0 || this.#t > 4)) this.#phase = "ask";
      // The word comes back as it was, for another try.
      if (this.#wrong && this.#phase !== "right" && this.#t > AGAIN && round) {
        this.#stones.write(
          this.#thing(round.now.from).word,
          round.now.at,
          this.#thing(round.now.to).word.length,
        );
        if (this.#phase === "ask" && this.#said) this.#wrong = "";
      }
      if (!this.#said && this.#phase !== "done" && this.#t > (this.#wrong ? AGAIN : COMES)) {
        this.#said = true;
        this.#hear();
      }
    }
    const open = here && this.#phase !== "done";
    const found = shown ? shown.step === 2 : this.#phase === "right";
    this.#was.step(dt, { shown: open, off: false, inside: false }, calm);
    this.#will.step(dt, { shown: open, off: !found, inside: false }, calm);
    this.#name.write(this.#change ? this.#thing(this.#change.to).word : "");
    this.#name.shown = open && found;
    this.#name.step(dt, new T.Vector3(ASIDE, up ? 2.3 : 2.25, PICTURES), cam, page, calm);
    this.#stones.step(dt, calm);
  }
  dispose() {
    this.#kit.dispose();
    this.#map?.dispose();
    this.#name.dispose();
  }
}
