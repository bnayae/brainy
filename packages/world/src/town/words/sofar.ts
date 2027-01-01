import { type Done, done, type Feat, type Long, type Looks, type Wants } from "./done";
import { type Friend, one } from "./friends";
import { own } from "./goods";
import { STORIES } from "./library";
import { Shelves } from "./models";
import { type Lying, marks, Prop } from "./props";
import { mixed } from "./rounds";
import { plain } from "./spots";
import type { Hands, Now, Shot } from "./stage";
import { type Beat, type Question, Station } from "./station";
import type { Tenses } from "./tenses";

/** To the left of the library, before its wall. Behind the circles are two pictures of the same thing. */
const X = -5.5;
const NEXT = 1.7;
const ROW = -22.2;
const BACK = -24.2;
const HER = [X - 0.85, -25.2] as const;
/** Where one comes to. */
export const DONE = [X + 0.7, -20.4] as const;

const SHUT: Lying = { things: [{ thing: "door", size: 1.9, at: [0, 0.95, 0] }] };
const AJAR: Lying = { things: [{ thing: "ajar", size: 1.9, at: [0, 0.95, 0] }] };
/** How it looks once it is done, and before that. */
const LOOKS: Record<Feat, readonly [now: Lying, before: Lying]> = {
  open: [AJAR, SHUT],
  close: [SHUT, AJAR],
  eat: [
    { things: [{ thing: "plate", size: 1, at: [0, 0.32, 0], rises: true }], mark: "crumbs", wide: 1.7 },
    { things: [{ thing: "cake", size: 1.05, at: [0, 0.42, 0], rises: true }] },
  ],
  drink: [
    { things: [{ thing: "empty", size: 0.85, at: [0, 0.44, 0], rises: true }] },
    { things: [{ thing: "full", size: 0.85, at: [0, 0.44, 0], rises: true }] },
  ],
  plant: [
    { things: [{ thing: "flower", size: 1.1, at: [0, 0.55, 0] }], mark: "soil", wide: 1.1 },
    { things: [], mark: "soil", wide: 1.1 },
  ],
  paint: [
    { things: [{ thing: "painted", size: 1.1, at: [0, 0.4, 0], rises: true }] },
    { things: [{ thing: "box", size: 1.1, at: [0, 0.4, 0], rises: true }] },
  ],
};

/** What is done already: one sees it now. */
export class SoFar extends Station<Done> {
  readonly middle = [X, BACK] as const;
  readonly next = { of: "הספרייה", text: "עכשיו אל הסיפורים שבספרייה.", at: STORIES };
  readonly #shelves: Shelves;
  readonly #props: readonly Prop[];
  readonly #marks = marks();
  #lies: (Lying | null)[] = [null, null, null];

  constructor(hands: Hands, signal: AbortSignal) {
    super(
      hands,
      "done",
      [-1, 0, 1].map((i) => [X + i * NEXT, ROW] as const),
    );
    this.#shelves = new Shelves(signal);
    this.#props = [-1, 0, 1].map((i) => new Prop(X + i * NEXT, BACK, this.#marks));
    this.ground.add(...this.#props.map((p) => p.group));
  }
  override takes(friends: readonly Friend[], mine: boolean) {
    if (mine && !this.mine) {
      one(friends, HER);
      void this.#things();
    }
    super.takes(friends, mine);
  }
  protected all({ done: { asks } }: Tenses) {
    return asks;
  }
  protected over(up: boolean) {
    return [X, up ? 2.95 : 2.6, BACK - 1] as const;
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
  view(up: boolean): Shot {
    return up
      ? { at: [X + 0.35, 3.9, -11.6], to: [X, 1.7, -25.2], fov: 56 }
      : { at: [X + 0.35, 3.2, -14.9], to: [X, 1.5, -25.2], fov: 46 };
  }
  facing(x: number, z: number) {
    return Math.atan2(X + Math.round((x - X) / NEXT) * NEXT - x, BACK - z);
  }
  async #things() {
    const shelf = await this.#shelves.bring("past");
    if (!shelf) return;
    this.#props.forEach((p, i) => {
      p.lay(this.#lies[i] ?? null, shelf);
    });
  }
  #lay(...lies: (Lying | null)[]) {
    this.#lies = lies;
    void this.#things();
  }
  /** The same door, and the two things that one can say about it. */
  protected override sums() {
    return {
      name: `${own("has opened")}: נעשה, ורואים עכשיו`,
      under: ["She {has}\n{opened}\nthe door.", null, "She {has}\n{not opened}\nit {yet}."],
    };
  }
  /** What is new, and the first time a friend shows how one plays. */
  protected override teaches(now: Done, again: boolean): readonly Beat[] {
    if (now.kind !== "looks") return [];
    const first = again || this.fresh;
    const lies = [...this.#lies];
    const beats: Beat[] = [];
    if (first) {
      const feat = now.feat === "eat" ? "drink" : "eat";
      const { text: shows, clip } = done.has(feat);
      const guide = this.comes([X + 4.4, -17.6]);
      beats.push(
        ...this.demo({
          friend: guide.friend,
          from: [X + 1.9, -19.9],
          of: 2,
          shows,
          clip,
          goes: "ורצים אל איך שזה נראה עכשיו",
          good: `${done.means(feat)}, ו${done.now(feat)}`,
          begins: () => {
            this.#lay(LOOKS[feat][1], null, LOOKS[feat][0]);
            guide.in();
          },
          ends: () => {
            this.#lay(...lies);
            guide.out();
          },
        }),
      );
    }
    const id = `looks-${now.feat}`;
    if (!this.met(id) && !again) {
      const { text, clip } = done.has(now.feat);
      beats.push({
        name: done.means(now.feat),
        text: "",
        shows: text,
        clip,
        lasts: 2.8,
        begins: () => this.meets(id),
      });
    }
    return beats;
  }
  protected plays() {
    if (this.phase === "done") this.#lay(AJAR, null, SHUT);
    this.#props.forEach((p, i) => {
      p.pale = this.phase === "miss" && i === this.at;
    });
  }
  protected ask(now: Done): Question {
    if (now.kind === "gap") return this.#missing(now);
    if (now.kind === "long") return this.#lasts(now);
    return this.#which(now);
  }
  #which({ feat }: Looks): Question {
    const first = Math.random() < 0.5;
    const [is, was] = LOOKS[feat];
    this.#lay(first ? is : was, null, first ? was : is);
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
      right: first ? 0 : 2,
      hints: [
        `${own(`has ${done.form(feat)}`)}: ${done.means(feat)}, ורואים את זה עכשיו.`,
        `${done.means(feat)}, ולכן ${done.now(feat)}. העיגול מאיר.`,
      ],
      good: `נכון. ${done.means(feat)}, ולכן ${done.now(feat)}.`,
      bad: () => ({
        name: `לא, כאן ${done.before(feat)}`,
        text: "היא עוד לא עשתה את זה.",
        clip: not.clip,
      }),
    };
  }
  #missing(now: Wants): Question {
    const { feat, what, many } = now;
    this.#lay(null, LOOKS[feat][0], null);
    const { text, whole, of } = done.missing(now);
    const order = mixed(of, Math.random);
    const choices = order.length === 2 ? [order[0] as string, null, order[1] as string] : order;
    const right = own(of[0] as string);
    const why =
      what === "has"
        ? `${right}, כי ${many ? "הם כמה" : "היא אחת"}.`
        : `אחרי ${own(many ? "have" : "has")} באה הצורה ${right}.`;
    return {
      name: "מה חסר? רצים אל המילה",
      text: "",
      shows: text,
      whole: whole.text,
      asks: whole.clip,
      told: whole.clip,
      choices,
      right: choices.indexOf(of[0] as string),
      hints: [what === "has" ? "סופרים: אחת, או כמה?" : "מקשיבים לפועל שוב.", `${why} העיגול מאיר.`],
      good: `נכון. ${why}`,
      bad: (i) => ({
        name: own(choices[i] ?? ""),
        text:
          what === "has"
            ? "סופרים שוב: אחת, או כמה?"
            : `אחרי ${own(many ? "have" : "has")} באה צורה אחרת. מקשיבים שוב.`,
      }),
    };
  }
  #lasts({ of: id }: Long): Question {
    this.#lay(null, null, null);
    const { text, whole, of, means } = done.long(id);
    const first = Math.random() < 0.5;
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
      hints: [`${own("for")}: כמה זמן. ${own("since")}: ממתי.`, `${why} העיגול מאיר.`],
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
    if (feat === "open" || feat === "close") return this.#unknown(feat);
    // Now it looks as if nothing had been done yet.
    this.#lay(null, LOOKS[feat][1], null);
    const [has, not] = [done.has(feat), done.not(feat)];
    const first = Math.random() < 0.5;
    const short = (text: string) => text.replace(/ (the|a) /, "\n$1 ");
    return {
      name: "ומה נכון כאן?",
      text: "רצים אל המשפט הנכון.",
      shows: "",
      whole: not.text,
      asks: first ? `${not.clip} ${has.clip}` : `${has.clip} ${not.clip}`,
      told: not.clip,
      choices: first ? [short(not.text), null, short(has.text)] : [short(has.text), null, short(not.text)],
      right: first ? 0 : 2,
      hints: [`${done.before(feat)}. היא כבר עשתה את זה?`, `${own("not … yet")}: עוד לא. העיגול מאיר.`],
      good: `נכון. ${done.before(feat)}, ולכן ${own("not yet")}.`,
      bad: () => ({
        name: own(plain(has.text)),
        text: `אם היא כבר עשתה את זה, היינו רואים: ${done.now(feat)}.`,
        clip: has.clip,
      }),
    };
  }
  /** "Yesterday" tells what happened, and not how it is now. */
  #unknown(feat: "open" | "close"): Question {
    const line = done.once(feat);
    this.#lay(AJAR, null, SHUT);
    return {
      name: "ואיך הדלת עכשיו?",
      text: "המשפט מספר על אתמול. רצים אל מה שאפשר לדעת ממנו.",
      shows: line.text,
      whole: line.text,
      asks: line.clip,
      told: line.clip,
      choices: ["", "?", ""],
      right: 1,
      hints: [`${own("yesterday")} אומרת מה קרה אתמול. ומה קרה מאז?`, "אי אפשר לדעת. העיגול מאיר."],
      good: `נכון, אי אפשר לדעת. רק ${own(`has ${done.form(feat)}`)} אומרת איך זה עכשיו.`,
      bad: () => ({
        name: "אולי, ואולי לא",
        text: "זה היה אתמול. מאז אולי פתחו אותה, ואולי סגרו.",
        clip: line.clip,
      }),
    };
  }
  override step(now: Now) {
    super.step(now);
    const near = this.mine && !!this.round && Math.hypot(now.her.x - X, now.her.z - BACK) < 24;
    this.#props.forEach((p, i) => {
      p.up = i === this.stands;
      p.step(now.dt, near, now.calm);
    });
  }
  override dispose() {
    super.dispose();
    for (const p of this.#props) p.dispose();
    this.#marks.dispose();
    this.#shelves.dispose();
  }
}
