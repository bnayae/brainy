import * as T from "three";
import { BELL } from "./bell";
import { Cast, Eye } from "./cast";
import { Clock, line } from "./clock";
import type { Friend } from "./friends";
import { own } from "./goods";
import type { Happens } from "./happens";
import type { Shelves } from "./models";
import { mixed } from "./rounds";
import { scenes } from "./scenes";
import { type Seen, seen, type Turn, turns, type Whose, whens } from "./seen";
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
  readonly #cast = new Cast(OFF);
  /** At which of the three they stand. */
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
  readonly #eye = new Eye();

  constructor(hands: Hands, shelves: Shelves) {
    super(
      hands,
      "thrice",
      whens.map((_, i) => [at(i), ROW] as const),
    );
    this.#shelves = shelves;
    for (const three of this.#scenes.values()) this.ground.add(...three.map((s) => s.group));
    this.ground.add(this.#line, ...this.#clocks.map((c) => c.mesh));
  }
  override takes(friends: readonly Friend[], mine: boolean) {
    if (mine && !this.mine) {
      this.#cast.takes(friends);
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
        ? ([x + 0.05, 2.56, BACK - 0.4] as const)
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
      ? { at: [x + 2, 2.9, 9.4], to: [x - 0.1, 0.78, BACK], fov: 50 }
      : { at: [x + 2, 2.2, 7.9], to: [x + 0.1, 1.15, BACK], fov: 36 };
  }
  view(up: boolean): Shot {
    return this.#eye.sees(this.#shot(up));
  }
  facing(x: number, z: number) {
    return Math.atan2(X + Math.round((x - X) / NEXT) * NEXT - x, BACK - z);
  }
  /** Whoever it tells about comes, or goes over to another one. */
  #come(who: Whose, by: number) {
    this.#by = by;
    this.#cast.come(who, [this.#x(by), BACK], (many) => this.#first(this.#wants).stands(many));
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
    if (now.kind === "gap") return [];
    // Whoever asks to see it again sees it with another thing, and solves their own.
    const turn: Turn = again ? (now.turn === "plant" ? "spill" : "plant") : now.turn;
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
    return {
      name: "מתי זה? רצים אל הזמן הנכון",
      text: "",
      shows: text,
      whole: text,
      asks: clip,
      told: clip,
      choices: whens.map(seen.tells),
      right: whens.indexOf(when),
      hints: [
        "מסתכלים: איפה זה כבר קרה, איפה זה קורה, ואיפה זה עוד יקרה?",
        `${own("yesterday")}: אתמול. ${own("now")}: עכשיו. ${own("going to")}: עוד מעט. מה שומעים?`,
      ],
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
        "מסתכלים: זה כבר קרה, קורה, או עוד יקרה?",
        `${own("going to")}: עוד לא קרה. ${own("ing")}: קורה עכשיו. בלי שניהם: כבר קרה.`,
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
    three.forEach((s, i) => {
      s.pale = this.#near >= 0 && i !== this.#near;
      s.edge = i === SOON;
      s.goes = false;
      this.#cast.mouths(s);
      const mine = i === plays;
      if (i === SOON) s.much = mine ? done : Math.max(0, s.much - dt / 0.3);
      else if (i === PAST) {
        if (!mine) s.much = Math.min(1, s.much + dt / 0.4);
        else s.much = t < TURNS ? 1 - T.MathUtils.smoothstep(t, 0.15, TURNS - 0.2) : done;
      } else if (mine) s.much = Math.min(1, s.much + dt / (lasts * 1.5));
      // It begins as soon as somebody is there, and goes on and on, because it is happening.
      else {
        const to = this.#by === NOW && this.#cast.there ? s.runs : 0;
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
    const on = this.#turn === this.#wants && (this.#by === NOW || this.#t > TURNS - 0.35);
    this.#cast.holds(on && this.#cast.there ? s : null);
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
    this.#eye.step(now.dt, this.#shot(now.up), now.calm || now.look === 0);
  }
  override dispose() {
    super.dispose();
    for (const three of this.#scenes.values()) for (const s of three) s.dispose();
    for (const c of this.#clocks) c.dispose();
    this.#line.geometry.dispose();
    this.#line.material.dispose();
  }
}
