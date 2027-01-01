import { AHEAD } from "./ahead";
import { type Friend, one } from "./friends";
import { own } from "./goods";
import { Shelves } from "./models";
import { type Deed, deeds, type Lost, past, type Then } from "./past";
import { type Lying, marks, Prop } from "./props";
import { mixed } from "./rounds";
import { plain } from "./spots";
import type { Hands, Now, Shot } from "./stage";
import { type Beat, type Question, Station } from "./station";
import type { Tenses } from "./tenses";

/** Beside the press, a circle is before each thing that is left. */
const X = -4.9;
const NEXT = 1.7;
const ROW = 5.1;
const BACK = 3.1;
/** Whoever did it stands behind, between two of them. */
const HER = [X + 0.9, 1.2] as const;
/** Where one comes to: seen from the camera between two of them, so that nothing is hidden. */
export const BEFORE = [X - 0.55, 7] as const;

/** What is left of each thing that somebody did. */
const LEFT: Record<Deed, Lying> = {
  eat: { things: [{ thing: "plate", size: 0.95, at: [0, 0.3, 0], rises: true }], mark: "crumbs", wide: 1.7 },
  drink: { things: [{ thing: "empty", size: 0.72, at: [0, 0.37, 0], rises: true }] },
  run: { things: [], mark: "steps", wide: 2.3 },
  draw: {
    things: [{ thing: "crayon", size: 0.5, at: [0.55, 0.1, 0.45], turn: [-78, 20, 0] }],
    mark: "star",
    wide: 1.5,
  },
  write: {
    things: [
      { thing: "letter", size: 0.85, at: [-0.1, 0.38, -0.1], rises: true },
      { thing: "pen", size: 0.6, at: [0.45, 0.12, 0.35], turn: [-70, 10, 0] },
    ],
  },
  plant: { things: [{ thing: "flower", size: 1, at: [0, 0.5, 0] }], mark: "soil", wide: 0.95 },
  spill: {
    things: [{ thing: "empty", size: 0.66, at: [-0.3, 0.22, -0.1], turn: [0, 25, 88] }],
    mark: "wet",
    wide: 1.7,
  },
};

/** What one sees once more at the end of a round. */
const SUMS = ["eat", "drink", "run"] as const;

/** What is over: nobody does it any more, and one finds what is left of it. */
export class Before extends Station<Then> {
  readonly middle = [X, BACK] as const;
  readonly next = { of: "עוד מעט", text: "עכשיו אל מה שעומד לקרות.", at: AHEAD, opens: "soon" } as const;
  readonly #shelves: Shelves;
  readonly #props: readonly Prop[];
  readonly #map = marks();
  #lies: (Deed | null)[] = [null, null, null];

  constructor(hands: Hands, signal: AbortSignal) {
    super(
      hands,
      "before",
      [-1, 0, 1].map((i) => [X + i * NEXT, ROW] as const),
    );
    this.#shelves = new Shelves(signal);
    this.#props = [-1, 0, 1].map((i) => new Prop(X + i * NEXT, BACK, this.#map));
    this.ground.add(...this.#props.map((p) => p.group));
  }
  override takes(friends: readonly Friend[], mine: boolean) {
    if (mine && !this.mine) {
      one(friends, HER);
      void this.#things();
    }
    super.takes(friends, mine);
  }
  protected all({ past: { asks } }: Tenses) {
    return asks;
  }
  protected over(up: boolean) {
    return [X, up ? 2.55 : 2.35, BACK - 1.6] as const;
  }
  holds(x: number, z: number, was: boolean, still: boolean) {
    const more = was ? 0.6 : 0;
    return !!this.tenses && Math.abs(x - X) < 2.9 + more && z > 4 - more && z < 8.4 + more && (was || still);
  }
  view(up: boolean): Shot {
    return up
      ? { at: [X + 0.1, 4.2, 15.6], to: [X, 1.15, 2.6], fov: 56 }
      : { at: [X + 0.1, 3.4, 12.2], to: [X, 1.05, 2.6], fov: 46 };
  }
  facing(x: number, z: number) {
    return Math.atan2(X + Math.round((x - X) / NEXT) * NEXT - x, BACK - z);
  }
  async #things() {
    const shelf = await this.#shelves.bring("before");
    if (!shelf) return;
    this.#props.forEach((p, i) => {
      const deed = this.#lies[i];
      p.lay(deed ? LEFT[deed] : null, shelf);
    });
  }
  /** The verb before, and the same verb once it is over, over what is left of it. */
  protected override sums() {
    return {
      name: "היה ונגמר: הפועל משתנה",
      under: SUMS.map((d) => `${d}\n{${past.verb(d)}}`),
    };
  }
  /** What is left of each thing, together with its sentence, and the first time a friend shows how one plays. */
  protected override teaches(now: Then, again: boolean): readonly Beat[] {
    if (now.kind !== "left") return [];
    const first = again || this.fresh;
    const lies = [...this.#lies] as Deed[];
    const only = (at: number) => {
      this.#props.forEach((p, i) => {
        p.pale = at >= 0 && i !== at;
      });
    };
    const beats: Beat[] = [0, 1, 2]
      .filter((i) => !again && !this.met(`left-${lies[i]}`))
      .map((i) => {
        const deed = lies[i] as Deed;
        const { text, clip } = past.did(deed);
        const begins = () => {
          only(i);
          this.meets(`left-${deed}`);
        };
        return {
          name: `אתמול היא ${past.means(deed)}`,
          text: "",
          shows: text,
          clip,
          lasts: 3,
          begins,
          lit: () => i,
        };
      });
    if (!first) return beats;
    const of = lies.indexOf(now.deed) === 2 ? 1 : 2;
    const deed = lies[of] as Deed;
    const { text: shows, clip } = past.did(deed);
    const guide = this.comes([X + 4.2, 8.6]);
    return [
      ...beats,
      ...this.demo({
        friend: guide.friend,
        from: [X + 1.1, 7.2],
        of,
        shows,
        clip,
        goes: "ורצים אל מה שנשאר מזה",
        good: `נשאר: ${past.left(deed)}`,
        begins: () => {
          only(-1);
          guide.in();
        },
        ends: guide.out,
      }),
    ];
  }
  protected plays() {
    if (this.phase === "done") this.#lay([...SUMS]);
    const t = this.phase === "miss" ? this.at : -1;
    this.#props.forEach((p, i) => {
      p.pale = i === t;
    });
  }
  #lay(deeds: (Deed | null)[]) {
    this.#lies = deeds;
    void this.#things();
  }
  protected ask(now: Then): Question {
    if (now.kind === "gap") return this.#missing(now);
    const { deed } = now;
    const others = this.mates(deeds, deed, (d) => `left-${d}`);
    const lies = mixed([deed, ...others], Math.random);
    this.#lay(lies);
    const line = past.did(deed);
    return {
      name: "רצים אל מה שנשאר מזה",
      text: "",
      shows: line.text,
      whole: line.text,
      asks: line.clip,
      told: line.clip,
      choices: ["", "", ""],
      right: lies.indexOf(deed),
      hints: [
        `${own(past.verb(deed))}, ובעברית: ${past.means(deed)}.`,
        `מחפשים: ${past.left(deed)}. העיגול מאיר.`,
      ],
      good: `נכון. היא ${past.means(deed)}, וזה נשאר: ${past.left(deed)}.`,
      bad: (i) => {
        const other = lies[i] as Deed;
        const { clip } = past.did(other);
        return { name: `לא, כאן היא ${past.means(other)}`, text: "מקשיבים שוב למשפט.", clip };
      },
    };
  }
  #missing(now: Lost): Question {
    const { deed, asked } = now;
    this.#lay([null, deed, null]);
    const { text, whole, of } = past.missing(now);
    const order = mixed(of, Math.random);
    const choices = order.length === 2 ? [order[0] as string, null, order[1] as string] : order;
    const [right, is] = [own(of[0] as string), own(of[2] ?? "")];
    const why = asked ? `${own("did")} כבר אומרת שזה היה, ולכן ${right}.` : `${right} אומרת: זה היה, ונגמר.`;
    return {
      name: asked ? "מה חסר בשאלה? רצים אל המילה" : "מה חסר? רצים אל המילה",
      text: "",
      shows: text,
      whole: whole.text,
      asks: whole.clip,
      told: whole.clip,
      choices,
      right: choices.indexOf(of[0] as string),
      hints: [
        asked ? `${own("did")} כבר אומרת שזה היה.` : "מסתכלים על מה שנשאר: זה כבר נגמר.",
        `${why} העיגול מאיר.`,
      ],
      good: `נכון. ${why}`,
      bad: (i) => {
        const wrong = own(choices[i] ?? "");
        return {
          name: wrong,
          text: asked
            ? `אחרי ${own("did")} הפועל חוזר לצורה הפשוטה שלו.`
            : wrong === is
              ? "זה למה שקורה עכשיו. וכאן זה כבר נגמר."
              : "זה למה שקורה שוב ושוב. וכאן זה היה פעם אחת, אתמול.",
        };
      },
    };
  }
  /** What is left is still there, and she doesn't do it any more. */
  protected prove(now: Then): Question | null {
    if (now.kind !== "left") return null;
    const [once, is] = [past.once(now.deed), past.is(now.deed)];
    const first = Math.random() < 0.5;
    const short = (text: string) => text.replace(/ (the|a|here)\b/, "\n$1");
    this.#lay([null, now.deed, null]);
    return {
      name: "זה מה שרואים עכשיו. מה נכון?",
      text: "רצים אל המשפט הנכון.",
      shows: "",
      whole: once.text,
      asks: first ? `${once.clip} ${is.clip}` : `${is.clip} ${once.clip}`,
      told: once.clip,
      choices: first ? [short(once.text), null, short(is.text)] : [short(is.text), null, short(once.text)],
      right: first ? 0 : 2,
      hints: [
        "מסתכלים עליה: היא עושה את זה עכשיו?",
        `${own(past.verb(now.deed))} אומרת: זה היה, ונגמר. העיגול מאיר.`,
      ],
      good: `נכון. היא כבר סיימה, ונשאר רק סימן: ${past.left(now.deed)}.`,
      bad: () => ({
        name: own(plain(is.text)),
        text: "המשפט הזה אומר: עכשיו. מסתכלים עליה, היא רק עומדת.",
        clip: is.clip,
      }),
    };
  }
  override step(now: Now) {
    super.step(now);
    const near = this.mine && Math.hypot(now.her.x - X, now.her.z - BACK) < 24;
    this.#props.forEach((p, i) => {
      p.up = i === this.stands;
      p.step(now.dt, near && !!this.round, now.calm);
    });
  }
  override dispose() {
    super.dispose();
    for (const p of this.#props) p.dispose();
    this.#map.dispose();
    this.#shelves.dispose();
  }
}
