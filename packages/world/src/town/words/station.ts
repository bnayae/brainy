import { Example, type Showing, show } from "@brainy/game-sdk";
import * as T from "three";
import type { Task } from "../lab/data";
import type { Friend } from "./friends";
import { another, type Extra, type Helps } from "./helps";
import { STORIES } from "./library";
import { opened } from "./open";
import type { Language } from "./pack";
import { HARD, HINTS, Known, mixed, STEPS, Turns } from "./rounds";
import { Choice, plain, RADIUS, Words } from "./spots";
import type { Hands, Now, Shot, Stage } from "./stage";
import type { Tenses } from "./tenses";
import { Trail } from "./trail";

/** Seconds: until something is asked, and until the button goes on. */
const COMES = 0.7;
const GOES = 0.9;
/** After every so many that were found one shows how one knows it. */
const PROVES = 2;
/** Seconds in which nobody goes anywhere, until arrows run to where one can go. */
const WAITS = 2.6;
/** What is so short, in letters, is told in one line. */
const SHORT = 28;

const seen = new T.Vector3();

export interface Said {
  name: string;
  text: string;
}
/** Something that a station asks, and how hard it is. */
export interface Asks {
  id: string;
  step: number;
  kind: string;
  /** What is missing, and whether it is missing in a question. Only the same shows the way. */
  what?: string;
  asked?: boolean;
}
/** Where one learns what: the name of its recording too. */
export type Lesson = "now" | "days" | "thrice" | "bell" | "done";
/** One moment of what is shown before one plays: a new sentence, or how one plays. */
export interface Beat extends Said {
  /** The sentence that is there, and what is heard. */
  shows: string;
  clip?: string;
  /** In seconds. */
  lasts: number;
  begins(): void;
  /** It is over, or somebody didn't wait for it. */
  ends?(): void;
  /** Goes on with it. */
  goes?(dt: number, t: number): void;
  /** Where the sentence stands, when it is over somebody. */
  over?: readonly [x: number, y: number, z: number];
  /** The circle that lights, once somebody is there. */
  lit?(): number;
  /** Whoever plays does it, and only then it goes on: what to do now, where that is, and whether it is done. */
  mine?: { says(): string; to(): { x: number; z: number } | null; done(): boolean };
  /** Arrows from one place to another. */
  way?: readonly [from: readonly [x: number, z: number], to: readonly [x: number, z: number]];
}
/** Where one goes on after a round, and the station there. */
export interface Next {
  of: string;
  text: string;
  at: readonly [x: number, z: number];
  opens?: Lesson;
}
const TALES: Next = { of: "הספרייה", text: "עכשיו אל הסיפורים שבספרייה.", at: STORIES };
/** What is asked now. `hints` never say which one is right, and `shown` is said only where one looks at an example. */
export interface Question extends Said, Helps {
  /** The sentence over whoever it tells about, and what it is once it was found. */
  shows: string;
  whole: string;
  /** What is heard when it is asked, and once it was found. */
  asks: string;
  told: string;
  /** What is written before each circle. Nothing (""): whoever stands behind it says it all. Null: no circle. */
  choices: readonly (string | null)[];
  /** The circle that is right, or -1 where it isn't about circles. */
  right: number;
  /** What one hears in a circle, for whoever was told to compare. */
  each?(at: number): string;
  good: string;
  /** What is said about another choice, and what is heard with it. */
  bad(at: number): Said & { clip?: string };
}

/** A place where a sentence tells about the friends who are there, and one shows that one understands when it happens. */
export abstract class Station<A extends Asks = Asks> implements Stage {
  readonly ground = new T.Group();
  protected readonly hands: Hands;
  protected readonly spots: { spot: Choice; under: Words }[];
  protected readonly sentence = new Words(21, 2);
  /** Where it stands now. */
  readonly #over = new T.Vector3();
  protected tenses: Tenses | null = null;
  #known: Known | null = null;
  protected round: Turns<A> | null = null;
  #question: Question | null = null;
  /** It is asked how one knows. */
  protected proof = false;
  /** `acts`: what was chosen is played now, and then it turns out whether it was right. */
  protected phase: "show" | "ask" | "acts" | "miss" | "right" | "done" = "ask";
  protected t = 0;
  #said = false;
  protected at = -1;
  /** The circle that it is about: where somebody stands, whoever plays or whoever shows it. */
  protected stands = -1;
  #bad: (Said & { clip?: string }) | null = null;
  #off = new Set<number>();
  /** What is shown before the question, and which of it is now. */
  #beats: readonly Beat[] = [];
  #beat = 0;
  /** What is shown mends a wrong choice, and then it is right. */
  #mended = false;
  #showed = false;
  /** The circle in which one still stands from the question before. It counts again once one has left it, or waits there. */
  #stale = -1;
  #stood = -1;
  /** What was shown already since the street was entered. */
  readonly #seen = new Set<string>();
  readonly #trails: readonly Trail[] = [new Trail(), new Trail(), new Trail()];
  /** For how long nobody has moved. */
  #still = 0;
  readonly #was = new T.Vector3();
  protected hints = 0;
  /** Another question of the same kind, which one looks at step by step while one's own waits. */
  readonly #example = new Example<{ step: number }>();
  /** What is asked there. Nothing where it is a sentence that isn't asked here. */
  #alike: A | null = null;
  #looked = 0;
  /** What was wrong in one's own, and the chance by which it was laid out. */
  #kept: readonly number[] = [];
  #seed = 0;
  #chance = 0;
  /** In which circle one stood a moment ago. */
  #in = -1;
  /** Where whoever plays is. */
  protected readonly her = new T.Vector3();
  protected here = false;
  protected friends: readonly Friend[] = [];
  /** The friends are here now, and not at another station. */
  protected mine = false;
  readonly of: Lesson;

  constructor(hands: Hands, of: Lesson, at: readonly (readonly [x: number, z: number])[]) {
    this.hands = hands;
    this.of = of;
    this.spots = at.map(([x, z]) => {
      const spot = new Choice(x, z);
      spot.bare = true;
      return { spot, under: new Words(18, 3) };
    });
    this.ground.add(
      this.sentence.mesh,
      ...this.spots.flatMap((s) => [s.spot.mesh, s.under.mesh]),
      ...this.#trails.map((t) => t.mesh),
    );
  }
  /** All that it asks. */
  protected abstract all(tenses: Tenses): readonly A[];
  /** All that one may look at as an example for this one. */
  protected like(tenses: Tenses, _now: A): readonly A[] {
    return this.all(tenses);
  }
  /** Where the sentence stands. */
  protected abstract over(up: boolean): readonly [x: number, y: number, z: number];
  /** From where one sees it, and how far it is there to see. */
  abstract readonly middle: readonly [x: number, z: number];
  protected abstract ask(now: A): Question;
  /** What is right there. An example where the same is right would give it away. */
  protected abstract answer(now: A): string;
  /** A sentence to look at where the same is right in all of its kind. */
  protected extra(_now: A): Extra | null {
    return null;
  }
  /** What one sees at each step of an example. */
  protected turns(_step: number, _now: A | null): void {}
  /** How one knows it, for what was found just now. Nothing where there is nothing to compare. */
  protected abstract prove(now: A): Question | null;
  /** What one plays after this one. */
  protected abstract readonly next: Next;
  /** Where the next station isn't open yet, one goes on to the stories. */
  get #then() {
    return this.next.opens && !opened(this.next.opens) ? TALES : this.next;
  }
  /** What the friends do now. */
  protected abstract plays(): void;
  /** What is shown before this question, because whoever plays hasn't met it yet. */
  protected teaches(_now: A): readonly Beat[] {
    return [];
  }
  /** Others to stand beside what is asked: new ones only a few at a time, so that there is never much to learn at once. */
  protected mates<X extends string>(all: readonly X[], asked: X, id: (x: X) => string): X[] {
    const rest = mixed(
      all.filter((x) => x !== asked),
      this.random,
    );
    const known = rest.filter((x) => this.met(id(x)));
    const news = rest.filter((x) => !this.met(id(x)));
    // What one meets now isn't always what is asked right after it.
    const list = this.met(id(asked))
      ? [...news.slice(0, 1), ...known, ...news.slice(1)]
      : [...known, ...news];
    return mixed(list.slice(0, 2), this.random);
  }
  /**
   * Whoever plays is the only one who solves anything, here too: their own figure runs there alone, and the stick takes
   * it back at any moment. It hears the sentence, runs to the right circle, and it was right.
   */
  protected demo(o: {
    /** Where it listens, and where it waits afterwards. */
    from: readonly [x: number, z: number];
    /** The circle. */
    of: number;
    shows: string;
    clip: string;
    /** What one does, and what the sentence said. */
    goes: string;
    good: string;
    begins(): void;
    /** What comes of it, before one knows that it was right. */
    acts?: Beat;
    /** How long one looks at what was right, in seconds, and what happens there. */
    looks?: { lasts: number; begins(): void };
    ends(): void;
  }): Beat[] {
    const { from, of, shows, clip, looks } = o;
    const { x, z } = (this.spots[of] as { spot: Choice }).spot;
    const lit = () => (Math.hypot(this.her.x - x, this.her.z - z) < RADIUS ? of : -1);
    const text = "";
    return [
      {
        name: "ככה משחקים: מקשיבים למשפט",
        text,
        shows,
        clip,
        lasts: 3,
        begins: () => {
          o.begins();
          this.hands.run(...from);
        },
      },
      {
        name: o.goes,
        text,
        shows,
        lasts: 2.6,
        begins: () => this.hands.run(x, z),
        way: [from, [x, z]],
        lit,
      },
      ...(o.acts ? [{ ...o.acts, lit }] : []),
      {
        name: `נכון! ${o.good}`,
        text,
        shows,
        clip,
        lasts: looks?.lasts ?? 2.8,
        begins: () => {
          this.hands.sound("right");
          this.hands.glad();
          looks?.begins();
        },
        lit,
      },
      {
        name: "עכשיו תורך",
        text,
        shows: "",
        lasts: 1.5,
        begins: () => {
          o.ends();
          this.hands.run(...from);
        },
      },
    ];
  }
  /** What is done about a wrong choice instead of trying once more. After it the sentence is whole. */
  protected mends(_at: number): readonly Beat[] {
    return [];
  }
  /** What one takes along from a round: in a few words, and under each circle a sentence. */
  protected sums(): { name: string; under: readonly (string | null)[] } | null {
    return null;
  }
  /** What is written at the circles isn't needed now. */
  protected get closed() {
    return false;
  }
  /** Nobody has shown here yet how one plays, or whoever plays went away in the middle of it. */
  protected get fresh() {
    return !this.#showed && !this.many;
  }
  /** Whether something was found or shown before. */
  protected met(id: string) {
    return this.#seen.has(id) || !!this.#known?.of(id);
  }
  protected meets(id: string) {
    this.#seen.add(id);
  }
  /** Where the arrows lead when somebody waits. */
  protected ways(): readonly { x: number; z: number }[] {
    return this.circles();
  }
  /** How much of the round was found. */
  get many() {
    return this.#known?.many ?? 0;
  }
  /** The friends come here, or go to another station. */
  takes(friends: readonly Friend[], mine: boolean) {
    if (mine === this.mine && friends === this.friends) return;
    this.friends = friends;
    this.mine = mine;
    if (!mine) return;
    this.hands.more(this.of);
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
    this.#known = new Known(id, this.of);
    this.round = null;
  }
  protected get question() {
    return this.#question;
  }
  /** By chance, and the same once more when one comes back to a question. */
  protected readonly random = () => {
    this.#chance = (this.#chance + 0x6d2b79f5) | 0;
    let t = Math.imul(this.#chance ^ (this.#chance >>> 15), 1 | this.#chance);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
  #own(now: A) {
    this.#chance = this.#seed;
    return this.ask(now);
  }
  /** What the friends and the things show now: one's own question, or the example. */
  protected get now(): A | undefined {
    return this.#example.on ? (this.#alike ?? undefined) : this.round?.now;
  }
  /** One looks at an example. */
  protected get shows() {
    return this.#example.on;
  }
  /** Asks what the round has now, as soon as the friends are here. */
  #lay() {
    if (!this.round || !this.friends.length || !this.tenses) return;
    this.#example.close();
    const { now } = this.round;
    this.#seed = Math.random() * 2 ** 32;
    const q = this.#own(now);
    this.#shows(q, this.teaches(now));
  }
  /** First what one hasn't met, and then the question. */
  #shows(q: Question, beats: readonly Beat[]) {
    this.#beats = beats;
    this.#beat = 0;
    if (!beats.length) return this.#put(q, false);
    this.#question = q;
    this.proof = false;
    for (const { spot } of this.spots) spot.off = false;
    this.phase = "show";
    this.#opens();
  }
  #opens() {
    const beat = this.#beats[this.#beat];
    if (!beat) return;
    this.t = 0;
    this.#said = false;
    this.hands.say("");
    this.sentence.write(beat.shows);
    beat.begins();
  }
  /** To the next moment of what is shown, or to the question. */
  #follows() {
    this.#beats[this.#beat]?.ends?.();
    this.#beat++;
    if (this.#beat < this.#beats.length) return this.#opens();
    this.#beats = [];
    if (this.#mended) {
      this.#mended = false;
      if (this.#question) this.settle(this.#question.right);
      return;
    }
    this.#showed = true;
    if (this.#question) this.#put(this.#question, false);
  }
  get #now() {
    return this.phase === "show" ? this.#beats[this.#beat] : undefined;
  }
  #put(q: Question, proof: boolean, hints = 0) {
    this.#question = q;
    this.proof = proof;
    this.spots.forEach(({ spot, under }, i) => {
      spot.off = false;
      const written = q.choices[i];
      if (written) under.write(written);
    });
    this.sentence.write(q.shows);
    this.#off.clear();
    this.#bad = null;
    this.phase = "ask";
    this.t = 0;
    this.#said = false;
    this.hints = hints;
    this.#stale = this.#stood;
    this.plays();
  }
  begin() {
    if (!this.tenses || !this.#known) return;
    if (!this.round || this.phase === "done") {
      this.round = new Turns(this.all(this.tenses), this.#known);
      this.#question = null;
      this.#lay();
    } else if (this.phase === "right") this.#on();
    else if (this.phase === "show") {
      this.#beat = 0;
      this.#opens();
    } else {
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
    this.example("close");
  }
  /** How one finds another one of the same kind, step by step. One's own is asked again after it. */
  example(way: Showing) {
    const now = this.round?.now;
    const was = this.#example.on;
    if (!now || !this.tenses || this.proof) return;
    if (!was && (way !== "open" || (this.phase !== "ask" && this.phase !== "miss"))) return;
    let q: Question | null = null;
    if (!was) this.#kept = [...this.#off];
    show(this.#example, way, () => {
      const turn = this.#looked++;
      this.#alike = another(this.like(this.tenses as Tenses, now), now, (a) => this.answer(a), turn);
      const extra = this.#alike ? null : this.extra(now);
      q = this.#alike ? this.ask(this.#alike) : extra && this.#sample(extra);
      return q ? STEPS.map((step) => ({ step })) : [];
    });
    if (q) this.#put(q, false, this.hints);
    else if (!this.#example.on) {
      if (!was) return;
      // One's own is as it was, with what was wrong in it.
      const off = [...this.#kept];
      this.#put(this.#own(now), false, this.hints);
      for (const i of off) {
        const spot = this.spots[i]?.spot;
        if (spot) spot.off = true;
        this.#off.add(i);
      }
      return;
    }
    const { step } = this.#example.now ?? { step: 0 };
    const at = this.#question;
    if (!at) return;
    this.t = 0;
    this.#said = step === 1;
    this.sentence.write(step === 2 ? at.whole : at.shows);
    this.turns(step, this.#alike);
    this.hands.sound(step === 2 ? "right" : "tap");
  }
  #sample({ text, whole, of, choices: all, hints, shown, good }: Extra): Question {
    this.hands.more(of);
    const order = mixed(all, Math.random);
    const choices = order.length === 2 ? [order[0] as string, null, order[1] as string] : order;
    return {
      name: "מה חסר?",
      text: "",
      shows: text,
      whole: whole.text,
      asks: whole.clip,
      told: whole.clip,
      choices,
      right: choices.indexOf(all[0] as string),
      hints,
      shown,
      good,
      bad: () => ({ name: "", text: "" }),
    };
  }
  /** Another one is asked instead, one that is easier. Nothing is counted. */
  easier() {
    if (this.#example.on || this.proof || !this.round?.instead()) return;
    this.#lay();
    this.hands.sound("tap");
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
      this.sums()?.under.forEach((text, i) => {
        if (text) this.spots[i]?.under.write(text);
      });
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
      this.sentence.write(q.whole);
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
      const mends = this.proof ? [] : this.mends(at);
      if (mends.length) {
        this.#mended = true;
        return this.#shows(q, mends);
      }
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
    if (this.#example.on) return this.example("on");
    if (this.phase === "done") return this.t > GOES ? this.hands.run(...this.#then.at) : undefined;
    if (this.phase === "show") return this.#follows();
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
    if (this.#example.on || this.hints >= HINTS) return;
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
        name: this.sums()?.name ?? "סיבוב שלם!",
        text: this.#then.text,
        act: "go",
        of: this.#then.of,
        ready: this.t > GOES,
        calls: true,
      };
    const beat = this.#now;
    if (beat)
      return {
        name: beat.mine?.says() ?? beat.name,
        text: beat.text,
        act: "next",
        ready: true,
        heard: plain(beat.shows),
      };
    const page = this.#example.page;
    if (page) {
      const good = q.good.replace(/^נכון[.,] /, "");
      const [first, mid, last] = [{ name: q.name, text: q.hints[0] }, q.shown, { name: "נכון!", text: good }];
      return {
        ...([first, mid, last][page.step] ?? last),
        act: "next",
        ready: true,
        heard: plain(page.step === 2 ? q.whole : q.shows),
        example: page,
      };
    }
    if (this.phase === "right") {
      const good = q.good.replace(/^נכון[.,] /, "");
      const one = good.length < SHORT;
      return {
        name: one ? `נכון! ${good.replace(/\.$/, "")}` : "נכון!",
        text: one ? "" : good,
        act: "next",
        ready: this.t > GOES,
        calls: true,
        heard: plain(q.whole),
      };
    }
    const task = {
      act: this.button,
      ready: this.phase !== "acts",
      heard: plain(q.shows || q.choices.filter(Boolean).join(" ").replaceAll("\n", " ")),
      asks: {
        id: `${round.now.id}-${this.proof ? "why-" : ""}${round.found.length}`,
        missed: this.#off.size > 0 || round.missed.length > 0,
        hints: this.hints,
        more: this.hints < HINTS,
        example: !this.proof,
        easier: !this.proof && round.misses >= HARD && !!round.easier,
      },
    };
    if (this.phase === "miss" && this.#bad) {
      const { name, text } = this.#bad;
      return { ...task, name, text, act: "hear" };
    }
    if (this.at >= 0 && !this.hints && this.phase === "ask")
      return { ...task, name: "כאן? לוחצים על הכפתור", text: "", calls: true };
    return {
      ...task,
      name: q.name,
      text: this.hints ? (q.hints[this.hints - 1] ?? q.text) : q.text,
    };
  }
  circles(): readonly { x: number; z: number }[] {
    const to = this.here ? this.#now?.mine?.to() : null;
    if (to) return [to];
    return this.here && this.phase !== "done" && this.phase !== "show" && !this.shows
      ? this.spots.map((s) => s.spot).filter((s) => s.shown && !s.off)
      : [];
  }
  step({ dt, her, calm, here, cam, page, up, look }: Now) {
    this.here = here;
    this.her.copy(her);
    this.t += dt;
    const q = this.#question;
    const open = here && !!q && this.phase !== "done" && this.mine;
    const beat = this.#now;
    const turned = this.#example.page;
    const sums = here && this.phase === "done" && this.mine ? this.sums() : null;
    this.at = -1;
    this.spots.forEach(({ spot, under }, i) => {
      const there = open && q.choices[i] != null;
      const stands = Math.hypot(her.x - spot.x, her.z - spot.z) < RADIUS + 0.12;
      if (stands) this.#stood = i;
      else if (this.#stood === i) this.#stood = -1;
      if (this.#stale === i && (!stands || this.t > WAITS)) this.#stale = -1;
      const inside = there && !beat && !turned && !spot.off && i !== this.#stale && spot.has(her);
      if (inside) this.at = i;
      spot.shown = there;
      const waits = this.phase === "ask" && this.at < 0 && this.#still > WAITS;
      // Only an example shows where it is.
      spot.calls = there && !beat && (turned ? turned.step === 2 && i === q.right : waits);
      spot.step(dt, inside || beat?.lit?.() === i, calm);
      under.shown = (there && !beat && !this.closed && !!q.choices[i]) || !!sums?.under[i];
      under.step(dt, new T.Vector3(spot.x, 0.02, spot.z + 1.15), cam, page, calm);
    });
    if (open && !beat && this.hints >= HINTS && this.phase === "ask" && this.at !== this.#in && this.at >= 0)
      if (q.each) {
        this.#said = true;
        this.hands.say(q.each(this.at));
      }
    this.#in = this.at;
    this.stands = !open ? -1 : beat ? (beat.lit?.() ?? -1) : this.#stood;
    this.sentence.shown = open && look > 0.5 && (beat ? !!beat.shows : !!q.shows || this.phase === "right");
    // To another place it floats, so that whoever reads it doesn't lose it.
    const over = seen.set(...(beat?.over ?? this.over(up)));
    if (calm || !this.sentence.mesh.visible) this.#over.copy(over);
    else this.#over.lerp(over, 1 - Math.exp(-dt * 7));
    this.sentence.step(dt, this.#over, cam, page, calm);
    this.#leads(dt, her, calm, open);
    if (!open) return;
    if (beat) {
      // It waits until the camera is there, and everybody can see it.
      if (look < 0.95) this.t = Math.min(this.t, 0);
      beat.goes?.(dt, this.t);
      if (!this.#said && this.t > 0.35) {
        this.#said = true;
        if (beat.clip) this.hands.say(beat.clip);
      }
      if (beat.mine ? beat.mine.done() : this.t > beat.lasts) this.#follows();
      return;
    }
    if (turned) return this.#speak(q);
    // Whoever walks out of the circle goes on without the button.
    if (this.phase === "right" && this.t > GOES && this.at < 0 && q.right >= 0) this.#on();
    if (this.phase === "miss" && this.t > GOES && (this.at >= 0 || (q.right >= 0 && this.t > 6)))
      this.again();
    this.#speak(q);
  }
  /** Arrows on the ground: what is shown goes along them, and whoever waits sees where one can go. */
  #leads(dt: number, her: T.Vector3, calm: boolean, open: boolean) {
    this.#still = her.distanceTo(this.#was) > 0.02 ? 0 : this.#still + dt;
    this.#was.copy(her);
    const now = open ? this.#now : undefined;
    const goal = now?.mine?.to();
    const way = now?.way;
    const waits =
      open && !this.shows && this.phase === "ask" && this.at < 0 && this.#still > WAITS && this.t > WAITS;
    const ways = waits ? this.ways() : [];
    this.#trails.forEach((trail, i) => {
      const to = way
        ? i
          ? undefined
          : { x: way[1][0], z: way[1][1] }
        : goal
          ? i
            ? undefined
            : goal
          : ways[i];
      trail.shown = !!to;
      if (to) trail.to(to.x, to.z, 0.8);
      trail.step(dt, way ? { x: way[0][0], z: way[0][1] } : her, calm);
    });
  }
  #speak(q: Question) {
    if (this.#said) return;
    if (this.phase === "ask" && this.t > COMES)
      this.hands.say(this.#example.now?.step === 2 ? q.told : q.asks);
    else if (this.phase === "right" && this.t > 0.45) this.hands.say(q.told);
    else if (this.phase === "miss" && this.t > 0.3) this.hands.say(this.#bad?.clip ?? q.asks);
    else return;
    this.#said = true;
  }
  dispose() {
    this.sentence.dispose();
    for (const t of this.#trails) t.dispose();
    for (const { under } of this.spots) under.dispose();
  }
}
