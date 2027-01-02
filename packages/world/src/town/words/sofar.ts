import { Cast, Eye } from "./cast";
import { Clock } from "./clock";
import { type Done, done, type Feat, feats, type Long, type Looks, type Wants } from "./done";
import type { Friend } from "./friends";
import { own } from "./goods";
import type { Happens, Stand } from "./happens";
import { answerOf, helps, NONE } from "./helps";
import type { Shelves } from "./models";
import { PRESS } from "./printer";
import { mixed } from "./rounds";
import { scenes } from "./scenes";
import { plain } from "./spots";
import type { Hands, Now, Shot } from "./stage";
import { type Beat, type Question, Station } from "./station";
import type { Tenses } from "./tenses";

/** To the left of the library, before its wall. Behind the circles the same thing stands twice. */
const X = -5.5;
const NEXT = 1.7;
const ROW = -22.2;
const BACK = -24.2;
const OFF = [X + 5.2, -24.9] as const;
/** Where one comes to. */
export const DONE = [X + 0.7, -20.4] as const;
/** Before it was done, and now that it is. */
const [BEFORE, NOW] = [0, 1] as const;
type Two = [Happens, Happens];
/** So much of it one sees at first. What comes of it in the end is for whoever found it. */
const RESTS: Record<Feat, number> = { plant: 0.8, open: 1, eat: 0.88, write: 0.8, paint: 0.84, spill: 1 };
/** How long the last of it takes, in seconds. */
const ENDS = 1.3;
/** They stand behind, between the two, so that nothing tells which one is theirs. */
const waits = (many: number): readonly Stand[] =>
  many > 1
    ? [
        [-0.34, -0.5],
        [0.34, -0.5],
      ]
    : [[0, -0.5]];

/** What is done already: one sees it now. */
export class SoFar extends Station<Done> {
  readonly middle = [X, BACK] as const;
  readonly next = { of: "העיתון", text: "עכשיו אל מכונת הדפוס: מדפיסים עיתון עם כל הזמנים.", at: PRESS };
  readonly #shelves: Shelves;
  /** Each scene twice. All of them wait here, so that nothing has to be made in between. */
  readonly #scenes = new Map(feats.map((f) => [f, [0, 1].map(() => new scenes[f]()) as Two] as const));
  /** Which one is there, and which one is wanted. Nothing: it isn't about a thing. */
  #feat: Feat = "plant";
  #wants: Feat | null = "plant";
  /** Where each of the two stands: -1, 0 or 1 from the middle, or nowhere. */
  #at: readonly [before: number | null, now: number | null] = [null, null];
  #sets: readonly [before: number | null, now: number | null] = [null, null];
  #show = 0;
  #laid = false;
  readonly #cast = new Cast(OFF);
  readonly #eye = new Eye();
  readonly #clock = new Clock(X, 2.35, BACK - 0.4, false);
  /** The one that is looked at from close by. */
  #near: number | null = null;
  #glad = false;
  /** What is true now that it has happened. */
  #then = "";
  #calm = false;

  constructor(hands: Hands, shelves: Shelves) {
    super(
      hands,
      "done",
      [-1, 0, 1].map((i) => [X + i * NEXT, ROW] as const),
    );
    this.#shelves = shelves;
    for (const two of this.#scenes.values()) this.ground.add(...two.map((s) => s.group));
    this.ground.add(this.#clock.mesh);
  }
  override takes(friends: readonly Friend[], mine: boolean) {
    if (mine && !this.mine) {
      this.#cast.takes(friends);
      void this.#things();
    }
    super.takes(friends, mine);
  }
  async #things() {
    const shelf = await this.#shelves.bring("thrice");
    if (!shelf) return;
    for (const two of this.#scenes.values()) for (const s of two) s.lay(shelf);
    this.#laid = true;
  }
  get #two() {
    return this.#scenes.get(this.#feat) as Two;
  }
  protected all({ done: { asks } }: Tenses) {
    return asks;
  }
  protected over(up: boolean) {
    const near = this.#near;
    if (near === null) return [X, up ? 2.95 : 2.7, BACK - 1] as const;
    const x = X + near * NEXT;
    return up ? ([x + 0.05, 2.56, BACK - 0.4] as const) : ([x + 1.3, 1.95, BACK - 0.4] as const);
  }
  holds(x: number, z: number, was: boolean, still: boolean) {
    const more = was ? 0.5 : 0;
    return (
      !!this.tenses &&
      x > X - 2.9 - more &&
      x < X + 2.35 + more &&
      z < -19.9 + more &&
      z > -25.5 - more &&
      (was || still)
    );
  }
  #shot(up: boolean): Shot {
    if (this.#near === null)
      return up
        ? { at: [X + 0.35, 3.9, -11.6], to: [X, 1.5, -25.2], fov: 56 }
        : { at: [X + 0.35, 3.2, -14.9], to: [X, 1.4, -25.2], fov: 46 };
    const x = X + this.#near * NEXT;
    return up
      ? { at: [x + 2, 2.9, BACK + 6.4], to: [x - 0.1, 0.78, BACK], fov: 50 }
      : { at: [x + 2, 2.2, BACK + 4.9], to: [x + 0.1, 1.15, BACK], fov: 36 };
  }
  view(up: boolean): Shot {
    return this.#eye.sees(this.#shot(up));
  }
  facing(x: number, z: number) {
    return Math.atan2(X + Math.round((x - X) / NEXT) * NEXT - x, BACK - z);
  }
  /** From close by nobody chooses. */
  protected override get closed() {
    return this.#near !== null;
  }
  /** The same thing as it was, and as it is now, and those who did it wait behind. */
  #lay(feat: Feat | null, before: number | null, now: number | null, by: number | null = null) {
    this.#wants = feat;
    this.#sets = [before, now];
    this.#near = null;
    this.#then = "";
    if (!feat) return;
    const s = this.#scenes.get(feat) as Two;
    const at = [X + (by ?? 0) * NEXT, BACK] as const;
    this.#cast.come(done.who(feat), at, (many) => (by === null ? waits(many) : s[0].stands(many)));
  }
  /** One looks from close by, and they come to it. */
  #looks(feat: Feat, at: number, then = "") {
    this.#near = at;
    this.#glad = false;
    this.#then = then;
    const s = this.#scenes.get(feat) as Two;
    this.#cast.come(done.who(feat), [X + at * NEXT, BACK], (many) => s[0].stands(many));
  }
  /** The same thing, and the two things that one can say about it. */
  protected override sums() {
    return {
      name: `${own("has planted")}: נעשה, ורואים עכשיו`,
      under: ["She {has not}\n{planted} it {yet}.", null, "She {has}\n{planted} it."],
    };
  }
  /** What is new, and the first time one is shown how one plays. */
  protected override teaches(now: Done): readonly Beat[] {
    if (now.kind !== "looks") return [];
    const first = this.fresh;
    const { feat } = now;
    const beats: Beat[] = [];
    const rest = () => this.#lay(feat, ...this.#sides);
    if (first) {
      const of: Feat = feat === "eat" ? "plant" : "eat";
      const { text: shows, clip } = done.has(of);
      beats.push(
        ...this.demo({
          from: [X + 1.9, -19.9],
          of: 2,
          shows,
          clip,
          goes: "ורצים אל איך שזה נראה עכשיו",
          good: `${done.means(of)}, ו${done.now(of)}`,
          begins: () => this.#lay(of, -1, 1),
          looks: { lasts: 3.4, begins: () => this.#looks(of, 1) },
          ends: rest,
        }),
      );
    }
    const id = `looks-${feat}`;
    if (!this.met(id)) {
      const { text, clip } = done.has(feat);
      beats.push({
        name: done.means(feat),
        text: "",
        shows: text,
        clip,
        lasts: 2.8,
        begins: () => {
          rest();
          this.meets(id);
        },
      });
    }
    return beats;
  }
  /** Which of the two is at the left. */
  #sides: readonly [before: number, now: number] = [-1, 1];
  protected plays() {
    const { now } = this;
    if (!now) return;
    if (this.phase === "done") return this.#lay("plant", -1, 1);
    const feat = now.kind === "long" ? null : now.feat;
    if (this.phase === "ask") {
      if (!feat) {
        this.#lay(null, null, null);
        this.#cast.come("she", [X, BACK], waits);
      } else if (now.kind === "gap") this.#lay(feat, null, 0, 0);
      else if (!this.proof) this.#lay(feat, ...this.#sides);
      else if (feat === "open") this.#lay(feat, ...this.#sides);
      else this.#lay(feat, 0, null, 0);
    } else if (this.phase === "right" && feat) {
      if (this.proof && feat === "open") return;
      // What wasn't done yet is done now, before one's eyes.
      if (this.proof) return this.#looks(feat, 0, done.has(feat).text);
      this.#looks(feat, now.kind === "gap" ? 0 : this.#sides[NOW]);
    }
  }
  protected answer(now: Done) {
    return answerOf.done(now);
  }
  /** At the end of an example one sees from close by how it looks now. */
  protected override turns(step: number, now: Done | null) {
    if (step < 2 || !now || now.kind === "long") this.plays();
    else this.#looks(now.feat, now.kind === "gap" ? 0 : this.#sides[NOW]);
  }
  protected ask(now: Done): Question {
    if (now.kind === "gap") return this.#missing(now);
    if (now.kind === "long") return this.#lasts(now);
    return this.#which(now);
  }
  #which({ feat }: Looks): Question {
    this.#sides = this.random() < 0.5 ? [-1, 1] : [1, -1];
    const line = done.has(feat);
    const not = done.not(feat);
    return {
      name: "רצים אל איך שזה נראה עכשיו",
      text: "",
      shows: line.text,
      whole: line.text,
      asks: line.clip,
      told: line.clip,
      choices: ["", null, ""],
      right: this.#sides[NOW] + 1,
      ...helps.done({ kind: "looks", feat }),
      good: `נכון. ${done.means(feat)}, ו${done.now(feat)}.`,
      bad: () => ({
        name: `לא, ${done.before(feat)}`,
        text: "כאן זה עוד לא נעשה.",
        clip: not.clip,
      }),
    };
  }
  #missing(now: Wants): Question {
    const { feat, what } = now;
    const many = done.who(feat) === "they";
    const have = own(done.have(feat));
    const { text, whole, of } = done.missing(now);
    const order = mixed(of, this.random);
    const choices = order.length === 2 ? [order[0] as string, null, order[1] as string] : order;
    const right = own(of[0] as string);
    const why =
      what === "has" ? `${right}, כי ${many ? "הם כמה" : "זה אחד"}.` : `אחרי ${have} באה הצורה ${right}.`;
    return {
      name: "מה חסר? רצים אל המילה",
      text: "",
      shows: text,
      whole: whole.text,
      asks: whole.clip,
      told: whole.clip,
      choices,
      right: choices.indexOf(of[0] as string),
      ...helps.done(now),
      good: `נכון. ${why}`,
      bad: (i) => ({
        name: own(choices[i] ?? ""),
        text: what === "has" ? "סופרים שוב: אחד, או כמה?" : `אחרי ${have} באה צורה אחרת. מקשיבים שוב.`,
      }),
    };
  }
  #lasts({ of: id }: Long): Question {
    const { text, whole, of, means } = done.long(id);
    const first = this.random() < 0.5;
    const since = of[0] === "since";
    const why = since
      ? `${own("since")} אומרת ממתי: מאז ${means}.`
      : `${own("for")} אומרת כמה זמן: ${means}.`;
    return {
      name: "כמה זמן, או ממתי?",
      text: "רצים אל המילה שחסרה.",
      shows: text,
      whole: whole.text,
      asks: whole.clip,
      told: whole.clip,
      choices: first ? [of[0] as string, null, of[1] as string] : [of[1] as string, null, of[0] as string],
      right: first ? 0 : 2,
      ...helps.done({ kind: "long", of: id }),
      good: `נכון. ${why}`,
      bad: () => ({
        name: own(of[1] as string),
        text: since
          ? `${own("for")} היא לכמה זמן. ו${means} הוא הרגע שבו זה התחיל.`
          : `${own("since")} היא לרגע שבו זה התחיל. ו${means} זה כמה זמן.`,
      }),
    };
  }
  protected prove(now: Done): Question | null {
    if (now.kind !== "looks") return null;
    const { feat } = now;
    if (feat === "open") return this.#unknown();
    // Now it looks as if nothing had been done yet.
    const [has, not] = [done.has(feat), done.not(feat)];
    const first = this.random() < 0.5;
    // Under the circles only what they don't have in common. All of it is heard.
    const [is, isnt] = [
      `{${done.have(feat)}}\n{${done.form(feat)}}`,
      `{${done.have(feat)} not}\n{${done.form(feat)} yet}`,
    ];
    return {
      name: "ומה נכון כאן?",
      text: "רצים אל המשפט הנכון.",
      shows: "",
      whole: not.text,
      asks: first ? `${not.clip} ${has.clip}` : `${has.clip} ${not.clip}`,
      told: not.clip,
      choices: first ? [isnt, null, is] : [is, null, isnt],
      right: first ? 0 : 2,
      hints: ["מסתכלים: זה כבר נעשה?", `${own("not … yet")} אומרת: עוד לא.`],
      shown: NONE,
      good: "נכון. עוד לא. ועכשיו כן!",
      bad: () => ({
        name: own(plain(has.text)),
        text: `אם זה כבר נעשה, היינו רואים: ${done.now(feat)}.`,
        clip: has.clip,
      }),
    };
  }
  /** "Yesterday" tells what happened, and not how it is now. */
  #unknown(): Question {
    const line = done.once();
    return {
      name: "ואיך הקופסה עכשיו?",
      text: "המשפט מספר על אתמול. רצים אל מה שאפשר לדעת ממנו.",
      shows: line.text,
      whole: line.text,
      asks: line.clip,
      told: line.clip,
      choices: ["", "?", ""],
      right: 1,
      hints: [
        `${own("yesterday")} אומרת מה קרה אתמול. ומה קרה מאז?`,
        "אולי מישהו סגר אותה מאז. המשפט מספר על זה?",
      ],
      shown: NONE,
      good: `נכון, אי אפשר לדעת. רק ${own("has opened")} אומרת איך זה עכשיו.`,
      bad: () => ({
        name: "אולי, ואולי לא",
        text: "זה היה אתמול. מאז אולי סגרו אותה, ואולי לא.",
        clip: line.clip,
      }),
    };
  }
  /** Another thing comes once the one before has gone. */
  #stands(dt: number, seen: boolean) {
    const same = this.#wants === this.#feat && this.#sets.every((x, i) => x === this.#at[i]);
    const step = (seen && this.#laid && same ? dt : -dt) / (this.#calm ? 0.01 : 0.26);
    this.#show = Math.min(1, Math.max(0, this.#show + step));
    if (this.#show === 0 && !same) {
      for (const s of this.#two) s.group.visible = false;
      this.#feat = this.#wants ?? this.#feat;
      this.#at = this.#sets;
      this.#two[BEFORE].much = 0;
      this.#two[NOW].much = RESTS[this.#feat];
    }
    const k = this.#show * this.#show * (3 - 2 * this.#show);
    this.#two.forEach((s, i) => {
      const at = this.#at[i] ?? null;
      s.group.visible = k > 0.01 && at !== null && !!this.#wants;
      s.group.scale.setScalar(Math.max(0.01, k));
      s.group.position.set(X + (at ?? 0) * NEXT, 0, BACK);
    });
  }
  #goes(dt: number) {
    const near = this.#near;
    const there = this.#cast.there;
    this.#two.forEach((s, i) => {
      const mine = near !== null && near === this.#at[i];
      s.pale = (near !== null && !mine) || (this.phase === "miss" && (this.#at[i] ?? 9) + 1 === this.at);
      s.edge = i === BEFORE && near === null;
      s.goes = false;
      this.#cast.mouths(s);
      if (!mine || !there) return;
      s.much = Math.min(1, s.much + dt / (i === BEFORE ? s.lasts : ENDS / (1.001 - RESTS[this.#feat])));
      if (s.much < 1 || this.#glad) return;
      this.#glad = true;
      for (const f of this.#cast.all) f.who.glad();
      if (!this.#then) return;
      // It was true a moment ago that it isn't done yet.
      this.sentence.write(this.#then);
      this.hands.say(done.has(this.#feat).clip);
    });
    const acts = near !== null && this.#two[BEFORE].much > 0 && this.#at[BEFORE] === near;
    this.#cast.holds(acts && there ? this.#two[BEFORE] : null);
  }
  override step(now: Now) {
    super.step(now);
    this.#calm = now.calm;
    const close = this.mine && Math.hypot(now.her.x - X, now.her.z - BACK) < 24;
    this.#stands(now.dt, close && !!this.round);
    if (this.mine) {
      this.#goes(now.dt);
      for (const s of this.#two) if (s.group.visible) s.step(now.dt, now.calm);
    }
    // While she waits the time goes by.
    this.#clock.shown = close && now.here && !this.#wants;
    this.#clock.speed = 0.7;
    this.#clock.step(now.dt, now.calm);
    this.#eye.step(now.dt, this.#shot(now.up), now.calm || now.look === 0);
  }
  override dispose() {
    super.dispose();
    for (const two of this.#scenes.values()) for (const s of two) s.dispose();
    this.#clock.dispose();
  }
}
