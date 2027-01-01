import * as T from "three";
import { BELL } from "./bell";
import { Clock, line } from "./clock";
import { Paint, Write } from "./draws";
import type { Friend } from "./friends";
import { own } from "./goods";
import { Cake, Plant } from "./grows";
import type { Happens } from "./happens";
import { Shelves } from "./models";
import { Open, Rain } from "./opens";
import { mixed } from "./rounds";
import { type Seen, seen, type Turn, turns, type Whose, whens } from "./seen";
import { Spill } from "./spill";
import type { Hands, Now, Shot } from "./stage";
import { type Beat, type Question, Station } from "./station";
import type { Tenses } from "./tenses";

/** Beside the press: the same thing stands there three times, and a circle is before each of them. */
const X = -4.9;
const NEXT = 1.75;
const ROW = 5.2;
const BACK = 3;
const [SOON, NOW, PAST] = [0, 1, 2];
const at = (i: number) => X + (i - 1) * NEXT;
/** From where the friends come. */
const OFF = [X + 4.6, 1.5] as const;
/** Where one waits, between two of them. */
export const THRICE = [X - 0.6, 7.1] as const;
/** For so long the time runs, in seconds, and then it happens. */
const TURNS = 1.5;
/** How far beside its thing a clock is from close by, so that whoever comes has room. */
const ASIDE = -0.62;
const soft = (dt: number, k: number) => 1 - Math.exp(-dt * k);
const scenes: Record<Turn, new () => Happens> = {
  spill: Spill,
  plant: Plant,
  eat: Cake,
  open: Open,
  write: Write,
  paint: Paint,
  rain: Rain,
};

/** One thing in three times: what was lies there, what is happens, and what will be is about to. */
export class Thrice extends Station<Seen> {
  readonly middle = [X, BACK] as const;
  readonly next = { of: "הפעמון", text: "עכשיו אל הפעמון.", at: BELL, opens: "bell" } as const;
  readonly #shelves: Shelves;
  /** Each scene three times: before, while and after. All of them wait here, so that nothing has to be made in between. */
  readonly #scenes = new Map(
    turns.map((t) => [t, whens.map(() => new scenes[t]()) as [Happens, Happens, Happens]] as const),
  );
  /** Which of them is there, and which one is wanted. */
  #turn: Turn = "spill";
  #wants: Turn = "spill";
  #show = 0;
  #laid = false;
  readonly #clocks = [new Clock(at(SOON), 1.9, BACK, false), new Clock(at(PAST), 1.9, BACK, true)] as const;
  readonly #line = line(X, BACK + 1.16, NEXT * 2 + 2.1);
  readonly #reach = [new T.Vector3(), new T.Vector3()] as const;
  /** Whoever it tells about now, and at which of the three they stand. */
  #who: Whose = "she";
  #by = NOW;
  /** Whom the sentence tells about, also while they aren't there yet. */
  #about: Whose = "she";
  /** The one that is looked at from close by, or -1. */
  #near = -1;
  /** Only this one is there, in the middle, or -1. */
  #alone = -1;
  /** Which of them happens before one's eyes, and since when, in seconds. */
  #plays = -1;
  #t = 0;
  #calm = false;
  readonly #eye = { at: new T.Vector3(), to: new T.Vector3(), fov: 0 };

  constructor(hands: Hands, signal: AbortSignal) {
    super(
      hands,
      "thrice",
      whens.map((_, i) => [at(i), ROW] as const),
    );
    this.#shelves = new Shelves(signal);
    for (const three of this.#scenes.values()) this.ground.add(...three.map((s) => s.group));
    this.ground.add(this.#line, ...this.#clocks.map((c) => c.mesh));
  }
  override takes(friends: readonly Friend[], mine: boolean) {
    if (mine && !this.mine) {
      for (const f of friends) f.away();
      this.hands.more("thrice-more");
      void this.#things();
    }
    super.takes(friends, mine);
  }
  async #things() {
    const shelf = await this.#shelves.bring("thrice");
    if (!shelf) return;
    for (const three of this.#scenes.values()) for (const s of three) s.lay(shelf);
    this.#laid = true;
  }
  #first(turn: Turn) {
    return (this.#scenes.get(turn) as [Happens, Happens, Happens])[0];
  }
  get #three() {
    return this.#scenes.get(this.#turn) as [Happens, Happens, Happens];
  }
  /** Where the middle of one of them is now. */
  #x(i: number) {
    return this.#alone < 0 ? at(i) : X;
  }
  protected all(_: Tenses) {
    return seen.asks((id) => this.met(id), Math.random);
  }
  protected over(up: boolean) {
    const x = this.#x(this.#near);
    return this.#near < 0
      ? ([X, up ? 2.85 : 2.74, BACK - 0.8] as const)
      : up
        ? ([x + 0.05, 2.72, BACK - 0.4] as const)
        : ([x + 1.3, 1.95, BACK - 0.4] as const);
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
    const x = this.#x(this.#near);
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
  #cast(who: Whose) {
    if (who === "it") return [];
    const she = this.friends.findLast((f) => !f.he);
    const he = this.friends.find((f) => f.he);
    return (who === "she" ? [she] : who === "he" ? [he] : [she, he]).filter((f) => f !== undefined);
  }
  /** Whoever it tells about comes, or goes over to another one. The others leave. */
  #come(who: Whose, by: number) {
    this.#who = who;
    this.#by = by;
    const cast = this.#cast(who);
    const stands = this.#first(this.#wants).stands(cast.length);
    for (const f of this.friends) {
      const i = cast.indexOf(f);
      const stand = stands[i];
      if (!stand) {
        if (f.shown) f.goes(...OFF);
        f.name = "";
        continue;
      }
      if (!f.shown) f.put(OFF[0] + i * 0.7, OFF[1]);
      f.name = who === "they" ? (i ? "" : "they") : who;
      const [x, z, looks] = stand;
      f.goes(this.#x(by) + x, BACK + z, looks);
    }
  }
  get #there() {
    return this.#cast(this.#who).every((f) => f.shown && !f.going);
  }
  /** From close by nobody chooses. */
  protected override get closed() {
    return this.#near >= 0;
  }
  /** How it is before anybody answers. `alone`: only one of them is there. */
  #rest(turn: Turn, who: Whose, alone = -1) {
    this.#wants = turn;
    this.#about = who;
    this.#alone = alone;
    this.#near = -1;
    this.#plays = -1;
    if (alone < 0 || alone === NOW) return this.#come(who, NOW);
    this.#come("it", NOW);
  }
  /** It happens before one's eyes. */
  #happens(i: number) {
    this.#near = i;
    this.#plays = i;
    this.#t = 0;
  }
  protected override sums() {
    return {
      name: "אותו דבר, שלושה זמנים",
      under: whens.map((when) => `{${seen.form("eat", "she", when).replace("going to ", "going to}\n{")}}`),
    };
  }
  protected override teaches(now: Seen, again: boolean): readonly Beat[] {
    const { turn, kind } = now;
    if (kind === "gap") return [];
    const first = again || this.fresh;
    // What is new first is the time alone. Who it is changes with the questions.
    const who: Whose = turn === "rain" ? "it" : again || !first ? now.who : "she";
    const shows = (i: number): Beat => {
      const when = whens[i] as (typeof whens)[number];
      const { text, clip } = seen.line(turn, who, when);
      return {
        name: `${seen.tells(when)}: ${seen.means(turn, who, when)}`,
        text: "",
        shows: text,
        clip,
        lasts: 3.1,
        begins: () => {
          this.meets(`turn-${turn}`);
          if (this.#by !== NOW || this.#wants !== turn || this.#about !== who || i === PAST)
            this.#rest(turn, who);
          this.#near = i;
        },
      };
    };
    // A new thing is met once while it happens, before one is asked about it.
    if (!first) return this.met(`turn-${turn}`) ? [] : [shows(NOW)];
    const of = now.when === "soon" ? PAST : SOON;
    const when = whens[of] as (typeof whens)[number];
    const { text, clip } = seen.line(turn, who, when);
    return [
      ...[PAST, NOW, SOON].map(shows),
      ...this.demo({
        from: THRICE,
        of,
        shows: text,
        clip,
        goes: "ורצים אל הזמן הנכון",
        good: seen.means(turn, who, when),
        begins: () => this.#rest(turn, who),
        looks: { lasts: this.#lasts(turn) + 0.9, begins: () => this.#happens(of) },
        ends: () => this.#rest(turn, who),
      }),
    ];
  }
  /** How long it is until it has happened, with the clock before it. */
  #lasts(turn: Turn) {
    return TURNS + this.#first(turn).lasts;
  }
  protected plays() {
    const now = this.round?.now;
    if (!now) return;
    const when = whens.indexOf(now.when);
    const alone = now.kind === "gap" ? when : -1;
    if (this.phase === "ask") this.#rest(now.turn, now.who, alone);
    else if (this.phase === "right") this.#happens(when);
    else if (this.phase === "done") this.#rest("eat", "she");
  }
  protected ask(now: Seen): Question {
    const { turn, who, when, kind } = now;
    if (kind === "gap") return this.#missing(now);
    const { text, clip } = seen.line(turn, who, when);
    const hints = {
      past: "זה כבר קרה, ונגמר.",
      now: "זה קורה ממש עכשיו.",
      soon: "זה עוד לא קרה, אבל רואים שזה מתקרב.",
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
      hints: ["מסתכלים: זה כבר קרה, קורה, או עוד יקרה?", `${hints[when]} העיגול מאיר.`],
      good: `נכון. ${seen.tells(when)} ${seen.means(turn, who, when)}.`,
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
  /** One sees when it is, and chooses how the verb says so. */
  #missing({ turn, who, when }: Seen): Question {
    const { text, of } = seen.missing(turn, who, when);
    const whole = seen.line(turn, who, when);
    const order = mixed([SOON, NOW, PAST], Math.random);
    const said = (i: number) => own((of[i] as string).replace("\n", " "));
    return {
      name: "מסתכלים: מה חסר במשפט?",
      text: "",
      shows: text,
      whole: whole.text,
      asks: whole.clip,
      told: whole.clip,
      choices: order.map((i) => of[i] as string),
      right: order.indexOf(whens.indexOf(when)),
      hints: [
        `מה רואים? ${seen.tells(when)} ${seen.means(turn, who, when)}.`,
        `${said(whens.indexOf(when))} אומרת: ${seen.tells(when)}. העיגול מאיר.`,
      ],
      good: `נכון. ${seen.means(turn, who, when)}.`,
      bad: (i) => {
        const other = order[i] as number;
        return {
          name: `לא, ${said(other)}: ${seen.tells(whens[other] as (typeof whens)[number])}`,
          text: "מסתכלים שוב: זה כבר קרה, קורה, או עוד יקרה?",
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
    const three = this.#three;
    const { lasts } = three[0];
    const [on, back] = this.#clocks;
    on.speed = plays === SOON && t < TURNS ? 2.2 : 0.12;
    back.speed = plays === PAST ? (t < TURNS ? -2.2 : t < TURNS + lasts ? 1.1 : 0) : 0;
    if ((plays === SOON || plays === PAST) && this.#by !== plays && t > TURNS - 0.9)
      this.#come(this.#about, plays);
    const done = T.MathUtils.clamp((t - TURNS) / lasts, 0, 1);
    const cast = this.#cast(this.#who);
    three.forEach((s, i) => {
      s.pale = this.#near >= 0 && i !== this.#near;
      s.edge = i === SOON;
      s.many = Math.max(1, cast.length);
      s.goes = false;
      cast.forEach((f, n) => {
        f.mouth(s.mouths[n ? 1 : 0]);
      });
      const mine = i === plays;
      if (i === SOON) s.much = mine ? done : Math.max(0, s.much - dt / 0.3);
      else if (i === PAST) {
        if (!mine) s.much = Math.min(1, s.much + dt / 0.4);
        else s.much = t < TURNS ? 1 - T.MathUtils.smoothstep(t, 0.15, TURNS - 0.2) : done;
      } else if (mine) s.much = Math.min(1, s.much + dt / (lasts * 1.5));
      // It begins as soon as somebody is there, and goes on and on, because it is happening.
      else {
        const to = this.#by === NOW && this.#there ? s.runs : 0;
        s.much += T.MathUtils.clamp(to - s.much, -dt / 0.5, dt / lasts);
        s.goes = to > 0 && s.much === to;
      }
    });
  }
  /** Another thing comes once the one before has gone. */
  #stands(dt: number, seen: boolean) {
    const stays = seen && this.#laid && this.#wants === this.#turn;
    this.#show = T.MathUtils.clamp(this.#show + (stays ? dt : -dt) / (this.#calm ? 0.01 : 0.26), 0, 1);
    if (this.#show === 0 && this.#turn !== this.#wants) {
      for (const s of this.#three) s.group.visible = false;
      this.#turn = this.#wants;
      this.#three.forEach((s, i) => {
        s.much = i === PAST ? 1 : 0;
      });
    }
    const k = T.MathUtils.smoothstep(this.#show, 0, 1);
    this.#three.forEach((s, i) => {
      s.group.visible = k > 0.01 && (this.#alone < 0 || this.#alone === i);
      s.group.scale.setScalar(Math.max(0.01, k));
      s.group.position.set(this.#x(i), 0, BACK);
    });
  }
  /** A hand is on it as long as there is something to do. */
  #holds() {
    const s = this.#three[this.#by] as Happens;
    const on = this.#there && this.#turn === this.#wants && (this.#by === NOW || this.#t > TURNS - 0.35);
    const cast = this.mine ? this.#cast(this.#who) : [];
    for (const f of this.friends) {
      const i = cast.indexOf(f);
      f.reaches(on && i >= 0 && f.shown ? s.hand(i, this.#reach[i ? 1 : 0]) : null);
      if (i < 0 && f.shown && !f.going && this.mine) f.away();
    }
  }
  override step(now: Now) {
    super.step(now);
    this.#calm = now.calm;
    const close = this.mine && Math.hypot(now.her.x - X, now.her.z - BACK) < 24;
    this.#stands(now.dt, close && !!this.round);
    this.#line.visible = close;
    if (this.mine) {
      this.#goes(now.dt);
      this.#holds();
      for (const s of this.#three) if (s.group.visible) s.step(now.dt, now.calm);
    }
    this.#clocks.forEach((c, i) => {
      const of = i ? PAST : SOON;
      const near = this.#near === of;
      c.shown =
        close &&
        now.here &&
        this.#show > 0.5 &&
        (this.#near < 0 || near) &&
        (this.#alone < 0 || this.#alone === of);
      const [x, y] = this.#three[of]?.clock(!!i) ?? [0, 1.9];
      const k = now.calm || !c.mesh.visible ? 1 : soft(now.dt, 4);
      // From close by it makes room for whoever comes.
      c.mesh.position.x += (this.#x(of) + (near ? ASIDE : x) - c.mesh.position.x) * k;
      c.mesh.position.y += ((near ? 1.95 : y) - c.mesh.position.y) * k;
      c.step(now.dt, now.calm);
    });
    const shot = this.#shot(now.up);
    const k = now.calm || !this.#eye.fov || now.look === 0 ? 1 : soft(now.dt, 3.4);
    this.#eye.at.lerp(new T.Vector3(...shot.at), k);
    this.#eye.to.lerp(new T.Vector3(...shot.to), k);
    this.#eye.fov = T.MathUtils.lerp(this.#eye.fov || shot.fov, shot.fov, k);
  }
  override dispose() {
    super.dispose();
    for (const three of this.#scenes.values()) for (const s of three) s.dispose();
    for (const c of this.#clocks) c.dispose();
    this.#line.geometry.dispose();
    this.#line.material.dispose();
    this.#shelves.dispose();
  }
}
