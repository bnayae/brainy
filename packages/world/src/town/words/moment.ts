import type { Act, Friend } from "./friends";
import { own } from "./goods";
import { mixed } from "./rounds";
import { plain } from "./spots";
import type { Hands, Shot } from "./stage";
import { type Beat, type Question, Station } from "./station";
import { type Ask, type Missing, type Tenses, tenses, type Who } from "./tenses";
import { WEEK } from "./week";

/** Three friends stand beside each other in the square before the library, and a circle is before each of them. */
const X = 0.6;
const NEXT = 1.9;
const ROW = -9.9;
const BACK = -11.7;
/** Where one comes to: seen from the camera between two of them, so that nobody is hidden. */
export const MOMENT = [X + 0.73, -7.9] as const;
/** Whoever shows how one plays begins here, beside whoever plays. */
const SHOWS = [X - 0.75, -7.7] as const;
const ACTS: readonly Act[] = ["run", "wave", "drink", "eat", "jump", "read"];

/** What happens now: somebody does what the sentence says, as long as one sees it. */
export class Moment extends Station<Ask> {
  readonly middle = [X, BACK] as const;
  readonly next = {
    of: "ימי השבוע",
    text: "עכשיו אל הימים: מה קורה שוב ושוב.",
    at: WEEK,
    opens: "days",
  } as const;
  /** What each of the friends does, and whom the question is about. */
  #does: (Act | null)[] = [null, null, null];
  #about = 1;

  constructor(hands: Hands) {
    super(
      hands,
      "now",
      [-1, 0, 1].map((i) => [X + i * NEXT, ROW] as const),
    );
  }
  override takes(friends: readonly Friend[], mine: boolean) {
    if (mine && !this.mine)
      friends.forEach((f, i) => {
        f.put(X + (i - 1) * NEXT, BACK);
      });
    super.takes(friends, mine);
  }
  protected all({ now }: Tenses) {
    return now;
  }
  protected over(up: boolean) {
    return [up ? X : X - 0.8, up ? 2.75 : 2.55, BACK] as const;
  }
  holds(x: number, z: number, was: boolean, still: boolean) {
    const more = was ? 0.6 : 0;
    return (
      !!this.tenses &&
      x > X - 3.5 - more &&
      x < X + 2.75 + more &&
      z < -6.6 + more &&
      z > -11.9 - more &&
      (was || still)
    );
  }
  view(up: boolean): Shot {
    return up
      ? { at: [X + 0.2, 3.5, 1.2], to: [X, 1.35, -12], fov: 56 }
      : { at: [X + 0.1, 2.9, -2.4], to: [X, 1.3, -12], fov: 46 };
  }
  facing(x: number, z: number) {
    return Math.atan2(X + Math.round((x - X) / NEXT) * NEXT - x, BACK - z);
  }
  /** In two lines, so that three of them stand beside each other. */
  protected override sums() {
    const under = this.friends.map((_, i) => {
      const act = this.#does[i] ?? (ACTS[i] as Act);
      return tenses.happens(this.#who(i), act).text.replace(" {", "\n{");
    });
    return { name: `${own("is")} ו-${own("ing")}: קורה עכשיו`, under };
  }
  /** Each new sentence together with whoever does it, and the first time one is shown how one plays. */
  protected override teaches(now: Ask, again: boolean): readonly Beat[] {
    if (now.kind !== "who") return [];
    const first = again || this.fresh;
    const does = [...this.#does] as Act[];
    const said = (i: number) => {
      const who = this.#who(i);
      const act = does[i] as Act;
      const { text, clip } = tenses.happens(who, act);
      return { shows: text, clip, means: `${who === "he" ? "הוא" : "היא"} ${tenses.does(who, act)} עכשיו` };
    };
    /** Only this one does something, and only this one has a name. */
    const only = (...all: number[]) => {
      this.friends.forEach((f, i) => {
        f.does(all.includes(i) ? (does[i] as Act) : null);
        f.name = f.he ? "he" : "she";
      });
    };
    const home = () => {
      this.friends.forEach((f, i) => {
        const x = X + (i - 1) * NEXT;
        if (f.at[0] !== x || f.at[1] !== BACK) f.goes(x, BACK);
      });
    };
    const beats: Beat[] = [0, 1, 2]
      .filter((i) => !this.met(`who-${does[i]}`) && !again)
      .map((i) => {
        const { means, shows, clip } = said(i);
        const begins = () => {
          home();
          only(i);
          this.meets(`who-${does[i]}`);
        };
        const over = [X + (i - 1) * NEXT, 2.3, BACK] as const;
        return { name: means, text: "", shows, clip, lasts: 2.7, begins, over, lit: () => i };
      });
    if (!first) return beats;
    // The way there is on the side where whoever plays doesn't stand.
    const of = this.#about ? 0 : 1;
    const { means, shows, clip } = said(of);
    return [
      ...beats,
      ...this.demo({
        from: SHOWS,
        of,
        shows,
        clip,
        goes: "ורצים אל מי שעושה את זה",
        good: means,
        begins: () => {
          home();
          only(0, 1, 2);
        },
        ends: () => {
          home();
          only(0, 1, 2);
        },
      }),
    ];
  }
  protected plays() {
    const still = this.proof;
    this.friends.forEach((f, i) => {
      if (f.at[0] !== X + (i - 1) * NEXT || f.at[1] !== BACK) f.goes(X + (i - 1) * NEXT, BACK);
      const ends = this.phase === "done";
      const act = this.#does[i] ?? (ends ? (ACTS[i] as Act) : null);
      f.does(still && i === this.#about && !ends ? null : act);
      const now = this.round?.now;
      const all = !this.proof && now?.kind === "who";
      const many = now?.kind === "gap" && now.many;
      // Where a sentence is about one of them, or about all, the others aren't called anything.
      // In the end their sentences say it.
      f.name = ends ? "" : all || i === this.#about ? (many ? "they" : f.he ? "he" : "she") : "";
    });
  }
  #who(i: number): Who {
    return this.friends[i]?.he ? "he" : "she";
  }
  protected ask(now: Ask): Question {
    if (now.kind === "gap") return this.#missing(now);
    const { act } = now;
    // The first time one is shown how one plays on the left, and so one's own first way is another one.
    const first = this.fresh;
    this.#about = first ? 1 + Math.floor(Math.random() * 2) : Math.floor(Math.random() * this.friends.length);
    const others = this.mates(ACTS, act, (a) => `who-${a}`);
    this.#does = this.friends.map((_, i) => (i === this.#about ? act : (others.shift() as Act)));
    const who = this.#who(this.#about);
    const line = tenses.happens(who, act);
    const means = tenses.does(who, act);
    // Another one of them, as an example.
    const other = this.#about ? 0 : 1;
    const [one, example] = [this.#who(other), this.#does[other] as Act];
    return {
      name: "רצים אל מי שעושה את זה",
      text: "",
      shows: line.text,
      whole: line.text,
      asks: line.clip,
      told: line.clip,
      choices: ["", "", ""],
      right: this.#about,
      hints: [
        "מקשיבים לפועל, ומסתכלים מה כל אחד עושה.",
        `לדוגמה ${own(tenses.ing(example))}: ${tenses.does(one, example)}. ומה שומעים עכשיו?`,
      ],
      good: `נכון. ${who === "he" ? "הוא" : "היא"} ${means} עכשיו.`,
      bad: (i) => {
        const does = this.#does[i] as Act;
        const one = this.#who(i);
        const { clip } = tenses.tells(does, one === "he");
        return {
          name: `לא, ${one === "he" ? "הוא" : "היא"} ${tenses.does(one, does)}`,
          text: "מקשיבים שוב למשפט.",
          clip,
        };
      },
    };
  }
  #missing(now: Missing): Question {
    this.#about = 1;
    this.#does = this.friends.map((_, i) => (now.many || i === 1 ? now.act : null));
    const who: Who = now.many ? "they" : this.#who(1);
    const { text, whole, of } = tenses.missing(now, who);
    const order = mixed(of, Math.random);
    const choices = order.length === 2 ? [order[0] as string, null, order[1] as string] : order;
    const is =
      who === "they"
        ? `${own("are")}, כי הם כמה.`
        : `${own("is")}, כי ${who === "he" ? "הוא אחד" : "היא אחת"}.`;
    return {
      name: "מה חסר? רצים אל המילה",
      text: "",
      shows: text,
      whole: whole.text,
      asks: whole.clip,
      told: whole.clip,
      choices,
      right: choices.indexOf(of[0] as string),
      hints:
        now.what === "is"
          ? ["סופרים: אחת, או כמה?", `${own("is")} לאחת או לאחד, ${own("are")} לכמה ביחד.`]
          : [
              "זה קורה עכשיו, לנגד עינינו.",
              `ה-s היא למה שקורה שוב ושוב, וה-ed למה שכבר קרה. ומה אומרת ${own("ing")}?`,
            ],
      good: now.what === "is" ? `נכון. ${is}` : `נכון. ${own("ing")} בסוף: זה קורה עכשיו.`,
      bad: (i) => {
        const wrong = choices[i];
        return {
          name: own(wrong ?? ""),
          text:
            wrong === "s"
              ? "ה-s היא למה שקורה שוב ושוב. מקשיבים שוב."
              : wrong === "ed"
                ? "ה-ed היא למה שכבר קרה. מקשיבים שוב."
                : wrong === "is"
                  ? `${own("is")} היא לאחת או לאחד. וכמה הם? מקשיבים שוב.`
                  : `${own("are")} היא לכמה ביחד. וכאן? מקשיבים שוב.`,
        };
      },
    };
  }
  /** Whoever did it has stopped, and so the same sentence isn't true any more. */
  protected prove(now: Ask): Question | null {
    if (now.kind !== "who") return null;
    const who = this.#who(this.#about);
    const [is, not] = [tenses.happens(who, now.act), tenses.happens(who, now.act, true)];
    const left = Math.random() < 0.5;
    const he = who === "he";
    return {
      name: he ? "הוא הפסיק. מה נכון עכשיו?" : "היא הפסיקה. מה נכון עכשיו?",
      text: "רצים אל המשפט הנכון.",
      shows: "",
      whole: not.text,
      asks: left ? `${not.clip} ${is.clip}` : `${is.clip} ${not.clip}`,
      told: not.clip,
      choices: left ? [not.text, null, is.text] : [is.text, null, not.text],
      right: left ? 0 : 2,
      hints: [
        he ? "מסתכלים עליו. מה הוא עושה עכשיו?" : "מסתכלים עליה. מה היא עושה עכשיו?",
        `${own("not")} אומרת: לא.`,
      ],
      good: `נכון. ${he ? "הוא עומד" : "היא עומדת"}, ולכן ${own("not")}.`,
      bad: () => ({
        name: own(plain(is.text)),
        text: he
          ? `זה היה נכון קודם. מסתכלים עליו: הוא עוד ${tenses.does(who, now.act)}?`
          : `זה היה נכון קודם. מסתכלים עליה: היא עוד ${tenses.does(who, now.act)}?`,
        clip: is.clip,
      }),
    };
  }
}
