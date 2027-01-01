import * as T from "three";
import type { PlaceScene } from "../scene";
import { BEFORE } from "./before";
import type { Act, Friend } from "./friends";
import { Many, own } from "./goods";
import { Kit } from "./kit";
import { mixed } from "./rounds";
import { plain } from "./spots";
import type { Hands, Now, Shot } from "./stage";
import { type Beat, type Question, Station } from "./station";
import { type Ask, type Missing, type Returns, type Tenses, tenses, type When, type Who } from "./tenses";

const FONT = '"Rubik Variable", "Rubik", sans-serif';
/** The seven stones lie one behind the other, into the street: time goes on that way, whichever way one reads. */
const X = -6.3;
const FIRST = 17.4;
const NEXT = 1.56;
const [WIDE, DEEP] = [1.95, 1.4];
const DAYS = 7;
const zOf = (day: number) => FIRST - day * NEXT;
/** Where one comes to: beside the first stone, and not before it. */
export const WEEK = [X + 1.8, 17.6] as const;
/** The friends stand on both sides of it, and the circles are closer. */
const SIDES = [
  [X + 1.85, 12],
  [X - 1.85, 12],
] as const;
/** Seconds of a day on which something happens, and of another one. */
const DOES = 1.05;
const PASSES = 0.34;
/** How big a thing on a stone is, in metres. */
const BIG = 0.52;
/** Whoever only goes over a stone doesn't light it. One stands there for a moment: in seconds, and slower than that, in metres a second. */
const STANDS = 0.22;
const STILL = 1;
const DOTS = [384, 276] as const;
type Look = "pale" | "lit" | "now" | "calls";

/** The days in Hebrew, small under their names, so that one sees at once which day it is. */
const MEANS = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
/** What lies on a stone when somebody does this on that day. */
const THING = { run: "shoe", drink: "cup", eat: "apple", read: "book" } as const;
/** What a friend shows the first time: on one day of the week. */
const SHOWS = { kind: "days", act: "drink", way: "mon" } as const;
/** From where the friend comes to the stones. */
const COMES = [X - 1.9, 16.6] as const;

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
    c.fillText(name, 26, h * 0.4);
    c.font = `600 50px ${FONT}`;
    c.direction = "rtl";
    c.textAlign = "right";
    c.fillText(MEANS[day] ?? "", 28 + c.measureText(MEANS[day] ?? "").width, h * 0.74);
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
        [X + WIDE * 0.32, 0.06 + jump + (this.things.tall * BIG * s) / 2, zOf(day) + 0.05],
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
export class Week extends Station<Ask> {
  readonly middle = [X, 12] as const;
  readonly next = { of: "אתמול", text: "עכשיו אל מה שכבר קרה.", at: BEFORE, opens: "before" } as const;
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
  /** The third of them, who shows how one plays. */
  #guide: Friend | undefined;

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
      this.#guide = all[2];
      all.forEach((f, i) => {
        const side = SIDES[i];
        if (side) f.put(...side);
        else f.away();
      });
    }
    super.takes(friends, mine);
  }
  protected all({ days }: Tenses) {
    // What a friend shows first isn't asked right after it.
    return this.#new ? days.filter((d) => d.kind !== "days" || d.way !== SHOWS.way) : days;
  }
  protected over(up: boolean) {
    // Sideways there is no room above the week, and much beside it.
    return up ? ([X + 0.2, 1.1, 5.3] as const) : ([X + 4.6, 0.5, 14.9] as const);
  }
  holds(x: number, z: number, was: boolean, still: boolean) {
    const more = was ? 0.6 : 0;
    return (
      !!this.tenses && Math.abs(x - X) < 2.6 + more && z < 20.6 + more && z > 7.6 - more && (was || still)
    );
  }
  view(up: boolean): Shot {
    return up
      ? { at: [X + 0.9, 8.4, 25], to: [X + 0.1, 0, 13.1], fov: 56 }
      : { at: [X + 1, 7.6, 22.4], to: [X + 0.5, 0, 12.7], fov: 50 };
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
  /** What returns beside what happens now, in one look. */
  protected override sums() {
    const [right, left] = [this.#who(0), this.#who(1)];
    const [now, returns] = [tenses.happens(left, "run").text, tenses.returns(right, "run", "every").text];
    return {
      name: `${own("s")} בסוף: שוב ושוב`,
      under: [
        `${now.replace("} ", "}\n")}\nעכשיו`,
        null,
        `${returns.replace(" {every", "\n{every")}\nשוב ושוב`,
      ],
    };
  }
  protected override ways() {
    if (!this.#days) return super.ways();
    return this.#lit.size ? [] : [{ x: X, z: zOf(0) }];
  }
  /** A way to say when that is new, and the first time a friend shows how one plays. */
  protected override teaches(now: Ask, again: boolean): readonly Beat[] {
    if (now.kind !== "days") return [];
    const first = again || this.#new;
    const who = this.#who();
    const beats: Beat[] = [];
    const guide = this.#guide;
    const one = this.#sides[this.#about];
    if (first) {
      const { act, way } = SHOWS;
      const { text, clip } = tenses.returns(who, act, way);
      const means = `${who === "he" ? "הוא" : "היא"} ${tenses.does(who, act)} חלב ${tenses.means(way)}`;
      const day = (tenses.on(way) as readonly number[])[0] as number;
      const there = [X, zOf(day)] as const;
      const stands = () => !!guide && !guide.going && guide.at[1] === there[1];
      const shared = { text: "", shows: text };
      const clear = () => {
        this.#lit.clear();
        this.#day = -1;
        one?.does(null);
        for (const f of this.#sides) f.name = f === one ? who : "";
        this.#brings(act);
      };
      beats.push(
        {
          ...shared,
          name: means,
          clip,
          lasts: 3.2,
          begins: () => {
            clear();
            this.meets(way);
            guide?.put(COMES[0] - 2.4, COMES[1] + 0.6);
            if (guide) guide.name = "";
            guide?.goes(...COMES, 2.4);
          },
        },
        {
          ...shared,
          name: "עומדים על היום שבמשפט, והוא נדלק",
          lasts: 3.4,
          begins: () => {
            clear();
            guide?.goes(...there, Math.PI);
          },
          goes: () => {
            if (!stands() || this.#lit.has(day)) return;
            this.#lit.add(day);
            this.hands.sound("place");
          },
          way: [COMES, there],
        },
        {
          ...shared,
          name: "לוחצים, והשבוע עובר",
          lasts: 3.6,
          begins: () => {
            this.#lit.add(day);
            guide?.goes(...COMES, 2.4);
            this.#day = 0;
            this.#long = 0;
            this.#acts(act);
          },
          goes: (dt) => {
            if (this.#day < 0) return;
            this.#long += dt;
            if (this.#long < (this.#lit.has(this.#day) ? DOES * 1.3 : PASSES * 0.8)) return;
            this.#long = 0;
            this.#day = this.#day + 1 < DAYS ? this.#day + 1 : -1;
            this.#acts(act);
          },
        },
        {
          ...shared,
          name: `נכון! ${means}`,
          clip,
          lasts: 2.6,
          begins: () => {
            this.#day = -1;
            one?.does(null);
            this.hands.sound("right");
            guide?.who.glad();
          },
        },
      );
    }
    if (first)
      beats.push({
        name: "עכשיו תורך",
        text: "",
        shows: "",
        lasts: 1.5,
        begins: () => {
          this.#brings(now.act);
          this.#lit.clear();
          this.#day = -1;
          this.#leaves();
        },
      });
    if (!this.#knows(now.way)) {
      const { text, clip } = tenses.returns(who, now.act, now.way);
      beats.push({
        name: tenses.tell(who, now.act, now.way),
        text: "",
        shows: text,
        clip,
        lasts: 3,
        begins: () => {
          this.#lit.clear();
          this.#day = -1;
          one?.does(null);
          this.meets(now.way);
        },
      });
    }
    return beats;
  }
  /** What lies on the stones that are lit. */
  #brings(act: Act) {
    const things = this.#sides[0]?.things;
    const shape = things?.shapes.get(THING[act as keyof typeof THING]);
    if (shape && things) this.#lane.things.lay(shape, things.painting);
  }
  /** Whether one has met this way to say when. */
  #knows(way: string) {
    return this.met(way) || tenses.days.some((d) => d.kind === "days" && d.way === way && this.met(d.id));
  }
  get #new() {
    return !tenses.days.some((d) => d.kind === "days" && this.#knows(d.way));
  }
  /** Whoever showed it goes out of the picture. */
  #leaves() {
    if (this.#guide?.shown) this.#guide.goes(X - 4.5, 18.6);
  }
  protected plays() {
    const now = this.round?.now;
    if (!now) return;
    if (this.#guide?.shown && !this.#guide.going) this.#guide.away();
    const all = now.kind === "gap" && now.many;
    const acts = !this.proof && now.kind === "gap";
    if (this.phase === "done") {
      for (let day = 0; day < DAYS; day++) this.#lit.add(day);
      this.#brings("run");
      this.#sides.forEach((f, i) => {
        f.does(i ? "run" : null);
        f.name = "";
      });
      return;
    }
    this.#sides.forEach((f, i) => {
      f.does(acts && (all || i === this.#about) ? now.act : null);
      f.name = all ? "they" : i === this.#about ? (f.he ? "he" : "she") : "";
    });
    if (this.phase !== "miss") this.#wrong = -1;
  }
  protected ask(now: Ask): Question {
    this.#lit.clear();
    this.#day = -1;
    this.#wrong = -1;
    if (now.kind !== "who") this.#about = Math.floor(Math.random() * Math.max(1, this.#sides.length));
    this.#brings(now.act);
    if (now.kind === "gap") return this.#missing(now);
    return this.#which(now as Returns);
  }
  #which(now: Returns): Question {
    const who = this.#who();
    const line = tenses.returns(who, now.act, now.way);
    const [says, means] = [tenses.says(now.way), tenses.means(now.way)];
    return {
      name: "מדליקים את הימים שבמשפט",
      text: "עומדים על יום, והוא נדלק. בסוף לוחצים.",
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
      name: "מה חסר? רצים אל המילה",
      text: "",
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
      text: "רצים אל המשפט שעדיין נכון.",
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
  #acts(act: "drink") {
    const on = this.#day >= 0 && this.#lit.has(this.#day);
    this.#sides[this.#about]?.does(on ? act : null);
    if (on) this.hands.sound("tap");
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
    // While another sentence is read the days aren't a part of the picture: they sink into the ground.
    const { y } = this.#lane.group.position;
    this.#lane.group.position.y += ((now.free || now.here ? 0 : -0.1) - y) * (1 - Math.exp(-now.dt * 6));
    this.#lane.group.visible = near && !!this.tenses && y > -0.05;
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
