import * as T from "three";
import { Cast, Eye } from "./cast";
import type { Friend } from "./friends";
import { Model, own } from "./goods";
import type { Happens } from "./happens";
import { answerOf, helps, over } from "./helps";
import { type Amid, type Lacks, midst, type Rings, type When, whens } from "./midst";
import type { Shelves } from "./models";
import { mixed } from "./rounds";
import { scenes } from "./scenes";
import { type Turn, turns } from "./seen";
import { DONE } from "./sofar";
import type { Hands, Now, Shot } from "./stage";
import { type Beat, type Question, Station } from "./station";
import type { Tenses } from "./tenses";

/** Behind the stall. The same thing stands there three times, as it was when the bell rang. */
const X = 5;
const NEXT = 1.75;
const ROW = -11.4;
const BACK = -13.6;
const at = (i: number) => X + (i - 1) * NEXT;
const [MIDST, STOPS] = [1, 2];
const OFF = [X + 4.4, -14.2] as const;
/** Where one comes to. */
export const BELL = [X - 0.6, -9.5] as const;
/** So much of it was done when the bell rang. */
const DONE_BY: Record<When, number> = { starts: 0, midst: 0.48, stops: 1 };
/** Before it begins one looks for so long, in seconds, and for so long everything stands while it rings. */
const WAITS = 0.9;
const RINGS = 1.5;
/** How long the bell swings. */
const SWINGS = 1.9;
type Three = [Happens, Happens, Happens];

/** When something happened while something else was going on: how was it when the bell rang? */
export class Bell extends Station<Amid> {
  readonly middle = [X, BACK] as const;
  readonly next = {
    of: "כבר",
    text: "עכשיו אל מה שכבר נעשה, ורואים אותו.",
    at: DONE,
    opens: "done",
  } as const;
  readonly #shelves: Shelves;
  /** Each scene three times. All of them wait here, so that nothing has to be made in between. */
  readonly #scenes = new Map(turns.map((t) => [t, whens.map(() => new scenes[t]()) as Three] as const));
  #act: Turn = "paint";
  #wants: Turn = "paint";
  #show = 0;
  #laid = false;
  readonly #cast = new Cast(OFF);
  readonly #eye = new Eye();
  readonly #bell = new Model();
  #big = 0;
  #rang = 9;
  /** The one that is looked at from close by, or -1, and only this one is there, or -1. */
  #near = -1;
  #alone = -1;
  /** It happens once more before one's eyes: since when, and whether the bell has rung. */
  #t = 0;
  #rung = false;
  #calm = false;

  constructor(hands: Hands, shelves: Shelves) {
    super(
      hands,
      "bell",
      whens.map((_, i) => [at(i), ROW] as const),
    );
    this.#shelves = shelves;
    for (const three of this.#scenes.values()) this.ground.add(...three.map((s) => s.group));
    this.#bell.mesh.visible = false;
    this.#bell.mesh.position.set(X, 2.5, BACK);
    this.ground.add(this.#bell.mesh);
  }
  override takes(friends: readonly Friend[], mine: boolean) {
    if (mine && !this.mine) {
      this.#cast.takes(friends);
      void this.#things();
    }
    super.takes(friends, mine);
  }
  async #things() {
    const [shelf, bells] = await Promise.all([this.#shelves.bring("thrice"), this.#shelves.bring("bell")]);
    const shape = bells?.shapes.get("bell");
    if (!shelf || !bells || !shape) return;
    for (const three of this.#scenes.values()) for (const s of three) s.lay(shelf);
    const { x, y, z } = this.#bell.lay(shape, bells.painting);
    this.#big = 0.62 / Math.max(x, y, z);
    this.#laid = true;
  }
  #first(act: Turn) {
    return (this.#scenes.get(act) as Three)[0];
  }
  get #three() {
    return this.#scenes.get(this.#act) as Three;
  }
  #x(i: number) {
    return this.#alone < 0 ? at(i) : X;
  }
  protected all(_: Tenses) {
    return midst.asks((id) => this.met(id), Math.random);
  }
  /** Another thing, and how it was there. */
  protected override like(_: Tenses, now: Amid) {
    return midst.others(now);
  }
  protected answer(now: Amid) {
    return answerOf.bell(now);
  }
  protected override extra(now: Amid) {
    return now.kind === "gap" && now.what === "rang" ? over() : null;
  }
  /** At the end of an example it happens once more, and one hears when it rings. */
  protected override turns(step: number, now: Amid | null) {
    if (now && step === 2) this.#happens(now.act, now.kind === "gap" ? MIDST : whens.indexOf(now.when));
    else this.plays();
  }
  protected over(up: boolean) {
    const x = this.#x(this.#near);
    return this.#near < 0
      ? ([X, up ? 3.35 : 3.15, BACK - 0.8] as const)
      : up
        ? ([x + 0.05, 2.5, BACK - 0.4] as const)
        : ([x + 1.3, 1.95, BACK - 0.4] as const);
  }
  holds(x: number, z: number, was: boolean, still: boolean) {
    const more = was ? 0.6 : 0;
    return (
      !!this.tenses &&
      Math.abs(x - X) < 2.5 + more &&
      z > ROW - 1.1 - more &&
      z < ROW + 2.9 + more &&
      (was || still)
    );
  }
  #shot(up: boolean): Shot {
    if (this.#near < 0)
      return up
        ? { at: [X + 0.1, 4.8, BACK + 11.6], to: [X, 1.2, BACK], fov: 58 }
        : { at: [X + 0.1, 3.7, BACK + 9.2], to: [X, 1.3, BACK], fov: 44 };
    const x = this.#x(this.#near);
    return up
      ? { at: [x + 2, 2.9, BACK + 6.4], to: [x - 0.1, 0.78, BACK], fov: 50 }
      : { at: [x + 2, 2.2, BACK + 4.9], to: [x + 0.1, 1.15, BACK], fov: 36 };
  }
  view(up: boolean): Shot {
    return this.#eye.sees(this.#shot(up));
  }
  facing(x: number, z: number) {
    return Math.atan2(X + Math.round((x - X) / NEXT) * NEXT - x, BACK - z);
  }
  /** From close by nobody chooses. */
  protected override get closed() {
    return this.#near >= 0;
  }
  /** As it was when the bell rang, three times or only one of them. */
  #rest(act: Turn, alone = -1) {
    this.#wants = act;
    this.#alone = alone;
    this.#near = -1;
    this.#come(act, MIDST);
  }
  #come(act: Turn, by: number) {
    this.#cast.come(midst.who(act), [this.#x(by), BACK], (many) => this.#first(act).stands(many));
  }
  /** It happens once more, and the bell rings where it rang. */
  #happens(act: Turn, i: number) {
    this.#near = i;
    this.#t = 0;
    this.#rung = false;
    this.#come(act, i);
  }
  #lasts(act: Turn) {
    return WAITS + this.#first(act).lasts + RINGS;
  }
  #rings() {
    this.#rang = 0;
    this.hands.say("chime");
  }
  /** One thing in the middle of another, in one look. */
  protected override sums() {
    return {
      name: `${own("was")} ו-${own("ing")}: באמצע, כשהפעמון צלצל`,
      under: ["He {painted}\nthe wall.", "He {was}\npaint{ing}\nthe wall.", "He {finished}."],
    };
  }
  /** The first time one is shown how one plays, and what is new comes with its meaning. */
  protected override teaches(now: Amid): readonly Beat[] {
    if (now.kind !== "bell") return [];
    const first = this.fresh;
    const beats: Beat[] = [];
    const rest = () => this.#rest(now.act);
    if (first) {
      const act: Turn = now.act === "paint" ? "eat" : "paint";
      const { text: shows, clip } = midst.says(act, "midst");
      beats.push(
        {
          name: "הפעמון צלצל!",
          text: "ככה זה נראה בדיוק אז.",
          shows: "",
          lasts: 2.6,
          begins: () => {
            this.#rest(act);
            this.#rings();
          },
        },
        ...this.demo({
          from: BELL,
          of: MIDST,
          shows,
          clip,
          goes: "ורצים אל איך שזה נראה כשהוא צלצל",
          good: midst.means(act, "midst"),
          begins: () => this.#rest(act),
          looks: { lasts: this.#lasts(act) + 0.6, begins: () => this.#happens(act, MIDST) },
          ends: () => {
            rest();
            this.meets("midst");
          },
        }),
      );
    }
    const id = now.when;
    if (!this.met(id) && !(first && id === "midst")) {
      const { text, clip } = midst.says(now.act, id);
      beats.push({
        name: midst.means(now.act, id),
        text: "",
        shows: text,
        clip,
        lasts: 3.4,
        begins: () => {
          rest();
          this.meets(id);
        },
      });
    }
    return beats;
  }
  protected plays() {
    const { now } = this;
    if (!now) return;
    if (this.phase === "done") return this.#rest("paint");
    if (this.phase === "ask") {
      this.#rest(now.act, now.kind === "gap" ? MIDST : -1);
      if (now.kind === "gap") this.#rang = 0;
    } else if (this.phase === "right")
      this.#happens(now.act, now.kind === "gap" ? MIDST : whens.indexOf(now.when));
  }
  protected ask(now: Amid): Question {
    return now.kind === "gap" ? this.#missing(now.act, now.what) : this.#where(now.act, now);
  }
  #where(act: Turn, { when }: Rings): Question {
    const line = midst.says(act, when);
    const means = midst.means(act, when);
    return {
      name: "איך זה נראה כשהפעמון צלצל?",
      text: "",
      shows: line.text,
      whole: line.text,
      asks: line.clip,
      told: line.clip,
      choices: ["עוד לא התחיל", "באמצע", "נגמר"],
      right: whens.indexOf(when),
      ...helps.bell({ kind: "bell", act, when }),
      good: `נכון. ${means}.`,
      bad: (i) => {
        const other = whens[i] as When;
        const said = other !== "stops" || midst.ends(act) ? midst.means(act, other) : "זה כבר היה גמור";
        return {
          name:
            other === "midst"
              ? "לא, כאן זה כבר באמצע"
              : other === "starts"
                ? "לא, כאן זה עוד לא התחיל"
                : "לא, כאן זה כבר נגמר",
          text: `${said}.`,
          clip: other !== "stops" || midst.ends(act) ? midst.says(act, other).clip : line.clip,
        };
      },
    };
  }
  #missing(act: Turn, what: Lacks["what"]): Question {
    const { text, whole, of } = midst.missing(act, what);
    const many = midst.who(act) === "they";
    const was = own(midst.was(act));
    const order = mixed(of, this.random);
    const choices = order.length === 2 ? [order[0] as string, null, order[1] as string] : order;
    const right = own(of[0] as string);
    const why =
      what === "was"
        ? `${right}, כי זה היה, ו${many ? "הם כמה" : "זה אחד"}.`
        : what === "ing"
          ? `${was} ו-${own("ing")} ביחד: באמצע.`
          : `${right}, כי גם הצלצול כבר היה.`;
    return {
      name: "מה חסר? רצים אל המילה",
      text: "",
      shows: text,
      whole: whole.text,
      asks: whole.clip,
      told: whole.clip,
      choices,
      right: choices.indexOf(of[0] as string),
      ...helps.bell({ kind: "gap", act, what }),
      good: `נכון. ${why}`,
      bad: (i) => ({
        name: own(choices[i] ?? ""),
        text:
          what === "was"
            ? many === (choices[i] === "are")
              ? "זה למה שקורה עכשיו. וכאן זה כבר היה."
              : "סופרים: אחד, או כמה? מקשיבים שוב."
            : what === "ing"
              ? `אחרי ${was} באה ${own("ing")}. מקשיבים שוב.`
              : "זה למה שקורה שוב ושוב. מקשיבים שוב.",
      }),
    };
  }
  protected prove() {
    return null;
  }
  /** Another thing comes once the one before has gone. */
  #stands(dt: number, seen: boolean) {
    const stays = seen && this.#laid && this.#wants === this.#act;
    this.#show = T.MathUtils.clamp(this.#show + (stays ? dt : -dt) / (this.#calm ? 0.01 : 0.26), 0, 1);
    if (this.#show === 0 && this.#act !== this.#wants) {
      for (const s of this.#three) s.group.visible = false;
      this.#act = this.#wants;
      this.#three.forEach((s, i) => {
        s.much = DONE_BY[whens[i] as When];
      });
    }
    const k = T.MathUtils.smoothstep(this.#show, 0, 1);
    this.#three.forEach((s, i) => {
      s.group.visible = k > 0.01 && (this.#alone < 0 || this.#alone === i);
      s.group.scale.setScalar(Math.max(0.01, k));
      s.group.position.set(this.#x(i), 0, BACK);
    });
  }
  #goes(dt: number) {
    const near = this.#near;
    const there = this.#cast.there;
    this.#three.forEach((s, i) => {
      const when = whens[i] as When;
      const rings = DONE_BY[when];
      s.pale = near >= 0 && i !== near;
      s.edge = i === 0 && near < 0;
      s.goes = false;
      this.#cast.mouths(s);
      if (i !== near) {
        s.much += T.MathUtils.clamp(rings - s.much, -dt / 0.4, dt / 0.4);
        return;
      }
      if (!there) {
        // It goes back to its beginning while they come.
        s.much = Math.max(0, s.much - dt / 0.35);
        return;
      }
      if (this.#t === 0 && s.much > 0) {
        s.much = Math.max(0, s.much - dt / 0.35);
        return;
      }
      this.#t += dt;
      if (this.#t < (when === "starts" ? 0.35 : WAITS)) return;
      if (!this.#rung) {
        s.much = Math.min(rings, s.much + dt / s.lasts);
        if (s.much < rings) return;
        this.#rung = true;
        this.#rings();
      }
      // Everything stands while it rings, and then it goes on.
      if (this.#rang < RINGS * 0.75) return;
      s.much = Math.min(1, s.much + dt / s.lasts);
    });
    const by = near < 0 ? MIDST : near;
    const s = this.#three[by] as Happens;
    const acts = near < 0 || (this.#t > 0 && (near !== STOPS || !this.#rung));
    this.#cast.holds(acts && there && this.#act === this.#wants ? s : null);
  }
  override step(now: Now) {
    super.step(now);
    const { dt, her, here, calm } = now;
    this.#calm = calm;
    const close = this.mine && Math.hypot(her.x - X, her.z - BACK) < 24;
    this.#stands(dt, close && !!this.round);
    if (this.mine) {
      this.#goes(dt);
      for (const s of this.#three) if (s.group.visible) s.step(dt, calm);
    }
    this.#rang += dt;
    this.#hangs(dt, close && here);
    this.#eye.step(dt, this.#shot(now.up), calm || now.look === 0);
  }
  /** High over the three of them, or beside the one that is looked at. */
  #hangs(dt: number, shown: boolean) {
    const { mesh } = this.#bell;
    const big = this.#big * (shown && this.#big > 0 ? T.MathUtils.smoothstep(this.#show, 0, 1) : 0);
    mesh.visible = big > 0.001;
    const k = this.#calm || !mesh.visible ? 1 : 1 - Math.exp(-dt * 4);
    const near = this.#near >= 0;
    mesh.position.x += (this.#x(near ? this.#near : MIDST) - (near ? 0.74 : 0) - mesh.position.x) * k;
    mesh.position.y += ((near ? 1.97 : 2.42) - mesh.position.y) * k;
    const swing = this.#calm ? 0 : 0.55 * Math.max(0, 1 - this.#rang / SWINGS) * Math.sin(this.#rang * 15);
    mesh.scale.setScalar(big * (near ? 1.05 : 1) * (1 + 0.12 * Math.max(0, 1 - this.#rang / 0.4)));
    mesh.rotation.set(0, 0.3, swing);
  }
  override dispose() {
    super.dispose();
    for (const three of this.#scenes.values()) for (const s of three) s.dispose();
  }
}
