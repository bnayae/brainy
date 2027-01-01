import * as T from "three";
import { AHEAD } from "./ahead";
import type { Friend } from "./friends";
import { Shelves } from "./models";
import { type Seen, seen, whens } from "./seen";
import { Clock, Glass, line, RUNS } from "./spill";
import type { Hands, Now, Shot } from "./stage";
import { type Beat, type Question, Station } from "./station";
import type { Tenses, Who } from "./tenses";

/** Beside the press: the same glass stands there three times, and a circle is before each of them. */
const X = -4.9;
const NEXT = 1.75;
const ROW = 5.2;
const BACK = 3;
const [SOON, NOW, PAST] = [0, 1, 2];
const at = (i: number) => X + (i - 1) * NEXT;
/** From where the friends come, and how far behind the glass they stand. */
const OFF = [X + 4.6, 1.5] as const;
const BEHIND = 0.66;
/** Where one waits, between two of them. */
const BEFORE = [X - 0.6, 7.1] as const;
/** How high a clock hangs over its glass. */
const HIGH = 1.9;
/** In seconds: the time runs, and then it is spilled. */
const TURNS = 1.5;
const SPILLS = 1.9;
const soft = (dt: number, k: number) => 1 - Math.exp(-dt * k);

/** One glass of milk in three times: what was lies there, what is happens, and what will be is about to. */
export class Thrice extends Station<Seen> {
  readonly middle = [X, BACK] as const;
  readonly next = { of: "עוד מעט", text: "עכשיו אל מה שעומד לקרות.", at: AHEAD, opens: "soon" } as const;
  readonly #shelves: Shelves;
  readonly #glasses = [SOON, NOW, PAST].map((i) => new Glass(at(i), BACK));
  readonly #clocks = [new Clock(at(SOON), HIGH, BACK, false), new Clock(at(PAST), HIGH, BACK, true)] as const;
  readonly #line = line(X, BACK + 1.16, NEXT * 2 + 2.1);
  readonly #reach = [new T.Vector3(), new T.Vector3()] as const;
  /** Whoever it tells about now, and in front of which glass they stand. */
  #who: Who = "she";
  #by = NOW;
  /** The glass that is looked at from close by, or -1. */
  #near = -1;
  /** Which of them happens before one's eyes, and since when, in seconds. */
  #plays = -1;
  #t = 0;
  #calm = false;
  readonly #eye = { at: new T.Vector3(), to: new T.Vector3(), fov: 0 };

  constructor(hands: Hands, signal: AbortSignal) {
    super(
      hands,
      "thrice",
      [SOON, NOW, PAST].map((i) => [at(i), ROW] as const),
    );
    this.#shelves = new Shelves(signal);
    const [a, b] = this.#clocks;
    this.ground.add(this.#line, ...this.#glasses.map((g) => g.group), a.mesh, b.mesh);
  }
  override takes(friends: readonly Friend[], mine: boolean) {
    if (mine && !this.mine) {
      for (const f of friends) f.away();
      void this.#shelves.bring("thrice").then((shelf) => {
        if (shelf) for (const g of this.#glasses) g.lay(shelf);
      });
    }
    super.takes(friends, mine);
  }
  protected all(_: Tenses) {
    return seen.asks(Math.random);
  }
  protected over(up: boolean) {
    return this.#near < 0
      ? ([X, up ? 2.85 : 2.5, BACK - 0.8] as const)
      : up
        ? ([at(this.#near) + 0.05, 2.72, BACK - 0.4] as const)
        : ([at(this.#near) + 1.3, 1.95, BACK - 0.4] as const);
  }
  holds(x: number, z: number, was: boolean, still: boolean) {
    const more = was ? 0.6 : 0;
    return (
      !!this.tenses && Math.abs(x - X) < 2.9 + more && z > 4.1 - more && z < 8.4 + more && (was || still)
    );
  }
  #shot(up: boolean): Shot {
    if (this.#near < 0)
      return up
        ? { at: [X + 0.1, 4.6, 15.4], to: [X, 1.05, 2.9], fov: 55 }
        : { at: [X + 0.1, 3.5, 12.2], to: [X, 1.05, 2.9], fov: 44 };
    // From beside whoever stands in the circle, so that they don't hide it.
    const x = at(this.#near);
    return up
      ? { at: [x + 2.5, 2.5, 8.6], to: [x + 0.05, 1.12, BACK], fov: 52 }
      : { at: [x + 2, 2.2, 7.9], to: [x + 0.1, 1.15, BACK], fov: 36 };
  }
  view(up: boolean): Shot {
    const { at, to, fov } = this.#eye;
    return fov ? { at: at.toArray(), to: to.toArray(), fov } : this.#shot(up);
  }
  facing(x: number, z: number) {
    return Math.atan2(X + Math.round((x - X) / NEXT) * NEXT - x, BACK - z);
  }
  #cast(who: Who) {
    const she = this.friends.findLast((f) => !f.he);
    const he = this.friends.find((f) => f.he);
    return (who === "she" ? [she] : who === "he" ? [he] : [she, he]).filter((f) => f !== undefined);
  }
  /** Whoever it tells about comes, or goes over to another glass. The others leave. */
  #come(who: Who, by: number) {
    this.#who = who;
    this.#by = by;
    const cast = this.#cast(who);
    for (const f of this.friends) {
      const i = cast.indexOf(f);
      if (i < 0) {
        if (f.shown) f.goes(...OFF);
        f.name = "";
        continue;
      }
      if (!f.shown) f.put(OFF[0] + i * 0.7, OFF[1]);
      f.name = who === "they" ? (i ? "" : "they") : who;
      const aside = cast.length > 1 ? (i ? 0.36 : -0.44) : -0.14;
      f.goes(at(by) + aside, BACK - BEHIND);
    }
  }
  /** From close by nobody chooses. */
  protected override get closed() {
    return this.#near >= 0;
  }
  get #there() {
    return this.#cast(this.#who).every((f) => f.shown && !f.going);
  }
  /** How it is before anybody answers. */
  #rest(who: Who) {
    this.#near = -1;
    this.#plays = -1;
    this.#come(who, NOW);
  }
  /** It happens before one's eyes. */
  #happens(i: number) {
    this.#near = i;
    this.#plays = i;
    this.#t = 0;
    if (i === NOW) this.#come(this.#who, NOW);
  }
  protected override sums() {
    return {
      name: "אותה כוס, שלושה זמנים",
      under: whens.map((when) => seen.verb("spill", when)),
    };
  }
  protected override teaches(now: Seen, again: boolean): readonly Beat[] {
    if (!again && !this.fresh) return [];
    const { turn } = now;
    // What is new first is the time alone. Who it is changes with the questions.
    const who = again ? now.who : "she";
    const times: Beat[] = [PAST, NOW, SOON].map((i) => {
      const when = whens[i] as (typeof whens)[number];
      const { text, clip } = seen.line(turn, who, when);
      return {
        name: `${seen.tells(when)}: ${seen.means(turn, who, when)}`,
        text: "",
        shows: text,
        clip,
        lasts: 3.1,
        begins: () => {
          if (this.#by !== NOW || i === PAST) this.#rest(who);
          this.#near = i;
        },
      };
    });
    const of = now.when === "soon" ? PAST : SOON;
    const when = whens[of] as (typeof whens)[number];
    const { text: shows, clip } = seen.line(turn, who, when);
    return [
      ...times,
      ...this.demo({
        from: BEFORE,
        of,
        shows,
        clip,
        goes: "ורצים אל הזמן הנכון",
        good: seen.means(turn, who, when),
        begins: () => this.#rest(who),
        looks: { lasts: TURNS + SPILLS + 0.9, begins: () => this.#happens(of) },
        ends: () => this.#rest(who),
      }),
    ];
  }
  protected plays() {
    const now = this.round?.now;
    if (!now) return;
    if (this.phase === "ask") this.#rest(now.who);
    else if (this.phase === "right") this.#happens(whens.indexOf(now.when));
    else if (this.phase === "done") this.#rest("they");
  }
  protected ask({ turn, who, when }: Seen): Question {
    const { text, clip } = seen.line(turn, who, when);
    const hints = {
      past: "החלב כבר על הרצפה, וזה נגמר.",
      now: "החלב נשפך ממש עכשיו.",
      soon: "הכוס עוד מלאה, והיא עומדת על הקצה.",
    };
    return {
      name: "מתי זה? רצים אל הזמן הנכון",
      text: "",
      shows: text,
      whole: text,
      asks: clip,
      told: clip,
      choices: whens.map(seen.tells),
      right: whens.indexOf(when),
      hints: ["מסתכלים על החלב: איפה הוא עכשיו?", `${hints[when]} העיגול מאיר.`],
      good: `נכון. ${seen.means(turn, who, when)}.`,
      bad: (i) => {
        const other = whens[i] as (typeof whens)[number];
        return {
          name: `לא, ${seen.tells(other)} ${seen.means(turn, who, other)}`,
          text: "מקשיבים שוב למשפט.",
          clip: seen.line(turn, who, other).clip,
        };
      },
    };
  }
  protected prove() {
    return null;
  }
  /** How much of it has happened at each of them, and where the friends are meanwhile. */
  #goes(dt: number) {
    const plays = this.#plays;
    this.#t += dt;
    const t = this.#t;
    const [on, back] = this.#clocks;
    on.speed = plays === SOON && t < TURNS ? 2.2 : 0.12;
    back.speed = plays === PAST ? (t < TURNS ? -2.2 : t < TURNS + SPILLS ? 1.1 : 0) : 0;
    if ((plays === SOON || plays === PAST) && this.#by !== plays && t > TURNS - 0.9)
      this.#come(this.#who, plays);
    const spills = T.MathUtils.clamp((t - TURNS) / SPILLS, 0, 1);
    this.#glasses.forEach((g, i) => {
      g.pale = this.#near >= 0 && i !== this.#near;
      const mine = i === plays;
      if (i === SOON) g.much = mine ? spills : Math.max(0, g.much - dt / 0.3);
      else if (i === PAST) {
        if (!mine) g.much = Math.min(1, g.much + dt / 0.4);
        else g.much = t < TURNS ? 1 - T.MathUtils.smoothstep(t, 0.15, TURNS - 0.2) : spills;
      } else if (mine) g.much = Math.min(1, g.much + dt / (SPILLS * 1.5));
      // It begins as soon as somebody is there, and goes on and on, because it is happening.
      else {
        const to = this.#by === NOW && this.#there ? RUNS : plays < 0 ? 0 : g.much;
        g.much += T.MathUtils.clamp(to - g.much, -dt / 0.5, dt / SPILLS);
      }
      g.step(dt, this.#calm);
    });
  }
  /** A hand is on the glass until it lies there. */
  #holds() {
    const g = this.#glasses[this.#by] as Glass;
    const on = this.#there && (this.#by === NOW || this.#t > TURNS - 0.35) && g.much < 0.8;
    const cast = this.mine ? this.#cast(this.#who) : [];
    for (const f of this.friends) {
      const i = cast.indexOf(f);
      f.reaches(on && i >= 0 ? g.hand(i ? 1 : -1, this.#reach[i ? 1 : 0]) : null);
      if (i < 0 && f.shown && !f.going && this.mine) f.away();
    }
  }
  override step(now: Now) {
    super.step(now);
    this.#calm = now.calm;
    const seen = this.mine && Math.hypot(now.her.x - X, now.her.z - BACK) < 24;
    for (const g of this.#glasses) g.group.visible = seen;
    this.#line.visible = seen;
    this.#clocks.forEach((c, i) => {
      const of = i ? PAST : SOON;
      c.shown = seen && now.here && (this.#near < 0 || this.#near === of);
      // From close by it makes room for whoever comes to the glass.
      const aside = this.#near === of ? -0.62 : 0;
      const { position: p } = c.mesh;
      p.x += (at(of) + aside - p.x) * (now.calm ? 1 : soft(now.dt, 4));
    });
    if (this.mine) {
      if (this.phase === "ask" && this.#by !== NOW) this.#rest(this.#who);
      this.#goes(now.dt);
      this.#holds();
    }
    for (const c of this.#clocks) c.step(now.dt, now.calm);
    const shot = this.#shot(now.up);
    const k = now.calm || !this.#eye.fov || now.look === 0 ? 1 : soft(now.dt, 3.4);
    this.#eye.at.lerp(new T.Vector3(...shot.at), k);
    this.#eye.to.lerp(new T.Vector3(...shot.to), k);
    this.#eye.fov = T.MathUtils.lerp(this.#eye.fov || shot.fov, shot.fov, k);
  }
  override dispose() {
    super.dispose();
    for (const g of this.#glasses) g.dispose();
    for (const c of this.#clocks) c.dispose();
    this.#line.geometry.dispose();
    this.#line.material.dispose();
    this.#shelves.dispose();
  }
}
