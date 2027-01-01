import * as T from "three";
import type { PlaceScene } from "../scene";
import type { Friend } from "./friends";
import { Many, own } from "./goods";
import { Kit } from "./kit";
import { STORIES } from "./library";
import { mixed } from "./rounds";
import { plain } from "./spots";
import type { Hands, Now, Shot } from "./stage";
import { type Question, Station } from "./station";
import { type Ask, type Missing, type Returns, tenses, type When, type Who } from "./tenses";

const FONT = '"Rubik Variable", "Rubik", sans-serif';
/** The seven stones lie one behind the other, into the street: time goes on that way, whichever way one reads. */
const X = 5.9;
const FIRST = 17.4;
const NEXT = 1.56;
const [WIDE, DEEP] = [1.95, 1.4];
const DAYS = 7;
const zOf = (day: number) => FIRST - day * NEXT;
/** Where one comes to: beside the first stone, and not before it. */
export const WEEK = [X - 1.8, 17.6] as const;
/** The friends stand on both sides of it, and the circles are closer. */
const SIDES = [
  [X + 1.85, 12],
  [X - 1.85, 12],
] as const;
/** Seconds of a day on which something happens, and of another one. */
const DOES = 1.05;
const PASSES = 0.34;
/** How big a thing on a stone is, in metres. */
const BIG = 0.62;
/** Whoever only goes over a stone doesn't light it. One stands there for a moment: in seconds, and slower than that, in metres a second. */
const STANDS = 0.22;
const STILL = 1;
const DOTS = [384, 276] as const;
type Look = "pale" | "lit" | "now" | "calls";

/** Beside the stones there is room only for a narrow sentence, so its days come under it. */
const narrow = (text: string) => text.replace(" {", "\n{").replace(" and ", "\nand ");
/** A week on the ground. A stone lights when one steps on it, and once more it goes out. */
class Lane {
  readonly group = new T.Group();
  readonly things = new Many(DAYS);
  readonly #kit: Kit;
  readonly #c: CanvasRenderingContext2D;
  readonly #map: T.Texture;
  readonly #looks: string[] = Array(DAYS).fill("");
  readonly #sizes: number[] = Array(DAYS).fill(0);
  #t = 0;

  constructor(scene: PlaceScene) {
    this.#kit = new Kit(scene);
    const canvas = Object.assign(document.createElement("canvas"), {
      width: DOTS[0],
      height: DOTS[1] * DAYS,
    });
    this.#c = canvas.getContext("2d") as CanvasRenderingContext2D;
    const m = this.#kit.painted(canvas);
    this.#map = m.uniforms.map?.value as T.Texture;
    const at: number[] = [];
    const uv: number[] = [];
    const up: number[] = [];
    const order: number[] = [];
    for (let day = 0; day < DAYS; day++) {
      const z = zOf(day);
      for (const [a, b] of [
        [-1, 1],
        [1, 1],
        [1, -1],
        [-1, -1],
      ] as const) {
        at.push(X + (a * WIDE) / 2, 0.025, z + (b * DEEP) / 2);
        up.push(0, 1, 0);
        uv.push((a + 1) / 2, 1 - (day + (b + 1) / 2) / DAYS);
      }
      const n = day * 4;
      order.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(up, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(order);
    this.group.add(this.#kit.mesh(g, m), this.things.mesh);
  }
  #draw(day: number, name: string, look: Look) {
    const c = this.#c;
    const [w, h] = DOTS;
    c.save();
    c.translate(0, day * h);
    c.clearRect(0, 0, w, h);
    const [from, to, ink] = {
      pale: ["#f8ecd0", "#e6d3a8", "#4a3a2c"],
      lit: ["#ffcf6b", "#f6a83c", "#5b3314"],
      now: ["#fff3cf", "#ffc65a", "#fffdf4"],
      calls: ["#efe2ff", "#cfb0f5", "#6a2fd0"],
    }[look] as [string, string, string];
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, from);
    g.addColorStop(1, to);
    c.fillStyle = "#8d7f63";
    c.fillRect(0, 0, w, h);
    c.fillStyle = g;
    c.beginPath();
    c.roundRect(4, 4, w - 8, h - 18, 14);
    c.fill();
    c.strokeStyle = ink;
    c.lineWidth = look === "pale" ? 7 : 11;
    c.beginPath();
    c.roundRect(10, 10, w - 20, h - 30, 12);
    c.stroke();
    c.fillStyle = look === "calls" ? "#4b1d9e" : "#33261c";
    c.font = `800 104px ${FONT}`;
    c.textAlign = "left";
    c.textBaseline = "middle";
    c.direction = "ltr";
    c.fillText(name, 26, h * 0.5);
    c.restore();
    this.#map.needsUpdate = true;
  }
  step(
    dt: number,
    names: readonly string[],
    now: { lit: ReadonlySet<number>; at: number; calls: ReadonlySet<number> },
    calm: boolean,
  ) {
    this.#t += calm ? 0 : dt;
    const k = calm ? 1 : 1 - Math.exp(-dt * 11);
    for (let day = 0; day < DAYS; day++) {
      const look: Look =
        now.at === day ? "now" : now.calls.has(day) ? "calls" : now.lit.has(day) ? "lit" : "pale";
      const key = `${names[day]} ${look}`;
      if (key !== this.#looks[day]) {
        this.#looks[day] = key;
        this.#draw(day, names[day] ?? "", look);
      }
      const size = this.#sizes[day] ?? 0;
      this.#sizes[day] = size + ((now.lit.has(day) ? 1 : 0) - size) * k;
      const s = this.#sizes[day] as number;
      const jump = now.at === day && !calm ? 0.16 * Math.abs(Math.sin(this.#t * 7)) : 0;
      this.things.put(
        day,
        [X + WIDE * 0.27, 0.06 + jump + (this.things.tall * BIG * s) / 2, zOf(day) + 0.05],
        -0.45 + 0.12 * Math.sin(this.#t * 1.3 + day),
        BIG * s,
      );
    }
    this.things.done();
  }
  dispose() {
    this.#kit.dispose();
    this.things.dispose();
  }
}

/** What returns: on the stones one lights the days of which a sentence speaks, and then the week goes by. */
export class Week extends Station {
  readonly middle = [X, 12] as const;
  readonly next = { of: "הספרייה", text: "עכשיו אל הסיפורים שבספרייה.", at: STORIES };
  readonly #lane: Lane;
  readonly #lit = new Set<number>();
  readonly #calls = new Set<number>();
  /** The stone on which somebody is, and for how long. */
  #on = -1;
  #since = 0;
  #was = [0, 0];
  /** The day that is now, while the week goes by, and for how long it is. */
  #day = -1;
  #long = 0;
  /** A day that isn't as the sentence says. */
  #wrong = -1;
  /** Which of the friends the sentence tells about: the one on the right, or on the left. */
  #about = 0;
  /** The friends in the order of the sides: first the one on the right. */
  #sides: readonly Friend[] = [];

  constructor(scene: PlaceScene, hands: Hands) {
    super(hands, "days", [
      [X - 1.95, 15],
      [X, 15],
      [X + 1.95, 15],
    ]);
    this.#lane = new Lane(scene);
    this.ground.add(this.#lane.group);
  }
  override takes(friends: readonly Friend[], mine: boolean) {
    if (mine && !this.mine) {
      const he = friends.find((f) => f.he);
      const all = [...friends].sort((a, b) => Number(b === he) - Number(a === he));
      this.#sides = all.slice(0, 2);
      all.forEach((f, i) => {
        const side = SIDES[i];
        if (side) f.put(...side);
        else f.away();
      });
    }
    super.takes(friends, mine);
  }
  protected over(up: boolean) {
    // Sideways there is no room above the week, and much beside it.
    return up ? ([X - 0.2, 1.1, 5.3] as const) : ([1.5, 0.5, 14.9] as const);
  }
  holds(x: number, z: number, was: boolean, still: boolean) {
    const more = was ? 0.6 : 0;
    return (
      !!this.tenses && Math.abs(x - X) < 2.6 + more && z < 20.6 + more && z > 7.6 - more && (was || still)
    );
  }
  view(up: boolean): Shot {
    return up
      ? { at: [X - 0.9, 8.4, 25], to: [X - 0.1, 0, 13.1], fov: 56 }
      : { at: [X - 1, 7.6, 22.4], to: [X - 0.5, 0, 12.7], fov: 50 };
  }
  facing(x: number, z: number) {
    return Math.atan2(X - x, 4 - z);
  }
  get #days() {
    const now = this.round?.now;
    return now?.kind === "days" && !this.proof ? now : null;
  }
  #who(side = this.#about): Who {
    return this.#sides[side]?.he ? "he" : "she";
  }
  protected plays() {
    const now = this.round?.now;
    if (!now) return;
    const all = now.kind === "gap" && now.many;
    const acts = this.phase !== "done" && !this.proof && now.kind === "gap";
    this.#sides.forEach((f, i) => {
      f.does(acts && (all || i === this.#about) ? now.act : null);
      const one = now.kind === "gap" || this.proof;
      f.name = all ? "they" : !one || i === this.#about ? (f.he ? "he" : "she") : "";
    });
    if (this.phase !== "miss") this.#wrong = -1;
  }
  protected ask(now: Ask): Question {
    this.#lit.clear();
    this.#day = -1;
    this.#wrong = -1;
    if (now.kind !== "who") this.#about = Math.floor(Math.random() * Math.max(1, this.#sides.length));
    const thing = { run: "shoe", drink: "cup", eat: "apple", read: "book" }[now.act as "run"];
    for (const f of this.#sides.slice(0, 1)) {
      const shape = f.things?.shapes.get(thing);
      if (shape && f.things) this.#lane.things.lay(shape, f.things.painting);
    }
    if (now.kind === "gap") return this.#missing(now);
    return this.#which(now as Returns);
  }
  #which(now: Returns): Question {
    const who = this.#who();
    const line = tenses.returns(who, now.act, now.way);
    const [says, means] = [tenses.says(now.way), tenses.means(now.way)];
    const he = who === "he";
    return {
      name: he ? "באילו ימים הוא עושה את זה?" : "באילו ימים היא עושה את זה?",
      text: "נעמדים על כל יום שמתאים למשפט, ולוחצים.",
      shows: line.text,
      whole: line.text,
      asks: line.clip,
      told: line.clip,
      choices: [null, null, null],
      right: -1,
      hints: [`${own(says)}, ובעברית: ${means}.`, `${own(says)}, ובעברית: ${means}. האבנים מאירות.`],
      good: `נכון. ${means}.`,
      bad: () => {
        if (this.#wrong < 0)
          return {
            name: own(says),
            text: this.#lit.size
              ? "לפעמים זה לא כל יום. נעמדים על יום, והוא נכבה."
              : "לפעמים: לפחות יום אחד. נעמדים על יום, והוא נדלק.",
          };
        return {
          name: own(tenses.week[this.#wrong] ?? ""),
          text: this.#lit.has(this.#wrong)
            ? "המשפט לא מדבר על היום הזה. נעמדים עליו שוב, והוא נכבה."
            : "גם היום הזה במשפט. נעמדים עליו, והוא נדלק.",
        };
      },
    };
  }
  #missing(now: Missing): Question {
    for (let day = 0; day < DAYS; day++) this.#lit.add(day);
    const who: Who = now.many ? "they" : this.#who();
    const { text, whole, of } = tenses.missing(now, who);
    const order = mixed(of, Math.random);
    const choices = [order[0] as string, null, order[1] as string];
    const why = now.many
      ? `אחרי ${own("they")} אין ${own("s")} בסוף.`
      : `אחרי ${own(who)} באה ${own("s")} בסוף.`;
    return {
      name: "מה חסר במשפט?",
      text: "מקשיבים, והולכים אל המילה שחסרה.",
      shows: text,
      whole: whole.text,
      asks: whole.clip,
      told: whole.clip,
      choices,
      right: choices.indexOf(of[0] as string),
      hints: ["מקשיבים לסוף של הפועל.", `${why} העיגול מאיר.`],
      good: `נכון. ${why}`,
      bad: (i) => ({ name: own(choices[i] ?? ""), text: "כמעט. מקשיבים שוב לסוף של הפועל." }),
    };
  }
  /** Whoever did it all week stands still now: what returns is true all the same. */
  protected prove(now: Ask): Question | null {
    if (now.kind !== "days" || !(tenses.on(now.way).length > 0)) return null;
    const who = this.#who();
    const he = who === "he";
    const [every, is] = [tenses.returns(who, now.act, now.way), tenses.happens(who, now.act)];
    const left = Math.random() < 0.5;
    return {
      name: he ? "הוא עומד עכשיו. מה נכון?" : "היא עומדת עכשיו. מה נכון?",
      text: "הולכים אל המשפט שעדיין נכון, ולוחצים.",
      shows: "",
      whole: every.text,
      asks: left ? `${every.clip} ${is.clip}` : `${is.clip} ${every.clip}`,
      told: every.clip,
      choices: left ? [narrow(every.text), null, is.text] : [is.text, null, narrow(every.text)],
      right: left ? 0 : 2,
      hints: [
        `${own("ing")} אומרת: עכשיו. וזה קורה עכשיו?`,
        "ה-s אומרת: שוב ושוב, גם כשעכשיו עומדים. העיגול מאיר.",
      ],
      good: `נכון. ה-s אומרת: שוב ושוב, גם אם עכשיו ${he ? "הוא עומד" : "היא עומדת"}.`,
      bad: () => ({
        name: own(plain(is.text)),
        text: he
          ? "המשפט הזה אומר: עכשיו. מסתכלים עליו, הוא עומד."
          : "המשפט הזה אומר: עכשיו. מסתכלים עליה, היא עומדת.",
        clip: is.clip,
      }),
    };
  }
  /** The week goes by, as it was laid. */
  protected override press(q: Question) {
    if (!this.#days) return super.press(q);
    this.phase = "acts";
    this.#day = 0;
    this.#long = 0;
    this.#opens();
  }
  protected override get button() {
    return this.#days ? "pick" : super.button;
  }
  override hint() {
    if (this.phase === "acts") return;
    super.hint();
  }
  /** A day begins: on a stone that is lit somebody does it. */
  #opens() {
    const now = this.#days;
    if (now) this.#sides[this.#about]?.does(this.#lit.has(this.#day) ? now.act : null);
    if (this.#lit.has(this.#day)) this.hands.sound("tap");
  }
  #right(on: When, day: number) {
    return on === "some" || on.includes(day) === this.#lit.has(day);
  }
  #passes(dt: number) {
    const now = this.#days;
    if (!now) return;
    this.#long += dt;
    const on = tenses.on(now.way);
    if (this.#long < (this.#lit.has(this.#day) ? DOES : PASSES)) return;
    if (!this.#right(on, this.#day)) {
      this.#wrong = this.#day;
      this.#day = -1;
      return this.settle(9);
    }
    this.#long = 0;
    this.#day++;
    if (this.#day < DAYS) return this.#opens();
    this.#day = -1;
    const some = this.#lit.size > 0 && this.#lit.size < DAYS;
    this.settle(on !== "some" || some ? -1 : 9);
  }
  override circles() {
    if (!this.#days) return super.circles();
    return this.here && (this.phase === "ask" || this.phase === "miss")
      ? Array.from({ length: DAYS }, (_, day) => ({ x: X - 0.35, z: zOf(day) }))
      : [];
  }
  /** Whoever stands on a stone lights it, or puts it out. */
  #steps({ x, z }: T.Vector3, dt: number) {
    const on = (day: number) => Math.abs(x - X) < WIDE / 2 && Math.abs(z - zOf(day)) < DEEP / 2 + 0.05;
    if (this.#on < 0 || !on(this.#on)) {
      const day = Math.round((FIRST - z) / NEXT);
      this.#on = day >= 0 && day < DAYS && on(day) ? day : -1;
      this.#since = 0;
    }
    const [wx = 0, wz = 0] = this.#was;
    const still = dt > 0 && Math.hypot(x - wx, z - wz) / dt < STILL;
    this.#was = [x, z];
    const before = this.#since < STANDS;
    if (still) this.#since += dt;
    if (this.#on < 0 || !before || this.#since < STANDS || !this.here || !this.#days) return;
    if (this.phase === "miss") this.again();
    if (this.phase !== "ask") return;
    if (!this.#lit.delete(this.#on)) this.#lit.add(this.#on);
    this.hands.sound("place");
  }
  override step(now: Now) {
    super.step(now);
    const near = Math.hypot(now.her.x - X, now.her.z - 12) < 34;
    this.#lane.group.visible = near && !!this.tenses;
    if (!this.#lane.group.visible) return;
    this.#steps(now.her, now.dt);
    if (!now.here && this.phase === "acts") {
      this.phase = "ask";
      this.#day = -1;
      this.plays();
    }
    if (this.phase === "acts") this.#passes(now.dt);
    this.#calls.clear();
    const days = this.#days;
    if (days && now.here) {
      const on = tenses.on(days.way);
      if (this.#wrong >= 0) this.#calls.add(this.#wrong);
      if (this.hints > 1 && this.phase === "ask")
        for (let day = 0; day < DAYS; day++) if (!this.#right(on, day)) this.#calls.add(day);
    }
    this.#lane.step(now.dt, tenses.week, { lit: this.#lit, at: this.#day, calls: this.#calls }, now.calm);
  }
  override dispose() {
    super.dispose();
    this.#lane.dispose();
  }
}
