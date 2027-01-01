import * as T from "three";
import { type Box, Cloud, falling } from "../../rain/sky";
import { bytes } from "../../street/load";
import { BELL } from "./bell";
import { type Friend, one } from "./friends";
import { own } from "./goods";
import { answerOf, counting, helps, NONE } from "./helps";
import { Shelves } from "./models";
import { type Lying, marks, Prop } from "./props";
import { mixed } from "./rounds";
import { type Ahead as Ask, type Gap, type Plan, plans, soon, type Vow } from "./soon";
import { plain } from "./spots";
import type { Hands, Now, Shot } from "./stage";
import { type Beat, type Question, Station } from "./station";
import type { Tenses } from "./tenses";

/** Before the library. The things lie behind the circles, and behind them is what is about to happen. */
const X = -1.1;
const NEXT = 2;
const ROW = -16.6;
const BACK = -18.5;
/** So high a thing rises over whoever stands before it, in metres. */
const OVER = 1.4;
const HER = [X - 1.15, -20.4] as const;
const SIGN = [X + 1.15, -20.6] as const;
/** Where one comes to: so far before the things that the head is under them in the picture, and nothing is hidden. */
export const AHEAD = [X + 1, -13.3] as const;

/** The same painted cloud as over the bay of the rain. */
export const files = { cloud: new URL("../../../assets/town/rain/cloud.avif", import.meta.url).href };
/** Where its parts are in the painting, and how high that is next to its width. */
const PARTS: readonly Box[] = [
  [0.031, 0.1528, 0.1669, 0.3651],
  [0.1903, 0.122, 0.3288, 0.381],
  [0.3513, 0.127, 0.4885, 0.376],
  [0.5119, 0.1488, 0.6483, 0.3671],
  [0.672, 0.1151, 0.8097, 0.3829],
  [0.8322, 0.1567, 0.969, 0.3611],
  [0.0255, 0.503, 0.4741, 0.8869],
  [0.5149, 0.5089, 0.9737, 0.8859],
];
const SHEET = 0.42821;

/** What one may bring, and what shows that something is about to happen. */
const BRINGS: Record<Plan, Lying> = {
  rain: { things: [{ thing: "umbrella", size: 1, at: [0, 0.62, 0] }] },
  soup: { things: [{ thing: "spoon", size: 0.8, at: [0, 0.5, 0] }] },
  cake: { things: [{ thing: "knife", size: 0.85, at: [0, 0.5, 0] }] },
  letter: { things: [{ thing: "pen", size: 0.8, at: [0, 0.5, 0] }] },
  door: { things: [{ thing: "key", size: 0.75, at: [0, 0.5, 0] }] },
  floor: { things: [{ thing: "broom", size: 1.25, at: [0, 0.68, 0] }] },
  box: { things: [{ thing: "paintbrush", size: 0.85, at: [0, 0.5, 0] }] },
};
const SHOWS: Record<Plan, Lying> = {
  rain: { things: [] },
  soup: { things: [{ thing: "soup", size: 1, at: [0, 0.3, 0] }] },
  cake: { things: [{ thing: "cake", size: 1.05, at: [0, 0.42, 0] }] },
  letter: { things: [{ thing: "letter", size: 1, at: [0, 0.45, 0] }] },
  door: { things: [{ thing: "door", size: 2, at: [0, 1, 0] }] },
  floor: { things: [], mark: "crumbs", wide: 2.6 },
  box: { things: [{ thing: "box", size: 0.95, at: [0, 0.33, 0] }] },
};

/** After something new the question comes back to what it is about. */
const SHORTLY = { name: "ועכשיו מקשיבים", text: "", shows: "", lasts: 0.8 };

/** What is about to happen: one sees why, and brings what one will need. */
export class Ahead extends Station<Ask> {
  readonly middle = [X, BACK] as const;
  readonly next = {
    of: "הפעמון",
    text: "עכשיו אל מה שהיה באמצע, כשקרה עוד משהו.",
    at: BELL,
    opens: "bell",
  } as const;
  readonly #shelves: Shelves;
  readonly #signal: AbortSignal;
  readonly #props: readonly Prop[];
  readonly #sign: Prop;
  readonly #marks = marks();
  readonly #time = { value: 0 };
  readonly #rain = falling(this.#time, 320);
  #cloud: Cloud | null = null;
  #sky: T.Texture | null = null;
  #called = false;
  #gone = false;
  #lies: (Plan | null)[] = [null, null, null];
  #plan: Plan | null = null;
  /** It rains now, and doesn't only look like it. */
  #falls = false;

  constructor(hands: Hands, signal: AbortSignal) {
    super(
      hands,
      "soon",
      [-1, 0, 1].map((i) => [X + i * NEXT, ROW] as const),
    );
    this.#signal = signal;
    this.#shelves = new Shelves(signal);
    this.#props = [-1, 0, 1].map((i) => new Prop(X + i * NEXT, BACK, this.#marks));
    this.#sign = new Prop(...SIGN, this.#marks);
    this.#rain.u.at.value.set(X, 0, -18.6);
    this.#rain.u.size.value.set(11, 9, 9);
    this.#rain.mesh.visible = false;
    this.ground.add(...this.#props.map((p) => p.group), this.#sign.group, this.#rain.mesh);
  }
  override takes(friends: readonly Friend[], mine: boolean) {
    if (mine && !this.mine) {
      one(friends, HER);
      void this.#paint();
      void this.#things();
    }
    super.takes(friends, mine);
  }
  protected all({ soon: { asks } }: Tenses) {
    return asks;
  }
  protected over(up: boolean) {
    return [X, up ? 2.95 : 2.6, BACK - 2] as const;
  }
  holds(x: number, z: number, was: boolean, still: boolean) {
    const more = was ? 0.6 : 0;
    return (
      !!this.tenses && Math.abs(x - X) < 3.3 + more && z < -12.8 + more && z > -19.6 - more && (was || still)
    );
  }
  view(up: boolean): Shot {
    return up
      ? { at: [X + 0.35, 3.9, -5.9], to: [X, 1.7, -19.5], fov: 60 }
      : { at: [X - 1, 3.7, -8.6], to: [X + 0.2, 1.3, -19.5], fov: 52 };
  }
  facing(x: number, z: number) {
    return Math.atan2(X + Math.round((x - X) / NEXT) * NEXT - x, BACK - z);
  }
  async #paint() {
    if (this.#called) return;
    this.#called = true;
    try {
      const b = await bytes(files.cloud, undefined, this.#signal);
      const image = await createImageBitmap(new Blob([b], { type: "image/avif" }), {
        premultiplyAlpha: "none",
        colorSpaceConversion: "none",
        imageOrientation: "flipY",
      });
      if (this.#gone) return image.close();
      const map = new T.Texture(image);
      map.colorSpace = T.NoColorSpace;
      map.generateMipmaps = true;
      map.minFilter = T.LinearMipmapLinearFilter;
      map.needsUpdate = true;
      this.#sky = map;
      this.#cloud = new Cloud(map, PARTS, SHEET, this.#time);
      this.#cloud.size = 13;
      this.#cloud.at.set(X + 0.4, 9.2, -27);
      this.#cloud.group.visible = false;
      this.ground.add(this.#cloud.group);
    } catch {
      // Without it the sentence still says it.
      this.#called = false;
    }
  }
  async #things() {
    const shelf = await this.#shelves.bring("soon");
    if (!shelf) return;
    this.#props.forEach((p, i) => {
      const plan = this.#lies[i];
      p.lay(plan ? BRINGS[plan] : null, shelf);
    });
    this.#sign.lay(this.#plan ? SHOWS[this.#plan] : null, shelf);
  }
  #lay(plan: Plan, things: (Plan | null)[]) {
    this.#plan = plan;
    this.#lies = things;
    void this.#things();
  }
  /** What one sees coming, and what one promises. */
  protected override sums() {
    return {
      name: `${own("going to")}: עומד לקרות`,
      under: ["It {is}\n{going to}\nrain.", null, "I {will}\nhelp you.\nהבטחה"],
    };
  }
  /** What one needs for each thing that is about to happen, and the first time a friend shows how one plays. */
  protected override teaches(now: Ask): readonly Beat[] {
    if (now.kind !== "needs") return [];
    const first = this.fresh;
    const lies = [...this.#lies] as Plan[];
    const only = (at: number) => {
      this.#props.forEach((p, i) => {
        p.pale = at >= 0 && i !== at;
      });
    };
    const beats: Beat[] = [0, 1, 2]
      .filter((i) => !this.met(`needs-${lies[i]}`))
      .map((i) => {
        const plan = lies[i] as Plan;
        const { text, clip } = soon.going(plan);
        const begins = () => {
          this.#lay(plan, lies);
          only(i);
          this.meets(`needs-${plan}`);
        };
        const name = `${soon.means(plan)}, וצריך ${soon.thing(plan)}`;
        return { name, text: "", shows: text, clip, lasts: 3.4, begins, lit: () => i };
      });
    const back = () => {
      only(-1);
      this.#lay(now.plan, lies);
    };
    if (!first) return beats.length ? [...beats, { ...SHORTLY, begins: back }] : [];
    const of = lies.indexOf(now.plan) === 2 ? 1 : 2;
    const plan = lies[of] as Plan;
    const { text: shows, clip } = soon.going(plan);
    const guide = this.comes([X + 4.4, -12.2]);
    return [
      ...beats,
      ...this.demo({
        friend: guide.friend,
        from: [X + 1.9, -14.3],
        of,
        shows,
        clip,
        goes: "ורצים אל מה שצריך בשביל זה",
        good: `צריך ${soon.thing(plan)}`,
        begins: () => {
          only(-1);
          this.#lay(plan, lies);
          guide.in();
        },
        ends: () => {
          back();
          guide.out();
        },
      }),
    ];
  }
  protected plays() {
    const ask = this.now;
    const right = this.phase === "right" && !this.proof && ask?.kind === "needs";
    this.#props.forEach((p, i) => {
      p.pale = this.phase === "miss" && i === this.at;
      // What was brought goes to her: an umbrella over her head, and another thing to where it is needed.
      if (right && i === this.at)
        p.go(
          ask.plan === "rain"
            ? [HER[0] + 0.22, 1.02, HER[1] + 0.12]
            : [(HER[0] + SIGN[0]) / 2, 0.15, HER[1] + 0.35],
        );
      else if (!this.proof && !right) p.go(null);
    });
    if (right && ask.plan === "rain") this.#falls = true;
    else if (!this.proof && this.phase !== "right") this.#falls = false;
    if (this.phase === "done") this.#falls = false;
  }
  protected answer(now: Ask) {
    return answerOf.soon(now);
  }
  /** All of them are about one, so that one looks at a sentence about some. */
  protected override extra(now: Ask) {
    return now.kind === "gap" && now.what === "is" ? counting() : null;
  }
  protected ask(now: Ask): Question {
    if (now.kind === "gap") return this.#missing(now);
    if (now.kind === "will") return this.#promise(now);
    const { plan } = now;
    const others = this.mates(plans, plan, (p) => `needs-${p}`);
    const lies = mixed([plan, ...others], this.random);
    this.#lay(plan, lies);
    const line = soon.going(plan);
    const means = soon.means(plan);
    return {
      name: "רצים אל מה שצריך בשביל זה",
      text: "",
      shows: line.text,
      whole: line.text,
      asks: line.clip,
      told: line.clip,
      choices: ["", "", ""],
      right: lies.indexOf(plan),
      ...helps.soon(now),
      good: `נכון. ${means}, ו${soon.sign(plan)} כבר כאן.`,
      bad: (i) => {
        const other = lies[i] as Plan;
        return { name: `לא, זה ${soon.thing(other)}`, text: "מקשיבים שוב למשפט." };
      },
    };
  }
  #missing(now: Gap): Question {
    const { plan, what } = now;
    this.#lay(plan, [null, null, null]);
    const { text, whole, of } = soon.missing(now);
    const order = mixed(of, this.random);
    const choices = order.length === 2 ? [order[0] as string, null, order[1] as string] : order;
    const verb = own(soon.verb(plan));
    const why =
      what === "is" ? `${own("is")}, כי זה על אחת.` : `אחרי ${own("going to")} הפועל נשאר פשוט: ${verb}.`;
    return {
      name: "מה חסר? רצים אל המילה",
      text: "",
      shows: text,
      whole: whole.text,
      asks: whole.clip,
      told: whole.clip,
      choices,
      right: choices.indexOf(of[0] as string),
      ...helps.soon(now),
      good: `נכון. ${why}`,
      bad: (i) => ({
        name: own(choices[i] ?? ""),
        text:
          what === "is"
            ? `${own("are")} היא לכמה ביחד. וכאן? מקשיבים שוב.`
            : `אחרי ${own("going to")} לא מוסיפים כלום לפועל. מקשיבים שוב.`,
      }),
    };
  }
  #promise(now: Vow): Question {
    const { plan } = now;
    this.#lay(plan, [null, null, null]);
    const { will, did, means } = soon.will(plan);
    const first = this.random() < 0.5;
    const short = (text: string) => text.replace(/ (an|you|the)\b/, "\n$1");
    return {
      name: `${soon.means(plan)}. מה מבטיחים?`,
      text: "רצים אל ההבטחה.",
      shows: "",
      whole: will.text,
      asks: first ? `${will.clip} ${did.clip}` : `${did.clip} ${will.clip}`,
      told: will.clip,
      choices: first ? [short(will.text), null, short(did.text)] : [short(did.text), null, short(will.text)],
      right: first ? 0 : 2,
      ...helps.soon(now),
      good: `נכון. ${own("will")} מבטיחה: ${means}.`,
      bad: () => ({
        name: own(plain(did.text)),
        text: "המשפט הזה אומר שזה כבר קרה. והבטחה היא על מה שעוד יקרה.",
        clip: did.clip,
      }),
    };
  }
  /** It hasn't begun yet, or it has: the same two sentences, and each time another one is right. */
  protected prove(now: Ask): Question | null {
    if (now.kind !== "needs") return null;
    const { plan } = now;
    const [going, is] = [soon.going(plan), soon.is(plan)];
    const falls = plan === "rain";
    const [yes, no] = falls ? [is, going] : [going, is];
    const first = this.random() < 0.5;
    const short = (text: string) =>
      text.includes("going to") ? text.replace("} ", "}\n") : text.replace(/ (soup|the|a)\b/, "\n$1");
    return {
      name: falls ? "עכשיו יורד גשם. מה נכון?" : "היא עוד לא התחילה. מה נכון?",
      text: "רצים אל המשפט הנכון.",
      shows: "",
      whole: yes.text,
      asks: first ? `${yes.clip} ${no.clip}` : `${no.clip} ${yes.clip}`,
      told: yes.clip,
      choices: first ? [short(yes.text), null, short(no.text)] : [short(no.text), null, short(yes.text)],
      right: first ? 0 : 2,
      hints: [
        falls ? "מסתכלים: הגשם כבר יורד?" : "מסתכלים עליה: היא כבר עושה את זה?",
        `${own("going to")}: עוד מעט. ${own("ing")}: עכשיו.`,
      ],
      shown: NONE,
      good: falls
        ? `נכון. הגשם כבר יורד, ולכן ${own("ing")}.`
        : `נכון. עוד לא, אבל עוד מעט: ${own("is going to")}.`,
      bad: () => ({
        name: own(plain(no.text)),
        text: falls
          ? "זה היה נכון קודם, כשהיה רק ענן. עכשיו הגשם כבר יורד."
          : "המשפט הזה אומר: עכשיו. מסתכלים עליה, היא עוד לא התחילה.",
        clip: no.clip,
      }),
    };
  }
  override step(now: Now) {
    super.step(now);
    const { dt, her, calm, cam } = now;
    const near = this.mine && Math.hypot(her.x - X, her.z - BACK) < 24 && !!this.round;
    // Whoever stands before a thing doesn't hide it: it rises over the head.
    this.#props.forEach((p, i) => {
      p.up = i === this.stands && !p.gone ? OVER : 0;
      p.step(dt, near, calm);
    });
    this.#sign.step(dt, near, calm);
    this.#time.value += calm ? dt * 0.3 : dt;
    const k = calm ? 1 : 1 - Math.exp(-dt * 1.4);
    const rains = near && now.here && this.#plan === "rain" && this.phase !== "done";
    const u = this.#rain.u.much;
    u.value += ((rains && this.#falls ? 0.9 : 0) - u.value) * k;
    this.#rain.mesh.visible = u.value > 0.02;
    if (!this.#cloud) return;
    this.#cloud.grown += ((rains ? 1 : 0) - this.#cloud.grown) * k;
    this.#cloud.storm += ((rains ? 0.85 : 0) - this.#cloud.storm) * k;
    this.#cloud.step(cam.position);
  }
  override dispose() {
    this.#gone = true;
    super.dispose();
    for (const p of [...this.#props, this.#sign]) p.dispose();
    this.#marks.dispose();
    this.#rain.mesh.geometry.dispose();
    (this.#rain.mesh.material as T.Material).dispose();
    this.#cloud?.dispose();
    (this.#sky?.image as ImageBitmap | undefined)?.close();
    this.#sky?.dispose();
    this.#shelves.dispose();
  }
}
