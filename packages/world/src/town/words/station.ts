import * as T from "three";
import type { Task } from "../lab/data";
import type { Friend } from "./friends";
import { own } from "./goods";
import type { Language } from "./pack";
import { Known, Turns } from "./rounds";
import { Choice, marks, plain, Words } from "./spots";
import type { Hands, Now, Shot, Stage } from "./stage";
import type { Ask, Line, Tenses } from "./tenses";

/** Seconds: until something is asked, and until the button goes on. */
const COMES = 0.7;
const GOES = 0.9;
/** After every so many that were found one shows how one knows it. */
const PROVES = 2;

export interface Said {
  name: string;
  text: string;
}
/** What is asked now. */
export interface Question extends Said {
  /** The sentence over whoever it tells about, and what it is once it was found. */
  shows: string;
  whole: string;
  /** What is heard when it is asked, and once it was found. */
  asks: string;
  told: string;
  /** In each circle: a short word, nothing but the circle (""), or no circle. And the sentence under it. */
  marks: readonly (string | null)[];
  under?: readonly (Line | null)[];
  /** The circle that is right, or -1 where it isn't about circles. */
  right: number;
  hints: readonly [string, string];
  good: string;
  /** What is said about another choice, and what is heard with it. */
  bad(at: number): Said & { clip?: string };
}

/** A place where a sentence tells about the friends who are there, and one shows that one understands when it happens. */
export abstract class Station implements Stage {
  readonly ground = new T.Group();
  protected readonly hands: Hands;
  protected readonly spots: { spot: Choice; under: Words }[];
  readonly #marks = marks([]);
  readonly #sentence = new Words(21);
  protected tenses: Tenses | null = null;
  #known: Known | null = null;
  protected round: Turns<Ask> | null = null;
  #question: Question | null = null;
  /** It is asked how one knows. */
  protected proof = false;
  /** `acts`: what was chosen is played now, and then it turns out whether it was right. */
  protected phase: "ask" | "acts" | "miss" | "right" | "done" = "ask";
  protected t = 0;
  #said = false;
  protected at = -1;
  #bad: (Said & { clip?: string }) | null = null;
  #off = new Set<number>();
  protected hints = 0;
  protected here = false;
  protected friends: readonly Friend[] = [];
  /** The friends are here now, and not at another station. */
  protected mine = false;
  readonly #of: "now" | "days";

  constructor(hands: Hands, of: "now" | "days", at: readonly (readonly [x: number, z: number])[]) {
    this.hands = hands;
    this.#of = of;
    this.spots = at.map(([x, z], i) => {
      const spot = new Choice(x, z);
      spot.paint(this.#marks.map, this.#marks.at(i));
      return { spot, under: new Words(17) };
    });
    this.ground.add(this.#sentence.mesh, ...this.spots.flatMap((s) => [s.spot.mesh, s.under.mesh]));
  }
  /** Where the sentence stands. */
  protected abstract over(up: boolean): readonly [x: number, y: number, z: number];
  /** From where one sees it, and how far it is there to see. */
  abstract readonly middle: readonly [x: number, z: number];
  protected abstract ask(now: Ask): Question;
  /** How one knows it, for what was found just now. Nothing where there is nothing to compare. */
  protected abstract prove(now: Ask): Question | null;
  /** What one plays after this one. */
  protected abstract readonly next: { of: string; text: string; at: readonly [x: number, z: number] };
  /** What the friends do now. */
  protected abstract plays(): void;
  /** The friends come here, or go to another station. */
  takes(friends: readonly Friend[], mine: boolean) {
    if (mine === this.mine && friends === this.friends) return;
    this.friends = friends;
    this.mine = mine;
    if (!mine) return;
    this.hands.more(this.#of);
    this.#lay();
  }
  abstract holds(x: number, z: number, was: boolean, still: boolean): boolean;
  abstract view(up: boolean): Shot;
  abstract facing(x: number, z: number): number;
  share() {
    return 1;
  }
  speaks({ id, pack }: Language) {
    if (!pack || pack.tenses === this.tenses) return;
    this.tenses = pack.tenses;
    this.#known = new Known(id, this.#of);
    this.round = null;
  }
  protected get question() {
    return this.#question;
  }
  /** Asks what the round has now, as soon as the friends are here. */
  #lay() {
    if (!this.round || !this.friends.length || !this.tenses) return;
    this.#put(this.ask(this.round.now), false);
  }
  #put(q: Question, proof: boolean) {
    this.#question = q;
    this.proof = proof;
    this.#marks.write(q.marks.map((m) => m ?? ""));
    this.spots.forEach(({ spot, under }, i) => {
      spot.off = false;
      spot.bare = !q.marks[i];
      const line = q.under?.[i];
      if (line) under.write(line.text);
    });
    this.#sentence.write(q.shows);
    this.#off.clear();
    this.#bad = null;
    this.phase = "ask";
    this.t = 0;
    this.#said = false;
    this.hints = 0;
    this.plays();
  }
  begin() {
    if (!this.tenses || !this.#known) return;
    if (!this.round || this.phase === "done") {
      this.round = new Turns(this.tenses[this.#of], this.#known);
      this.#question = null;
      this.#lay();
    } else if (this.phase === "right") this.#on();
    else {
      this.t = 0;
      this.#said = false;
      if (!this.#question) this.#lay();
      else if (this.phase !== "ask") {
        this.phase = "ask";
        this.plays();
      }
    }
  }
  leave() {
    this.hands.say("");
  }
  /** From what was found to how one knows it, and from there to the next one. */
  #on() {
    const round = this.round;
    if (!round) return;
    const proof = !this.proof && round.found.length % PROVES === 0 ? this.prove(round.now) : null;
    if (proof) return this.#put(proof, true);
    if (round.over) {
      this.phase = "done";
      this.t = 0;
      this.hands.sound("right");
      this.hands.glad();
      this.plays();
      for (const f of this.friends) f.who.glad();
      return;
    }
    round.next();
    this.#lay();
  }
  /** Whether what was chosen is right. */
  protected settle(at: number) {
    const q = this.#question;
    const round = this.round;
    if (!q || !round) return;
    this.t = 0;
    this.#said = false;
    if (at === q.right) {
      if (!this.proof) round.hit();
      this.phase = "right";
      this.#sentence.write(q.whole);
      this.hands.sound("right");
      this.hands.glad();
    } else {
      // How one knows it is talked over. It doesn't count against what was found.
      if (!this.proof) round.miss(`${at}`);
      this.phase = "miss";
      this.#bad = q.bad(at);
      const spot = this.spots[at]?.spot;
      if (spot) {
        spot.off = true;
        this.#off.add(at);
      }
      this.hands.sound("tap");
    }
    this.plays();
  }
  /** What the button does when nobody stands in a circle. */
  protected press(q: Question) {
    this.#said = true;
    this.hands.say(q.asks);
  }
  act() {
    const q = this.#question;
    if (this.phase === "done") return this.t > GOES ? this.hands.run(...this.next.at) : undefined;
    if (!q || this.phase === "acts") return;
    if (this.phase === "right") return this.t > GOES ? this.#on() : undefined;
    if (this.phase === "miss") this.again();
    else if (this.at >= 0) this.settle(this.at);
    else this.press(q);
  }
  protected again() {
    this.phase = "ask";
    this.t = 0;
    this.#said = false;
    this.#bad = null;
    this.plays();
  }
  hint() {
    if (!this.#question || (this.phase !== "ask" && this.phase !== "miss")) return;
    if (this.phase === "miss") this.again();
    this.hints++;
    this.#said = true;
    this.hands.say(this.#question.asks);
  }
  /** What stands on the page for whoever has to do something other than go to a circle. */
  protected get button(): "pick" | "hear" {
    return this.at >= 0 ? "pick" : "hear";
  }
  says(): Task {
    const q = this.#question;
    const round = this.round;
    if (!q || !round)
      return { name: "רגע, הם באים", text: "החברים כבר בדרך לכאן.", act: "hear", ready: false };
    if (this.phase === "done")
      return {
        name: "סיבוב שלם!",
        text: this.next.text,
        act: "go",
        of: this.next.of,
        ready: this.t > GOES,
      };
    if (this.phase === "right")
      return { name: own(plain(q.whole)), text: q.good, act: "next", ready: this.t > GOES };
    const task = {
      act: this.button,
      ready: this.phase !== "acts",
      heard: plain(q.shows || (q.under ?? []).flatMap((l) => (l ? [l.text] : [])).join(" ")),
      asks: {
        id: `${round.now.id}-${this.proof ? "why-" : ""}${round.found.length}`,
        missed: this.#off.size > 0 || round.missed.length > 0,
        hints: this.hints,
      },
    };
    if (this.phase === "miss" && this.#bad) {
      const { name, text } = this.#bad;
      return { ...task, name, text, act: "hear" };
    }
    return {
      ...task,
      name: q.name,
      text: this.hints ? (q.hints[Math.min(this.hints, 2) - 1] ?? q.text) : q.text,
    };
  }
  circles(): readonly { x: number; z: number }[] {
    return this.here && this.phase !== "done"
      ? this.spots.map((s) => s.spot).filter((s) => s.shown && !s.off)
      : [];
  }
  step({ dt, her, calm, here, cam, page, up, look }: Now) {
    this.here = here;
    this.t += dt;
    const q = this.#question;
    const open = here && !!q && this.phase !== "done" && this.mine;
    this.at = -1;
    this.spots.forEach(({ spot, under }, i) => {
      const there = open && q.marks[i] != null;
      const inside = there && !spot.off && spot.has(her);
      if (inside) this.at = i;
      spot.shown = there;
      spot.calls = there && this.hints > 1 && this.phase === "ask" && i === q.right;
      spot.step(dt, inside, calm);
      under.shown = there && !!q.under?.[i];
      under.step(dt, new T.Vector3(spot.x, 0.02, spot.z + 1.15), cam, page, calm);
    });
    this.#sentence.shown = open && look > 0.5 && !!q.shows;
    this.#sentence.step(dt, new T.Vector3(...this.over(up)), cam, page, calm);
    if (!open) return;
    // Whoever walks out of the circle goes on without the button.
    if (this.phase === "right" && this.t > GOES && this.at < 0 && q.right >= 0) this.#on();
    if (this.phase === "miss" && this.t > GOES && (this.at >= 0 || this.t > 6)) this.again();
    this.#speak(q);
  }
  #speak(q: Question) {
    if (this.#said) return;
    if (this.phase === "ask" && this.t > COMES) this.hands.say(q.asks);
    else if (this.phase === "right" && this.t > 0.45) this.hands.say(q.told);
    else if (this.phase === "miss" && this.t > 0.3) this.hands.say(this.#bad?.clip ?? q.asks);
    else return;
    this.#said = true;
  }
  dispose() {
    this.#marks.map.dispose();
    this.#sentence.dispose();
    for (const { under } of this.spots) under.dispose();
  }
}
