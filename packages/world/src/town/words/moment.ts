import type { Act, Friend } from "./friends";
import { own } from "./goods";
import { mixed } from "./rounds";
import { plain } from "./spots";
import type { Hands, Shot } from "./stage";
import { type Question, Station } from "./station";
import { type Ask, type Missing, tenses, type Who } from "./tenses";
import { WEEK } from "./week";

/** Three friends stand beside each other in the square before the library, and a circle is before each of them. */
const X = 0.6;
const NEXT = 1.9;
const ROW = -9.9;
const BACK = -11.7;
/** Where one comes to: seen from the camera between two of them, so that nobody is hidden. */
export const MOMENT = [X + 0.73, -7.9] as const;
const ACTS: readonly Act[] = ["run", "wave", "drink", "eat", "jump", "read"];

/** What happens now: somebody does what the sentence says, as long as one sees it. */
export class Moment extends Station {
  readonly middle = [X, BACK] as const;
  readonly next = { of: "ימי השבוע", text: "עכשיו אל הימים: מה קורה שוב ושוב.", at: WEEK };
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
  protected over(up: boolean) {
    return [up ? X : X - 0.8, up ? 2.75 : 2.55, BACK] as const;
  }
  holds(x: number, z: number, was: boolean, still: boolean) {
    const more = was ? 0.6 : 0;
    return (
      !!this.tenses && Math.abs(x - X) < 3.5 + more && z < -6.6 + more && z > -13.4 - more && (was || still)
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
  protected plays() {
    const still = this.proof || this.phase === "done";
    this.friends.forEach((f, i) => {
      f.does(still && (i === this.#about || this.phase === "done") ? null : (this.#does[i] ?? null));
      const now = this.round?.now;
      const all = !this.proof && now?.kind === "who";
      const many = now?.kind === "gap" && now.many;
      // Where a sentence is about one of them, or about all, the others aren't called anything.
      f.name = all || i === this.#about ? (many ? "they" : f.he ? "he" : "she") : "";
    });
  }
  #who(i: number): Who {
    return this.friends[i]?.he ? "he" : "she";
  }
  protected ask(now: Ask): Question {
    if (now.kind === "gap") return this.#missing(now);
    const { act } = now;
    this.#about = Math.floor(Math.random() * this.friends.length);
    const others = mixed(
      ACTS.filter((a) => a !== act),
      Math.random,
    );
    this.#does = this.friends.map((_, i) => (i === this.#about ? act : (others[i] as Act)));
    const who = this.#who(this.#about);
    const line = tenses.happens(who, act);
    const means = tenses.does(who, act);
    return {
      name: "מי עושה את זה עכשיו?",
      text: "מקשיבים, והולכים אל מי שהמשפט מספר עליו.",
      shows: line.text,
      whole: line.text,
      asks: line.clip,
      told: line.clip,
      choices: ["", "", ""],
      right: this.#about,
      hints: [
        `${own(tenses.ing(act))}, ובעברית: ${means}.`,
        `${own(tenses.ing(act))}, ובעברית: ${means}. העיגול מאיר.`,
      ],
      good: `נכון. ${own("is")} ו-${own("ing")} ביחד: ${who === "he" ? "הוא" : "היא"} ${means} עכשיו.`,
      bad: (i) => {
        const does = this.#does[i] as Act;
        const one = this.#who(i);
        const { text, clip } = tenses.tells(does, one === "he");
        return {
          name: own(plain(text)),
          text: `${one === "he" ? "הוא" : "היא"} ${tenses.does(one, does)} עכשיו. מקשיבים שוב למשפט.`,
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
      name: "מה חסר במשפט?",
      text: "מקשיבים, והולכים אל מה שחסר.",
      shows: text,
      whole: whole.text,
      asks: whole.clip,
      told: whole.clip,
      choices,
      right: choices.indexOf(of[0] as string),
      hints:
        now.what === "is"
          ? ["סופרים: אחת, או כמה?", `${is} העיגול מאיר.`]
          : ["זה קורה עכשיו, לנגד עינינו.", `${own("ing")} אומרת: עכשיו. העיגול מאיר.`],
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
      text: "הולכים אל המשפט הנכון, ולוחצים.",
      shows: "",
      whole: not.text,
      asks: left ? `${not.clip} ${is.clip}` : `${is.clip} ${not.clip}`,
      told: not.clip,
      choices: left ? [not.text, null, is.text] : [is.text, null, not.text],
      right: left ? 0 : 2,
      hints: [
        he ? "מסתכלים עליו. מה הוא עושה עכשיו?" : "מסתכלים עליה. מה היא עושה עכשיו?",
        `${own("not")} אומרת: לא. העיגול מאיר.`,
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
